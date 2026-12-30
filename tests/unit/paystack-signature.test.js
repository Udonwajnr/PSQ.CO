import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { verifySignature } from "@/server/integrations/paystack/signature";
import { parseServerEnv } from "@/config/env";

const rawBody = Buffer.from('{"event":"charge.success","é":1}');
const now = 1_800_000_000;
const webhookSecret = "whsec_abc";
const secretKey = "sk_test_abc";
const timed = (t, secret = webhookSecret) =>
  createHmac("sha512", secret).update(`${t}.`).update(rawBody).digest("hex");
const check = (headers, rest) =>
  verifySignature({ rawBody, headers: new Headers(headers), webhookSecret, secretKey, now, ...rest });

describe("Paystack-Signature", () => {
  it("accepts any genuine entry, as while a secret is replaced", () => {
    const old = timed(now, "whsec_old");
    expect(check({ "paystack-signature": `t=${now},v1=whk_1:${old},v1=whk_2:${timed(now)}` })).toBe(true);
    expect(check({ "paystack-signature": `t=${now - 300}, v1=whk_2:${timed(now - 300)}` })).toBe(true);
  });
  it.each([
    ["an old time", `t=${now - 301},v1=k:${timed(now - 301)}`],
    ["a changed time", `t=${now - 1},v1=k:${timed(now)}`],
    ["two times", `t=${now},t=${now},v1=k:${timed(now)}`],
    ["no time", `v1=k:${timed(now)}`],
    ["no key ID", `t=${now},v1=${timed(now)}`],
    ["capitals", `t=${now},v1=k:${timed(now).toUpperCase()}`],
    ["nonsense", "=,=:,"],
  ])("refuses %s", (_name, header) => expect(check({ "paystack-signature": header })).toBe(false));
  it("refuses another body", () => {
    expect(
      check({ "paystack-signature": `t=${now},v1=k:${timed(now)}` }, { rawBody: Buffer.from("{}") }),
    ).toBe(false);
  });
});

describe("X-Paystack-Signature", () => {
  const older = { "x-paystack-signature": createHmac("sha512", secretKey).update(rawBody).digest("hex") };
  it("counts only while there is no webhook secret", () => {
    expect(check(older, { webhookSecret: undefined })).toBe(true);
    expect(check(older)).toBe(false);
    expect(check(older, { webhookSecret: undefined, secretKey: undefined })).toBe(false);
    expect(check({}, { webhookSecret: undefined })).toBe(false);
  });
});

describe("Paystack settings", () => {
  const env = (rest) => () =>
    parseServerEnv({ DATABASE_URL: "postgresql://x", AUTH_SECRET: "x".repeat(32), ...rest });
  it("refuse a live key unless live payments are switched on, without repeating it", () => {
    expect(env({ PAYSTACK_SECRET_KEY: "sk_live_verysecret" })).toThrow(/PAYSTACK_LIVE=yes/);
    expect(env({ PAYSTACK_SECRET_KEY: "sk_live_verysecret" })).not.toThrow(/verysecret/);
    expect(env({ PAYSTACK_SECRET_KEY: "sk_live_x", PAYSTACK_LIVE: "yes" })).not.toThrow();
    expect(env({ PAYSTACK_SECRET_KEY: "sk_test_x", PAYSTACK_PUBLIC_KEY: "pk_live_x" })).toThrow(/both/);
    expect(env({ PAYSTACK_SECRET_KEY: "", PAYSTACK_WEBHOOK_SECRET: "" })).not.toThrow();
  });
});
