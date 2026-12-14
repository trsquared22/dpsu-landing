import { jwtVerify, SignJWT } from "jose";

const secretKey = process.env.DPSU_SESSION_SECRET;
if (!secretKey) {
  throw new Error("DPSU_SESSION_SECRET is not set");
}
const encodedKey = new TextEncoder().encode(secretKey);

const SESSION_DURATION_MS = 1000 * 60 * 60 * 12; // 12 hours
// How long an admin has to enter their authenticator code after a correct
// password, before they must start the login over.
const PENDING_2FA_DURATION_MS = 1000 * 60 * 5; // 5 minutes

export const SESSION_COOKIE_NAME = "dpsu_admin_session";
export const PENDING_2FA_COOKIE_NAME = "dpsu_admin_2fa";

// Every token carries a "typ" claim so a token minted for one purpose (e.g.
// the half-way "password OK, code still needed" state) can never be accepted
// as another (a full session), even if copied between cookies.
type TokenType = "session" | "pending_2fa";

export interface SessionPayload {
  adminId: string;
  sessionVersion: number;
}

async function sign(type: TokenType, payload: SessionPayload, durationMs: number) {
  const expiresAt = new Date(Date.now() + durationMs);
  const token = await new SignJWT({ adminId: payload.adminId, sv: payload.sessionVersion, typ: type })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(expiresAt)
    .sign(encodedKey);
  return { token, expiresAt };
}

async function verify(type: TokenType, token: string | undefined): Promise<SessionPayload | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, encodedKey, { algorithms: ["HS256"] });
    if (payload.typ !== type) return null;
    if (typeof payload.adminId !== "string" || typeof payload.sv !== "number") return null;
    return { adminId: payload.adminId, sessionVersion: payload.sv };
  } catch {
    return null;
  }
}

export function encryptSession(payload: SessionPayload) {
  return sign("session", payload, SESSION_DURATION_MS);
}

export function decryptSession(token: string | undefined) {
  return verify("session", token);
}

export function encryptPending2fa(payload: SessionPayload) {
  return sign("pending_2fa", payload, PENDING_2FA_DURATION_MS);
}

export function decryptPending2fa(token: string | undefined) {
  return verify("pending_2fa", token);
}
