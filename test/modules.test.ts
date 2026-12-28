// Copyright (c) 2026 Janat Yasser. All rights reserved.
// Keeps the modules apart: who may import whom, and that each one says what it is for.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { basename, dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const root = fileURLToPath(new URL("..", import.meta.url));
const slash = (p: string) => p.replaceAll("\\", "/");
const folders = (dir: string) => readdirSync(join(root, dir), { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => `${dir}/${d.name}`);
const modules = [...folders("packages"), ...folders("apps")].filter((m) => existsSync(join(root, m, "package.json")));

/** Every import below a folder: the file it is in and what it asks for. Relative ones become paths from the root. */
function imports(dir: string): { file: string; to: string }[] {
  if (!existsSync(join(root, dir))) return [];
  return readdirSync(join(root, dir), { recursive: true, encoding: "utf8" }).filter((f) => /\.tsx?$/.test(f)).flatMap((f) => {
    const file = `${dir}/${slash(f)}`;
    const source = readFileSync(join(root, file), "utf8");
    return [...source.matchAll(/(?:\bfrom|\bimport)\s*\(?\s*"([^"]+)"/g)].map((m) => m[1]!).map((to) => ({
      file,
      to: to.startsWith(".") ? slash(relative(root, resolve(root, dirname(file), to))) : to.replace(/^@\//, "apps/web/src/"),
    }));
  });
}

/** The first circle found, such as ["a", "b", "a"], or null. */
function circle(edges: Map<string, Set<string>>): string[] | null {
  const done = new Set<string>();
  const walk = (at: string, path: string[]): string[] | null => {
    if (path.includes(at)) return [...path.slice(path.indexOf(at)), at];
    if (done.has(at)) return null;
    for (const next of edges.get(at) ?? []) {
      const found = walk(next, [...path, at]);
      if (found) return found;
    }
    done.add(at);
    return null;
  };
  for (const start of edges.keys()) {
    const found = walk(start, []);
    if (found) return found;
  }
  return null;
}

describe("packages and apps", () => {
  const uses = (m: string) => new Set(imports(`${m}/src`).flatMap(({ to }) => /^@roboforge\/([a-z-]+)/.exec(to)?.[1] ?? []));

  it.each(modules)("%s has a README and is on the map in CONTRIBUTING.md", (m) => {
    expect(existsSync(join(root, m, "README.md"))).toBe(true);
    expect(readFileSync(join(root, "CONTRIBUTING.md"), "utf8")).toContain(`(${m}/README.md)`);
  });

  it.each(modules)("%s only uses modules it lists, through their front door", (m) => {
    const listed = Object.keys(JSON.parse(readFileSync(join(root, m, "package.json"), "utf8")).dependencies ?? {});
    expect([...uses(m)].map((u) => `@roboforge/${u}`).filter((u) => !listed.includes(u))).toEqual([]);
    expect(imports(`${m}/src`).filter(({ to }) => /^(packages|apps)\//.test(to) && !to.startsWith(`${m}/`))).toEqual([]);
  });

  it("never go in a circle", () => {
    expect(circle(new Map(modules.map((m) => [basename(m), uses(m)])))).toBeNull();
  });
});

describe("web features", () => {
  const src = "apps/web/src";
  const feature = (p: string) => /^apps\/web\/src\/features\/([^/]+)/.exec(p)?.[1];

  it("shared code does not depend on a feature", () => {
    expect(["components", "lib", "server"].flatMap((d) => imports(`${src}/${d}`)).filter(({ to }) => feature(to))).toEqual([]);
  });

  it("never go in a circle", () => {
    const edges = new Map(folders(`${src}/features`).map((f) => [basename(f), new Set<string>()]));
    for (const { file, to } of imports(`${src}/features`)) {
      const [from, target] = [feature(file)!, feature(to)];
      if (target && target !== from) edges.get(from)!.add(target);
    }
    expect([...edges.values()].some((e) => e.size)).toBe(true);
    expect(circle(edges)).toBeNull();
  });

  it("are all listed in the web README", () => {
    const readme = readFileSync(join(root, "apps/web/README.md"), "utf8");
    expect(folders(`${src}/features`).map((f) => basename(f)).filter((f) => !readme.includes(`| \`${f}\` |`))).toEqual([]);
  });
});
