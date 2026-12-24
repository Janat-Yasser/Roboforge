// Copyright (c) 2026 Janat Yasser. All rights reserved.
import "server-only";
import { NextResponse } from "next/server";
import { ZodError, type z, type ZodTypeAny } from "zod";
import { CommandError } from "@roboforge/spec";

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
  }
}

export const notFound = (what = "Resource") => new ApiError(404, "NOT_FOUND", `${what} not found.`);
export const forbidden = () => new ApiError(403, "FORBIDDEN", "You do not have access to this resource.");
export const unauthorized = () => new ApiError(401, "UNAUTHORIZED", "Sign in required.");

type Ctx<P> = { params: Promise<P> };

/**
 * Route handler wrapper: maps domain errors to a uniform JSON error shape
 * `{ error: { code, message, details? } }` and logs unexpected failures.
 */
export function route<P = Record<string, string>>(handler: (req: Request, ctx: { params: P }) => Promise<Response | unknown>) {
  return async (req: Request, ctx: Ctx<P>): Promise<Response> => {
    try {
      const params = (await ctx?.params) ?? ({} as P);
      const out = await handler(req, { params });
      return out instanceof Response ? out : NextResponse.json(out);
    } catch (e) {
      return errorResponse(e);
    }
  };
}

export function errorResponse(e: unknown): Response {
  if (e instanceof ApiError) {
    return NextResponse.json({ error: { code: e.code, message: e.message, details: e.details } }, { status: e.status });
  }
  if (e instanceof ZodError) {
    return NextResponse.json(
      { error: { code: "INVALID_REQUEST", message: "Request validation failed.", details: e.issues.map((i) => ({ path: i.path.join("."), message: i.message })) } },
      { status: 400 },
    );
  }
  if (e instanceof CommandError) {
    return NextResponse.json({ error: { code: e.code, message: e.message, details: { commandIndex: e.commandIndex } } }, { status: 422 });
  }
  // 22P05 / 22021: text Postgres cannot store, such as a NUL character.
  if (["22P05", "22021"].includes(pgErrorCode(e) ?? "")) {
    return NextResponse.json({ error: { code: "INVALID_REQUEST", message: "The request contains characters that cannot be stored." } }, { status: 400 });
  }
  console.error("[api] unhandled error", e);
  return NextResponse.json({ error: { code: "INTERNAL", message: "Internal server error." } }, { status: 500 });
}

/** SQLSTATE of a database error, looking through the ORM's wrapper. */
export function pgErrorCode(e: unknown): string | undefined {
  for (let x = e; x instanceof Error; x = x.cause) {
    const code = (x as { code?: unknown }).code;
    if (typeof code === "string" && /^[0-9A-Z]{5}$/.test(code)) return code;
  }
  return undefined;
}

export const UNIQUE_VIOLATION = "23505";

/** Decodes the segments of a catch-all path parameter. */
export function filePathParam(segments: string[]): string {
  try {
    return segments.map(decodeURIComponent).join("/");
  } catch {
    throw new ApiError(400, "INVALID_PATH", "Invalid file path.");
  }
}

/** Throws a 429 when a rate limit is exceeded. */
export function enforce(result: { ok: boolean; retryAfterSec: number }, what = "requests"): void {
  if (!result.ok) {
    throw new ApiError(429, "RATE_LIMITED", `Too many ${what}. Try again in ${Math.max(1, Math.ceil(result.retryAfterSec / 60))} min.`, {
      retryAfterSec: result.retryAfterSec,
    });
  }
}

const MAX_BODY_BYTES = 8 * 1024 * 1024;

async function readLimited(req: Request): Promise<string> {
  const reader = req.body?.getReader();
  if (!reader) return "";
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return Buffer.concat(chunks).toString("utf8");
    size += value.byteLength;
    if (size > MAX_BODY_BYTES) {
      await reader.cancel();
      throw new ApiError(413, "BODY_TOO_LARGE", `Request body is larger than ${MAX_BODY_BYTES / 1024 / 1024} MB.`);
    }
    chunks.push(value);
  }
}

export async function body<S extends ZodTypeAny>(req: Request, schema: S): Promise<z.infer<S>> {
  const text = await readLimited(req);
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new ApiError(400, "INVALID_JSON", "Request body must be JSON.");
  }
  return schema.parse(raw);
}
