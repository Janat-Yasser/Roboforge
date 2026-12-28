import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, it } from "vitest";
import { builtinCatalog } from "@roboforge/catalog";
import { FIRMWARE_DRIVERS } from "../src/targets/firmware/drivers";

const seed = (path: string) => readFileSync(fileURLToPath(new URL(`../../../infra/sandbox/pio-seed/${path}`, import.meta.url)), "utf8").replaceAll("\r\n", "\n");
const ini = seed("platformio.ini");
const section = (name: string) => ini.split(`[env:${name}]\n`)[1]?.split("\n[")[0];

// Sandboxed builds have no network: a board or library missing from the image cannot be compiled there.
it("bakes every catalog board and driver library into the cross-compile image", () => {
  const boards = builtinCatalog().all().flatMap((d) => (d.controller?.platformio ? [{ ...d.controller.platformio, mcu: d.controller.platform }] : []));
  expect(boards.length).toBeGreaterThan(0);
  for (const b of boards) {
    const env = section(b.board);
    expect(env, b.board).toContain(`platform = ${b.platform}\nboard = ${b.board}\n`);
    const shared = env!.match(/\$\{env:(\w+)\.lib_deps\}/)?.[1];
    const libs = shared ? section(shared)! : env!;
    for (const driver of Object.values(FIRMWARE_DRIVERS)) for (const lib of driver.libDeps(b.mcu)) expect(libs, `${b.board} needs ${lib}`).toContain(lib);
  }
});

// PlatformIO finds what a library itself needs (Wire, SPI, …) only when the project includes that
// library, so one that is listed but not included breaks the image build.
it("includes every driver library in the project that is built into the image", () => {
  const main = seed("src/main.cpp");
  const headers = Object.values(FIRMWARE_DRIVERS)
    .filter((d) => d.platforms.some((p) => d.libDeps(p).length > 0))
    .flatMap((d) => [...Object.values(d.files).join("\n").matchAll(/#include <([A-Z]\w*\.h)>/g)].map((m) => m[1]!))
    .filter((h) => !["Arduino.h", "Wire.h", "SPI.h"].includes(h)); // these come with the board
  expect(headers).toContain("Adafruit_BNO08x.h");
  for (const h of headers) expect(main).toContain(`#include <${h}>`);
});
