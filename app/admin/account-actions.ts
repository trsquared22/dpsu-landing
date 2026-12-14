"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";

import { prisma } from "@/lib/db";
import { verifySession } from "@/lib/dal";
import { logAdminAction } from "@/lib/audit";
import { hashPassword, MIN_PASSWORD_LENGTH, verifyPassword } from "@/lib/auth/password";
import { clearSessionCookie, setSessionCookie } from "@/lib/auth/cookies";
import { generateTotpSecret, verifyTotpCode } from "@/lib/auth/totp";

// Result shape shared by the account forms so the UI can colour the message.
export interface AccountFormState {
  ok: boolean;
  message: string;
}

async function loadSelf() {
  const session = await verifySession();
  const admin = await prisma.adminUser.findUniqueOrThrow({ where: { id: session.adminId } });
  return { session, admin };
}

export async function changePassword(
  _prev: AccountFormState | null,
  formData: FormData
): Promise<AccountFormState> {
  const { session, admin } = await loadSelf();
  const current = String(formData.get("currentPassword") ?? "");
  const next = String(formData.get("newPassword") ?? "");
  const confirm = String(formData.get("confirmPassword") ?? "");

  if (!(await verifyPassword(current, admin.passwordHash))) {
    return { ok: false, message: "Your current password is incorrect." };
  }
  if (next.length < MIN_PASSWORD_LENGTH) {
    return { ok: false, message: `New password must be at least ${MIN_PASSWORD_LENGTH} characters.` };
  }
  if (next !== confirm) {
    return { ok: false, message: "The new passwords don't match." };
  }
  if (next === current) {
    return { ok: false, message: "The new password must be different from the current one." };
  }

  // Bumping sessionVersion signs out every other device; this one gets a
  // fresh cookie carrying the new version so it stays signed in.
  const updated = await prisma.adminUser.update({
    where: { id: admin.id },
    data: { passwordHash: await hashPassword(next), sessionVersion: { increment: 1 } },
    select: { sessionVersion: true },
  });
  await setSessionCookie({ adminId: admin.id, sessionVersion: updated.sessionVersion });
  await logAdminAction(session, "account.password_change");
  return { ok: true, message: "Password changed. Any other devices signed in to your account have been signed out." };
}

export async function signOutEverywhere() {
  const session = await verifySession();
  await prisma.adminUser.update({
    where: { id: session.adminId },
    data: { sessionVersion: { increment: 1 } },
  });
  await logAdminAction(session, "account.sign_out_everywhere");
  await clearSessionCookie();
  redirect("/admin/login");
}

export async function startTwoFactorSetup() {
  const { admin } = await loadSelf();
  if (admin.totpEnabledAt) return;
  await prisma.adminUser.update({
    where: { id: admin.id },
    data: { totpSecret: generateTotpSecret(), totpLastStep: null },
  });
  revalidatePath("/admin/account");
}

export async function cancelTwoFactorSetup() {
  const { admin } = await loadSelf();
  if (admin.totpEnabledAt) return;
  await prisma.adminUser.update({ where: { id: admin.id }, data: { totpSecret: null } });
  revalidatePath("/admin/account");
}

export async function confirmTwoFactorSetup(
  _prev: AccountFormState | null,
  formData: FormData
): Promise<AccountFormState> {
  const { session, admin } = await loadSelf();
  if (admin.totpEnabledAt) return { ok: true, message: "Two-factor is already on." };
  if (!admin.totpSecret) return { ok: false, message: "Setup expired. Please start again." };

  const step = verifyTotpCode(admin.totpSecret, String(formData.get("code") ?? ""));
  if (step === null) {
    return { ok: false, message: "That code didn't match. Check the app shows DPSU Admin and try the newest code." };
  }

  await prisma.adminUser.update({
    where: { id: admin.id },
    data: { totpEnabledAt: new Date(), totpLastStep: step },
  });
  await logAdminAction(session, "account.2fa_enable");
  revalidatePath("/admin/account");
  revalidatePath("/admin/team");
  return { ok: true, message: "Two-factor is on. You'll be asked for a code each time you sign in." };
}

export async function disableTwoFactor(
  _prev: AccountFormState | null,
  formData: FormData
): Promise<AccountFormState> {
  const { session, admin } = await loadSelf();
  if (!admin.totpEnabledAt || !admin.totpSecret) return { ok: true, message: "Two-factor is already off." };

  // Both factors required, so a stolen session cookie alone can't remove 2FA.
  if (!(await verifyPassword(String(formData.get("password") ?? ""), admin.passwordHash))) {
    return { ok: false, message: "Your password is incorrect." };
  }
  if (verifyTotpCode(admin.totpSecret, String(formData.get("code") ?? "")) === null) {
    return { ok: false, message: "That code isn't valid." };
  }

  await prisma.adminUser.update({
    where: { id: admin.id },
    data: { totpSecret: null, totpEnabledAt: null, totpLastStep: null },
  });
  await logAdminAction(session, "account.2fa_disable");
  revalidatePath("/admin/account");
  revalidatePath("/admin/team");
  return { ok: true, message: "Two-factor is off." };
}
