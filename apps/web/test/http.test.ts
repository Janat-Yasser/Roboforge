import { expect, it, vi } from "vitest";
import { z } from "zod";
import { body, route } from "../src/server/http";

vi.mock("server-only", () => ({}));

it("answers invalid requests with the documented error shape", async () => {
  const handler = route(async (req) => body(req, z.object({ email: z.email(), nested: z.object({ n: z.number() }) })));
  const res = await handler(new Request("http://x", { method: "POST", body: JSON.stringify({ email: "nope", nested: {} }) }), { params: Promise.resolve({}) });
  expect(res.status).toBe(400);
  expect(await res.json()).toEqual({
    error: {
      code: "INVALID_REQUEST",
      message: "Request validation failed.",
      details: [
        { path: "email", message: expect.any(String) },
        { path: "nested.n", message: expect.any(String) },
      ],
    },
  });
});
