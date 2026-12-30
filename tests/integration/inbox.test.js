import { beforeEach, describe, expect, it, vi } from "vitest";
import { createClient, db, emptyDatabase, signInAs } from "./support";

const mail = vi.hoisted(() => ({ sent: [] }));
vi.mock("@/server/integrations/email/delivery", () => ({
  canSendEmail: () => true,
  deliver: async (message) => void mail.sent.push(message),
  deliveryMode: () => "development",
}));
const deferred = vi.hoisted(() => []);
vi.mock("next/server", () => ({ after: (work) => void deferred.push(work()), connection: async () => {} }));

const { siteConfig } = await import("@/config/site");
const route = {
  contact: await import("@/app/api/contact/route"),
  newsletter: await import("@/app/api/newsletter/route"),
  inbox: await import("@/app/api/admin/inbox/route"),
  message: await import("@/app/api/admin/inbox/[id]/route"),
  subscriber: await import("@/app/api/admin/subscribers/[id]/route"),
  download: await import("@/app/api/admin/subscribers/export/route"),
};
const LETTER = { name: "Ada Obi", email: "Ada@Example.com", message: "Is the cuff heavy?\n\nThank you." };
let web;
const post = (path, body, client = web) => client.call(route[path].POST, { method: "POST", body });

beforeEach(async () => {
  await emptyDatabase();
  mail.sent = [];
  siteConfig.contact.email = null;
  web = createClient();
});

describe("the contact page", () => {
  it("keeps a message for staff, who mark it as answered", async () => {
    expect((await post("contact", LETTER)).status).toBe(201);
    expect(mail.sent).toEqual([]);
    const staff = await signInAs({ email: "s@example.com", role: "STAFF", permissions: ["customers.read"] });
    const open = await staff.call(route.inbox.GET);
    expect(open.data.items).toMatchObject([{ ...LETTER, email: "ada@example.com", answeredAt: null }]);

    const { id } = open.data.items[0];
    const mark = (answered) => staff.call(route.message.PATCH, { method: "PATCH", id, body: { answered } });
    expect((await mark(true)).status).toBe(200);
    expect((await staff.call(route.inbox.GET)).data.items).toEqual([]);
    const done = await staff.call(route.inbox.GET, { url: "http://test/?show=answered" });
    expect(done.data.items).toMatchObject([{ id, answeredBy: "Test Person" }]);
    await mark(false);
    expect((await staff.call(route.inbox.GET)).data.items).toHaveLength(1);
  });

  it("tells the store by email once it has an address, and answers go to the visitor", async () => {
    siteConfig.contact.email = "hello@example.com";
    await post("contact", { ...LETTER, message: "<b>Hi</b>" });
    await Promise.all(deferred.splice(0));
    expect(mail.sent).toMatchObject([{ to: "hello@example.com", replyTo: "ada@example.com" }]);
    expect(mail.sent[0].html).toContain("&lt;b&gt;Hi&lt;/b&gt;");
    expect(mail.sent[0].subject).not.toContain("Ada");
  });

  it("refuses empty or oversized messages, line breaks in a name, and unknown fields", async () => {
    for (const wrong of [
      { name: " " },
      { email: "ada" },
      { message: "" },
      { message: "a".repeat(4001) },
      { name: "Ada\r\nBcc: all@example.com" },
      { answeredAt: "2026-01-01" },
    ])
      expect((await post("contact", { ...LETTER, ...wrong })).status).toBe(422);
    expect(await db.contactMessage.count()).toBe(0);
  });

  it("quietly drops what a program filled in, and stops a flood", async () => {
    expect((await post("contact", { ...LETTER, website: "http://spam.example" })).status).toBe(201);
    expect(await db.contactMessage.count()).toBe(0);
    for (let sent = 1; sent < 5; sent += 1) expect((await post("contact", LETTER)).status).toBe(201);
    expect((await post("contact", LETTER)).status).toBe(429);
  });
});

describe("the newsletter", () => {
  it("adds an address once, and never says that it was there", async () => {
    const first = await post("newsletter", { email: "ada@example.com" });
    const again = await post("newsletter", { email: " ADA@example.com" });
    expect(again.data).toEqual(first.data);
    expect(again.status).toBe(first.status);
    expect(await db.subscriber.findMany()).toMatchObject([{ email: "ada@example.com" }]);
    expect((await post("newsletter", { email: "nope" })).status).toBe(422);
  });

  it("can be downloaded safely, and an address removed", async () => {
    await post("newsletter", { email: "+cmd@example.com" });
    const boss = await signInAs({ email: "b@example.com", role: "ADMIN", permissions: ["settings.manage"] });
    const file = await route.download.GET(
      new Request("http://test/", {
        headers: { cookie: [...boss.cookies].map((pair) => pair.join("=")).join("; ") },
      }),
      { params: Promise.resolve({}) },
    );
    expect(file.headers.get("content-type")).toContain("text/csv");
    expect(await file.text()).toMatch(/^email,joined\r\n"'\+cmd@example\.com",/);
    const { id } = await db.subscriber.findFirst();
    const remove = () => boss.call(route.subscriber.DELETE, { method: "DELETE", id });
    expect((await remove()).status).toBe(200);
    expect((await remove()).status).toBe(404);
  });
});

it("is closed to visitors, customers and staff without the permission", async () => {
  await post("newsletter", { email: "ada@example.com" });
  await post("contact", LETTER);
  const [{ id: letter }, { id: person }] = [
    await db.contactMessage.findFirst(),
    await db.subscriber.findFirst(),
  ];
  const customer = await signInAs({ email: "c@example.com" });
  const other = await signInAs({ email: "o@example.com", role: "STAFF", permissions: ["orders.read"] });
  const reader = await signInAs({ email: "r@example.com", role: "STAFF", permissions: ["customers.read"] });
  const tries = {
    list: (who) => who.call(route.inbox.GET),
    mark: (who) => who.call(route.message.PATCH, { method: "PATCH", id: letter, body: { answered: true } }),
    remove: (who) => who.call(route.subscriber.DELETE, { method: "DELETE", id: person }),
    download: (who) => who.call(route.download.GET),
  };
  for (const attempt of Object.values(tries)) {
    expect((await attempt(web)).status).toBe(401);
    expect((await attempt(customer)).status).toBe(403);
    expect((await attempt(other)).status).toBe(403);
  }
  expect((await tries.remove(reader)).status).toBe(403);
  expect((await tries.download(reader)).status).toBe(403);
  expect(await db.subscriber.count()).toBe(1);
  expect(await db.contactMessage.count({ where: { answeredAt: null } })).toBe(1);
});
