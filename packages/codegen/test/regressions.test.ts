import { describe, expect, it } from "vitest";
import { planAutoWire } from "@roboforge/ir";
import { analyzeProject, generateProject, mergeGeneration, transplantRegions, type ExistingFile, type GeneratedFile } from "@roboforge/codegen";
import { applyCommands, toIdentifier, type Command, type RobotSpec } from "@roboforge/spec";
import { catalog, poweredEsp32, SpecBuilder } from "../../ir/test/helpers";

const node = (id: string, kind: string, params: object, label?: string): Command =>
  ({ type: "behavior.node.add", node: { id, kind, params, label, position: { x: 0, y: 0 } } }) as Command;
const edge = (source: string, sourcePort: string, target: string): Command => ({ type: "behavior.edge.add", edge: { id: `${source}_${sourcePort}`, source, sourcePort, target } });
const codes = (spec: RobotSpec) => analyzeProject(spec, catalog).report.diagnostics.map((d) => d.code);
const fileOf = (files: { path: string; content: string }[], suffix: string) => files.find((f) => f.path.endsWith(suffix))!;
const store = (files: GeneratedFile[]): ExistingFile[] => files.map(({ path, content, ownership }) => ({ path, content, ownership }));

describe("user code is never lost", () => {
  const withFunction = () => {
    const b = poweredEsp32();
    b.apply([node("s", "event.start", {}), node("f", "function", { name: "grab" }), edge("s", "next", "f")]);
    return b;
  };
  const edit = (files: ExistingFile[]) => {
    const f = fileOf(files, "user_functions.cpp");
    f.content = f.content.replace("  (void)robot;\n  return true;", "  return closeGripper(robot);");
    return files;
  };

  it("rescues a function body when its node, and with it the whole file, goes away", () => {
    const b = withFunction();
    const existing = edit(store(generateProject(b.spec, catalog).files));
    b.apply([{ type: "behavior.node.remove", nodeId: "f" }]);
    const m = mergeGeneration(generateProject(b.spec, catalog).files, existing);
    const rescued = m.files.find((f) => f.path === "recovered/firmware/src/user/user_functions.cpp.txt")!;
    expect(rescued.content).toContain("closeGripper(robot)");
    expect(rescued.ownership).toBe("user");
    // Generating again changes nothing.
    const again = mergeGeneration(generateProject(b.spec, catalog).files, m.files);
    expect(fileOf(again.files, "user_functions.cpp.txt").content).toBe(rescued.content);
  });

  it("rescues one renamed function and leaves untouched stubs alone", () => {
    const b = withFunction();
    const existing = edit(store(generateProject(b.spec, catalog).files));
    b.apply([{ type: "behavior.node.update", nodeId: "f", patch: { params: { name: "release" } } }]);
    const m = mergeGeneration(generateProject(b.spec, catalog).files, existing);
    expect(fileOf(m.files, "user_functions.cpp").content).toContain("bool release(Robot& robot)");
    expect(fileOf(m.files, "recovered/firmware/src/user/user_functions.cpp.txt").content).toContain("closeGripper(robot)");

    const untouched = withFunction();
    const stubs = store(generateProject(untouched.spec, catalog).files);
    untouched.apply([{ type: "behavior.node.remove", nodeId: "f" }]);
    expect(mergeGeneration(generateProject(untouched.spec, catalog).files, stubs).files.some((f) => f.path.startsWith("recovered/"))).toBe(false);
  });

  it("keeps regions saved with Windows line endings, and refuses files whose markers are gone", () => {
    const main = fileOf(generateProject(poweredEsp32().spec, catalog).files, "main.cpp").content;
    const windows = main.replace("USER-BEGIN loop\n", "USER-BEGIN loop\n  blink();\n").replace(/\n/g, "\r\n");
    expect(transplantRegions(main, windows).content).toContain("\n  blink();\n");
    expect(() => transplantRegions(main, "void setup() {}\n")).toThrow(/markers are gone/);
  });
});

describe("names and labels that used to break the generated code", () => {
  it("rejects reserved states, functions, variables and components", () => {
    const b = poweredEsp32();
    b.apply([
      { type: "behavior.states.set", states: ["NONE", "INPUT"] },
      { type: "behavior.variable.upsert", variable: { name: "except", initial: 0 } },
      node("f", "function", { name: "delete" }),
    ]);
    b.add("outputs", "mpu6050-gy521");
    b.autowire("outputs");
    expect(codes(b.spec).filter((c) => c === "RESERVED_IDENTIFIER")).toHaveLength(5);
  });

  it("keeps labels inside their comment", () => {
    const b = poweredEsp32();
    b.apply([node("s", "event.start", {}, "boot\\"), node("d", "delay", { ms: 5 }, "wait\nint injected = 1;"), edge("s", "next", "d")]);
    b.apply([{ type: "targets.update", patch: { ros2Enabled: true } }]);
    const { files } = generateProject(b.spec, catalog);
    for (const f of ["src/behavior.cpp", "behavior.py"]) {
      expect(fileOf(files, f).content).not.toMatch(/^int injected/m);
      expect(fileOf(files, f).content).not.toMatch(/\\$/m);
    }
  });

  it("escapes the robot name in package.xml and gives ROS packages a valid name", () => {
    const b = poweredEsp32();
    b.apply([{ type: "robot.update", patch: { displayName: "Tom & <Jerry>" } }, { type: "targets.update", patch: { ros2Enabled: true } }]);
    expect(fileOf(generateProject(b.spec, catalog).files, "_control/package.xml").content).toContain("Tom &amp; &lt;Jerry&gt;");
    expect(toIdentifier("3D Bot")).toBe("robot_3d_bot");
    b.apply([{ type: "robot.update", patch: { name: "_bot" } }]);
    expect(codes(b.spec)).toContain("ROS_PACKAGE_NAME");
  });

  it("writes very large constants as valid literals and rejects impossible waits", () => {
    const b = poweredEsp32();
    b.apply([
      { type: "behavior.variable.upsert", variable: { name: "big", initial: 1e21 } },
      { type: "targets.update", patch: { ros2Enabled: true } },
    ]);
    const { files } = generateProject(b.spec, catalog);
    expect(fileOf(files, "src/behavior.h").content).toContain("float big = 1e+21f;");
    expect(fileOf(files, "behavior.py").content).toContain("big: float = 1e+21\n");
    b.apply([node("d", "delay", { ms: 5e9 })]);
    expect(codes(b.spec)).toContain("BEHAVIOR_DURATION_TOO_LONG");
  });

  it("applies the same integrity rules to pasted YAML as to single edits", () => {
    const b = poweredEsp32();
    b.apply([node("a", "delay", { ms: 1 })]);
    const corrupt = (change: (s: RobotSpec) => void) => {
      const spec = structuredClone(b.spec);
      change(spec);
      return () => applyCommands(b.spec, [{ type: "spec.replace", spec }], { catalog });
    };
    expect(corrupt((s) => s.behavior.nodes.push(s.behavior.nodes[0]!))).toThrow(/behavior node id/);
    expect(corrupt((s) => s.connections.push(s.connections[0]!))).toThrow(/connection id/);
    expect(corrupt((s) => (s.connections[0]!.from.pin = "NOPE"))).toThrow(/no pin/);
    expect(corrupt(() => {})).not.toThrow();
  });
});

describe("hardware that validated but could not work", () => {
  it("several VL53L0X on one bus need XSHUT, and are woken one at a time", () => {
    const b = poweredEsp32();
    b.add("front", "vl53l0x-breakout");
    b.add("rear", "vl53l0x-breakout", { i2cAddress: 0x30 });
    b.autowire("front");
    // Leave XSHUT of both sensors open.
    b.wire("rear.VIN", "mcu.3V3").wire("rear.GND", "mcu.GND").wire("rear.SDA", "front.SDA").wire("rear.SCL", "front.SCL");
    b.apply(b.spec.connections.filter((w) => w.from.pin === "XSHUT").map((w) => ({ type: "connection.remove", connectionId: w.id })));
    expect(codes(b.spec)).toContain("TOF_XSHUT_REQUIRED");

    b.autowire("front").autowire("rear");
    expect(codes(b.spec)).not.toContain("TOF_XSHUT_REQUIRED");
    const hw = fileOf(generateProject(b.spec, catalog).files, "robot_hw.cpp").content;
    const at = (s: string) => hw.indexOf(s);
    expect(at("digitalWrite(RF_FRONT_XSHUT, LOW)")).toBeGreaterThan(0);
    expect(at("digitalWrite(RF_REAR_XSHUT, LOW)")).toBeLessThan(at("Wire.begin"));
    expect(at("rear_.begin()")).toBeLessThan(at("front_.begin()")); // front stays at 0x29, so it wakes last
  });

  it("flags motor PWM on the timer the AVR Servo library takes", () => {
    const b = new SpecBuilder();
    b.add("battery", "lipo-2s-2200");
    b.add("uno", "arduino-uno-r3");
    b.add("drv", "tb6612fng-breakout");
    b.add("motor", "dc-gearmotor-12v");
    b.wire("uno.VIN", "battery.BAT+").wire("uno.GND", "battery.BAT-").wire("drv.PWMA", "uno.D9");
    b.autowire("drv").autowire("motor");
    expect(codes(b.spec)).not.toContain("SERVO_TIMER_CONFLICT");
    b.add("pan", "servo-sg90");
    b.autowire("pan");
    expect(codes(b.spec)).toContain("SERVO_TIMER_CONFLICT");
  });

  it("auto-wires both UART lines to the same peripheral", () => {
    const b = new SpecBuilder();
    b.add("mcu", "arduino-mega-2560");
    b.add("lidar", "rplidar-a1");
    const wires = Object.fromEntries(planAutoWire(b.spec, catalog, "c_lidar").commands.map((c) => (c.type === "connection.add" ? [c.connection.from.pin, c.connection.to.pin] : [])));
    expect([wires.TX, wires.RX]).toEqual(["D19", "D18"]);
  });

  it("warns when a Sequence restarts itself or is shared by concurrent events", () => {
    const loop = poweredEsp32();
    loop.apply([node("s", "event.start", {}), node("q", "sequence", { steps: 1 }), node("l", "log", { message: "x" }), edge("s", "next", "q"), edge("q", "step_1", "l"), edge("l", "next", "q")]);
    expect(codes(loop.spec)).toContain("BEHAVIOR_RECURSIVE_BRANCH");

    const shared = poweredEsp32();
    shared.apply([node("s", "event.start", {}), node("t", "event.timer", { periodMs: 10 }), node("q", "sequence", { steps: 1 }), node("d", "delay", { ms: 50 }), edge("s", "next", "q"), edge("q", "step_1", "d")]);
    expect(codes(shared.spec)).not.toContain("BEHAVIOR_SHARED_BRANCH");
    shared.apply([edge("t", "next", "q")]);
    expect(codes(shared.spec)).toContain("BEHAVIOR_SHARED_BRANCH");
  });

  it("the ROS 2 node waits for e-stop inputs instead of latching on its first tick", () => {
    const b = poweredEsp32();
    b.add("stop_btn", "estop-button-nc");
    b.autowire("stop_btn");
    b.apply([{ type: "targets.update", patch: { ros2Enabled: true } }]);
    const py = fileOf(generateProject(b.spec, catalog).files, "behavior_node.py").content;
    expect(py).toContain('self._waiting_for = [("stop_btn", self.robot.stop_btn)]');
    expect(py.indexOf("not self._started and not self._start_when_safe()")).toBeLessThan(py.indexOf("self.behavior.tick("));
  });
});
