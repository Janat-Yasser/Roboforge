import { describe, expect, it } from "vitest";
import { ARENAS, buildRobotIR, CHALLENGES, ChallengeRun, createFromTemplate, isBetter, notAllowed, RobotSim, scoreOf, TEMPLATE_IDS, type TemplateId } from "@roboforge/ir";
import type { RobotSpec } from "@roboforge/spec";
import { catalog } from "./helpers";

const examples = TEMPLATE_IDS.filter((t) => t !== "blank");
const make = (t: TemplateId) => createFromTemplate(t, catalog, "bot", "Bot");
const ir = (spec: RobotSpec) => buildRobotIR(spec, catalog);
const challenge = (id: string) => CHALLENGES.find((c) => c.id === id)!;
const attempt = (id: string, spec: RobotSpec) => {
  const run = new ChallengeRun(challenge(id), ir(spec));
  run.advance(challenge(id).seconds * 1000 + 1000);
  return run;
};
const winners = (id: string) => examples.filter((t) => !notAllowed(challenge(id), ir(make(t))) && attempt(id, make(t)).verdict.state === "won");

describe("challenges", () => {
  it("each one but the last can be won with an example robot as it comes", () => {
    for (const c of CHALLENGES.slice(0, -1)) expect(winners(c.id), c.id).not.toEqual([]);
    expect(winners(CHALLENGES.at(-1)!.id)).toEqual([]);
  }, 30_000);

  it("the last one can be won by changing only Bumble's timing", () => {
    const spec = make("bumper-bot");
    const ms: Record<string, number> = { n_wait_back_left: 200, n_wait_back_right: 200, n_wait_turn_left: 800, n_wait_turn_right: 450 };
    for (const n of spec.behavior.nodes) if (n.kind === "delay" && n.id in ms) n.params.ms = ms[n.id]!;
    expect(attempt("in-the-dark", spec).verdict).toEqual({ state: "won" });
  });

  it("the playback speed does not change the result", () => {
    const result = (step: number) => {
      const run = new ChallengeRun(challenge("four-corners"), ir(make("obstacle-avoider")));
      while (run.verdict.state === "running") run.advance(step);
      return [run.verdict, scoreOf(run), run.sim.collisions];
    };
    expect(result(17)).toEqual(result(400));
  });

  it("says why a run was lost and stops there", () => {
    const bumped = attempt("no-scratches", make("bumper-bot"));
    expect(bumped.verdict).toEqual({ state: "lost", why: "bumps" });
    expect(bumped.sim.t).toBeLessThan(120_000);
    const late = attempt("corridor", make("obstacle-avoider"));
    expect(late.verdict).toEqual({ state: "lost", why: "time" });
    expect([late.sim.t, late.secondsLeft]).toEqual([120_000, 0]);
  });

  it("keeps distance sensors out of the dark", () => {
    expect(notAllowed(challenge("in-the-dark"), ir(make("obstacle-avoider")))).toContain("front_tof");
    expect(notAllowed(challenge("in-the-dark"), ir(make("bumper-bot")))).toBeUndefined();
  });

  it("remembers shorter times and longer drives", () => {
    expect([isBetter({ value: 9, unit: "s" }, { value: 10, unit: "s" }), isBetter({ value: 9, unit: "m" }, { value: 10, unit: "m" }), isBetter({ value: 9, unit: "m" }, undefined)]).toEqual([true, false, true]);
  });
});

it.each(["bumper-bot", "pathfinder", "wall-follower"] as const)("%s still drives after five minutes in every arena", (t) => {
  for (const arena of ARENAS) for (const seed of [1, 4, 7]) {
    const sim = new RobotSim(ir(make(t)), { arena, seed });
    for (let i = 0; i < 10; i++) {
      const before = sim.distance;
      sim.advance(30_000);
      expect(sim.distance - before, `${arena.id}, seed ${seed}, half-minute ${i + 1}`).toBeGreaterThan(2);
    }
  }
});
