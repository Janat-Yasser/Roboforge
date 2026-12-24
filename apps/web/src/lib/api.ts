// Copyright (c) 2026 Janat Yasser. All rights reserved.
/** Typed fetch helper for the RoboForge API. Throws ApiClientError with the server's error code. */
export class ApiClientError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
  }
}

export async function api<T>(path: string, init: RequestInit & { json?: unknown } = {}): Promise<T> {
  const { json, ...rest } = init;
  const res = await fetch(path, {
    ...rest,
    headers: { ...(json !== undefined ? { "content-type": "application/json" } : {}), ...rest.headers },
    body: json !== undefined ? JSON.stringify(json) : rest.body,
    credentials: "same-origin",
  });
  if (res.status === 401 && typeof window !== "undefined" && !path.startsWith("/api/auth")) {
    window.location.href = `/login?next=${encodeURIComponent(window.location.pathname)}`;
  }
  const text = await res.text();
  let data: { error?: { code?: string; message?: string; details?: unknown } } = {};
  try {
    if (text) data = JSON.parse(text);
  } catch {
    // A proxy or crash page instead of JSON; the status code below still tells what happened.
    if (res.ok) throw new ApiClientError(res.status, "INVALID_RESPONSE", "The server sent an unreadable answer.");
  }
  if (!res.ok) {
    const e = data?.error ?? {};
    throw new ApiClientError(res.status, e.code ?? "HTTP_ERROR", e.message ?? `Request failed (${res.status})`, e.details);
  }
  return data as T;
}
