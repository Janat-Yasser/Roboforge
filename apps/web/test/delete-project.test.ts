import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { builds, type Database, LocalObjectStore, memberships, organizations, projects, schema, users } from "@roboforge/db";
import { createEmptySpec } from "@roboforge/spec";
import { finishBuild } from "../../worker/src/finish";
import { deleteProject } from "../src/server/services/projects";

vi.mock("server-only", () => ({}));

const root = mkdtempSync(join(tmpdir(), "rf-store-"));
const store = new LocalObjectStore(root);
const pg = new PGlite();
const db = drizzle(pg, { schema }) as unknown as Database;
const user = { id: "u1", orgId: "o1" } as Parameters<typeof deleteProject>[0];
const zip = new Uint8Array([1, 2, 3]);
const file = (id: string) => join(root, "builds", `${id}.zip`);

beforeAll(async () => {
  (globalThis as { __roboforgeDb?: Database }).__roboforgeDb = db; // what getDb() returns
  await migrate(db as never, { migrationsFolder: fileURLToPath(new URL("../../../packages/db/migrations", import.meta.url)) });
  await db.insert(users).values({ id: "u1", email: "a@example.com", name: "A", passwordHash: "x" });
  await db.insert(organizations).values({ id: "o1", name: "O", slug: "o" });
  await db.insert(memberships).values({ userId: "u1", orgId: "o1", role: "owner" });
}, 60_000);
afterAll(async () => {
  delete (globalThis as { __roboforgeDb?: Database }).__roboforgeDb;
  await pg.close();
  rmSync(root, { recursive: true, force: true });
});

async function project(id: string, buildIds: string[]) {
  await db.insert(projects).values({ id, orgId: "o1", name: id, slug: id, description: "", spec: createEmptySpec(id, id), revision: 1, createdById: "u1" });
  if (buildIds.length) await db.insert(builds).values(buildIds.map((b) => ({ id: b, projectId: id, revision: 1, requestedById: "u1" })));
}

it("deletes the project's artifacts and nobody else's, even if one is already missing", async () => {
  await project("p1", ["b1", "b2", "b3"]);
  await project("p2", ["other"]);
  for (const b of ["b1", "b2", "other"]) await finishBuild(db, store, b, { ok: true, artifact: zip });
  rmSync(file("b1"));

  await deleteProject(user, "p1", store);

  expect(existsSync(file("b2"))).toBe(false);
  expect(existsSync(file("other"))).toBe(true);
  expect((await db.select({ id: projects.id }).from(projects)).map((p) => p.id)).toEqual(["p2"]);
  expect((await db.select({ id: builds.id }).from(builds)).map((b) => b.id)).toEqual(["other"]);
});

it("still deletes the project when the object store fails", async () => {
  await project("p3", ["b4"]);
  await finishBuild(db, store, "b4", { ok: true, artifact: zip });
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  await deleteProject(user, "p3", { put: vi.fn(), get: vi.fn(), delete: async () => { throw new Error("storage offline"); } });
  expect(log).toHaveBeenCalledOnce();
  log.mockRestore();
  expect((await db.select({ id: projects.id }).from(projects)).map((p) => p.id)).not.toContain("p3");
});

it("leaves no artifact behind when the project is deleted during a build", async () => {
  await project("p4", ["b5"]);
  await deleteProject(user, "p4", store);
  await finishBuild(db, store, "b5", { ok: true, artifact: zip });
  expect(existsSync(file("b5"))).toBe(false);
});
