// Copyright (c) 2026 Janat Yasser. All rights reserved.
import type { ComponentDefinition } from "@roboforge/spec";

/** Kinds of parts, in the order they are listed. */
export const CATEGORIES: [string, string][] = [
  ["controller", "Controllers"],
  ["sbc", "Computers"],
  ["sensor", "Sensors"],
  ["switch", "Switches"],
  ["motor_driver", "Motor drivers"],
  ["motor", "Motors"],
  ["servo", "Servos"],
  ["power", "Batteries"],
  ["regulator", "Regulators"],
  ["communication", "Communication"],
];

/** The number an engineer looks for first, per kind of part. */
export function keyFigure(p: ComponentDefinition): string {
  if (p.power?.kind === "battery") return `${p.power.nominalV} V, ${p.power.capacityMah} mAh`;
  if (p.motor) return `${p.motor.ratedVoltage.min}–${p.motor.ratedVoltage.max} V, stalls at ${(p.motor.stallCurrentMa / 1000).toFixed(1)} A`;
  if (p.driverChannels) return `${p.driverChannels.length} × ${(p.driverChannels[0]!.continuousCurrentMa / 1000).toFixed(1)} A`;
  if (p.controller) return `${p.controller.logicLevelV} V logic, ${p.pins.filter((x) => x.type === "gpio").length} I/O pins`;
  const range = p.sensor?.channels[0]?.range;
  if (p.sensor?.kind === "distance" && range) return `${Math.round(range[0] * 100)}–${Math.round(range[1] * 100)} cm`;
  const supply = p.pins.find((x) => x.type === "power_in")?.voltage;
  return supply ? `${supply.min}–${supply.max} V supply` : p.interfaces.join(", ");
}

const hex = (n: number) => `0x${n.toString(16).toUpperCase()}`;
const amps = (ma: number) => (ma >= 1000 ? `${Number((ma / 1000).toFixed(2))} A` : `${ma} mA`);
const span = (r: { min: number; max: number }) => `${r.min}–${r.max} V`;

/** What the library knows about a part, as label and value. Only facts the part has are listed. */
export function partSpecs(p: ComponentDefinition): [string, string][] {
  const supply = p.pins.filter((x) => x.type === "power_in" && x.voltage).map((x) => `${x.name}: ${span(x.voltage!)}`);
  const range = p.sensor?.channels[0]?.range;
  const ch = p.driverChannels?.[0];
  const box = p.geometry?.box;
  const rows: [string, string | number | false | undefined][] = [
    ["Category", p.category.replace("_", " ")],
    ["Interfaces", p.interfaces.join(", ")],
    ["Supply", supply.join(" · ")],
    ["Typical current", p.electrical.typicalCurrentMa > 0 && `${p.electrical.typicalCurrentMa} mA`],
    ["Peak current", p.electrical.peakCurrentMa && amps(p.electrical.peakCurrentMa)],
    ["Logic level", p.electrical.logicLevelV && `${p.electrical.logicLevelV} V`],
    ["I/O pins", p.controller && p.pins.filter((x) => x.type === "gpio").length],
    ["PWM pins", p.controller && p.pins.filter((x) => x.functions?.some((f) => f.fn === "pwm")).length],
    ["Analog inputs", p.controller && p.pins.filter((x) => x.functions?.some((f) => f.fn === "adc")).length],
    ["Channels", p.driverChannels?.length],
    ["Current per channel", ch && `${amps(ch.continuousCurrentMa)}, ${amps(ch.peakCurrentMa)} peak`],
    ["I²C address", p.i2c && `${hex(p.i2c.defaultAddress)} (default)`],
    ["Rated voltage", p.motor && span(p.motor.ratedVoltage)],
    ["Current without load", p.motor && amps(p.motor.noLoadCurrentMa)],
    ["Stall current", (p.motor && amps(p.motor.stallCurrentMa)) || (p.servo?.stallCurrentMa && amps(p.servo.stallCurrentMa))],
    ["Speed without load", p.motor?.noLoadRpm && `${p.motor.noLoadRpm} rpm`],
    ["Travel", p.servo && `${p.servo.angleRangeDeg[1] - p.servo.angleRangeDeg[0]}°`],
    ["Voltage", p.power?.kind === "battery" && `${p.power.nominalV} V nominal, ${p.power.fullV} V full`],
    ["Capacity", p.power?.kind === "battery" && `${p.power.capacityMah} mAh`],
    ["Largest current", p.power?.kind === "battery" && amps(p.power.maxDischargeMa)],
    ["Efficiency", p.power?.kind === "regulator" && `${Math.round(p.power.efficiency * 100)} %`],
    ["Range", range && p.sensor?.channels[0]?.unit === "m" && `${range[0]}–${range[1]} m`],
    ["Measures", p.sensor?.channels.map((c) => `${c.label} (${c.unit})`).join(", ")],
    ["Size", box && `${box.map((m) => Math.round(m * 1000)).join(" × ")} mm`],
    ["Weight", p.geometry?.massKg && `${Number((p.geometry.massKg * 1000).toFixed(1))} g`],
  ];
  return rows.filter((r): r is [string, string | number] => !!r[1]).map(([k, v]) => [k, String(v)]);
}

/** One row per fact that at least one of the parts has; `differs` is true unless all of them agree. */
export function compareParts(parts: ComponentDefinition[]): { label: string; values: (string | undefined)[]; differs: boolean }[] {
  const facts = parts.map((p) => new Map<string, string>([["Maker", p.manufacturer], ...partSpecs(p)]));
  const order = ["Maker", ...ORDER];
  const labels = [...new Set(facts.flatMap((f) => [...f.keys()]))].sort((a, b) => order.indexOf(a) - order.indexOf(b));
  return labels.map((label) => {
    const values = facts.map((f) => f.get(label));
    return { label, values, differs: new Set(values).size > 1 };
  });
}

const MEASURED = new Set(["Typical current", "Peak current", "I/O pins", "PWM pins", "Analog inputs", "Current per channel", "Current without load", "Stall current", "Speed without load", "Capacity", "Largest current", "Range", "Weight"]);

/** Size of a fact as a number, for facts where bigger or smaller means something. Of a range, the far end counts. */
export function magnitude(label: string, value: string | undefined): number | undefined {
  const m = MEASURED.has(label) ? value?.match(/^(?:[\d.]+–)?([\d.]+) ?(\S+?)?(?:,|$)/) : undefined;
  return m ? Number(m[1]) * (m[2] === "A" ? 1000 : 1) : undefined;
}

const ORDER = [
  "Category", "Interfaces", "Supply", "Typical current", "Peak current", "Logic level", "I/O pins", "PWM pins", "Analog inputs", "Channels", "Current per channel",
  "I²C address", "Rated voltage", "Current without load", "Stall current", "Speed without load", "Travel", "Voltage", "Capacity", "Largest current", "Efficiency",
  "Range", "Measures", "Size", "Weight",
];
