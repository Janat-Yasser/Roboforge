// Copyright (c) 2026 Janat Yasser. All rights reserved.
import { ARENAS, buildRobotIR, RobotSim } from "@roboforge/ir";
import { builtinCatalog, demoSpec, type ExampleId } from "@/lib/demo";

export const TRACE_SECONDS = 60;
export const ROOM = ARENAS[0]!;

export interface Trace {
  /** SVG path of the drive, in centimetres, with y pointing down. */
  path: string;
  end: { x: number; y: number };
  /** Where it touched something. */
  bumps: { x: number; y: number }[];
}

// The run is seeded, so it is the same every time and one per server start is enough.
const traces = new Map<ExampleId, Trace>();

/** Drives an example robot around the room for a minute, in the real simulator, and keeps the path. */
export function traceOf(example: ExampleId): Trace {
  const known = traces.get(example);
  if (known) return known;
  const sim = new RobotSim(buildRobotIR(demoSpec(example), builtinCatalog()), { arena: { ...ROOM, obstacles: ROOM.obstacles.map((o) => ({ ...o })) }, seed: 3 });
  const here = () => ({ x: Math.round(sim.pose.x * 1000) / 10, y: Math.round((ROOM.height - sim.pose.y) * 1000) / 10 });
  const points = [here()];
  const bumps: Trace["bumps"] = [];
  for (let t = 0; t < TRACE_SECONDS * 10; t++) {
    const before = sim.collisions;
    sim.advance(100);
    const p = here();
    if (sim.collisions > before) bumps.push(p);
    const last = points[points.length - 1]!;
    if (Math.hypot(p.x - last.x, p.y - last.y) > 1.5) points.push(p);
  }
  const trace = { path: "M" + points.map((p) => `${p.x} ${p.y}`).join("L"), end: points[points.length - 1]!, bumps };
  traces.set(example, trace);
  return trace;
}
