// Copyright (c) 2026 Janat Yasser. All rights reserved.
import { builtinCatalog } from "@roboforge/catalog";
import { createFromTemplate, type TemplateId } from "@roboforge/ir";
import type { RobotSpec } from "@roboforge/spec";

export type ExampleId = Exclude<TemplateId, "blank">;

const NAMES: Record<ExampleId, [ident: string, displayName: string]> = {
  "obstacle-avoider": ["scout", "Scout — obstacle-avoiding rover"],
  "bumper-bot": ["bumble", "Bumble — bumper bot"],
  pathfinder: ["trident", "Trident — three-way pathfinder"],
  "wall-follower": ["wallflower", "Wallflower — wall follower"],
};
const REMEMBER = "roboforge:demo-robot";

/** The example the demo shows: the one asked for, or after a reload the one this tab had open. */
export function chooseExample(asked?: ExampleId): ExampleId {
  try {
    if (asked) sessionStorage.setItem(REMEMBER, asked);
    const saved = asked ?? sessionStorage.getItem(REMEMBER);
    if (saved && Object.hasOwn(NAMES, saved)) return saved as ExampleId;
  } catch {
    // Storage is blocked: a reload goes back to Scout.
  }
  return asked ?? "obstacle-avoider";
}

const cached = new Map<ExampleId, RobotSpec>();

/** An example robot; Scout is the one on the landing page and in the tutorials (no server needed). */
export function demoSpec(example: ExampleId = "obstacle-avoider"): RobotSpec {
  let spec = cached.get(example);
  if (!spec) cached.set(example, (spec = createFromTemplate(example, builtinCatalog(), ...NAMES[example])));
  return spec;
}

export { builtinCatalog };
