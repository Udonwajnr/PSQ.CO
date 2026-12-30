/**
 * What still stands between this store and its first real customer:
 *
 *   npm run launch:check
 *
 * Run it on the server, with the server's own settings. It reads and never changes anything, and it
 * shows no secret. It ends with 1 while something must be fixed.
 */
import { readdir } from "node:fs/promises";
import { deliveryMethods } from "@/config/delivery";
import { getServerEnv } from "@/config/env";
import { siteConfig } from "@/config/site";
import { disconnectFromDatabase, getDatabase } from "@/server/db/connection";

const must = [];
const should = [];
const env = getServerEnv();
const isHttps = (url) => URL.canParse(url) && new URL(url).protocol === "https:";

if (!isHttps(siteConfig.url))
  must.push("NEXT_PUBLIC_SITE_URL must be the https:// address, set before building.");
if (!env.SMTP_URL)
  must.push("SMTP_URL and EMAIL_FROM are empty, so no email leaves and nobody can reset a password.");
if (!env.PAYSTACK_SECRET_KEY) must.push("PAYSTACK_SECRET_KEY is empty, so nobody can pay.");
else if (env.PAYSTACK_SECRET_KEY.startsWith("sk_test_"))
  must.push("Paystack is in test mode. Use the live keys and PAYSTACK_LIVE=yes to take real money.");
if (env.PAYSTACK_SECRET_KEY && !env.PAYSTACK_WEBHOOK_SECRET)
  should.push("PAYSTACK_WEBHOOK_SECRET is empty, so webhooks are checked with the older signature.");
if (/@(localhost|127\.0\.0\.1)/.test(env.DATABASE_URL)) should.push("DATABASE_URL points at this computer.");
if (deliveryMethods.some(({ sample }) => sample))
  must.push("src/config/delivery.js still has sample delivery prices. Checkout would charge them.");
if (!siteConfig.legalApproved)
  must.push(
    "/privacy and /terms are drafts. Have them approved, then set legalApproved in src/config/site.js.",
  );
if (!siteConfig.contact.email)
  should.push("src/config/site.js has no contact email, so messages only appear in the admin inbox.");
if (siteConfig.social.every(({ href }) => !href))
  should.push("src/config/site.js has no social media links.");

try {
  const db = getDatabase();
  const [applied, folders, owners, products, invented] = await Promise.all([
    db.$queryRaw`SELECT migration_name AS name FROM _prisma_migrations WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL`,
    readdir("prisma/migrations", { withFileTypes: true }),
    db.user.findMany({ where: { role: "OWNER" }, select: { email: true, twoFactorEnabled: true } }),
    db.product.count({ where: { status: "published" } }),
    db.user.count({ where: { role: { not: "CUSTOMER" }, email: { endsWith: "@example.com" } } }),
  ]);
  const done = new Set(applied.map(({ name }) => name));
  if (folders.some((entry) => entry.isDirectory() && !done.has(entry.name)))
    must.push("The database is behind the code. Run npm run db:deploy.");
  if (owners.length === 0) must.push("There is no owner. Run npm run owner:create.");
  if (invented > 0) must.push("A team account uses an @example.com address, which nobody owns.");
  if (owners.some((owner) => !owner.twoFactorEnabled))
    should.push("The owner has no two-step sign-in. Turn it on under Admin, Your account, Security.");
  if (products === 0) must.push("No product is published.");
} catch (error) {
  must.push(
    `The database cannot be read (${error.code ?? error.name}). Check DATABASE_URL and run npm run db:deploy.`,
  );
} finally {
  await disconnectFromDatabase();
}

const show = (title, lines) =>
  lines.length > 0 && process.stdout.write(`\n${title}\n${lines.map((line) => `  - ${line}`).join("\n")}\n`);
show("Must be fixed before opening:", must);
show("Worth fixing:", should);
process.stdout.write(
  must.length > 0 ? "\nNot ready to open yet.\n" : "\nNothing stands in the way of opening.\n",
);
process.exitCode = must.length > 0 ? 1 : 0;
