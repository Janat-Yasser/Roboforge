import { describe, expect, it, vi } from "vitest";
import { createFromTemplate } from "@roboforge/ir";
import { generateProject } from "@roboforge/codegen";
import { filesForRevision } from "../src/pipeline";
import { createReporter, type LogLine } from "../src/reporter";
import { DockerSandbox } from "../src/sandbox";
import { catalog } from "../../../packages/ir/test/helpers";

describe("build reporter", () => {
  it("writes batches in order even when an earlier write is slow", async () => {
    const saved: string[] = [];
    let slow = true;
    const r = createReporter([], {
      writeSteps: async () => {},
      writeLogs: async (lines) => {
        if (slow) await new Promise((res) => setTimeout(res, 20));
        slow = false;
        saved.push(...lines.map((l) => l.line));
      },
    });
    for (let i = 0; i < 450; i++) r.log(String(i));
    await r.flush();
    expect(saved).toEqual(Array.from({ length: 450 }, (_, i) => String(i)));
  });

  it("survives a failing database, strips NULs and caps runaway output", async () => {
    const saved: LogLine[] = [];
    let broken = true;
    const errors = vi.spyOn(console, "error").mockImplementation(() => {});
    const r = createReporter([{ name: "a", status: "pending" }], {
      writeSteps: async () => Promise.reject(new Error("gone")),
      writeLogs: async (l) => (broken ? Promise.reject(new Error("gone")) : void saved.push(...l)),
    }, 3);
    r.log("lost");
    await expect(r.step("a", "running")).resolves.toBeUndefined();
    broken = false;
    for (let i = 0; i < 100; i++) r.log("x\0y");
    r.log("BUILD FAILED", "system");
    await r.flush();
    errors.mockRestore();
    expect(saved.map((l) => l.line)).toEqual(["x\ufffdy", "x\ufffdy", "output truncated after 3 lines", "BUILD FAILED"]);
  });
});

describe("build inputs", () => {
  it("builds the queued revision, not a newer design generated meanwhile", () => {
    const queued = createFromTemplate("obstacle-avoider", catalog, "bot", "Bot");
    const newer = structuredClone(queued);
    newer.behavior.states = ["LATER"];
    const stored = generateProject(newer, catalog).files.map(({ path, content, ownership }) => ({ path, content, ownership }));
    const main = stored.find((f) => f.path === "firmware/src/main.cpp")!;
    main.content = main.content.replace("USER-BEGIN loop\n", "USER-BEGIN loop\n  mine();\n");
    const files = filesForRevision(queued, catalog, stored);
    expect(files.find((f) => f.path === "firmware/src/behavior.h")!.content).not.toContain("LATER");
    expect(files.find((f) => f.path === "firmware/src/main.cpp")!.content).toContain("mine();");
  });

  it("reports a missing container runtime as a failed step instead of crashing", async () => {
    const lines: string[] = [];
    const res = await new DockerSandbox("/nonexistent/docker").run({ image: "x", workspace: "/tmp", script: "", timeoutMs: 1000, onLine: (l) => lines.push(l) });
    expect(res.exitCode).toBe(1);
    expect(lines.join()).toMatch(/could not start/);
  });
});
