import { describe, expect, it } from "vitest";
import { builtinCatalog } from "@roboforge/catalog";
import { CHALLENGES, TEMPLATE_IDS } from "@roboforge/ir";
import { diagnose, MISTAKES } from "../src/features/checks/broken";
import { divider, driverFit, fmtOhms, ledResistor, runtimeHours, standardResistors, wheelSpeed } from "../src/features/calculators/calc";
import { parseRecords } from "../src/features/challenges/challenge-records";
import { compareParts, magnitude, partSpecs } from "../src/features/parts/part-facts";
import { ROBOTS } from "../src/features/robots/robots";
import { traceOf } from "../src/features/robots/traces";

const part = (id: string) => builtinCatalog().get(id)!;

describe("calculators", () => {
  it("battery and wheel", () => {
    expect(runtimeHours(2200, 440, 0.8)).toBeCloseTo(4);
    expect(runtimeHours(2200, 0, 0.8)).toBeUndefined();
    expect(wheelSpeed(60, 1000 / Math.PI)).toBeCloseTo(1);
  });

  it("standard resistor values, also at the edges of a decade", () => {
    expect(standardResistors(4700)).toEqual({ below: 4700, above: 4700 });
    expect(standardResistors(970)).toEqual({ below: 910, above: 1000 });
    expect(standardResistors(1050)).toEqual({ below: 1000, above: 1100 });
    expect(standardResistors(-1)).toBeUndefined();
  });

  it("a divider never exceeds the target and an LED never gets more current than asked", () => {
    for (let vin = 4; vin <= 24; vin += 0.7) for (const r1 of [1000, 2200, 10_000]) expect(divider(vin, 3.3, r1)!.vout).toBeLessThanOrEqual(3.3 + 1e-6);
    for (let v = 3; v <= 24; v += 0.7) expect(ledResistor(v, 2, 15)!.currentMa).toBeLessThanOrEqual(15 + 1e-6);
    expect(divider(3, 3.3, 1000)).toBeUndefined();
    expect(ledResistor(2, 3, 15)).toBeUndefined();
  });

  it("driver fit and formatting", () => {
    expect([driverFit(1000, 1200, 3200), driverFit(1800, 1200, 3200), driverFit(5000, 1200, 3200)]).toEqual(["ok", "stall-limited", "too-weak"]);
    expect([fmtOhms(330), fmtOhms(4700), fmtOhms(1e6)]).toEqual(["330 Ω", "4.7 kΩ", "1 MΩ"]);
  });
});

describe("part comparison", () => {
  it("lists every fact of every part, in a fixed order, and marks the differences", () => {
    const rows = compareParts([part("hc-sr04"), part("us-100")]);
    const by = Object.fromEntries(rows.map((r) => [r.label, r]));
    expect(by.Category!.differs).toBe(false);
    expect(by.Range!.values).toEqual(["0.02–4 m", "0.02–4.5 m"]);
    expect(by["Logic level"]!.values).toEqual(["5 V", undefined]);
    expect(rows[0]!.label).toBe("Maker");
  });

  it("knows the place of every label it can produce", () => {
    const labels = new Set(builtinCatalog().all().flatMap((p) => partSpecs(p).map(([k]) => k)));
    const shown = compareParts(builtinCatalog().all()).map((r) => r.label);
    expect(shown[0]).toBe("Maker"); // an unknown label would sort before it
    expect(new Set(shown)).toEqual(new Set(["Maker", ...labels]));
  });
});

it.each(MISTAKES)("the checks catch: $title", (m) => {
  expect(diagnose(m)?.message).toBeTruthy();
});

it("there is an example page for every robot template", () => {
  expect(ROBOTS.map((r) => r.slug)).toEqual(TEMPLATE_IDS.filter((t) => t !== "blank"));
});

it("the comparison bars read units and ranges, and ignore facts without a size", () => {
  expect([magnitude("Stall current", "1.8 A"), magnitude("Peak current", "40 mA"), magnitude("Current per channel", "1.2 A, 3.2 A peak"), magnitude("Range", "0.03–2 m")]).toEqual([1800, 40, 1200, 2]);
  expect(magnitude("Supply", "VCC: 3–5 V")).toBeUndefined();
  expect(magnitude("Weight", undefined)).toBeUndefined();
});

it("every example robot leaves a path in the room, and Bumble bumps", () => {
  for (const r of ROBOTS) expect(traceOf(r.slug).path.split("L").length, r.name).toBeGreaterThan(50);
  expect(traceOf("bumper-bot").bumps.length).toBeGreaterThan(0);
});

it("saved challenge results that are damaged are left out", () => {
  const good = { score: { value: 12.5, unit: "s" }, robot: "Scout" };
  expect(parseRecords(JSON.stringify({ corridor: good, vacuum: { score: 3 }, dark: null }))).toEqual({ corridor: good });
  expect([parseRecords("{oops"), parseRecords("null"), parseRecords(null)]).toEqual([{}, {}, {}]);
});

it("the challenges page says the right number", () => expect(CHALLENGES).toHaveLength(7));
