// Copyright (c) 2026 Janat Yasser. All rights reserved.
import "server-only";
import { and, desc, eq, like, or, sql } from "drizzle-orm";
import { applyCommands, createEmptySpec, parseSpecYaml, RobotSpec, toIdentifier } from "@roboforge/spec";
import { createFromTemplate, type TemplateId } from "@roboforge/ir";
import { builds, getDb, LocalObjectStore, memberships, projectFiles, projectRevisions, projects, type ObjectStore } from "@roboforge/db";
import type { SessionUser } from "../auth";
import { ApiError, forbidden, notFound, pgErrorCode, UNIQUE_VIOLATION } from "../http";
import { getCatalog } from "./catalog";

export type ProjectRow = typeof projects.$inferSelect;

/** Loads a project and verifies the user belongs to its organization. */
export async function getProjectForUser(user: SessionUser, projectId: string, write = false): Promise<ProjectRow> {
  const db = getDb();
  const [p] = await db.select().from(projects).where(eq(projects.id, projectId));
  if (!p) throw notFound("Project");
  const [m] = await db.select().from(memberships).where(and(eq(memberships.userId, user.id), eq(memberships.orgId, p.orgId)));
  if (!m) throw notFound("Project"); // don't reveal existence
  if (write && m.role === "viewer") throw forbidden();
  return p;
}

export async function listProjects(user: SessionUser) {
  return getDb()
    .select({ id: projects.id, name: projects.name, description: projects.description, revision: projects.revision, updatedAt: projects.updatedAt, spec: projects.spec })
    .from(projects)
    .innerJoin(memberships, and(eq(memberships.orgId, projects.orgId), eq(memberships.userId, user.id)))
    .orderBy(desc(projects.updatedAt))
    .then((rows) =>
      rows.map(({ spec, ...r }) => ({
        ...r,
        componentCount: spec.components.length,
        robotName: spec.robot.name,
      })),
    );
}

export async function createProject(user: SessionUser, input: { name: string; description?: string; template: TemplateId }) {
  const catalog = await getCatalog();
  const ident = toIdentifier(input.name);
  const spec = createFromTemplate(input.template, catalog, ident, input.name);
  if (input.description) spec.robot.description = input.description;
  return insertProject(user, spec, `Created from template '${input.template}'`);
}

/** Longest project name; the same limit as in the New project form. */
const NAME_MAX = 80;

/** Creates a project from the text of a robot.yaml file. */
export async function importProject(user: SessionUser, yaml: string) {
  const parsed = parseSpecYaml(yaml);
  if (!parsed.ok) {
    const { path, message } = parsed.errors[0]!;
    throw new ApiError(422, "INVALID_SPEC", `This is not a valid robot.yaml: ${path ? `${path}: ` : ""}${message.split("\n")[0]}`, parsed.errors.slice(0, 20));
  }
  // spec.replace also checks what the schema cannot: duplicate ids and wires to pins that do not exist.
  const spec = applyCommands(createEmptySpec("robot", "Robot"), [{ type: "spec.replace", spec: parsed.spec }], { catalog: await getCatalog() });
  spec.robot.displayName = spec.robot.displayName.slice(0, NAME_MAX);
  return insertProject(user, spec, "Imported from robot.yaml");
}

/** Copies a project's design and its files, with the code people wrote in them. History and builds stay behind. */
export async function duplicateProject(user: SessionUser, projectId: string) {
  await getProjectForUser(user, projectId);
  const { source, files } = await getDb().transaction(async (tx) => {
    const [source] = await tx.select().from(projects).where(eq(projects.id, projectId)).for("share");
    if (!source) throw notFound("Project");
    return { source, files: await tx.select().from(projectFiles).where(eq(projectFiles.projectId, projectId)) };
  });
  const spec = RobotSpec.parse(source.spec);
  // Only the display name changes: robot.name is part of file paths and package names in the copied code.
  const suffix = " copy";
  spec.robot.displayName = source.name.slice(0, NAME_MAX - suffix.length) + suffix;
  return insertProject(user, spec, `Copied from '${source.name}', revision ${source.revision}`, files);
}

async function insertProject(user: SessionUser, spec: RobotSpec, message: string, files: (typeof projectFiles.$inferSelect)[] = []) {
  const name = spec.robot.displayName;
  const db = getDb();
  const base = toIdentifier(name).replace(/_/g, "-");
  const insert = () => db.transaction(async (tx) => {
    const rows = await tx
      .select({ slug: projects.slug })
      .from(projects)
      .where(and(eq(projects.orgId, user.orgId), or(eq(projects.slug, base), like(projects.slug, `${base}-%`))));
    const taken = new Set(rows.map((r) => r.slug));
    let slug = base;
    for (let i = 2; taken.has(slug); i++) slug = `${base}-${i}`;
    const [p] = await tx
      .insert(projects)
      .values({ orgId: user.orgId, name, slug, description: spec.robot.description, spec, revision: 1, createdById: user.id })
      .returning();
    await tx.insert(projectRevisions).values({ projectId: p!.id, number: 1, spec, commands: [], message, authorId: user.id });
    for (let i = 0; i < files.length; i += 100) {
      await tx.insert(projectFiles).values(files.slice(i, i + 100).map(({ path, content, ownership, generator }) => ({ projectId: p!.id, path, content, ownership, generator })));
    }
    return p!;
  });
  for (let attempt = 1; ; attempt++) {
    try {
      return await insert();
    } catch (e) {
      // Another request took the same slug between the lookup and the insert.
      if (attempt >= 5 || pgErrorCode(e) !== UNIQUE_VIOLATION) throw e;
    }
  }
}

/**
 * Applies a command batch atomically with optimistic concurrency: the batch must be based on the
 * current revision. The project row is locked for the duration of the transaction.
 */
export async function applyProjectCommands(user: SessionUser, projectId: string, baseRevision: number, commands: unknown[], message?: string) {
  await getProjectForUser(user, projectId, true);
  const catalog = await getCatalog();
  return getDb().transaction(async (tx) => {
    const locked = await tx.execute(sql`select revision, spec from projects where id = ${projectId} for update`);
    const row = locked.rows[0] as { revision: number; spec: RobotSpec } | undefined;
    if (!row) throw notFound("Project");
    if (row.revision !== baseRevision) {
      throw new ApiError(409, "REVISION_CONFLICT", `The project changed (now at revision ${row.revision}). Reload and retry.`, { currentRevision: row.revision });
    }
    const spec = applyCommands(RobotSpec.parse(row.spec), commands, { catalog });
    const revision = row.revision + 1;
    await tx.update(projects).set({ spec, revision, updatedAt: new Date(), name: spec.robot.displayName, description: spec.robot.description }).where(eq(projects.id, projectId));
    await tx.insert(projectRevisions).values({ projectId, number: revision, spec, commands, message: message ?? summarize(commands), authorId: user.id });
    return { revision, spec };
  });
}

function summarize(commands: unknown[]): string {
  const types = commands.map((c) => (c as { type?: string }).type ?? "?");
  const uniq = [...new Set(types)];
  return uniq.length === 1 ? `${types.length}× ${uniq[0]}` : uniq.slice(0, 4).join(", ") + (uniq.length > 4 ? ", …" : "");
}

export async function listRevisions(user: SessionUser, projectId: string) {
  await getProjectForUser(user, projectId);
  return getDb()
    .select({ number: projectRevisions.number, message: projectRevisions.message, createdAt: projectRevisions.createdAt, authorId: projectRevisions.authorId })
    .from(projectRevisions)
    .where(eq(projectRevisions.projectId, projectId))
    .orderBy(desc(projectRevisions.number))
    .limit(200);
}

export async function restoreRevision(user: SessionUser, projectId: string, number: number) {
  const p = await getProjectForUser(user, projectId, true);
  const [rev] = await getDb()
    .select()
    .from(projectRevisions)
    .where(and(eq(projectRevisions.projectId, projectId), eq(projectRevisions.number, number)));
  if (!rev) throw notFound("Revision");
  return applyProjectCommands(user, projectId, p.revision, [{ type: "spec.replace", spec: rev.spec }], `Restored revision ${number}`);
}

/** Deletes a project with everything it owns, including its build artifacts in the object store. */
export async function deleteProject(user: SessionUser, projectId: string, store: ObjectStore = new LocalObjectStore()) {
  await getProjectForUser(user, projectId, true);
  // Rows first: if this fails, no artifact is lost. A build still running cleans up after itself (see the worker).
  const removed = await getDb().transaction(async (tx) => {
    const rows = await tx.delete(builds).where(eq(builds.projectId, projectId)).returning({ key: builds.artifactKey });
    await tx.delete(projects).where(eq(projects.id, projectId));
    return rows;
  });
  for (const { key } of removed) {
    if (!key) continue;
    // The project is already gone, so a storage problem must not be reported as a failed deletion.
    await store.delete(key).catch((e) => console.error(`[projects] could not delete artifact ${key}:`, e));
  }
}
