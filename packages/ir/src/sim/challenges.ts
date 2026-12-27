// Copyright (c) 2026 Janat Yasser. All rights reserved.
import type { RobotIR } from "../types";
import { ARENAS, RobotSim, type Arena } from "./world";

export interface Zone {
  x: number;
  y: number;
  w: number;
  h: number;
}

export type Goal =
  /** Enter every zone, in any order. */
  | { kind: "reach"; zones: Zone[] }
  /** Drive this far and last the whole time. */
  | { kind: "drive"; metres: number }
  /** Pass over this share (0–1) of the floor that is not covered by an obstacle. */
  | { kind: "sweep"; share: number };

export interface Challenge {
  id: string;
  title: string;
  /** What to do, in one or two sentences. */
  brief: string;
  arena: Arena;
  seconds: number;
  goal: Goal;
  /** Bumps allowed; one more and the run is lost. */
  maxBumps?: number;
  /** Kinds of sensor the robot must not have. */
  without?: "distance";
}

const arena = (id: string) => ARENAS.find((a) => a.id === id)!;

/** Easiest first. The example robots win all but the last one, which needs a changed Bumble. */
export const CHALLENGES: Challenge[] = [
  {
    id: "first-drive",
    title: "First drive",
    brief: "Get from the left wall to the right one. There is nothing in the way, yet.",
    arena: arena("room"),
    seconds: 30,
    goal: { kind: "reach", zones: [{ x: 2.9, y: 1.1, w: 0.9, h: 0.8 }] },
  },
  {
    id: "four-corners",
    title: "Four corners",
    brief: "Visit all four corners of the room, in any order.",
    arena: arena("room"),
    seconds: 150,
    goal: { kind: "reach", zones: [{ x: 0.05, y: 0.05, w: 0.7, h: 0.7 }, { x: 3.25, y: 0.05, w: 0.7, h: 0.4 }, { x: 3.25, y: 2.25, w: 0.7, h: 0.7 }, { x: 0.05, y: 2.25, w: 0.7, h: 0.7 }] },
  },
  {
    id: "corridor",
    title: "Three gaps",
    brief: "Three walls, three gaps, and never on the same side twice in a row. Reach the far end.",
    arena: arena("corridor"),
    seconds: 120,
    goal: { kind: "reach", zones: [{ x: 4.05, y: 0.1, w: 0.85, h: 2.2 }] },
  },
  {
    id: "switchback",
    title: "Switchback",
    brief: "The way out goes right, back left, and right again. Staying with one wall is one way to find it.",
    arena: {
      id: "switchback",
      title: "Switchback",
      width: 5,
      height: 3,
      start: { x: 0.5, y: 0.5, theta: 0 },
      obstacles: [
        { kind: "box", x: 0, y: 0.95, w: 3.7, h: 0.1 },
        { kind: "box", x: 1.3, y: 1.95, w: 3.7, h: 0.1 },
      ],
    },
    seconds: 120,
    goal: { kind: "reach", zones: [{ x: 4.1, y: 2.15, w: 0.8, h: 0.75 }] },
  },
  {
    id: "no-scratches",
    title: "No scratches",
    brief: "Drive around the room for two minutes without touching anything. Standing still does not count: cover at least 12 metres.",
    arena: arena("room"),
    seconds: 120,
    goal: { kind: "drive", metres: 12 },
    maxBumps: 0,
  },
  {
    id: "vacuum",
    title: "Vacuum cleaner",
    brief: "Pass over half of the floor in five minutes.",
    arena: arena("room"),
    seconds: 300,
    goal: { kind: "sweep", share: 0.5 },
  },
  {
    id: "in-the-dark",
    title: "In the dark",
    brief: "Get through two of the gaps without a distance sensor. Bumping into things is allowed.",
    arena: arena("corridor"),
    seconds: 180,
    goal: { kind: "reach", zones: [{ x: 2.85, y: 0.1, w: 0.85, h: 2.2 }] },
    without: "distance",
  },
];

const CELL = 0.1;
/** The run is judged this often, however fast the simulator is shown. */
const JUDGE_MS = 50;

export type Verdict = { state: "running" } | { state: "won" } | { state: "lost"; why: "time" | "bumps" };

/** One attempt: drives the robot and decides whether it did what was asked. The same robot always gets the same result. */
export class ChallengeRun {
  readonly sim: RobotSim;
  /** Zones entered so far, by index. */
  readonly reached = new Set<number>();
  verdict: Verdict = { state: "running" };
  private readonly floor = new Map<number, boolean>();
  private swept = 0;

  constructor(
    readonly challenge: Challenge,
    ir: RobotIR,
    seed = 7,
  ) {
    const a = challenge.arena;
    this.sim = new RobotSim(ir, { arena: { ...a, start: { ...a.start }, obstacles: a.obstacles.map((o) => ({ ...o })) }, seed });
    if (challenge.goal.kind === "sweep") {
      for (let i = 0; i < this.cols * Math.round(a.height / CELL); i++) if (!this.blocked(i)) this.floor.set(i, false);
    }
  }

  private get cols() {
    return Math.round(this.challenge.arena.width / CELL);
  }

  private centre(cell: number) {
    return { x: ((cell % this.cols) + 0.5) * CELL, y: (Math.floor(cell / this.cols) + 0.5) * CELL };
  }

  private blocked(cell: number): boolean {
    const p = this.centre(cell);
    return this.challenge.arena.obstacles.some((o) => (o.kind === "circle" ? Math.hypot(p.x - o.x, p.y - o.y) < o.r : p.x > o.x && p.x < o.x + o.w && p.y > o.y && p.y < o.y + o.h));
  }

  /** Centres of the floor cells passed over so far. */
  sweptCells(): { x: number; y: number }[] {
    return [...this.floor].filter(([, done]) => done).map(([cell]) => this.centre(cell));
  }

  /** How much of the goal is done, 0–1. */
  get progress(): number {
    const g = this.challenge.goal;
    if (g.kind === "reach") return this.reached.size / g.zones.length;
    if (g.kind === "drive") return Math.min(1, this.sim.distance / g.metres);
    return Math.min(1, this.swept / this.floor.size / g.share);
  }

  get secondsLeft(): number {
    return Math.max(0, this.challenge.seconds - this.sim.t / 1000);
  }

  advance(ms: number): void {
    const until = this.sim.t + ms;
    while (this.verdict.state === "running" && this.sim.t < until) {
      // Whole judging steps, counted from the start, so that the playback speed cannot change the result.
      this.sim.advance(Math.min(until - this.sim.t, JUDGE_MS - (this.sim.t % JUDGE_MS)));
      if (this.sim.t % JUDGE_MS === 0) this.judge();
    }
  }

  private judge(): void {
    const { goal, maxBumps, seconds } = this.challenge;
    const { x, y } = this.sim.pose;
    if (goal.kind === "reach") goal.zones.forEach((z, i) => x >= z.x && x <= z.x + z.w && y >= z.y && y <= z.y + z.h && this.reached.add(i));
    if (goal.kind === "sweep") {
      const r = this.sim.radius;
      for (let cy = Math.floor((y - r) / CELL); cy <= (y + r) / CELL; cy++) {
        for (let cx = Math.floor((x - r) / CELL); cx <= (x + r) / CELL; cx++) {
          const cell = cy * this.cols + cx;
          if (cx < 0 || cx >= this.cols || this.floor.get(cell) !== false) continue;
          const c = this.centre(cell);
          if (Math.hypot(c.x - x, c.y - y) > r) continue;
          this.floor.set(cell, true);
          this.swept++;
        }
      }
    }
    const over = this.sim.t >= seconds * 1000;
    if (maxBumps !== undefined && this.sim.collisions > maxBumps) this.verdict = { state: "lost", why: "bumps" };
    else if (this.progress >= 1 && (goal.kind !== "drive" || over)) this.verdict = { state: "won" };
    else if (over) this.verdict = { state: "lost", why: "time" };
  }
}

/** Why this robot may not enter, if it may not. */
export function notAllowed(c: Challenge, ir: RobotIR): string | undefined {
  if (c.without !== "distance") return undefined;
  const eyes = ir.hardware.components.filter((x) => x.def.sensor && ["distance", "lidar"].includes(x.def.sensor.kind));
  return eyes.length ? `No distance sensors allowed: take out ${eyes.map((x) => x.instance.name).join(", ")}.` : undefined;
}

export interface Score {
  value: number;
  unit: "s" | "m";
}

/** The number a won run is remembered by: metres when the time is fixed, otherwise seconds. */
export function scoreOf(run: ChallengeRun): Score {
  return run.challenge.goal.kind === "drive" ? { value: Math.round(run.sim.distance * 10) / 10, unit: "m" } : { value: Math.round(run.sim.t / 100) / 10, unit: "s" };
}

export const isBetter = (a: Score, b: Score | undefined): boolean => !b || a.unit !== b.unit || (a.unit === "m" ? a.value > b.value : a.value < b.value);
