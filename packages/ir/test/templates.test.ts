import { describe, expect, it } from "vitest";
import { ARENAS, buildRobotIR, createFromTemplate, RobotSim, TEMPLATE_IDS, TEMPLATES } from "@roboforge/ir";
import { generateProject } from "@roboforge/codegen";
import { catalog } from "./helpers";

const robots = TEMPLATE_IDS.filter((t) => t !== "blank");
const make = (t: (typeof TEMPLATE_IDS)[number]) => createFromTemplate(t, catalog, "bot", "Bot");

it("lists every template once", () => {
  expect(TEMPLATES.map((t) => t.id)).toEqual([...TEMPLATE_IDS]);
});

describe.each(robots)("template %s", (t) => {
  it("passes the design checks and generates code", () => {
    const r = generateProject(make(t), catalog);
    expect(r.analysis.report.diagnostics.filter((d) => d.severity !== "info").map((d) => `${d.code}: ${d.message}`)).toEqual([]);
    expect(r.files.some((f) => f.path.startsWith("firmware/"))).toBe(true);
  });

  it.each(ARENAS.map((a) => a.id))("never gets stuck in two minutes in arena %s, whatever the sensor noise", (id) => {
    const ir = buildRobotIR(make(t), catalog);
    for (const seed of [1, 2, 3, 4, 5, 6, 7]) {
      const sim = new RobotSim(ir, { arena: ARENAS.find((a) => a.id === id)!, seed });
      for (let i = 0; i < 4; i++) {
        const before = sim.distance;
        sim.advance(30_000);
        expect(sim.distance - before, `metres driven in half-minute ${i + 1}, seed ${seed}`).toBeGreaterThan(1);
      }
    }
  });
});

it.each(ARENAS.map((a) => a.id))("the wall follower finds the wall and stays near it in arena %s", (id) => {
  const sim = new RobotSim(buildRobotIR(make("wall-follower"), catalog), { arena: ARENAS.find((a) => a.id === id)!, seed: 7 });
  sim.advance(20_000); // time to find a wall
  const side = sim.sensors.find((s) => s.name === "right_sonar")!;
  let near = 0;
  let samples = 0;
  const xs: number[] = [];
  for (; samples < 1000; samples++) {
    sim.advance(100);
    if (side.last! < 0.5) near++;
    xs.push(sim.pose.x);
  }
  expect(near / samples).toBeGreaterThan(0.7);
  expect(Math.max(...xs) - Math.min(...xs), "it goes around the room, not in a small circle").toBeGreaterThan(1.5);
});
