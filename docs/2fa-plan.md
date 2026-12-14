# Two-factor authentication for admin login

> **Status: Option 1 (TOTP) is implemented.** See "Two-factor authentication"
> in `docs/admin-setup.md`. The options analysis below is kept for reference.

## Can it be done for free? Yes.

Two options require no paid service. One common option (SMS) does.

### Option 1: TOTP via an authenticator app (recommended)

The standard approach: Google Authenticator, Authy, 1Password, etc. Each admin
scans a QR code once during setup; from then on, login requires their normal
password plus the current 6-digit code from the app.

- Zero ongoing cost at any scale - the algorithm (RFC 6238) runs entirely
  locally, no third-party API involved.
- Needs a free, open-source library to generate/verify codes (e.g. `otpauth`)
  and a QR code renderer (e.g. `qrcode`) for the one-time setup screen.
- Roughly: add a `totpSecret` (nullable) column to `AdminUser`, a setup flow
  that generates a secret + QR code and confirms one code before enabling it,
  and a second step in the login flow that asks for the code after the
  password succeeds (only for admins who've enabled it).
- Industry-standard pattern, well-understood, works offline for the admin
  (no dependency on email/SMS deliverability at login time).

### Option 2: Email one-time code

Send a 6-digit code to the admin's email at login, using the Gmail SMTP setup
that's already wired up (`lib/mailer.ts`).

- Also free - no new service, reuses existing infrastructure.
- Less engineering effort than TOTP (no QR codes, no secret storage/rotation).
- Weaker: if the admin's email is compromised, this factor is bypassed too.
  Also adds a delay at login (waiting for the email to arrive).

### Option 3 (not free): SMS codes

Requires a paid SMS gateway (e.g. Twilio) - excluded from "no cost" plans.

### Option 4 (free, more effort): WebAuthn / passkeys

Browser-native, no third-party service, strongest security of the four - but
meaningfully more implementation work (`@simplewebauthn/server` +
`@simplewebauthn/browser`, credential storage, more moving parts). Worth
considering later, not a first step.

## Recommendation

Build TOTP (Option 1) when we're ready. Email-OTP (Option 2) is the fallback
if we want something shipped faster with less code.
