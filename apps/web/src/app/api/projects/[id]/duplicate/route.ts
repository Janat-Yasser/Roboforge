// Copyright (c) 2026 Janat Yasser. All rights reserved.
import { requireUser } from "@/server/auth";
import { route } from "@/server/http";
import { duplicateProject } from "@/server/services/projects";

export const POST = route<{ id: string }>(async (_req, { params }) => {
  const p = await duplicateProject(await requireUser(), params.id);
  return Response.json({ project: { id: p.id, name: p.name, revision: p.revision } }, { status: 201 });
});
