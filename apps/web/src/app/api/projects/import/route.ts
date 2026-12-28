// Copyright (c) 2026 Janat Yasser. All rights reserved.
import { z } from "zod";
import { requireUser } from "@/server/auth";
import { body, route } from "@/server/http";
import { importProject } from "@/server/services/projects";

const Input = z.object({ yaml: z.string().min(1).max(2_000_000) });

export const POST = route(async (req) => {
  const user = await requireUser();
  const p = await importProject(user, (await body(req, Input)).yaml);
  return Response.json({ project: { id: p.id, name: p.name, revision: p.revision } }, { status: 201 });
});
