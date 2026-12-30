# Accounts, sessions and permissions

## Who does what

| Part             | Where                             | Job                                                                            |
| ---------------- | --------------------------------- | ------------------------------------------------------------------------------ |
| Better Auth 1.7  | `modules/identity/auth.engine.js` | Password hashing (scrypt), signed cookies, session records, hashed token store |
| Identity module  | `src/server/modules/identity`     | Registration, links, profile, staff                                            |
| Addresses module | `src/server/modules/addresses`    | Saved delivery addresses                                                       |
| Permission rules | `src/server/auth/permissions.js`  | Roles, limits and who may change whom. Ours, not the library's                 |
| Session helpers  | `src/server/auth/session.js`      | The checks every page and route uses                                           |
| Proxy            | `src/proxy.js`                    | Early redirect when there is no session cookie. Not a security check           |

Better Auth's own HTTP endpoints are **not mounted**. Some return session tokens to the browser, and all of them would bypass our validation, limits and error format. Do not add its catch-all route.

Alternatives considered: Auth.js (version 5 is still a beta, and password sign-in does not support database sessions), Lucia (deprecated), and our own cryptography (ruled out).

## Set up

| Variable             | Needed        | Purpose                                                                       |
| -------------------- | ------------- | ----------------------------------------------------------------------------- |
| `AUTH_SECRET`        | Always        | Signs cookies. At least 32 random characters, different per environment       |
| `SMTP_URL`           | In production | Any SMTP provider. Without it, password resets answer 503                     |
| `EMAIL_FROM`         | With SMTP     | The sender, on a domain verified with the provider                            |
| `TRUSTED_PROXY_HOPS` | Sometimes     | Proxies in front of the server, default 1. Wrong values weaken attempt limits |

On deploy: set `NEXT_PUBLIC_SITE_URL` to the `https://` address **before building** (email links and `Secure` cookies depend on it), run `npm run db:deploy`, then `npm run owner:create` once.

**Email in development.** With no `SMTP_URL`, nothing is sent. Messages are written to `.dev-mail/`, and the screens say so.

**The owner.** `npm run owner:create` asks for a name, an email and a password. No page or route can create an owner, and a database index allows only one. If the address already has an account, it is promoted and its password replaced.

## Data

| Table               | Holds                                                                            |
| ------------------- | -------------------------------------------------------------------------------- |
| `users`             | Name, email (unique, lowercase), phone, role, granted permissions, status, dates |
| `accounts`          | Provider and password hash. Separate, so reading a user can never return a hash  |
| `sessions`          | One row per signed-in browser, with its expiry                                   |
| `one_time_tokens`   | SHA-256 hashes of emailed links                                                  |
| `staff_invitations` | Address, role and permissions waiting to be accepted                             |
| `addresses`         | Saved addresses. At most one default per person                                  |
| `rate_limits`       | Attempt counters under keyed hashes; no readable email or IP                     |

Expired sessions, links, invitations and counters are ignored, and deleted by `npm run db:cleanup`.

## Flows

**Register.** Creates a `CUSTOMER` and signs in at once. No email service is needed. A taken address gets a 409, so the form does tell whether an address has an account; attempt limits slow down anyone checking many. With an email service, a link to confirm the address is sent too, but nothing requires it.

**Confirm (optional).** The link works once, for 24 hours, and asks for the password. That matters: anyone can register someone else's address, and without the password one careless click would open an account whose password a stranger knows. Success signs in.

**Sign in.** A wrong password and an unknown address get the same answer. "Suspended" appears only after the right password.

**Session.** The cookie is `HttpOnly`, `SameSite=Lax`, and `Secure` everywhere but `http://localhost`. It lasts 30 days for customers and 12 hours for staff, counted from sign-in. Every request looks the session up, so signing out, "sign out everywhere", suspension and role changes work at once. There is no cookie cache.

**Reset.** The link works once, for one hour. Setting the password ends every session, confirms the address and sends a notice.

**Staff.** Someone with `staff.manage` invites an address. The link works once, for 72 hours. An existing customer keeps the same account and proves it with their password; a new person chooses one. The sender's authority is checked again on acceptance.

## Roles and permissions

Code asks for a permission, never a role. A role only sets the most that can be granted.

| Role       | Can hold                                                                                                             |
| ---------- | -------------------------------------------------------------------------------------------------------------------- |
| `CUSTOMER` | Nothing. Own account only                                                                                            |
| `STAFF`    | Read products, stock, orders, returns and customers; receive stock and set low levels; note, prepare and ship orders |
| `MANAGER`  | Everything except `settings.manage` and `staff.manage`                                                               |
| `ADMIN`    | Everything, if granted                                                                                               |
| `OWNER`    | Everything, always                                                                                                   |

The full list is `PERMISSIONS` in `src/server/auth/permissions.js`; `src/config/staff-labels.js` says what each one means.

- Nobody can change themselves, an equal or a superior.
- Nobody can give a role equal to their own, or a permission they lack. So only the owner makes admins.
- Stock changes only in the inventory, never through the product API. Archiving needs `products.delete`.

## Protecting something new

```js
// A page. Inside Suspense, in the page itself: layouts do not run again between pages.
const { actor } = await requireStaffPage("/admin/orders", "orders.read"); // or requireCustomerPage(path)

// A route
const actor = await authenticateStaff(request); // or authenticate(request)

// A service, always
requirePermission(actor, "orders.read");
```

Queries for a customer's own data must include `userId: actor.id`, so someone else's record is a 404.

## API

| Request                                                                             | Who            |
| ----------------------------------------------------------------------------------- | -------------- |
| `POST /api/auth/register`, `login`, `logout`, `verify-email`, `resend-verification` | Anyone         |
| `POST /api/auth/forgot-password`, `reset-password`, `staff-invitation`              | Anyone         |
| `GET, PATCH /api/account/profile`                                                   | Signed in      |
| `GET, DELETE /api/account/sessions`, `DELETE …/:id`                                 | Signed in      |
| `GET, POST /api/account/addresses`, `GET, PATCH, DELETE …/:id`                      | Signed in      |
| `GET /api/admin/staff`, `PATCH …/:id`, `DELETE …/:id/sessions`                      | `staff.manage` |
| `GET, POST /api/admin/staff/invitations`, `DELETE …/:id`                            | `staff.manage` |

Not signed in is 401, not allowed is 403. Too many attempts is 429 with `Retry-After`.

## Security notes

- **Cross-site requests.** `createRouteHandler` refuses any change whose `Origin` is another site, on top of `SameSite=Lax`. Webhooks send no `Origin` and are unaffected.
- **Attempt limits.** 10 sign-ins per account and address in 15 minutes, with wider limits per address and per account. 5 reset or confirmation emails per inbox an hour. Rules are in `src/server/security/rate-limit.js`.
- **Session tokens are stored unhashed**, which is how Better Auth works. The cookie also carries a signature made with `AUTH_SECRET`, so a leaked database is not enough to sign in as someone.
- **No emailed message repeats a typed name**, so the form cannot be used to send strangers a chosen text.
- **Extra fields are refused**, so `role` in a request is a 422, not silently dropped.
- **Kept about a session:** the browser's description. IP addresses are not stored.

## Account features

- **Two-step sign-in** (`/admin/security`) is optional, for staff: a code from an authenticator app, or a backup code. A manager can switch it off for someone who lost their phone.
- **Audit log** (`/admin/audit-log`): who changed staff, permissions and security settings.
- **Change email:** confirmed from the new address; the old one is told.
- **Delete account:** erases personal details. Orders are kept for the books.
- **Profile photo:** resized and stored in PostgreSQL.

Not built: suspending a customer, social sign-in, transferring ownership.

## Tests

`npm run test:integration` covers these through the real routes and a separate database: `identity.test.js` (registration, links, sign-in, sessions, resets) and `access.test.js` (own data, other people's data, roles, invitations, escalation attempts, the owner). `tests/unit/auth.test.js` covers the small rules.
