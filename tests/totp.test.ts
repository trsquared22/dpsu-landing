import { describe, expect, it } from "vitest";
import { Secret, TOTP } from "otpauth";

import { generateTotpSecret, totpUri, verifyTotpCode } from "@/lib/auth/totp";

function codeAt(secret: string, timestamp: number) {
  return new TOTP({ secret: Secret.fromBase32(secret), digits: 6, period: 30, algorithm: "SHA1" }).generate({
    timestamp,
  });
}

describe("TOTP", () => {
  const secret = generateTotpSecret();
  const now = 1_800_000_000_000;
  const currentStep = Math.floor(now / 1000 / 30);

  it("accepts the current code and returns its time-step", () => {
    expect(verifyTotpCode(secret, codeAt(secret, now), now)).toBe(currentStep);
  });

  it("tolerates spaces in the entered code", () => {
    const code = codeAt(secret, now);
    expect(verifyTotpCode(secret, `${code.slice(0, 3)} ${code.slice(3)}`, now)).toBe(currentStep);
  });

  it("allows one step of clock drift but no more", () => {
    expect(verifyTotpCode(secret, codeAt(secret, now - 30_000), now)).toBe(currentStep - 1);
    expect(verifyTotpCode(secret, codeAt(secret, now - 90_000), now)).toBeNull();
  });

  it("rejects wrong and malformed codes", () => {
    const wrong = String((Number(codeAt(secret, now)) + 1) % 1_000_000).padStart(6, "0");
    expect(verifyTotpCode(secret, wrong, now)).toBeNull();
    expect(verifyTotpCode(secret, "12345", now)).toBeNull();
    expect(verifyTotpCode(secret, "abcdef", now)).toBeNull();
  });

  it("builds an otpauth URI naming the issuer and account", () => {
    const uri = totpUri(secret, "admin@example.com");
    expect(uri).toMatch(/^otpauth:\/\/totp\//);
    expect(uri).toContain("issuer=DPSU%20Admin");
    expect(uri).toContain("admin%40example.com");
  });
});
