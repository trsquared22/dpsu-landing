// Creates (or updates the password of) an admin account. This is the only
// way an AdminUser row is ever created - there is no public signup route.
//
// Usage: npx tsx scripts/seed-admin.ts <email> <password> [--reset-2fa]
//
// Updating an existing admin also signs them out everywhere. --reset-2fa
// additionally turns off their two-factor (lost authenticator device).

// Standalone tsx execution doesn't get Next.js's automatic .env.local
// loading. Static imports are hoisted above this call regardless of source
// order, so lib/db (which reads DATABASE_URL at module scope) is imported
// dynamically below, after the env is actually loaded.
import { config } from "dotenv";
config({ path: ".env.local" });

import { hashPassword, MIN_PASSWORD_LENGTH } from "../lib/auth/password";

async function main() {
  const args = process.argv.slice(2);
  const reset2fa = args.includes("--reset-2fa");
  const [rawEmail, password] = args.filter((arg) => arg !== "--reset-2fa");
  const email = rawEmail?.trim().toLowerCase();

  if (!email || !password) {
    console.error("Usage: npx tsx scripts/seed-admin.ts <email> <password> [--reset-2fa]");
    process.exit(1);
  }
  if (password.length < MIN_PASSWORD_LENGTH) {
    console.error(`Password must be at least ${MIN_PASSWORD_LENGTH} characters.`);
    process.exit(1);
  }

  const { prisma } = await import("../lib/db");

  const passwordHash = await hashPassword(password);
  // Match case-insensitively so an account stored as "Name@x.com" is updated
  // rather than duplicated.
  const existing = await prisma.adminUser.findFirst({ where: { email: { equals: email, mode: "insensitive" } } });
  const admin = existing
    ? await prisma.adminUser.update({
        where: { id: existing.id },
        data: {
          passwordHash,
          sessionVersion: { increment: 1 },
          ...(reset2fa ? { totpSecret: null, totpEnabledAt: null, totpLastStep: null } : {}),
        },
      })
    : await prisma.adminUser.create({ data: { email, passwordHash } });

  console.log(
    `Admin account ${existing ? "updated" : "created"}: ${admin.email} (id: ${admin.id})` +
      (existing && reset2fa ? " - two-factor turned off" : "")
  );
  await prisma.$disconnect();
}

main().catch(async (err) => {
  console.error(err);
  process.exit(1);
});
