import { describe, expect, it } from "vitest";
import { parseServerEnv } from "@/config/env";

const valid = {
  NODE_ENV: "test",
  DATABASE_URL: "postgresql://localhost/store",
  AUTH_SECRET: "0123456789abcdef0123456789abcdef",
};

describe("parseServerEnv", () => {
  it("applies defaults and treats an empty optional number as unset", () => {
    const env = parseServerEnv({ ...valid, DATABASE_POOL_SIZE: "" });
    expect(env.LOG_LEVEL).toBe("info");
    expect(env.DATABASE_POOL_SIZE).toBeUndefined();
  });

  it("names every missing variable", () => {
    expect(() => parseServerEnv({})).toThrow(/DATABASE_URL[\s\S]*AUTH_SECRET/);
  });

  it("never repeats a rejected value, which may be a secret", () => {
    const uri = "mongodb://user:hunter2@host/db";
    let message = "";
    try {
      parseServerEnv({ ...valid, DATABASE_URL: uri });
    } catch (error) {
      message = error.message;
    }
    expect(message).toContain("DATABASE_URL");
    expect(message).not.toContain("hunter2");
  });

  it("refuses a short signing secret, and SMTP without a sender", () => {
    expect(() => parseServerEnv({ ...valid, AUTH_SECRET: "short" })).toThrow(/AUTH_SECRET/);
    expect(() => parseServerEnv({ ...valid, SMTP_URL: "smtps://mail.example.com" })).toThrow(/EMAIL_FROM/);
  });
});
