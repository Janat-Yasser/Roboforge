// Copyright (c) 2026 Janat Yasser. All rights reserved.
/** The arithmetic behind the calculators page. Each function returns undefined when the input makes no sense. */

const positive = (...xs: number[]) => xs.every((x) => Number.isFinite(x) && x > 0);

/** Hours a battery lasts. `usable` is the share of the capacity you are willing to drain (0–1). */
export function runtimeHours(capacityMah: number, loadMa: number, usable: number): number | undefined {
  return positive(capacityMah, loadMa, usable) && usable <= 1 ? (capacityMah * usable) / loadMa : undefined;
}

/** Ground speed in metres per second of a wheel turning at `rpm`. */
export function wheelSpeed(rpm: number, wheelDiameterMm: number): number | undefined {
  return positive(rpm, wheelDiameterMm) ? (rpm / 60) * Math.PI * (wheelDiameterMm / 1000) : undefined;
}

const E24 = [1, 1.1, 1.2, 1.3, 1.5, 1.6, 1.8, 2, 2.2, 2.4, 2.7, 3, 3.3, 3.6, 3.9, 4.3, 4.7, 5.1, 5.6, 6.2, 6.8, 7.5, 8.2, 9.1];

/** Standard (E24) resistor values around `ohms`: the largest one not above it and the smallest one not below it. */
export function standardResistors(ohms: number): { below: number; above: number } | undefined {
  if (!positive(ohms)) return undefined;
  const decade = 10 ** Math.floor(Math.log10(ohms));
  const all = [decade / 10, decade, decade * 10].flatMap((d) => E24.map((e) => Number((e * d).toPrecision(3))));
  const eps = ohms * 1e-9;
  return { below: Math.max(...all.filter((r) => r <= ohms + eps)), above: Math.min(...all.filter((r) => r >= ohms - eps)) };
}

export interface Divider {
  /** Resistor to ground, rounded down to a standard value so the output never ends up above the target. */
  r2: number;
  vout: number;
  /** Current that flows through the divider all the time. */
  currentMa: number;
}

/** Divider that brings `vin` down to at most `target`, for a given upper resistor. */
export function divider(vin: number, target: number, r1: number): Divider | undefined {
  if (!positive(vin, target, r1) || target >= vin) return undefined;
  const r2 = standardResistors((r1 * target) / (vin - target))!.below;
  return { r2, vout: (vin * r2) / (r1 + r2), currentMa: (vin / (r1 + r2)) * 1000 };
}

export interface LedResistor {
  /** Rounded up to a standard value, so the current never ends up above the target. */
  ohms: number;
  currentMa: number;
  /** Heat in the resistor, in milliwatts. */
  powerMw: number;
}

export function ledResistor(supplyV: number, forwardV: number, targetMa: number): LedResistor | undefined {
  if (!positive(supplyV, forwardV, targetMa) || forwardV >= supplyV) return undefined;
  const drop = supplyV - forwardV;
  const ohms = standardResistors((drop / targetMa) * 1000)!.above;
  const currentMa = (drop / ohms) * 1000;
  return { ohms, currentMa, powerMw: drop * currentMa };
}

export type Fit = "ok" | "stall-limited" | "too-weak";

/** Can a driver channel run a motor? Judged like the design checks: by the current of a stalled motor. */
export function driverFit(stallMa: number, continuousMa: number, peakMa: number): Fit | undefined {
  if (!positive(stallMa, continuousMa, peakMa)) return undefined;
  return stallMa > peakMa ? "too-weak" : stallMa > continuousMa ? "stall-limited" : "ok";
}

/** 1500 → "1.5 kΩ" */
export const fmtOhms = (r: number) => (r >= 1e6 ? `${Number((r / 1e6).toFixed(2))} MΩ` : r >= 1000 ? `${Number((r / 1000).toFixed(2))} kΩ` : `${Number(r.toFixed(2))} Ω`);
