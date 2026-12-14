# Admin area setup

`/admin` is a login-protected area (`app/admin/`) where DPSU staff can view, add,
edit, and delete membership applications stored in the database (see
`docs/database-setup.md`).

## Authentication

Hand-rolled, following [Next.js's own recommended pattern](https://nextjs.org/docs/app/guides/authentication)
rather than next-auth/Auth.js, since there's no OAuth provider need for a
handful of staff logins:

- `bcryptjs` hashes passwords (`lib/auth/password.ts`).
- `jose` signs a session JWT into an httpOnly cookie (`lib/auth/session.ts`).
  Sessions last 12 hours. Each token carries the admin's `sessionVersion`;
  bumping it in the database (password change, "Sign out everywhere", a 2FA
  reset) immediately invalidates every older token.
- `lib/dal.ts`'s `verifySession()` is the actual authorization check, called
  from every admin page/Server Action. It confirms the admin still exists and
  the token's `sessionVersion` is current.
- `proxy.ts` (repo root) only does an optimistic cookie-presence/signature
  check to redirect anonymous visitors away from `/admin/*` before render -
  it never queries the database.

Requires `DPSU_SESSION_SECRET` in `.env.local` (generate with `openssl rand -base64 32`).

## Creating the first admin account

There's no public signup page by design - the bootstrap problem is that the
in-app way to add an admin (below) requires already being logged in as one.
For that very first account only, use the CLI script:

```
npx tsx scripts/seed-admin.ts you@example.com "a-strong-password"
```

This also works to reset a forgotten password later (run it again with the
same email) - useful if the in-app account with access ever gets locked out.
It signs that admin out everywhere. Add `--reset-2fa` to also turn off their
two-factor (lost phone and no other admin available to reset it):

```
npx tsx scripts/seed-admin.ts you@example.com "a-new-strong-password" --reset-2fa
```

Passwords must be at least 10 characters (`MIN_PASSWORD_LENGTH` in
`lib/auth/password.ts`).

## Adding more admins (no terminal needed)

Once signed in, go to **Team** in the sidebar (`/admin/team`). Any signed-in
admin can add another one there with just an email and password - no CLI
access required. This is the normal way to onboard staff; the terminal script
above is only needed for that first bootstrap account or a password reset.

The Team page also lists existing admins and lets you remove one, with two
safety rails built in: you can't remove your own account, and you can't remove
the last remaining admin - both to avoid locking everyone out.

## Logging in

Visit `/admin/login`, sign in, and you'll land on the dashboard at `/admin`.

## Two-factor authentication (TOTP)

Each admin can turn it on under **Account** (`/admin/account`): scan the QR
code with any authenticator app (Google/Microsoft Authenticator, Authy,
1Password...) and confirm one code. From then on, sign-in asks for a 6-digit
code after the password (`/admin/login/verify`).

- Implementation: `lib/auth/totp.ts` (the `otpauth` library, RFC 6238), QR
  rendered server-side with `qrcode`. No third-party service, no cost.
- After a correct password, a 5-minute "pending 2FA" cookie (a separately
  typed JWT that is never accepted as a session) carries the admin to the
  code step.
- Wrong codes count as failed logins, so the existing lockout (5 per account
  per 15 minutes) also stops code guessing. Each code is accepted once only.
- Turning it off needs the password **and** a current code.
- **Lost device:** another admin can click **Reset 2FA** on the Team page, which
  also signs that person out. If no other admin is available, use the seed
  script with `--reset-2fa` (above).

The Team page shows who has two-factor on. Strongly recommend everyone does.

## Account page

`/admin/account` also lets each admin change their own password (signs out
their other devices) and "Sign out everywhere".

## Activity log

Every admin action (sign-in/out, application create/edit/status/delete,
Excel export, admin add/remove, 2FA and password changes) is recorded in the
`AuditLog` table via `lib/audit.ts` and listed at **Activity**
(`/admin/activity`). Entries keep the admin's email, so they stay readable
after that admin is removed. Audit writes are best-effort and never block the
action itself.

## Public form protection

`/api/register` has a hidden "honeypot" field that bots fill in (silently
discarded) and a limit of 10 submissions per IP per hour
(`lib/auth/rate-limit.ts`, `RegistrationAttempt` table, pruned after 24h).

## Security headers

`next.config.ts` adds clickjacking protection (`X-Frame-Options` /
`frame-ancestors`), `nosniff`, a strict referrer policy, a restrictive
`Permissions-Policy` and HSTS to every response. A full script/style
Content-Security-Policy is not set: it would need per-request nonces for
Next.js's inline scripts plus an allowlist for Sanity Studio.

## Client IP

Rate limiting trusts `x-vercel-forwarded-for` / `x-real-ip`, which Vercel sets
itself. If the site is ever hosted elsewhere, make sure the proxy in front of
it overwrites `x-forwarded-for`, or IP-based limits can be dodged.

## Tests

`npm test` runs the Vitest suite in `tests/` (form validation, HTML escaping,
TOTP, session-token handling). No database needed.
