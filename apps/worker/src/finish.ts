// Copyright (c) 2026 Janat Yasser. All rights reserved.
import { eq } from "drizzle-orm";
import { builds, type Database, type ObjectStore } from "@roboforge/db";
import type { BuildOutcome } from "./pipeline";

/** Stores the artifact and closes the build. */
export async function finishBuild(db: Database, store: ObjectStore, buildId: string, outcome: BuildOutcome): Promise<void> {
  const artifactKey = outcome.artifact ? `builds/${buildId}.zip` : null;
  if (artifactKey) await store.put(artifactKey, outcome.artifact!);
  const saved = await db
    .update(builds)
    .set({ status: outcome.ok ? "succeeded" : "failed", finishedAt: new Date(), artifactKey, error: outcome.ok ? null : outcome.error ?? null })
    .where(eq(builds.id, buildId))
    .returning({ id: builds.id });
  // The project was deleted while it was being built: nothing refers to this artifact any more.
  if (!saved.length && artifactKey) await store.delete(artifactKey);
}
