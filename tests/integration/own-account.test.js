import { createHmac } from "node:crypto";
import sharp from "sharp";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createClient, db, emptyDatabase, PASSWORD, signInAs } from "./support";

const outbox = vi.hoisted(() => []);
vi.mock("@/server/integrations/email/delivery", () => ({
  deliver: async (message) => void outbox.push(message),
  canSendEmail: () => true,
  deliveryMode: () => "development",
}));

const load = (path) => import(/* @vite-ignore */ `../../src/app/api/${path}/route.js`);
const route = {
  account: await load("account"),
  addresses: await load("account/addresses"),
  audit: await load("admin/audit-log"),
  codes: await load("account/two-factor/backup-codes"),
  email: await load("account/email"),
  invitations: await load("admin/staff/invitations"),
  login: await load("auth/login"),
  member: await load("admin/staff/[id]"),
  memberTwoFactor: await load("admin/staff/[id]/two-factor"),
  photo: await load("account/photo"),
  profile: await load("account/profile"),
  secondStep: await load("auth/two-factor"),
  twoFactor: await load("account/two-factor"),
};

const EMAIL = "ada@example.com";
const NEW = "new@example.com";
const tokenIn = (message) => /token=([\w-]+)/.exec(message.text)[1];
const send = (client, module, method, body, rest) => client.call(module[method], { method, body, ...rest });
const logIn = (client, { email = EMAIL, password = PASSWORD } = {}) =>
  send(client, route.login, "POST", { email, password });
const isSignedIn = async (client) => (await client.call(route.profile.GET)).status === 200;

beforeEach(async () => {
  await emptyDatabase();
  outbox.length = 0;
});

describe("changing the email address", () => {
  const ask = (client, email = NEW, password = PASSWORD) =>
    send(client, route.email, "POST", { email, password });
  const confirm = (client, token) => send(client, route.email, "PUT", { token });

  it("changes nothing until the link is used, then tells the old address and ends other sessions", async () => {
    const ada = await signInAs({ email: EMAIL });
    const other = await signInAs({ email: EMAIL });
    expect((await ask(ada)).status).toBe(200);
    expect(outbox[0]).toMatchObject({ kind: "change-email", to: NEW });
    expect((await ada.call(route.profile.GET)).data.email).toBe(EMAIL);

    const token = tokenIn(outbox[0]);
    expect((await confirm(ada, token)).data).toMatchObject({ email: NEW, emailVerified: true });
    expect(outbox[1]).toMatchObject({ kind: "email-changed", to: EMAIL });
    expect(await isSignedIn(ada)).toBe(true);
    expect(await isSignedIn(other)).toBe(false);
    expect((await logIn(createClient(), { email: NEW })).status).toBe(200);
    expect((await logIn(createClient())).status).toBe(401);
    expect((await confirm(ada, token)).status).toBe(400);
  });

  it("needs the password, and a session to use the link", async () => {
    const ada = await signInAs({ email: EMAIL });
    expect((await ask(ada, NEW, "wrong password")).error.details[0].field).toBe("password");
    expect((await ask(createClient())).status).toBe(401);
    await ask(ada);
    const token = tokenIn(outbox[0]);
    expect((await confirm(createClient(), token)).status).toBe(401);
    // A stranger whose address was typed by mistake, with an account of their own.
    const stranger = await signInAs({ email: "bola@example.com" });
    expect((await confirm(stranger, token)).status).toBe(400);
    expect((await confirm(ada, token)).status).toBe(200);
  });

  it("does not reveal that an address has an account, and cannot take it", async () => {
    const ada = await signInAs({ email: EMAIL });
    const free = await ask(ada, NEW);
    await signInAs({ email: "bola@example.com" });
    const taken = await ask(ada, "bola@example.com");
    expect([taken.status, taken.data]).toEqual([free.status, free.data]);
    expect(outbox.at(-1).kind).toBe("already-registered");

    // Someone registers the address between the request and the click.
    await signInAs({ email: NEW });
    expect((await confirm(ada, tokenIn(outbox[0]))).status).toBe(409);
    expect(await db.user.count({ where: { email: EMAIL } })).toBe(1);
  });

  it("keeps only the newest link", async () => {
    const ada = await signInAs({ email: EMAIL });
    await ask(ada, NEW);
    await ask(ada, "newer@example.com");
    expect((await confirm(ada, tokenIn(outbox[0]))).status).toBe(400);
    expect((await confirm(ada, tokenIn(outbox[1]))).data.email).toBe("newer@example.com");
  });
});

describe("deleting an account", () => {
  const remove = (client, password = PASSWORD) => send(client, route.account, "DELETE", { password });

  it("erases everything about the person", async () => {
    const ada = await signInAs({ email: EMAIL });
    await db.address.create({
      data: {
        userId: ada.id,
        recipientName: "Ada",
        phone: "0803",
        street: "1",
        city: "L",
        state: "L",
        country: "NG",
      },
    });
    expect((await remove(ada, "wrong password")).status).toBe(401);
    expect(await db.user.count()).toBe(1);

    expect((await remove(ada)).data).toEqual({ deleted: true });
    for (const table of ["user", "session", "account", "address", "oneTimeToken"]) {
      expect(await db[table].count(), table).toBe(0);
    }
    expect(ada.cookies.size).toBe(0);
    expect(outbox.at(-1)).toMatchObject({ kind: "account-deleted", to: EMAIL });
    expect((await logIn(createClient())).status).toBe(401);
  });

  it("is refused to staff", async () => {
    const owner = await signInAs({ email: EMAIL, role: "OWNER" });
    expect((await remove(owner)).status).toBe(409);
    expect(await db.user.count()).toBe(1);
  });
});

describe("profile photo", () => {
  const picture = (format = "jpeg") =>
    sharp({ create: { width: 900, height: 600, channels: 3, background: "#a33" } })
      .withExif({ IFD0: { Copyright: "SECRET-PLACE" } })
      .toFormat(format)
      .toBuffer();
  const upload = (client, body) =>
    route.photo.PUT(
      new Request("http://test/", {
        method: "PUT",
        headers: { cookie: [...client.cookies].map((pair) => pair.join("=")).join("; ") },
        body,
      }),
      {},
    );
  const read = (client) =>
    route.photo.GET(
      new Request("http://test/", {
        headers: { cookie: [...client.cookies].map((pair) => pair.join("=")).join("; ") },
      }),
      {},
    );

  it("is made small, stripped of hidden details, and shown to its owner only", async () => {
    const ada = await signInAs({ email: EMAIL });
    expect((await upload(ada, await picture())).status).toBe(200);
    const answer = await read(ada);
    expect(answer.headers.get("content-type")).toBe("image/webp");
    const bytes = Buffer.from(await answer.arrayBuffer());
    expect(await sharp(bytes).metadata()).toMatchObject({ width: 320, height: 320, format: "webp" });
    expect(bytes.includes("SECRET-PLACE")).toBe(false);
    expect((await ada.call(route.profile.GET)).data.image).toMatch(/^\/api\/account\/photo\?v=/);

    expect((await read(await signInAs({ email: "bola@example.com" }))).status).toBe(404);
    expect((await read(createClient())).status).toBe(401);

    await send(ada, route.photo, "DELETE");
    expect((await read(ada)).status).toBe(404);
    expect((await ada.call(route.profile.GET)).data.image).toBeNull();
  });

  it("refuses anything that is not a picture, and files that are too big", async () => {
    const ada = await signInAs({ email: EMAIL });
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"><script>1</script></svg>';
    for (const body of ["hello", svg, "", await picture("gif")]) {
      expect((await upload(ada, body)).status).toBe(415);
    }
    expect((await upload(ada, Buffer.alloc(9 * 1024 * 1024))).status).toBe(413);
    expect(await db.profilePhoto.count()).toBe(0);
  });
});

/** What an authenticator app does with the address in the QR code. */
function appCode(uri, at = Date.now()) {
  const secret = new URL(uri).searchParams.get("secret");
  const bits = [...secret].map((c) =>
    "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567".indexOf(c).toString(2).padStart(5, "0"),
  );
  const key = Buffer.from((bits.join("").match(/.{8}/g) ?? []).map((byte) => parseInt(byte, 2)));
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(at / 30_000)));
  const hash = createHmac("sha1", key).update(counter).digest();
  const start = hash[19] & 15;
  return String((hash.readUInt32BE(start) & 0x7fffffff) % 1_000_000).padStart(6, "0");
}
const wrongFor = (uri) => String((Number(appCode(uri)) + 500_000) % 1_000_000).padStart(6, "0");

describe("two-step sign-in", () => {
  async function turnOn(client) {
    const { data } = await send(client, route.twoFactor, "POST", { password: PASSWORD });
    const answer = await send(client, route.twoFactor, "PUT", { code: appCode(data.uri) });
    expect(answer.data).toEqual({ enabled: true });
    return data;
  }
  const code = (client, value) => send(client, route.secondStep, "POST", { code: value });

  it("asks for a code after the password, and gives no session before it", async () => {
    const owner = await signInAs({ email: EMAIL, role: "OWNER" });
    const { uri } = await turnOn(owner);
    expect(await isSignedIn(owner)).toBe(true);
    expect((await owner.call(route.profile.GET)).data.twoFactorEnabled).toBe(true);

    const web = createClient();
    expect((await logIn(web)).data).toEqual({ signedIn: false, needsCode: true });
    expect(await isSignedIn(web)).toBe(false);
    expect((await code(web, wrongFor(uri))).error.details[0].field).toBe("code");
    expect(await isSignedIn(web)).toBe(false);
    expect((await code(web, appCode(uri))).data).toEqual({ signedIn: true });
    expect(await isSignedIn(web)).toBe(true);
  });

  it("stays off until the app has proved itself", async () => {
    const owner = await signInAs({ email: EMAIL, role: "OWNER" });
    const { data } = await send(owner, route.twoFactor, "POST", { password: PASSWORD });
    expect((await send(owner, route.twoFactor, "PUT", { code: wrongFor(data.uri) })).status).toBe(422);
    expect((await logIn(createClient())).data.signedIn).toBe(true);
  });

  it("accepts each backup code once", async () => {
    const { backupCodes } = await turnOn(await signInAs({ email: EMAIL, role: "OWNER" }));
    const enter = async (value) => {
      const web = createClient();
      await logIn(web);
      return (await code(web, value)).status;
    };
    expect(await enter(backupCodes[0])).toBe(200);
    expect(await enter(backupCodes[0])).toBe(422);
    expect(await enter(backupCodes[1])).toBe(200);
  });

  it("ends the attempt after a few wrong codes, and one browser cannot finish another's", async () => {
    const { uri } = await turnOn(await signInAs({ email: EMAIL, role: "OWNER" }));
    const web = createClient();
    await logIn(web);
    let last;
    for (let n = 0; n < 6; n += 1) last = await code(web, wrongFor(uri));
    expect(last.status).toBe(401);
    expect((await code(web, appCode(uri))).status).toBe(401);
    expect((await code(createClient(), appCode(uri))).status).toBe(401);
  });

  it("needs the password to start, renew codes or switch off, and is for staff only", async () => {
    const customer = await signInAs({ email: "bola@example.com" });
    expect((await send(customer, route.twoFactor, "POST", { password: PASSWORD })).status).toBe(403);

    const owner = await signInAs({ email: EMAIL, role: "OWNER" });
    const wrong = { password: "wrong password" };
    expect((await send(owner, route.twoFactor, "POST", wrong)).status).toBe(401);
    const { backupCodes } = await turnOn(owner);
    expect((await send(owner, route.codes, "POST", wrong)).status).toBe(401);
    expect((await send(owner, route.twoFactor, "DELETE", wrong)).status).toBe(401);
    const renewed = await send(owner, route.codes, "POST", { password: PASSWORD });
    expect(renewed.data.backupCodes).not.toContain(backupCodes[0]);
    expect((await send(owner, route.twoFactor, "DELETE", { password: PASSWORD })).status).toBe(200);
    expect(await isSignedIn(owner)).toBe(true);
    expect((await logIn(createClient())).data.signedIn).toBe(true);
  });

  it("stores neither the secret nor the backup codes in readable form", async () => {
    const { uri, backupCodes } = await turnOn(await signInAs({ email: EMAIL, role: "OWNER" }));
    const stored = JSON.stringify(await db.twoFactor.findMany());
    expect(stored).not.toContain(backupCodes[0]);
    expect(stored).not.toContain(new URL(uri).searchParams.get("secret"));
  });

  it("can be reset by a superior only, and goes when someone leaves the team", async () => {
    const owner = await signInAs({ email: EMAIL, role: "OWNER" });
    const admin = await signInAs({
      email: "admin@example.com",
      role: "ADMIN",
      permissions: ["staff.manage"],
    });
    await turnOn(owner);
    await turnOn(admin);
    const reset = (client, id) => send(client, route.memberTwoFactor, "DELETE", undefined, { id });
    expect((await reset(admin, owner.id)).status).toBe(403);
    expect((await reset(admin, admin.id)).status).toBe(403);
    expect((await reset(owner, admin.id)).status).toBe(200);
    const again = createClient();
    expect((await logIn(again, { email: "admin@example.com" })).data.signedIn).toBe(true);

    await turnOn(again);
    await send(owner, route.member, "PATCH", { role: "CUSTOMER" }, { id: admin.id });
    expect((await logIn(createClient(), { email: "admin@example.com" })).data.signedIn).toBe(true);
  });
});

describe("audit log", () => {
  it("records who changed what, for staff managers only", async () => {
    const owner = await signInAs({ email: EMAIL, role: "OWNER" });
    const clerk = await signInAs({ email: "clerk@example.com", role: "STAFF", permissions: ["orders.read"] });
    await send(owner, route.invitations, "POST", { email: "c@example.com", role: "STAFF", permissions: [] });
    await send(owner, route.member, "PATCH", { role: "MANAGER" }, { id: clerk.id });

    const { items, pagination } = (await owner.call(route.audit.GET)).data;
    expect(pagination.total).toBe(2);
    expect(items[0]).toMatchObject({
      action: "staff.changed",
      actorName: "Test Person",
      details: { from: { role: "STAFF" }, to: { role: "MANAGER" } },
    });
    expect(items[1]).toMatchObject({ action: "invitation.sent", targetName: "c@example.com" });

    const again = await signInAs({ email: "clerk@example.com", role: "STAFF" });
    expect((await again.call(route.audit.GET)).status).toBe(403);
    expect((await createClient().call(route.audit.GET)).status).toBe(401);
  });

  it("records nothing when the change is refused", async () => {
    const owner = await signInAs({ email: EMAIL, role: "OWNER" });
    await send(owner, route.member, "PATCH", { role: "ADMIN" }, { id: owner.id });
    expect(await db.auditEntry.count()).toBe(0);
  });
});
