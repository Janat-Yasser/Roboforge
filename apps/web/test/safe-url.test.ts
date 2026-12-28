import { describe, expect, it } from "vitest";
import { safeHref, safeNextPath } from "../src/lib/safe-url";

describe("safeNextPath", () => {
  it("keeps paths on this site and rejects everything else", () => {
    expect(safeNextPath("/projects/1/code?x=1#a")).toBe("/projects/1/code?x=1#a");
    for (const bad of [null, "", "https://evil.example", "//evil.example", "/\\evil.example", "/\t/evil.example", "javascript:alert(1)"]) {
      expect(safeNextPath(bad)).toBe("/projects");
    }
  });
});

describe("safeHref", () => {
  it("allows web and relative links only", () => {
    for (const ok of ["https://x.y", "hardware/WIRING.md", "#top", "mailto:a@b.c"]) expect(safeHref(ok)).toBe(ok);
    for (const bad of ["javascript:alert(1)", " JaVaScRiPt:alert(1)", "java\nscript:alert(1)", "data:text/html,x"]) expect(safeHref(bad)).toBeNull();
  });
});
