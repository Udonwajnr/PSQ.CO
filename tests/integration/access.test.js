import { beforeEach, describe, expect, it, vi } from "vitest";
import { createClient, db, emptyDatabase, PASSWORD, signInAs } from "./support";

/** What would have been emailed. No test sends anything. */
const outbox = vi.hoisted(() => []);
vi.mock("@/server/integrations/email/delivery", () => ({
  deliver: async (message) => void outbox.push(message),
  canSendEmail: () => true,
  deliveryMode: () => "development",
}));
const deferred = vi.hoisted(() => []);
vi.mock("next/server", () => ({
  after: (work) => void deferred.push(work()),
  connection: async () => {},
}));
vi.mock("next/cache", () => ({ revalidateTag: () => {}, cacheTag: () => {}, cacheLife: () => {} }));

const { PERMISSIONS } = await import("@/server/auth/permissions");
const identity = await import("@/server/modules/identity");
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
  await post(web, route.verify, { token: await registerAda(), password: PASSWORD });
}

beforeEach(async () => {
  await emptyDatabase();
  outbox.length = 0;
  web = createClient();
});

describe("own account", () => {
  const patch = (client, body) => client.call(route.profile.PATCH, { method: "PATCH", body });

  it("shows and changes the caller's own details only", async () => {
    await confirmAda();
    const changed = await patch(web, { firstName: "Adaeze", phone: "+234 (803) 123-4567" });
    expect(changed.data).toMatchObject({ firstName: "Adaeze", lastName: "Obi", phone: "+2348031234567" });
    expect((await user()).name).toBe("Adaeze Obi");
    expect(Object.keys(changed.data)).not.toEqual(expect.arrayContaining(["role"]));
  });

  it.each([
    ["role", "ADMIN"],
    ["permissions", PERMISSIONS],
    ["status", "active"],
    ["email", "x@example.com"],
  ])("refuses to change %s", async (field, value) => {
    await confirmAda();
    const before = await user();
    expect((await patch(web, { firstName: "Eve", [field]: value })).status).toBe(422);
    expect(await user()).toEqual(before);
  });
});

describe("addresses", () => {
  const HOME = {
    recipientName: "Ada Obi",
    phone: "08031234567",
    street: "12 Marina Road",
    city: "Lagos",
    state: "Lagos",
    country: "NG",
  };
  const add = (client, rest) =>
    client.call(route.addresses.POST, { method: "POST", body: { ...HOME, ...rest } });
  const list = async (client) => (await client.call(route.addresses.GET)).data.items;

  it("keeps exactly one default through adding, switching and deleting", async () => {
    const ada = await signInAs({ email: ADA.email });
    const first = (await add(ada, { label: "Home" })).data;
    expect(first.isDefault).toBe(true);
    const second = (await add(ada, { label: "Work", isDefault: true })).data;
    expect((await list(ada)).map(({ label, isDefault }) => [label, isDefault])).toEqual([
      ["Work", true],
      ["Home", false],
    ]);
    const unset = await ada.call(route.address.PATCH, {
      method: "PATCH",
      id: second.id,
      body: { isDefault: false },
    });
    expect(unset.status).toBe(422);
    await ada.call(route.address.DELETE, { method: "DELETE", id: second.id });
    expect((await list(ada)).map(({ label, isDefault }) => [label, isDefault])).toEqual([["Home", true]]);
  });

  it("never has two defaults when addresses arrive together", async () => {
    const ada = await signInAs({ email: ADA.email });
    await Promise.all(Array.from({ length: 4 }, () => add(ada, { isDefault: true })));
    expect((await list(ada)).filter(({ isDefault }) => isDefault)).toHaveLength(1);
  });

  it("hides another customer's address completely", async () => {
    const ada = await signInAs({ email: ADA.email });
    const eve = await signInAs({ email: "eve@example.com" });
    const { id } = (await add(ada)).data;
    expect((await eve.call(route.address.GET, { id })).status).toBe(404);
    expect((await eve.call(route.address.PATCH, { method: "PATCH", id, body: { city: "Eve" } })).status).toBe(
      404,
    );
    expect((await eve.call(route.address.DELETE, { method: "DELETE", id })).status).toBe(404);
    expect(await list(eve)).toEqual([]);
    expect((await list(ada))[0].city).toBe("Lagos");
    expect((await add(eve, { userId: ada.id })).status).toBe(422);
  });

  it("refuses visitors, a malformed ID and bad input", async () => {
    expect((await add(web)).status).toBe(401);
    const ada = await signInAs({ email: ADA.email });
    expect((await ada.call(route.address.GET, { id: { $ne: null } })).status).toBe(422);
    const { error } = await add(ada, { country: "XX", phone: "call me", street: "" });
    expect(error.details.map(({ field }) => field).sort()).toEqual(["country", "phone", "street"]);
  });

  it("does not let one customer end another's session", async () => {
    const ada = await signInAs({ email: ADA.email });
    const eve = await signInAs({ email: "eve@example.com" });
    const [{ id }] = (await ada.call(route.sessions.GET)).data.items;
    expect((await eve.call(route.session.DELETE, { method: "DELETE", id })).status).toBe(404);
    expect((await ada.call(route.profile.GET)).status).toBe(200);
  });
});

describe("staff access", () => {
  const MANAGE = ["staff.manage", "products.read", "orders.read"];
  const owner = () => signInAs({ email: "owner@example.com", role: "OWNER" });
  const admin = (email = "admin@example.com", permissions = MANAGE) =>
    signInAs({ email, role: "ADMIN", permissions });
  const invite = (client, body) => post(client, route.invitations, body);
  const change = (client, id, body) => client.call(route.member.PATCH, { method: "PATCH", id, body });

  it("answers 401 to visitors and 403 to customers on every staff route", async () => {
    const customer = await signInAs({ email: ADA.email });
    const ID = customer.id;
    const calls = [
      [route.adminProducts.GET],
      [route.products.POST, { method: "POST", body: {} }],
      [route.staff.GET],
      [route.member.PATCH, { method: "PATCH", id: ID, body: { role: "ADMIN" } }],
      [route.memberSessions.DELETE, { method: "DELETE", id: ID }],
      [route.invitations.GET],
      [
        route.invitations.POST,
        { method: "POST", body: { email: "x@example.com", role: "ADMIN", permissions: [] } },
      ],
      [route.invitation.DELETE, { method: "DELETE", id: ID }],
    ];
    for (const [handler, options] of calls) {
      expect((await createClient().call(handler, options)).status).toBe(401);
      expect((await customer.call(handler, options)).status).toBe(403);
    }
    expect((await user()).role).toBe("CUSTOMER");
  });

  it("allows exactly what was granted, and nothing above the role's limit", async () => {
    const reader = await signInAs({ email: "r@example.com", role: "STAFF", permissions: ["products.read"] });
    expect((await reader.call(route.adminProducts.GET)).status).toBe(200);
    expect((await reader.call(route.staff.GET)).status).toBe(403);
    const none = await signInAs({ email: "n@example.com", role: "MANAGER", permissions: [] });
    expect((await none.call(route.adminProducts.GET)).status).toBe(403);
    // A record edited by hand still cannot exceed what its role may hold.
    const forged = await signInAs({ email: "f@example.com", role: "STAFF", permissions: PERMISSIONS });
    expect((await forged.call(route.staff.GET)).status).toBe(403);
  });

  it("invites a new person, who chooses a password and gets that role only", async () => {
    const boss = await owner();
    const grant = { role: "MANAGER", permissions: ["products.read", "orders.read"] };
    const invited = await invite(boss, { email: "New@Example.com", ...grant });
    expect(invited).toMatchObject({ status: 201, data: { email: "new@example.com", ...grant } });
    const token = lastToken();
    expect(invited.text).not.toContain(token);
    const accept = (body) => post(web, route.accept, { token, password: PASSWORD, ...body });
    expect((await accept({ firstName: "New", lastName: "Person", role: "ADMIN" })).status).toBe(422);
    expect((await accept()).status).toBe(422);
    expect((await accept({ firstName: "New", lastName: "Person" })).status).toBe(200);
    expect(await user("new@example.com")).toMatchObject({ ...grant, emailVerified: true });
    expect((await web.call(route.adminProducts.GET)).status).toBe(200);
    // The same account still works as a customer, and the link is spent.
    expect((await web.call(route.addresses.GET)).status).toBe(200);
    expect((await accept({ firstName: "New", lastName: "Person" })).status).toBe(400);
  });

  it("promotes an existing customer only after their own password", async () => {
    await signInAs({ email: ADA.email });
    await invite(await owner(), { email: ADA.email, role: "STAFF", permissions: ["orders.read"] });
    const token = lastToken();
    expect((await post(web, route.accept, { token, password: "a guess at it" })).status).toBe(401);
    expect((await user()).role).toBe("CUSTOMER");
    expect((await post(web, route.accept, { token, password: PASSWORD })).status).toBe(200);
    expect((await user()).role).toBe("STAFF");
    expect(await db.user.count({ where: { email: ADA.email } })).toBe(1);
  });

  it("cancels an invitation when it is revoked, expired or its sender loses authority", async () => {
    const boss = await owner();
    const helper = await admin();
    const accept = (token) =>
      post(web, route.accept, { token, password: PASSWORD, firstName: "New", lastName: "Person" });
    const send = async (client, email) => {
      const { data } = await invite(client, { email, role: "STAFF", permissions: ["orders.read"] });
      return { id: data.id, token: lastToken() };
    };
    const revoked = await send(boss, "a@example.com");
    await boss.call(route.invitation.DELETE, { method: "DELETE", id: revoked.id });
    expect((await accept(revoked.token)).status).toBe(400);
    const expired = await send(boss, "b@example.com");
    await expireTokens();
    expect((await accept(expired.token)).status).toBe(400);
    const orphaned = await send(helper, "c@example.com");
    await change(boss, helper.id, { role: "STAFF", permissions: [] });
    expect((await accept(orphaned.token)).status).toBe(400);
    expect(
      await db.user.count({ where: { email: { in: ["a@example.com", "b@example.com", "c@example.com"] } } }),
    ).toBe(0);
  });

  it("blocks every route to a higher role", async () => {
    const boss = await owner();
    const [helper, peer] = [await admin(), await admin("peer@example.com")];
    const member = await signInAs({ email: "m@example.com", role: "STAFF", permissions: ["orders.read"] });
    const refused = [
      change(helper, helper.id, { permissions: PERMISSIONS }), // oneself
      change(boss, boss.id, { role: "ADMIN" }),
      change(helper, boss.id, { status: "suspended" }), // a superior
      change(helper, peer.id, { status: "suspended" }), // an equal
      change(helper, member.id, { role: "ADMIN" }), // one's own role
      change(helper, member.id, { permissions: ["customers.read"] }), // a permission one lacks
      change(helper, member.id, { role: "MANAGER", permissions: ["staff.manage"] }), // above the limit
      change(member, member.id, { role: "ADMIN" }), // without staff.manage
      invite(helper, { email: "x@example.com", role: "ADMIN", permissions: [] }),
      helper.call(route.memberSessions.DELETE, { method: "DELETE", id: boss.id }),
    ];
    expect((await Promise.all(refused)).map(({ status }) => status)).toEqual(refused.map(() => 403));
    // OWNER is not even a value these routes understand.
    expect((await change(boss, member.id, { role: "OWNER" })).status).toBe(422);
    expect((await invite(boss, { email: "x@example.com", role: "OWNER", permissions: [] })).status).toBe(422);
    expect(await user("m@example.com")).toMatchObject({ role: "STAFF", permissions: ["orders.read"] });
  });

  it("applies a change, a suspension and a removal to open sessions at once", async () => {
    const boss = await owner();
    const grant = { email: "m@example.com", role: "MANAGER", permissions: ["products.read"] };
    const member = await signInAs(grant);
    expect((await change(boss, member.id, { permissions: [] })).data.permissions).toEqual([]);
    expect((await member.call(route.adminProducts.GET)).status).toBe(401);
    const again = await signInAs(grant);
    await change(boss, member.id, { status: "suspended" });
    expect((await again.call(route.profile.GET)).status).toBe(401);
    expect((await logIn(createClient(), { email: member.email })).status).toBe(403);
    await change(boss, member.id, { status: "active" });
    await change(boss, member.id, { role: "CUSTOMER" });
    expect(await user("m@example.com")).toMatchObject({
      role: "CUSTOMER",
      permissions: [],
      status: "active",
    });
    expect((await logIn(createClient(), { email: member.email })).status).toBe(200);
  });

  it("ends a member's sessions on request", async () => {
    const boss = await owner();
    const member = await signInAs({ email: "m@example.com", role: "STAFF" });
    const answer = await boss.call(route.memberSessions.DELETE, { method: "DELETE", id: member.id });
    expect(answer.data).toEqual({ ended: 1 });
    expect((await member.call(route.profile.GET)).status).toBe(401);
  });

  it("does not list customers, hashes or tokens", async () => {
    await signInAs({ email: ADA.email });
    const list = await (await owner()).call(route.staff.GET);
    expect(list.data.items.map(({ email }) => email)).toEqual(["owner@example.com"]);
    expect(list.text).not.toMatch(/password|token/i);
  });
});

describe("the owner", () => {
  const input = { ...ADA, email: "boss@example.com", password: "the owner's password" };

  it("is created once, outside the web, and takes back an account a stranger opened", async () => {
    await post(web, route.register, { ...input, password: "a stranger's password" });
    await identity.createOwner(input);
    expect(await user(input.email)).toMatchObject({ role: "OWNER", emailVerified: true });
    expect((await logIn(web, { email: input.email, password: "a stranger's password" })).status).toBe(401);
    expect((await logIn(web, { email: input.email, password: input.password })).status).toBe(200);
    await expect(identity.createOwner({ ...input, email: "two@example.com" })).rejects.toMatchObject({
      status: 409,
    });
  });

  it("cannot be doubled even by writing to the database twice", async () => {
    await identity.createOwner(input);
    await signInAs({ email: ADA.email });
    await expect(
      db.user.update({ where: { email: ADA.email }, data: { role: "OWNER" } }),
    ).rejects.toMatchObject({ code: "P2002" });
  });
});
