import bcrypt from "bcryptjs";

const SALT_ROUNDS = 12;

export function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, SALT_ROUNDS);
}

export function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

// Applies to new admins, password changes and scripts/seed-admin.ts. Existing
// shorter passwords keep working until changed.
export const MIN_PASSWORD_LENGTH = 10;
