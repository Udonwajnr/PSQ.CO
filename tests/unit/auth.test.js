import { afterEach, describe, expect, it, vi } from "vitest";
import { countries } from "@/lib/countries";
import { safePath } from "@/lib/safe-path";
import { effectivePermissions, PERMISSIONS, requireAuthorityToGrant } from "@/server/auth/permissions";

const settings = {
  NODE_ENV: "production",
  DATABASE_URL: "postgresql://localhost/store",
  AUTH_SECRET: "0123456789abcdef0123456789abcdef",
};
async function withSettings(path, extra = {}) {
  vi.resetModules();
  for (const [name, value] of Object.entries({ ...settings, ...extra })) vi.stubEnv(name, value);
  return import(path);
}
afterEach(() => vi.unstubAllEnvs());

describe("safePath", () => {
  it.each(["/account", "/admin/products?page=2"])("accepts %s", (path) => {
    expect(safePath(path, "/")).toBe(path);
  });
  it.each([
    "https://evil.example",
    "//evil.example",
    "/\\evil.example",
    "/\t/evil.example",
    "javascript:alert(1)",
    "",
    null,
  ])("refuses %j", (path) => expect(safePath(path, "/account")).toBe("/account"));
});

describe("permissions", () => {
  it("gives the owner everything and a customer nothing, whatever is stored", () => {
    expect(effectivePermissions({ role: "OWNER" })).toEqual(PERMISSIONS);
    expect(effectivePermissions({ role: "CUSTOMER", permissions: PERMISSIONS })).toEqual([]);
    expect(effectivePermissions({ role: "NONSENSE", permissions: PERMISSIONS })).toEqual([]);
  });
  it("lets only the owner create an admin", () => {
    const grant = { role: "ADMIN", permissions: ["orders.read"] };
    expect(() => requireAuthorityToGrant({ role: "OWNER", permissions: PERMISSIONS }, grant)).not.toThrow();
    expect(() => requireAuthorityToGrant({ role: "ADMIN", permissions: PERMISSIONS }, grant)).toThrow();
  });
});

describe("email delivery", () => {
  const load = (extra) => withSettings("@/server/integrations/email/delivery", extra);
  it("refuses to pretend in production when no provider is set up", async () => {
    const { deliveryMode } = await load({ SMTP_URL: "" });
    expect(deliveryMode).toThrow(/isn’t set up/);
  });
  it("says which way a message goes", async () => {
    expect((await load({ NODE_ENV: "development", SMTP_URL: "" })).deliveryMode()).toBe("development");
    const smtp = { SMTP_URL: "smtp://localhost:2525", EMAIL_FROM: "a@example.com" };
    expect((await load(smtp)).deliveryMode()).toBe("email");
  });
});

describe("clientAddress", () => {
  const headers = new Headers({ "x-forwarded-for": "6.6.6.6, 203.0.113.7, 10.0.0.1" });
  it("trusts only the entries our own proxies added", async () => {
    const read = async (hops) =>
      (await withSettings("@/server/security/rate-limit", { TRUSTED_PROXY_HOPS: hops })).clientAddress(
        headers,
      );
    expect(await read("")).toBe("10.0.0.1");
    expect(await read("2")).toBe("203.0.113.7");
  });
});

it("names every country", () => {
  expect(countries.every(({ code, name }) => name && name !== code)).toBe(true);
  expect(countries.find(({ code }) => code === "NG").name).toBe("Nigeria");
});
