import { Secret, TOTP } from "otpauth";

const ISSUER = "DPSU Admin";
const PERIOD_SECONDS = 30;

function buildTotp(secretBase32: string, label = "admin") {
  return new TOTP({
    issuer: ISSUER,
    label,
    algorithm: "SHA1", // what Google Authenticator & co. support universally
    digits: 6,
    period: PERIOD_SECONDS,
    secret: Secret.fromBase32(secretBase32),
  });
}

export function generateTotpSecret(): string {
  return new Secret({ size: 20 }).base32;
}

// The otpauth:// URI an authenticator app reads from the setup QR code.
export function totpUri(secretBase32: string, accountEmail: string): string {
  return buildTotp(secretBase32, accountEmail).toString();
}

// Returns the time-step the code belongs to if it's valid (accepting one step
// either side for clock drift), or null. Callers store the step and reject any
// code whose step isn't newer than the last accepted one, preventing replay.
export function verifyTotpCode(secretBase32: string, code: string, now = Date.now()): number | null {
  const token = code.replace(/\s+/g, "");
  if (!/^\d{6}$/.test(token)) return null;
  const delta = buildTotp(secretBase32).validate({ token, window: 1, timestamp: now });
  if (delta === null) return null;
  return Math.floor(now / 1000 / PERIOD_SECONDS) + delta;
}
