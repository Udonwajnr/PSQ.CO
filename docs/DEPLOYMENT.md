# Deployment notes

GitHub keeps the code and runs the checks in `.github/workflows/check.yml`. It cannot run the shop, because GitHub Pages only serves fixed files and this shop needs a server and a database.

## What the host must offer

- Node 22 as a **process that keeps running**, with HTTPS in front of it
- PostgreSQL 17, in the same region as the application
- A scheduler that can run a command every five minutes
- Daily database backups

Render, Railway and a VPS all fit. A serverless host such as Vercel also runs Next.js, but the scheduled job is a command and would need another place to run.

## Each release

1. Set the variables in `.env.example`. `NEXT_PUBLIC_SITE_URL` must be the `https://` address **before building**.
2. `npm ci`
3. `npm run db:deploy` applies new migrations. Use a direct database address, not a pooled one.
4. `npm run build`, which needs the database, then `npm start`.
5. First time only: `npm run owner:create`.

## Scheduled job

**Required.** Without it, unpaid stock stays held, missed payments stay unconfirmed and failed emails are not tried again.

```
*/5 * * * *  cd /srv/u3-commerce && npm run -s jobs:run >> /var/log/u3-jobs.log 2>&1
```

It finishes payments and webhooks, ends holds, cancels orders not paid in time, asks couriers and sends waiting messages. All work is found in the database, so a missed run is made up by the next, and two runs at once do no harm. It exits with 1 when a part failed: have the scheduler report that.

`npm run jobs:watch` is for development only. There is no in-memory timer in the application and no Redis; if volume ever demands a queue, the outbox and due-work tables are where it would connect.

`npm run db:cleanup` deletes expired sessions, links and counters. Run it once a day.

## Before opening

```
npm run launch:check
```

Run it on the server. It lists what must be fixed and what is worth fixing, changes nothing, shows no secret, and ends with 1 until nothing essential is missing. It cannot see these, so check them by hand:

1. Register, confirm the email and reset a password with a real address.
2. Make a payment in Paystack test mode, and see the webhook arrive. See [Payments](PAYMENTS.md).
3. Switch to live keys, buy something cheap and refund it.
4. Replace the sample products, photos and draft texts.
5. Send the sitemap, `/sitemap.xml`, to Google Search Console.

## Watching it

- Point an uptime monitor at `/api/health/ready`. It fails when the database cannot be reached. `/api/health/live` only says that the process runs.
- Logs go to standard output as JSON lines. Alert on `"level":"error"` and on a failed scheduled job.

## Backups

Orders and payments exist only in PostgreSQL. Turn on the host's daily backups, keep at least 14 days, and **restore one into an empty database before opening** to know that it works. By hand:

```
pg_dump --format=custom --file=store.dump "$DATABASE_URL"
pg_restore --clean --if-exists --dbname="$EMPTY_DATABASE_URL" store.dump
```

A dump holds customer addresses, so store it encrypted. To undo a release, deploy the previous commit. Migrations only go forward.

## Several servers

Attempt limits, carts, holds and the outbox are in PostgreSQL, so they are shared. The page cache is per server: after a catalogue change the others follow within a minute.
