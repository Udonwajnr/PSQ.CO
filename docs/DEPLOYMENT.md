# Deployment notes

What a server needs for the parts built so far. Hardening, monitoring, backups and the choice of host belong to Phase 10.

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

## Several servers

Attempt limits, carts, holds and the outbox are in PostgreSQL, so they are shared. The page cache is per server: after a catalogue change the others follow within a minute.
