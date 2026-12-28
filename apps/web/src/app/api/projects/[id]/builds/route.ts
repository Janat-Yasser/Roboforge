// Copyright (c) 2026 Janat Yasser. All rights reserved.
import { requireUser } from "@/server/auth";
import { enforce, route } from "@/server/http";
import { limiter, LIMITS } from "@/server/rate-limit";
import { enqueueBuild, listBuilds } from "@/server/services/builds";

export const GET = route<{ id: string }>(async (_req, { params }) => ({ builds: await listBuilds(await requireUser(), params.id) }));

export const POST = route<{ id: string }>(async (_req, { params }) => {
  const user = await requireUser();
  enforce(limiter(`build:${user.id}`, LIMITS.build), "builds");
  const build = await enqueueBuild(user, params.id);
  return Response.json({ build }, { status: 202 });
});
