// Copyright (c) 2026 Janat Yasser. All rights reserved.
/*
 * Runs RoboForge on its own demo rover and writes run.json, which the README's pictures are drawn from:
 *  - the lap the rover drives in the simulator, in a room where the words of the first picture are the obstacle,
 *  - the files generated for it,
 *  - what the checks say when its distance sensor is wired to 5 V.
 *
 *     pnpm exec tsx docs/draw/data/run.ts
 */
import { writeFileSync } from "node:fs";
import { builtinCatalog } from "../../../packages/catalog/src/index";
import { generateProject } from "../../../packages/codegen/src/index";
import { buildRobotIR, createFromTemplate, RobotSim, type Arena } from "../../../packages/ir/src/index";
import { applyCommands } from "../../../packages/spec/src/index";
import { validate } from "../../../packages/validation/src/index";

const catalog = builtinCatalog();
const spec = createFromTemplate("obstacle-avoider", catalog, "scout", "Scout");
const ir = buildRobotIR(spec, catalog);
const id = (name: string) => spec.components.find((c) => c.name === name)!.id;

/** Drops the points a straight line between their neighbours already explains. */
function simplify(rows: number[][], eps: number[]): number[][] {
  const keep = new Set([0, rows.length - 1]);
  const todo: [number, number][] = [[0, rows.length - 1]];
  while (todo.length) {
    const [a, b] = todo.pop()!;
    let worst = 1;
    let at = -1;
    for (let i = a + 1; i < b; i++) {
      const k = (rows[i]![0]! - rows[a]![0]!) / (rows[b]![0]! - rows[a]![0]!);
      for (let j = 1; j < eps.length; j++) {
        const off = Math.abs(rows[i]![j]! - (rows[a]![j]! + (rows[b]![j]! - rows[a]![j]!) * k)) / eps[j]!;
        if (off > worst) [worst, at] = [off, i];
      }
    }
    if (at > 0) (keep.add(at), todo.push([a, at], [at, b]));
  }
  return [...keep].sort((a, b) => a - b).map((i) => rows[i]!);
}

/** One lap around the obstacle. Rows: seconds, x, y, heading, length of the sensor's ray (metres and radians). */
function lap(arena: Arena) {
  const sim = new RobotSim(ir, { arena, seed: 3 });
  const box = arena.obstacles[0] as { x: number; y: number; w: number; h: number };
  const angle = () => Math.atan2(sim.pose.y - box.y - box.h / 2, sim.pose.x - box.x - box.w / 2);
  const rows: number[][] = [];
  const bumps: number[][] = [];
  let [round, last] = [0, angle()];
  while (Math.abs(round) < 2 * Math.PI && sim.t < 200_000) {
    const before = sim.collisions;
    sim.advance(10);
    const now = angle();
    round += Math.atan2(Math.sin(now - last), Math.cos(now - last));
    last = now;
    const eye = sim.sensorPose(sim.sensors.find((s) => s.name === "front_tof")!);
    if (sim.t % 50 === 0) rows.push([sim.t / 1000, sim.pose.x, sim.pose.y, sim.pose.theta, sim.ray(eye.x, eye.y, eye.theta, 2)]);
    if (sim.collisions > before) {
      const a = (sim as unknown as { touchAngle: number }).touchAngle;
      bumps.push([sim.t / 1000, sim.pose.x + sim.radius * Math.cos(a), sim.pose.y + sim.radius * Math.sin(a), a]);
    }
  }
  const round3 = (r: number[]) => r.map((v) => +v.toFixed(3));
  return { arena, radius: sim.radius, seconds: sim.t / 1000, metres: +sim.distance.toFixed(1), path: simplify(rows, [0, 0.008, 0.008, 0.03, 0.06]).map(round3), bumps: bumps.map(round3) };
}

const room = (width: number, height: number, scale: number, x: number, y: number, w: number, h: number, start: Arena["start"]): Arena => ({
  id: "readme", title: "README", width: width / scale, height: height / scale, start,
  obstacles: [{ kind: "box", x: x / scale, y: y / scale, w: w / scale, h: h / scale }],
});

const made = generateProject(spec, catalog);
const wrong = applyCommands(
  spec,
  [
    { type: "connection.remove", connectionId: spec.connections.find((c) => c.from.componentId === id("front_tof") && c.from.pin === "VIN")!.id },
    { type: "connection.add", connection: { id: "w_wrong", from: { componentId: id("front_tof"), pin: "VIN" }, to: { componentId: id("buck_5v"), pin: "VOUT" } } },
  ],
  { catalog },
);

const out = {
  wide: { scale: 175, ...lap(room(852, 472, 175, 92, 92, 590, 288, { x: 0.8, y: 0.3, theta: -Math.PI / 60 })) },
  phone: { scale: 190, ...lap(room(608, 948, 190, 100, 135, 408, 678, { x: 0.3, y: 0.3, theta: -Math.PI / 60 })) },
  files: made.files.map((f) => [f.path, f.content.trimEnd().split("\n").length]),
  right: validate(ir).counts,
  wrong: validate(buildRobotIR(wrong, catalog)).diagnostics.map((d) => ({ severity: d.severity, code: d.code, message: d.message, hint: d.hint })),
};
writeFileSync(new URL("./run.json", import.meta.url), JSON.stringify(out) + "\n");
console.log(out.wide.seconds, out.wide.metres, out.wide.path.length, out.wide.bumps, out.phone.seconds, out.phone.metres, out.phone.path.length, out.phone.bumps);
console.log(out.files.length, out.files.reduce((a, f) => a + (f[1] as number), 0), out.right, JSON.stringify(out.wrong, null, 1));
