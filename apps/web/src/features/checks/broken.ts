// Copyright (c) 2026 Janat Yasser. All rights reserved.
import { analyzeProject } from "@roboforge/codegen";
import { applyCommands, type Command, type Diagnostic, type RobotSpec } from "@roboforge/spec";
import { builtinCatalog, demoSpec } from "@/lib/demo";

export interface Mistake {
  title: string;
  /** What would happen on a real bench. */
  consequence: string;
  /** Diagnostic the mistake must cause. */
  code: string;
  breakIt(spec: RobotSpec): Command[];
}

const id = (spec: RobotSpec, name: string) => spec.components.find((c) => c.name === name)!.id;
/** Removes every wire on one pin. */
const unplug = (spec: RobotSpec, name: string, pin: string): Command[] =>
  spec.connections
    .filter((w) => [w.from, w.to].some((e) => e.componentId === id(spec, name) && e.pin === pin))
    .map((w) => ({ type: "connection.remove", connectionId: w.id }));
const wire = (wireId: string, from: [string, string], to: [string, string]): Command => ({
  type: "connection.add",
  connection: { id: wireId, from: { componentId: from[0], pin: from[1] }, to: { componentId: to[0], pin: to[1] } },
});

/** Ways to break Scout, the demo robot. Each is applied to the real design and run through the real checks. */
export const MISTAKES: Mistake[] = [
  {
    title: "Sensor on 5 volts",
    consequence: "The sensor pulls its data lines up to its own supply. 5 V then reaches a pin made for 3.3 V, and the controller slowly or suddenly dies.",
    code: "LOGIC_LEVEL_MISMATCH",
    breakIt: (s) => [...unplug(s, "front_tof", "VIN"), wire("w_oops", [id(s, "front_tof"), "VIN"], [id(s, "buck_5v"), "VOUT"])],
  },
  {
    title: "Regulator turned up to 9 volts",
    consequence: "Adjustable regulators arrive set to any voltage. Plugged in without checking, this one burns the controller board.",
    code: "VOLTAGE_TOO_HIGH",
    breakIt: (s) => [{ type: "component.update", componentId: id(s, "buck_5v"), patch: { config: { outputVoltage: 9 } } }],
  },
  {
    title: "Two sensors with one address",
    consequence: "Both answer at once and the readings are garbage. Nothing breaks, which makes it a long evening.",
    code: "I2C_ADDRESS_CONFLICT",
    breakIt: (s) => {
      const def = builtinCatalog().get("mpu6050-gy521")!;
      const mcu = id(s, "mcu");
      return ["imu_a", "imu_b"].flatMap((name): Command[] => [
        { type: "component.add", component: { id: `c_${name}`, name, ref: { catalogId: def.id, version: def.version }, config: {}, layout: { x: 0, y: 0 } } },
        wire(`w_${name}_vcc`, [`c_${name}`, "VCC"], [mcu, "3V3"]),
        wire(`w_${name}_gnd`, [`c_${name}`, "GND"], [mcu, "GND"]),
        wire(`w_${name}_sda`, [`c_${name}`, "SDA"], [mcu, "GPIO21"]),
        wire(`w_${name}_scl`, [`c_${name}`, "SCL"], [mcu, "GPIO22"]),
      ]);
    },
  },
  {
    title: "A motor nobody connected",
    consequence: "The code compiles and runs, and the robot drives in a circle.",
    code: "MOTOR_UNBOUND",
    breakIt: (s) => [...unplug(s, "left_motor", "M+"), ...unplug(s, "left_motor", "M-")],
  },
  {
    title: "No emergency stop",
    consequence: "The robot works until the day it heads for the stairs, and there is no button to press.",
    code: "NO_ESTOP",
    breakIt: (s) => [{ type: "component.remove", componentId: id(s, "estop") }],
  },
];

/** What the checks say about a mistake. */
export function diagnose(m: Mistake): Diagnostic | undefined {
  const spec = demoSpec();
  const broken = applyCommands(spec, m.breakIt(spec), { catalog: builtinCatalog() });
  return analyzeProject(broken, builtinCatalog()).report.diagnostics.find((d) => d.code === m.code);
}
