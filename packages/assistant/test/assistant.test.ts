import { describe, expect, it } from "vitest";
import { applyCommands } from "@roboforge/spec";
import { createFromTemplate } from "@roboforge/ir";
import { runAssistant, type LlmClient, type LlmRequest, type LlmResponse } from "@roboforge/assistant";
import { catalog } from "../../ir/test/helpers";

/** Scripted model: replays tool calls and records what it was sent. */
class ScriptedClient implements LlmClient {
  requests: LlmRequest[] = [];
  constructor(private readonly script: LlmResponse[]) {}
  async createMessage(req: LlmRequest): Promise<LlmResponse> {
    this.requests.push(structuredClone(req));
    return this.script.shift() ?? { content: [{ type: "text", text: "done" }], stop_reason: "end_turn" };
  }
}

const use = (id: string, name: string, input: unknown) => ({ type: "tool_use" as const, id, name, input });

describe("assistant", () => {
  it("adds an IMU through tools and returns a reviewable proposal", async () => {
    const spec = createFromTemplate("obstacle-avoider", catalog, "bot", "Bot");
    const client = new ScriptedClient([
      { content: [use("1", "search_components", { query: "imu" })], stop_reason: "tool_use" },
      { content: [use("2", "add_component", { catalogId: "mpu6050-gy521", name: "imu" }), use("3", "auto_wire", { component: "imu" })], stop_reason: "tool_use" },
      { content: [use("4", "validate", {})], stop_reason: "tool_use" },
      { content: [{ type: "text", text: "Added an MPU-6050 on i2c0 (0x68), sharing SDA/SCL with the ToF." }], stop_reason: "end_turn" },
    ]);
    const r = await runAssistant({ spec, catalog: catalog as never, prompt: "Add an IMU to the robot.", client });
    expect(r.reply).toMatch(/MPU-6050/);
    expect(r.toolCalls.every((t) => t.ok)).toBe(true);
    expect(r.after.errors).toBe(0);
    // The input spec is untouched; the proposal replays cleanly onto it.
    expect(spec.components.some((c) => c.name === "imu")).toBe(false);
    const applied = applyCommands(spec, r.commands, { catalog });
    expect(applied).toEqual(r.proposedSpec);
    // Tool results were fed back to the model.
    const last = client.requests.at(-1)!;
    expect(JSON.stringify(last.messages)).toContain("tool_result");
  });

  it("keeps transitions when it replaces a node, and can see connection ids", async () => {
    const spec = createFromTemplate("obstacle-avoider", catalog, "bot", "Bot");
    const client = new ScriptedClient([
      { content: [use("1", "get_design", {})], stop_reason: "tool_use" },
      {
        content: [use("2", "edit_behavior", { nodes: [{ id: "n_wait_drive", kind: "delay", params: { ms: 80 } }, { id: "n_drive", kind: "log", params: { message: "go" } }] })],
        stop_reason: "tool_use",
      },
    ]);
    const r = await runAssistant({ spec, catalog: catalog as never, prompt: "slower", client });
    expect(r.toolCalls.every((t) => t.ok)).toBe(true);
    const by = (s: typeof spec) => s.behavior.edges.map((e) => `${e.source}.${e.sourcePort}>${e.target}`).sort();
    expect(by(r.proposedSpec)).toEqual(by(spec));
    expect(r.proposedSpec.behavior.nodes.find((n) => n.id === "n_wait_drive")!.position).toEqual(spec.behavior.nodes.find((n) => n.id === "n_wait_drive")!.position);
    expect(JSON.stringify(client.requests[1]!.messages)).toContain(spec.connections[0]!.id);
  });

  it("returns thinking blocks to the model unchanged", async () => {
    const spec = createFromTemplate("blank", catalog, "bot", "Bot");
    const first = [{ type: "thinking" as const, thinking: "", signature: "sig" }, use("1", "get_design", {})];
    const client = new ScriptedClient([{ content: first, stop_reason: "tool_use" }]);
    const r = await runAssistant({ spec, catalog: catalog as never, prompt: "look", client });
    expect(client.requests[1]!.messages[1]).toEqual({ role: "assistant", content: first });
    expect(r.reply).toBe("done");
  });

  it("runs no tool calls from a reply that was refused or cut off, and says so", async () => {
    const spec = createFromTemplate("blank", catalog, "bot", "Bot");
    for (const [stop_reason, message] of [["refusal", /declined/], ["max_tokens", /cut off/]] as const) {
      const client = new ScriptedClient([{ content: [use("1", "add_component", { catalogId: "mpu6050-gy521", name: "imu" })], stop_reason }]);
      const r = await runAssistant({ spec, catalog: catalog as never, prompt: "add an imu", client });
      expect(r.commands).toEqual([]);
      expect(r.reply).toMatch(message);
      expect(client.requests).toHaveLength(1);
    }
  });

  it("reports tool errors to the model instead of throwing", async () => {
    const spec = createFromTemplate("blank", catalog, "bot", "Bot");
    const client = new ScriptedClient([{ content: [use("1", "connect", { from: "nope.X", to: "mcu.GPIO1" })], stop_reason: "tool_use" }]);
    const r = await runAssistant({ spec, catalog: catalog as never, prompt: "wire it", client });
    expect(r.toolCalls[0]!.ok).toBe(false);
    expect(r.commands).toEqual([]);
  });
});
