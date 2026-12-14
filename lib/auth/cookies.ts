import "server-only";

import { cookies } from "next/headers";

import {
  encryptPending2fa,
  encryptSession,
  PENDING_2FA_COOKIE_NAME,
  SESSION_COOKIE_NAME,
  type SessionPayload,
} from "./session";

const baseCookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
};

// The pending-2FA cookie is only ever needed by the /admin/login/verify step.
const PENDING_2FA_COOKIE_PATH = "/admin/login";

export async function setSessionCookie(payload: SessionPayload) {
  const { token, expiresAt } = await encryptSession(payload);
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, { ...baseCookieOptions, expires: expiresAt, path: "/" });
}

export async function clearSessionCookie() {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
}

export async function setPending2faCookie(payload: SessionPayload) {
  const { token, expiresAt } = await encryptPending2fa(payload);
  const cookieStore = await cookies();
  cookieStore.set(PENDING_2FA_COOKIE_NAME, token, {
    ...baseCookieOptions,
    // strict: this cookie is only for the immediate next step, never a link
    // arriving from another site.
    sameSite: "strict",
    expires: expiresAt,
    path: PENDING_2FA_COOKIE_PATH,
  });
}

export async function getPending2faToken() {
  const cookieStore = await cookies();
  return cookieStore.get(PENDING_2FA_COOKIE_NAME)?.value;
}

export async function clearPending2faCookie() {
  const cookieStore = await cookies();
  cookieStore.delete({ name: PENDING_2FA_COOKIE_NAME, path: PENDING_2FA_COOKIE_PATH });
}
