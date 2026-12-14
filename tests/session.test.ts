import { beforeAll, describe, expect, it } from "vitest";

type SessionModule = typeof import("@/lib/auth/session");
let session: SessionModule;

beforeAll(async () => {
  process.env.DPSU_SESSION_SECRET = "test-secret-for-vitest-only-0123456789";
  session = await import("@/lib/auth/session");
});

const payload = { adminId: "admin_1", sessionVersion: 3 };

describe("session tokens", () => {
  it("round-trips a session token", async () => {
    const { token } = await session.encryptSession(payload);
    expect(await session.decryptSession(token)).toEqual(payload);
  });

  it("never accepts a pending-2FA token as a session, or vice versa", async () => {
    const pending = (await session.encryptPending2fa(payload)).token;
    const full = (await session.encryptSession(payload)).token;
    expect(await session.decryptSession(pending)).toBeNull();
    expect(await session.decryptPending2fa(full)).toBeNull();
    expect(await session.decryptPending2fa(pending)).toEqual(payload);
  });

  it("rejects tampered and missing tokens", async () => {
    const { token } = await session.encryptSession(payload);
    const [header, body, signature] = token.split(".");
    const forgedBody = Buffer.from(JSON.stringify({ adminId: "someone_else", sv: 3, typ: "session" })).toString(
      "base64url"
    );
    expect(await session.decryptSession(`${header}.${forgedBody}.${signature}`)).toBeNull();
    expect(await session.decryptSession(`${header}.${body}.${signature}x`)).toBeNull();
    expect(await session.decryptSession(undefined)).toBeNull();
  });
});
