import { expect, it } from "vitest";
import { workspaceBase } from "../src/lib/workspace-path";

it("links workspace pages from the URL, so they work before the project has loaded", () => {
  expect(workspaceBase("/projects/6ec02232/overview")).toBe("/projects/6ec02232");
  expect(workspaceBase("/projects/6ec02232")).toBe("/projects/6ec02232");
  expect(workspaceBase("/demo/hardware")).toBe("/demo");
  expect(workspaceBase("/demo")).toBe("/demo");
});
