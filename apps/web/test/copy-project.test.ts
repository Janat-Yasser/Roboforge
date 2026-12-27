import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import { builtinCatalog } from "@roboforge/catalog";
import { type Database, componentVersions, components, memberships, organizations, projectFiles, projectRevisions, projects, schema, users } from "@roboforge/db";
import { createFromTemplate } from "@roboforge/ir";
import { specToYaml } from "@roboforge/spec";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { bomCsv } from "../src/features/hardware/bom-csv";
import { createProject, duplicateProject, importProject } from "../src/server/services/projects";

vi.mock("server-only", () => ({}));

const pg = new PGlite();
const db = drizzle(pg, { schema }) as unknown as Database;
const user = { id: "u1", orgId: "o1" } as Parameters<typeof createProject>[0];
const stranger = { id: "u2", orgId: "o2" } as typeof user;

beforeAll(async () => {
  (globalThis as { __roboforgeDb?: Database }).__roboforgeDb = db;
  await migrate(db as never, { migrationsFolder: fileURLToPath(new URL("../../../packages/db/migrations", import.meta.url)) });
  for (const n of ["1", "2"]) {
    await db.insert(users).values({ id: `u${n}`, email: `${n}@example.com`, name: n, passwordHash: "x" });
    await db.insert(organizations).values({ id: `o${n}`, name: n, slug: `o${n}` });
    await db.insert(memberships).values({ userId: `u${n}`, orgId: `o${n}`, role: "owner" });
  }
  for (const d of builtinCatalog().all()) {
    await db.insert(components).values({ id: d.id, name: d.name, manufacturer: d.manufacturer, category: d.category, latestVersion: d.version });
    await db.insert(componentVersions).values({ componentId: d.id, version: d.version, definition: d });
  }
}, 60_000);
afterAll(async () => {
  delete (globalThis as { __roboforgeDb?: Database }).__roboforgeDb;
  await pg.close();
});

const filesOf = (projectId: string) => db.select().from(projectFiles).where(eq(projectFiles.projectId, projectId));

it("a copy has the design and the code, and is independent of the original", async () => {
  const p = await createProject(user, { name: "Rover", description: "Carries things", template: "pathfinder" });
  await db.insert(projectFiles).values({ projectId: p.id, path: "firmware/src/mine.cpp", content: "// by hand", ownership: "user" });

  const copy = await duplicateProject(user, p.id);
  expect(copy).toMatchObject({ name: "Rover copy", slug: "rover-copy", description: "Carries things", revision: 1, generatedRevision: null });
  expect(copy.spec.components).toEqual(p.spec.components);
  expect(copy.spec.robot.name).toBe("rover");
  expect((await filesOf(copy.id)).map((f) => [f.path, f.content, f.ownership])).toEqual([["firmware/src/mine.cpp", "// by hand", "user"]]);
  const [rev] = await db.select().from(projectRevisions).where(eq(projectRevisions.projectId, copy.id));
  expect(rev!.message).toBe("Copied from 'Rover', revision 1");

  await db.delete(projects).where(eq(projects.id, p.id));
  expect(await filesOf(copy.id)).toHaveLength(1);
});

it("copies of copies keep to the name limit, and nobody can copy a stranger's project", async () => {
  const p = await createProject(user, { name: "x".repeat(80), template: "blank" });
  expect((await duplicateProject(user, p.id)).name).toHaveLength(80);
  await expect(duplicateProject(stranger, p.id)).rejects.toMatchObject({ status: 404 });
});

it("an exported robot.yaml comes back as the same robot", async () => {
  const spec = createFromTemplate("bumper-bot", builtinCatalog(), "bumble", "Bumble");
  const p = await importProject(user, specToYaml(spec));
  expect(p.spec).toEqual(spec);
  expect(p.name).toBe("Bumble");
});

it("explains what is wrong with a bad file and creates nothing", async () => {
  const before = (await db.select().from(projects)).length;
  await expect(importProject(user, "just some text")).rejects.toMatchObject({ status: 422, code: "INVALID_SPEC" });
  await expect(importProject(user, "a: [1, 2")).rejects.toMatchObject({ status: 422, code: "INVALID_SPEC" });
  const spec = createFromTemplate("bumper-bot", builtinCatalog(), "bumble", "Bumble");
  spec.connections[0]!.from.pin = "NOT_A_PIN";
  await expect(importProject(user, specToYaml(spec))).rejects.toMatchObject({ code: "PIN_NOT_FOUND" });
  expect((await db.select().from(projects)).length).toBe(before);
});

it("the parts list survives commas, quotes and formula-like names", () => {
  const item = { catalogId: "x", version: "1.0.0", manufacturer: "A, B", category: "motor_driver", quantity: 2, designators: ["a", "b"] };
  const line = bomCsv([{ ...item, name: '=HYPERLINK("x")' }]).split("\r\n")[1];
  expect(line).toBe(`2,"'=HYPERLINK(""x"")","A, B",motor driver,"a, b",`);
});
