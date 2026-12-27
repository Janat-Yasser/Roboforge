import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, it } from "vitest";

const luminance = (grey: number) => (grey <= 0.03928 ? grey / 12.92 : ((grey + 0.055) / 1.055) ** 2.4);

it("keeps the photo credit readable over any photo, even pure white", () => {
  const source = readFileSync(fileURLToPath(new URL("../src/components/learn/tutorial-view.tsx", import.meta.url)), "utf8");
  const [, black, white] = source.match(/bg-black\/(\d+)[^"]*text-white\/(\d+)[^"]*">Photo:/)!.map(Number) as [number, number, number];
  const chip = 1 - black / 100;
  const text = white / 100 + (1 - white / 100) * chip;
  expect((luminance(text) + 0.05) / (luminance(chip) + 0.05)).toBeGreaterThanOrEqual(4.5);
});
