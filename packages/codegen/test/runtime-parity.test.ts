import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { expect, it } from "vitest";
import { BehaviorRuntime, buildRobotIR } from "@roboforge/ir";
import { generateProject } from "@roboforge/codegen";
import { outputPorts, type BehaviorNode, type Command } from "@roboforge/spec";
import { catalog, poweredEsp32 } from "../../ir/test/helpers";

/**
 * The simulator, the C++ firmware and the Python node each implement the behavior runtime. This
 * runs random graphs through all three and compares motors, variables, state, e-stop and logs on
 * every tick. PARITY_GRAPHS=200 pnpm test runtime-parity searches harder.
 */
const GRAPHS = Number(process.env.PARITY_GRAPHS ?? 8);
const TICKS = 120;

const works = (cmd: string, args: string[]) => {
  try {
    execFileSync(cmd, args, { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
};
const TOOLS = works("g++", ["--version"]) && works("python3", ["-m", "pytest", "--version"]);

function random(seed: number) {
  let a = seed;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const pick = <T>(items: T[]): T => items[Math.floor(next() * items.length)]!;
  /** Quarters are exact in float32, so C++ and JavaScript arithmetic agree. */
  const quarter = () => Math.round((next() * 4 - 2) * 4) / 4;
  return { next, pick, quarter };
}

function randomRobot(seed: number) {
  const { next, pick, quarter } = random(seed);
  const b = poweredEsp32();
  b.add("drv", "tb6612fng-breakout");
  b.add("left", "dc-gearmotor-12v");
  b.add("right", "dc-gearmotor-12v");
  b.add("tof", "vl53l0x-breakout");
  b.add("stop_btn", "estop-button-nc");
  b.add("bump", "microswitch-bumper");
  for (const n of ["drv", "left", "right", "tof", "stop_btn", "bump"]) b.autowire(n);
  b.apply([
    { type: "targets.update", patch: { ros2Enabled: true } },
    { type: "behavior.states.set", states: ["AA", "BB", "CC"] },
    { type: "behavior.variable.upsert", variable: { name: "x", initial: quarter() } },
    { type: "behavior.variable.upsert", variable: { name: "y", initial: quarter() } },
  ]);

  const nodes: BehaviorNode[] = [];
  const add = (kind: string, params: object) => nodes.push({ id: `n${nodes.length}`, kind, params, position: { x: 0, y: 0 } } as BehaviorNode);
  const variable = () => pick(["x", "y"]);
  const operand = () => (next() < 0.5 ? { kind: "const", value: quarter() } : { kind: "var", name: variable() });
  add("event.start", {});
  if (next() < 0.6) add("event.timer", { periodMs: pick([5, 20, 35, 100]) });
  if (next() < 0.7) add("event.state_enter", { state: "AA" });
  if (next() < 0.6) add("event.state_enter", { state: "BB" });
  if (next() < 0.4) add("event.estop", { componentId: "c_stop_btn" });
  const firstStep = nodes.length;
  const make: (() => void)[] = [
    () => add("sensor.read", { componentId: "c_tof", channel: "distance_m", variable: variable() }),
    () => add("sensor.read", { componentId: "c_bump", channel: "active", variable: variable() }),
    () => add("motor.set", { commands: [{ componentId: pick(["c_left", "c_right"]), speed: Math.max(-1, Math.min(1, quarter())) }] }),
    () => add("motor.stop", { componentIds: next() < 0.5 ? [] : ["c_left"] }),
    () => add("delay", { ms: pick([0, 5, 12, 40]) }),
    () => add("condition", { left: operand(), op: pick(["<", "<=", ">", ">=", "==", "!="]), right: operand() }),
    () => add("sequence", { steps: pick([1, 2, 3]) }),
    () => add("parallel", { branches: pick([2, 3]) }),
    () => add("variable.set", { variable: variable(), op: pick(["set", "add", "sub"]), value: operand() }),
    () => add("state.set", { state: pick(["AA", "BB", "CC"]) }),
    () => add("log", { message: `m${nodes.length}` }),
    () => add("function", { name: "helper" }),
  ];
  for (let i = 5 + Math.floor(next() * 12); i > 0; i--) pick(make)();
  b.apply(nodes.map((node): Command => ({ type: "behavior.node.add", node })));
  b.apply(
    nodes.flatMap((n) =>
      outputPorts(n).flatMap((sourcePort): Command[] => {
        if (next() > 0.85) return [];
        const target = nodes[firstStep + Math.floor(next() * (nodes.length - firstStep))]!.id;
        return [{ type: "behavior.edge.add", edge: { id: `${n.id}_${sourcePort}`, source: n.id, sourcePort, target } }];
      }),
    ),
  );
  const inputs = Array.from({ length: TICKS }, (_, i) => ({
    distance: (seed * 7 + i * 13) % 11 < 2 ? null : ((seed + i * 5) % 9) / 4,
    bumped: (seed + i) % 7 < 3,
  }));
  return { spec: b.spec, inputs, estopAt: next() < 0.4 ? 60 : TICKS };
}

type Robot = ReturnType<typeof randomRobot>;
interface Row { left: number; right: number; x: number; y: number; state: string | undefined; estop: boolean; logs: string[] }
const row = (r: Row) => JSON.stringify([r.left, r.right, r.x, r.y].map((v) => Math.fround(v) + 0)) + ` ${r.state} ${Number(r.estop)} ${r.logs.join(",")}`;
const parse = (out: string) =>
  out.trim().split("\n").map((l) => {
    const [left, right, x, y, state, estop, logs] = l.split("|");
    return row({ left: Number(left), right: Number(right), x: Number(x), y: Number(y), state, estop: estop === "1", logs: logs!.split(",").filter(Boolean) });
  });

function simulate({ spec, inputs, estopAt }: Robot): string[] {
  const motors: Record<string, number> = {};
  let logs: string[] = [];
  let i = 0;
  const rt = new BehaviorRuntime(
    buildRobotIR(spec, catalog).behavior,
    {
      readSensor: (id) => (id === "c_tof" ? (inputs[i]!.distance ?? undefined) : Number(inputs[i]!.bumped)),
      setMotor: (id, speed) => (motors[id] = speed),
      setServo: () => {},
      estopTripped: () => i >= estopAt,
      log: (_level, message) => logs.push(message),
    },
    ["c_left", "c_right"],
  );
  rt.begin(0);
  return inputs.map((_, tick) => {
    i = tick;
    logs = [];
    rt.tick(tick * 5);
    return row({ left: motors.c_left!, right: motors.c_right!, x: rt.vars.x!, y: rt.vars.y!, state: rt.state, estop: rt.estop, logs });
  });
}

const cppMain = ({ inputs, estopAt }: Robot, devices: string[]) => `#include <cstdio>
#include <string>
#include "behavior.h"
#include "fakes.h"
struct Log : rf::ILogger {
  std::string text;
  void info(const char* m) override { text += m; text += ","; }
  void warn(const char* m) override { info(m); }
};
int main() {
  const double distance[] = {${inputs.map((s) => s.distance ?? -1).join(", ")}};
  const bool bumped[] = {${inputs.map((s) => s.bumped).join(", ")}};
  rf::test::FakeRobot f;
  Log log;
  rf::Robot robot{${devices.map((d) => `f.${d}`).join(", ")}, f.outputs, log};
  rf::Behavior b(robot);
  b.begin(0);
  for (int i = 0; i < ${TICKS}; ++i) {
    f.tof.ok = distance[i] >= 0;
    f.tof.metres = static_cast<float>(distance[i]);
    f.bump.active = bumped[i];
    f.stop_btn.active = i >= ${estopAt};
    b.tick(i * 5);
    std::printf("%.9g|%.9g|%.9g|%.9g|%s|%d|%s\\n", f.left.value, f.right.value, b.vars().x, b.vars().y, rf::stateName(b.state()), b.estopLatched(), log.text.c_str());
    log.text.clear();
  }
}
`;

const pyMain = ({ inputs, estopAt }: Robot, pkg: string) => `import sys
sys.path[:0] = ["ros2_ws/src/${pkg}", "ros2_ws/src/${pkg}/test"]
import test_behavior as t
from ${pkg} import user_functions
distance = [${inputs.map((s) => s.distance ?? "None").join(", ")}]
bumped = [${inputs.map((s) => (s.bumped ? "True" : "False")).join(", ")}]
r = t.make_robot()
b = t.Behavior(r, user=user_functions)
b.begin(0)
for i in range(${TICKS}):
    r.tof.metres, r.bump.active, r.stop_btn.active = distance[i], bumped[i], i >= ${estopAt}
    b.tick(i * 5)
    print(r.left.value, r.right.value, b.v.x, b.v.y, b.state.value, int(b.estop_latched), ",".join(r.log.lines), sep="|")
    r.log.lines.clear()
`;

it.skipIf(!TOOLS)("simulator, C++ firmware and ROS 2 node behave identically on random graphs", { timeout: 20_000 + GRAPHS * 5_000 }, () => {
  for (let seed = 1; seed <= GRAPHS; seed++) {
    const robot = randomRobot(seed);
    const { files, blockedBy } = generateProject(robot.spec, catalog);
    expect(blockedBy, `seed ${seed}`).toEqual([]);
    const dir = mkdtempSync(join(tmpdir(), "rf-parity-"));
    try {
      const put = (path: string, content: string) => {
        mkdirSync(dirname(join(dir, path)), { recursive: true });
        writeFileSync(join(dir, path), content);
      };
      for (const f of files) put(f.path, f.content);
      const devices = [...files.find((f) => f.path === "firmware/include/robot.h")!.content.matchAll(/^ {2}I\w+& (\w+);/gm)].map((m) => m[1]!).filter((d) => !["outputs", "log"].includes(d));
      put("main.cpp", cppMain(robot, devices));
      put("main.py", pyMain(robot, `${robot.spec.robot.name}_control`));
      const user = "firmware/src/user/user_functions.cpp";
      const sources = ["main.cpp", "firmware/src/behavior.cpp", ...(files.some((f) => f.path === user) ? [user] : [])];
      execFileSync("g++", ["-std=gnu++17", "-O0", "-Ifirmware/include", "-Ifirmware/src", "-Ifirmware/test/test_behavior", ...sources, "-o", "robot"], { cwd: dir });

      const expected = simulate(robot);
      expect(parse(execFileSync(join(dir, "robot")).toString()), `C++, seed ${seed}`).toEqual(expected);
      expect(parse(execFileSync("python3", ["main.py"], { cwd: dir }).toString()), `Python, seed ${seed}`).toEqual(expected);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }
});
