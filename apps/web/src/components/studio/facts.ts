// Copyright (c) 2026 Janat Yasser. All rights reserved.
import type { RobotIR, ResolvedComponent } from "@roboforge/ir";

export type SystemId = "power" | "sense" | "think" | "move";

export const SYSTEMS: { id: SystemId; label: string }[] = [
  { id: "power", label: "Power" },
  { id: "sense", label: "Sense" },
  { id: "think", label: "Think" },
  { id: "move", label: "Move" },
];

function systemOf({ def }: ResolvedComponent): SystemId {
  if (def.power) return "power";
  if (def.sensor) return "sense";
  if (def.motor || def.servo || def.category === "motor_driver") return "move";
  return "think";
}

export const systemPartIds = (ir: RobotIR, system: SystemId): string[] =>
  ir.hardware.components.filter((c) => systemOf(c) === system).map((c) => c.instance.id);

const hex = (n: number) => `0x${n.toString(16).toUpperCase()}`;

/** One line per part: what it is and how this design uses it. */
export function systemFacts(ir: RobotIR, system: SystemId): [string, string][] {
  const hw = ir.hardware;
  return hw.components
    .filter((c) => systemOf(c) === system)
    .map((c): [string, string] => {
      const { def, instance } = c;
      const id = instance.id;
      if (def.power?.kind === "battery") return [def.name, `${def.power.nominalV} V, ${def.power.fullV} V when full`];
      if (def.power) {
        const net = hw.power.find((p) => p.sources.some((s) => s.componentId === id));
        return [def.name, net?.voltage ? `${net.voltage} V out, carrying ${Math.round(net.loadTypicalMa)} mA` : "Output not connected"];
      }
      if (def.sensor) {
        const s = hw.sensors.find((x) => x.sensorId === id);
        const pin = Object.values(s?.pins ?? {}).find(Boolean)?.pin;
        return [def.name, s?.i2c?.address !== undefined ? `${hex(s.i2c.address)} on ${s.i2c.bus}` : pin ? `Reads on ${pin}` : "Not wired"];
      }
      if (def.motor) {
        const m = hw.motors.find((x) => x.motorId === id);
        const driver = m && m.kind !== "unbound" ? hw.byId.get(m.driverId)?.instance.name : undefined;
        return [instance.name, m?.kind === "hbridge" ? `${driver}, channel ${m.channel}` : m?.kind === "can" ? `${driver}, CAN node ${m.nodeId}` : "No driver yet"];
      }
      if (c === hw.controller) return [def.name, `${hw.pinAssignments.length} pins in use, ${ir.behavior.nodes.length} behavior steps`];
      return [def.name, instance.name];
    });
}

/** Current between typical (effort 0) and peak, with every motor stalled (effort 1). */
export const currentAt = (typicalMa: number, peakMa: number, effort: number) => typicalMa + (peakMa - typicalMa) * effort;

/** Current of every consumer, largest first (a regulator's load is counted where it is used). */
export function consumers(ir: RobotIR, effort = 0): { name: string; ma: number }[] {
  const hw = ir.hardware;
  const totals = new Map<string, number>();
  const outputs = (id: string) => hw.power.filter((p) => p.sources.some((s) => s.componentId === id)).reduce((a, p) => a + currentAt(p.loadTypicalMa, p.loadPeakMa, effort), 0);
  for (const net of hw.power) {
    for (const s of net.sinks) {
      const c = hw.byId.get(s.componentId);
      if (!c || c.def.power) continue;
      const ma = currentAt(s.typicalMa, s.peakMa, effort);
      const own = c.def.category === "controller" || c.def.category === "sbc" ? Math.max(0, ma - outputs(s.componentId)) : ma;
      totals.set(c.instance.name, (totals.get(c.instance.name) ?? 0) + own);
    }
  }
  return [...totals].map(([name, ma]) => ({ name, ma })).filter((x) => x.ma > 0).sort((a, b) => b.ma - a.ma);
}

/** Hours the battery lasts, by default at typical load, if there is a battery with a load. */
export function batteryHours(ir: RobotIR, effort = 0): number | undefined {
  for (const c of ir.hardware.components) {
    if (c.def.power?.kind !== "battery") continue;
    const net = ir.hardware.power.find((p) => p.sources.some((s) => s.componentId === c.instance.id));
    if (net && net.loadTypicalMa > 0) return c.def.power.capacityMah / currentAt(net.loadTypicalMa, net.loadPeakMa, effort);
  }
  return undefined;
}
