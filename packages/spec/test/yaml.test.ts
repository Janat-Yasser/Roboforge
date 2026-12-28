import { expect, it } from "vitest";
import { ComponentDefinition, createEmptySpec, parseSpecYaml, specToYaml } from "@roboforge/spec";

const head = "schemaVersion: 1\nrobot: { name: bot, displayName: Bot }\n";

it("fills nested defaults for sections that are missing, empty or partial", () => {
  const firmware = { enabled: true };
  const parse = (yaml: string) => {
    const r = parseSpecYaml(yaml);
    if (!r.ok) throw new Error(JSON.stringify(r.errors));
    return r.spec;
  };
  expect(parse(head)).toEqual(createEmptySpec("bot", "Bot"));
  expect(parse(`${head}targets: {}\nbehavior: {}\n`)).toEqual(createEmptySpec("bot", "Bot"));
  expect(parse(`${head}targets: { ros2: { enabled: true } }\n`).targets).toEqual({ firmware, ros2: { enabled: true, distro: "jazzy" } });
  const spec = parse(head);
  expect(parse(specToYaml(spec))).toEqual(spec);
});

it("gives every spec its own default objects", () => {
  createEmptySpec("a", "A").targets.ros2.enabled = true;
  createEmptySpec("a", "A").components.push({} as never);
  expect(createEmptySpec("a", "A")).toMatchObject({ targets: { ros2: { enabled: false } }, components: [] });
});

it("reports errors as a dotted path and a message", () => {
  const r = parseSpecYaml(`${head}components: [{ id: a, name: Bad Name, ref: { catalogId: x } }]\n`);
  expect(r).toEqual({
    ok: false,
    errors: [
      { path: "components.0.name", message: "must be a lower_snake_case identifier" },
      { path: "components.0.ref.version", message: expect.any(String) },
    ],
  });
});

it("fills nested component definition defaults", () => {
  const d = ComponentDefinition.parse({
    id: "x", version: "1.0.0", name: "X", manufacturer: "M", category: "controller", description: "", pins: [{ name: "GND", type: "ground" }],
    controller: { platform: "esp32", logicLevelV: 3.3 },
  });
  expect(d.electrical).toEqual({ typicalCurrentMa: 0 });
  expect(d.controller).toMatchObject({ defaultBuses: {}, peripherals: { i2c: [], uart: [], can: [], spi: [] } });
});
