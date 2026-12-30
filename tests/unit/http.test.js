import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { redirect } from "next/navigation";
import { z } from "zod";
import { conflict } from "@/server/errors/app-error";
import { createRouteHandler } from "@/server/http/route-handler";
import { parseJsonBody } from "@/server/http/validate";

const schema = z.object({ email: z.email() });
const post = (body, type = "application/json") =>
  new Request("http://test/api/x?token=abc", { method: "POST", body, headers: { "content-type": type } });
const echo = createRouteHandler((request) => parseJsonBody(request, schema, { maxBytes: 64 }));

let errorLog;
beforeEach(() => {
  errorLog = vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => vi.restoreAllMocks());

describe("createRouteHandler", () => {
  it("wraps plain data, adds a request id and disables caching", async () => {
    const response = await echo(post('{"email":"a@b.co"}'));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ data: { email: "a@b.co" } });
    expect(response.headers.get("x-request-id")).toBeTruthy();
    expect(response.headers.get("cache-control")).toBe("no-store");
  });

  it("returns expected errors with their own status and code", async () => {
    const response = await createRouteHandler(() => {
      throw conflict("Out of stock.");
    })(post("{}"));
    expect(response.status).toBe(409);
    expect((await response.json()).error).toMatchObject({ code: "CONFLICT", message: "Out of stock." });
  });

  it("hides unexpected errors, and logs them without credentials or query strings", async () => {
    const response = await createRouteHandler(() => {
      throw new Error("connect failed postgresql://admin:hunter2@db/store");
    })(post("{}"));
    expect(response.status).toBe(500);
    expect(await response.text()).not.toContain("connect failed");
    const logged = errorLog.mock.calls.flat().join();
    expect(logged).toContain("connect failed");
    expect(logged).not.toMatch(/hunter2|token=abc/);
  });

  it("lets Next.js handle its own redirect signal", async () => {
    await expect(createRouteHandler(() => redirect("/login"))(post("{}"))).rejects.toThrow("NEXT_REDIRECT");
  });
});

describe("parseJsonBody", () => {
  it.each([
    ["invalid fields", post('{"email":"nope"}'), 422, "VALIDATION_ERROR"],
    ["malformed JSON", post("{"), 400, "BAD_REQUEST"],
    ["an empty body", post(undefined), 400, "BAD_REQUEST"],
    ["another content type", post("email=a", "text/plain"), 415, "UNSUPPORTED_MEDIA_TYPE"],
    ["a body over the limit", post(JSON.stringify({ email: "x".repeat(100) })), 413, "PAYLOAD_TOO_LARGE"],
  ])("rejects %s", async (_name, request, status, code) => {
    const response = await echo(request);
    expect(response.status).toBe(status);
    expect((await response.json()).error.code).toBe(code);
  });
});
