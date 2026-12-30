import { beforeEach, describe, expect, it, vi } from "vitest";
import { createClient, db, emptyDatabase, PASSWORD, signInAs } from "./support";

/** What would have been emailed. No test sends anything. */
const outbox = vi.hoisted(() => []);
const mailReady = vi.hoisted(() => ({ value: true }));
vi.mock("@/server/integrations/email/delivery", () => ({
  deliver: async (message) => void outbox.push(message),
  canSendEmail: () => mailReady.value,
  deliveryMode: () => "development",
}));
const deferred = vi.hoisted(() => []);
vi.mock("next/server", () => ({
  after: (work) => void deferred.push(work()),
  connection: async () => {},
}));
vi.mock("next/cache", () => ({ revalidateTag: () => {}, cacheTag: () => {}, cacheLife: () => {} }));

const route = {
  register: await import("@/app/api/auth/register/route"),
  login: await import("@/app/api/auth/login/route"),
  logout: await import("@/app/api/auth/logout/route"),
  verify: await import("@/app/api/auth/verify-email/route"),
  resend: await import("@/app/api/auth/resend-verification/route"),
  forgot: await import("@/app/api/auth/forgot-password/route"),
  reset: await import("@/app/api/auth/reset-password/route"),
  accept: await import("@/app/api/auth/staff-invitation/route"),
  profile: await import("@/app/api/account/profile/route"),
  sessions: await import("@/app/api/account/sessions/route"),
  session: await import("@/app/api/account/sessions/[id]/route"),
  addresses: await import("@/app/api/account/addresses/route"),
  address: await import("@/app/api/account/addresses/[id]/route"),
  staff: await import("@/app/api/admin/staff/route"),
  member: await import("@/app/api/admin/staff/[id]/route"),
  memberSessions: await import("@/app/api/admin/staff/[id]/sessions/route"),
  invitations: await import("@/app/api/admin/staff/invitations/route"),
  invitation: await import("@/app/api/admin/staff/invitations/[id]/route"),
  adminProducts: await import("@/app/api/admin/products/route"),
  products: await import("@/app/api/products/route"),
};

const ADA = { firstName: "Ada", lastName: "Obi", email: "ada@example.com", password: PASSWORD };
let web;

const post = async (client, { POST }, body, rest) => {
  const answer = await client.call(POST, { method: "POST", body, ...rest });
  await Promise.all(deferred.splice(0));
  return answer;
};
const user = (email = ADA.email) => db.user.findUnique({ where: { email } });
const tokenIn = (message) => /token=([\w-]+)/.exec(message.text)[1];
const lastToken = () => tokenIn(outbox.at(-1));
const expireTokens = () => db.oneTimeToken.updateMany({ data: { expiresAt: new Date(Date.now() - 1000) } });
const logIn = (client, { email = ADA.email, password = PASSWORD } = {}) =>
  post(client, route.login, { email, password });

async function registerAda() {
  await post(web, route.register, ADA);
  return lastToken();
}
async function confirmAda() {
  const token = await registerAda();
  await db.session.deleteMany(); // Only the session that confirming starts.
  await post(web, route.verify, { token, password: PASSWORD });
}

beforeEach(async () => {
  await emptyDatabase();
  outbox.length = 0;
  mailReady.value = true;
  web = createClient();
});

describe("registration", () => {
  it("opens a customer, signs in, normalizes the email and hashes the password", async () => {
    const answer = await post(web, route.register, { ...ADA, email: "  Ada@Example.COM " });
    expect(answer).toMatchObject({ status: 200, data: { signedIn: true } });
    expect((await web.call(route.profile.GET)).data).toMatchObject({
      email: ADA.email,
      emailVerified: false,
    });
    expect(await user()).toMatchObject({
      role: "CUSTOMER",
      permissions: [],
      status: "active",
      emailVerified: false,
    });
    const credential = await db.account.findFirst();
    expect(credential.password).toMatch(/^[a-f\d]{32}:[a-f\d]{128}$/);
    expect(JSON.stringify([await user(), credential])).not.toContain(PASSWORD);
    expect(outbox).toMatchObject([{ kind: "verification", to: ADA.email }]);
  });

  it("needs no email service, and lets the person sign in again", async () => {
    mailReady.value = false;
    expect((await post(web, route.register, ADA)).status).toBe(200);
    expect(outbox).toEqual([]);
    const again = createClient();
    expect((await logIn(again)).status).toBe(200);
    expect((await again.call(route.profile.GET)).status).toBe(200);
  });

  it("refuses a taken address, and leaves the account and its password alone", async () => {
    await post(web, route.register, ADA);
    const stranger = createClient();
    const second = await post(stranger, route.register, { ...ADA, password: "another password" });
    expect(second).toMatchObject({ status: 409, setCookies: [] });
    expect(second.error.details.map(({ field }) => field)).toEqual(["email"]);
    expect((await stranger.call(route.profile.GET)).status).toBe(401);
    expect(await db.user.count()).toBe(1);
    expect((await logIn(createClient(), { password: "another password" })).status).toBe(401);
    expect((await logIn(createClient())).status).toBe(200);
  });

  it("creates one account when the same address registers many times at once", async () => {
    const answers = await Promise.all(
      Array.from({ length: 5 }, () => post(createClient(), route.register, ADA)),
    );
    expect(answers.map(({ status }) => status).sort()).toEqual([200, 409, 409, 409, 409]);
    expect(await db.user.count()).toBe(1);
    expect(await db.account.count()).toBe(1);
  });

  it.each([
    ["role", "OWNER"],
    ["permissions", ["staff.manage"]],
    ["emailVerified", true],
    ["status", "active"],
  ])("refuses a request that also sends %s", async (field, value) => {
    expect((await post(web, route.register, { ...ADA, [field]: value })).status).toBe(422);
    expect(await user()).toBeNull();
  });

  it("names each field that needs attention", async () => {
    const { status, error } = await post(web, route.register, {
      firstName: " ",
      lastName: "Obi",
      email: "nope",
      password: "short",
    });
    expect(status).toBe(422);
    expect(error.details.map(({ field }) => field)).toEqual(["firstName", "email", "password"]);
  });
});

describe("email confirmation", () => {
  it("stores only a hash, works once, and signs in", async () => {
    const token = await registerAda();
    const stored = await db.oneTimeToken.findMany();
    expect(stored).toHaveLength(1);
    expect(JSON.stringify(stored)).not.toContain(token);

    expect((await post(web, route.verify, { token, password: PASSWORD })).status).toBe(200);
    expect((await user()).emailVerified).toBe(true);
    expect((await web.call(route.profile.GET)).data).toMatchObject({ email: ADA.email, emailVerified: true });
    expect((await post(createClient(), route.verify, { token, password: PASSWORD })).status).toBe(400);
  });

  it("refuses an expired link", async () => {
    const token = await registerAda();
    await expireTokens();
    expect((await post(web, route.verify, { token, password: PASSWORD })).status).toBe(400);
    expect((await user()).emailVerified).toBe(false);
  });

  it("needs the password, and a wrong one does not use the link up", async () => {
    const token = await registerAda();
    expect((await post(web, route.verify, { token, password: "not the password" })).status).toBe(401);
    expect((await user()).emailVerified).toBe(false);
    expect((await post(web, route.verify, { token, password: PASSWORD })).status).toBe(200);
  });

  it("replaces the earlier link when a new one is requested", async () => {
    const earlier = await registerAda();
    await post(web, route.resend, { email: ADA.email });
    expect((await post(web, route.verify, { token: earlier, password: PASSWORD })).status).toBe(400);
    expect((await post(web, route.verify, { token: lastToken(), password: PASSWORD })).status).toBe(200);
  });

  it("answers the same for an unknown address, and sends nothing", async () => {
    const unknown = await post(web, route.resend, { email: "nobody@example.com" });
    expect(outbox).toHaveLength(0);
    await registerAda();
    const known = await post(web, route.resend, { email: ADA.email });
    expect([unknown.status, unknown.data]).toEqual([known.status, known.data]);
  });
});

describe("signing in and out", () => {
  it("sets a protected cookie and never returns the token or the hash", async () => {
    await confirmAda();
    const answer = await logIn(createClient());
    expect(answer).toMatchObject({ status: 200, data: { signedIn: true } });
    const [cookie] = answer.setCookies;
    expect(cookie).toMatch(/^store\.session_token=/);
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=Lax/i);
    const token = decodeURIComponent(cookie.split(/[=;]/)[1]).split(".")[0];
    expect(answer.text).not.toContain(token);
    expect((await user()).lastLoginAt).toBeInstanceOf(Date);
  });

  it("gives one answer for a wrong password and an unknown address", async () => {
    await confirmAda();
    const wrong = await logIn(createClient(), { password: "wrong password" });
    const unknown = await logIn(createClient(), { email: "nobody@example.com" });
    expect(wrong.status).toBe(401);
    expect([unknown.status, unknown.error.code, unknown.error.message]).toEqual([
      wrong.status,
      wrong.error.code,
      wrong.error.message,
    ]);
    expect([...wrong.setCookies, ...unknown.setCookies]).toEqual([]);
  });

  it("refuses a suspended account, but says so only after the right password", async () => {
    await registerAda();
    await db.session.deleteMany();
    await db.user.updateMany({ data: { status: "suspended" } });
    expect((await logIn(web)).status).toBe(403);
    expect((await logIn(web, { password: "wrong password" })).status).toBe(401);
    expect(await db.session.count()).toBe(0);
  });

  it("ends the session in the database on sign-out, so a copied cookie is useless", async () => {
    await confirmAda();
    const copied = new Map(web.cookies);
    expect((await post(web, route.logout)).status).toBe(200);
    expect(web.cookies.size).toBe(0);
    const thief = createClient();
    for (const [name, value] of copied) thief.cookies.set(name, value);
    expect((await thief.call(route.profile.GET)).status).toBe(401);
  });

  it("limits guesses per account and says when to retry", async () => {
    await confirmAda();
    const statuses = [];
    for (let guess = 0; guess < 10; guess += 1)
      statuses.push((await logIn(web, { password: "wrong one" })).status);
    expect(new Set(statuses)).toEqual(new Set([401]));
    const blocked = await logIn(web);
    expect(blocked.status).toBe(429);
    expect(Number(blocked.headers.get("retry-after"))).toBeGreaterThan(0);
    // A stranger's guesses do not lock the real owner out elsewhere.
    expect((await logIn(createClient({ ip: "203.0.113.9" }))).status).toBe(200);
    const stored = JSON.stringify(await db.rateLimit.findMany());
    expect(stored).not.toMatch(/ada@|203\.0\.113/);
  });

  it("refuses a change that another site started", async () => {
    await confirmAda();
    const from = (headers) =>
      web.call(route.logout.POST, { method: "POST", headers: { host: "test", ...headers } });
    expect((await from({ origin: "https://evil.example" })).status).toBe(403);
    expect((await from({ origin: "null" })).status).toBe(403);
    expect((await from({ "sec-fetch-site": "cross-site" })).status).toBe(403);
    expect((await web.call(route.profile.GET)).status).toBe(200);
    expect((await from({ origin: "http://test", "sec-fetch-site": "same-origin" })).status).toBe(200);
  });
});

describe("sessions", () => {
  it("refuses no cookie, a made-up cookie and an altered one", async () => {
    await confirmAda();
    expect((await createClient().call(route.profile.GET)).status).toBe(401);
    const [[name, value]] = web.cookies;
    for (const forged of ["made-up", value.replace(/^./, (c) => (c === "a" ? "b" : "a"))]) {
      const client = createClient();
      client.cookies.set(name, forged);
      expect((await client.call(route.profile.GET)).status).toBe(401);
    }
  });

  it("stops accepting an expired session", async () => {
    await confirmAda();
    await db.session.updateMany({ data: { expiresAt: new Date(Date.now() - 1000) } });
    expect((await web.call(route.profile.GET)).status).toBe(401);
  });

  it("stops accepting the session of an account that is suspended", async () => {
    await confirmAda();
    await db.user.updateMany({ data: { status: "suspended" } });
    expect((await web.call(route.profile.GET)).status).toBe(401);
  });

  it("lists devices without tokens, ends one, then ends all", async () => {
    await confirmAda();
    const [phone, tablet] = [createClient(), createClient()];
    await logIn(phone);
    await logIn(tablet);
    const list = await web.call(route.sessions.GET);
    expect(list.data.items).toHaveLength(3);
    expect(list.data.items.filter(({ current }) => current)).toHaveLength(1);
    for (const { token } of await db.session.findMany()) {
      expect(list.text).not.toContain(token);
    }
    const mine = (await phone.call(route.sessions.GET)).data.items.find(({ current }) => current);
    await web.call(route.session.DELETE, { method: "DELETE", id: mine.id });
    expect((await phone.call(route.profile.GET)).status).toBe(401);
    expect((await tablet.call(route.profile.GET)).status).toBe(200);
    await web.call(route.sessions.DELETE, { method: "DELETE" });
    expect((await tablet.call(route.profile.GET)).status).toBe(401);
    expect((await web.call(route.profile.GET)).status).toBe(401);
  });

  it("lasts 30 days for a customer and 12 hours for staff", async () => {
    await signInAs({ email: "customer@example.com" });
    await signInAs({ email: "staff@example.com", role: "STAFF" });
    const hours = (await db.session.findMany({ orderBy: { createdAt: "asc" } })).map(
      ({ expiresAt, createdAt }) => Math.round((expiresAt - createdAt) / 3_600_000),
    );
    expect(hours).toEqual([720, 12]);
  });
});

describe("password reset", () => {
  it("changes the password once, ends every session and tells the owner", async () => {
    await confirmAda();
    await post(web, route.forgot, { email: ADA.email });
    const token = lastToken();
    expect(JSON.stringify(await db.oneTimeToken.findMany())).not.toContain(token);
    const change = (password) => post(createClient(), route.reset, { token, password });
    expect((await change("a brand new password")).data).toEqual({ changed: true });
    expect(outbox.at(-1).kind).toBe("password-changed");
    expect((await web.call(route.profile.GET)).status).toBe(401);
    expect((await logIn(createClient())).status).toBe(401);
    expect((await logIn(createClient(), { password: "a brand new password" })).status).toBe(200);
    expect((await user()).passwordChangedAt).toBeInstanceOf(Date);
    expect((await change("yet another password")).status).toBe(400);
  });

  it("lets only one of two simultaneous uses through", async () => {
    await confirmAda();
    await post(web, route.forgot, { email: ADA.email });
    const token = lastToken();
    const answers = await Promise.all(
      ["first new password", "second new password"].map((password) =>
        post(createClient(), route.reset, { token, password }),
      ),
    );
    expect(answers.filter(({ status }) => status === 200)).toHaveLength(1);
  });

  it("refuses an expired link and a link made for something else", async () => {
    const verification = await registerAda();
    const attempt = (token) => post(web, route.reset, { token, password: "a brand new password" });
    expect((await attempt(verification)).status).toBe(400);
    await post(web, route.forgot, { email: ADA.email });
    await expireTokens();
    expect((await attempt(lastToken())).status).toBe(400);
  });

  it("answers the same for an unknown address, and sends nothing", async () => {
    const unknown = await post(web, route.forgot, { email: "nobody@example.com" });
    expect(outbox).toHaveLength(0);
    await confirmAda();
    const known = await post(web, route.forgot, { email: ADA.email });
    expect([unknown.status, unknown.data]).toEqual([known.status, known.data]);
  });

  it("limits how many emails one inbox can be sent", async () => {
    const statuses = [];
    for (let n = 0; n < 6; n += 1) {
      statuses.push(
        (await post(createClient({ ip: `203.0.113.${n}` }), route.forgot, { email: ADA.email })).status,
      );
    }
    expect(statuses).toEqual([202, 202, 202, 202, 202, 429]);
  });
});
