"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";

import { prisma } from "@/lib/db";
import { verifySession } from "@/lib/dal";
import { logAdminAction } from "@/lib/audit";
import { hashPassword, MIN_PASSWORD_LENGTH, verifyPassword } from "@/lib/auth/password";
import { decryptPending2fa, decryptSession, SESSION_COOKIE_NAME } from "@/lib/auth/session";
import {
  clearPending2faCookie,
  clearSessionCookie,
  getPending2faToken,
  setPending2faCookie,
  setSessionCookie,
} from "@/lib/auth/cookies";
import { verifyTotpCode } from "@/lib/auth/totp";
import { checkLoginRateLimit, getClientIp, recordLoginAttempt } from "@/lib/auth/rate-limit";
import { isMailerConfigured, sendEmail } from "@/lib/mailer";
import { escapeHtml } from "@/lib/html";

// Compared against when no admin matches, so a failed login takes as long
// whether or not the email exists (no account enumeration via timing).
const DUMMY_PASSWORD_HASH = "$2b$12$j0v7EJ2YNcPrkSlVmhEuyuobq5Fw2G9eijIymHXGBKuU0ROHpqTGa";

function findAdminByEmail(email: string) {
  return prisma.adminUser.findFirst({ where: { email: { equals: email, mode: "insensitive" } } });
}

export async function login(_prevState: string | null, formData: FormData): Promise<string | null> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");

  if (!email || !password) {
    return "Email and password are required.";
  }

  const ip = getClientIp(await headers());

  const lockoutMessage = await checkLoginRateLimit(email, ip);
  if (lockoutMessage) {
    return lockoutMessage;
  }

  const admin = await findAdminByEmail(email);
  const passwordValid = await verifyPassword(password, admin?.passwordHash ?? DUMMY_PASSWORD_HASH);

  if (!admin || !passwordValid) {
    await recordLoginAttempt(email, ip, false);
    return "Invalid email or password.";
  }

  const payload = { adminId: admin.id, sessionVersion: admin.sessionVersion };

  // Password is right, but 2FA is on: hand off to the code step. The attempt
  // is only recorded as a success once the code is accepted too.
  if (admin.totpEnabledAt && admin.totpSecret) {
    await setPending2faCookie(payload);
    redirect("/admin/login/verify");
  }

  await recordLoginAttempt(email, ip, true);
  await setSessionCookie(payload);
  await logAdminAction({ adminId: admin.id, email: admin.email }, "login");
  redirect("/admin");
}

const EXPIRED_2FA_MESSAGE = "Your sign-in timed out. Please go back and enter your password again.";

export async function verifyTwoFactor(_prevState: string | null, formData: FormData): Promise<string | null> {
  const pending = await decryptPending2fa(await getPending2faToken());
  if (!pending) return EXPIRED_2FA_MESSAGE;

  const admin = await prisma.adminUser.findUnique({ where: { id: pending.adminId } });
  if (
    !admin ||
    admin.sessionVersion !== pending.sessionVersion ||
    !admin.totpEnabledAt ||
    !admin.totpSecret
  ) {
    await clearPending2faCookie();
    return EXPIRED_2FA_MESSAGE;
  }

  const ip = getClientIp(await headers());
  // Wrong codes count as failed logins for this account, so the same lockout
  // that protects the password also stops guessing the 6-digit code.
  const lockoutMessage = await checkLoginRateLimit(admin.email.toLowerCase(), ip);
  if (lockoutMessage) return lockoutMessage;

  const step = verifyTotpCode(admin.totpSecret, String(formData.get("code") ?? ""));
  // Atomically claim this time-step so the same code can't be used twice.
  const claimed =
    step !== null &&
    (
      await prisma.adminUser.updateMany({
        where: { id: admin.id, OR: [{ totpLastStep: null }, { totpLastStep: { lt: step } }] },
        data: { totpLastStep: step },
      })
    ).count === 1;

  if (!claimed) {
    await recordLoginAttempt(admin.email.toLowerCase(), ip, false);
    return "That code isn't valid. Check your authenticator app and try again.";
  }

  await recordLoginAttempt(admin.email.toLowerCase(), ip, true);
  await clearPending2faCookie();
  await setSessionCookie({ adminId: admin.id, sessionVersion: admin.sessionVersion });
  await logAdminAction({ adminId: admin.id, email: admin.email }, "login", { details: "with two-factor" });
  redirect("/admin");
}

export async function logout() {
  const cookieStore = await cookies();
  const session = await decryptSession(cookieStore.get(SESSION_COOKIE_NAME)?.value);
  if (session) {
    const admin = await prisma.adminUser.findUnique({ where: { id: session.adminId }, select: { email: true } });
    if (admin) await logAdminAction({ adminId: session.adminId, email: admin.email }, "logout");
  }
  await clearSessionCookie();
  redirect("/admin/login");
}

const APPLICATION_STATUSES = ["pending", "active", "inactive"] as const;
export type ApplicationStatusValue = (typeof APPLICATION_STATUSES)[number];

function isApplicationStatus(value: string): value is ApplicationStatusValue {
  return (APPLICATION_STATUSES as readonly string[]).includes(value);
}

export interface ApplicationFormValues {
  gender: string;
  firstName: string;
  middleName: string;
  lastName: string;
  addressLine1: string;
  addressLine2: string;
  addressLine3: string;
  phoneHome: string;
  phoneWork: string;
  phoneCell: string;
  dateOfBirth: string;
  email: string;
  occupation: string;
  membershipSignature: string;
  paymentMethod: string;
  establishment: string;
  ministryDepartment: string;
  placeOfWork: string;
  accountingOfficer: string;
  deductionStartMonth: string;
  firstPaymentDate: string;
  witnessName: string;
  agreeTerms: boolean;
  agreeDeduction: boolean;
  status: ApplicationStatusValue;
}

function orNull(value: string): string | null {
  return value.trim() ? value.trim() : null;
}

function readApplicationForm(formData: FormData) {
  const get = (name: string) => String(formData.get(name) ?? "").trim();
  const statusInput = get("status");
  return {
    gender: orNull(get("gender")),
    firstName: get("firstName"),
    middleName: orNull(get("middleName")),
    lastName: get("lastName"),
    addressLine1: get("addressLine1"),
    addressLine2: orNull(get("addressLine2")),
    addressLine3: orNull(get("addressLine3")),
    phoneHome: orNull(get("phoneHome")),
    phoneWork: orNull(get("phoneWork")),
    phoneCell: get("phoneCell"),
    dateOfBirth: get("dateOfBirth"),
    email: get("email"),
    occupation: get("occupation"),
    membershipSignature: get("membershipSignature"),
    paymentMethod: get("paymentMethod"),
    establishment: orNull(get("establishment")),
    ministryDepartment: orNull(get("ministryDepartment")),
    placeOfWork: orNull(get("placeOfWork")),
    accountingOfficer: orNull(get("accountingOfficer")),
    deductionStartMonth: orNull(get("deductionStartMonth")),
    firstPaymentDate: orNull(get("firstPaymentDate")),
    witnessName: orNull(get("witnessName")),
    agreeTerms: formData.get("agreeTerms") === "on",
    agreeDeduction: formData.get("agreeDeduction") === "on",
    status: isApplicationStatus(statusInput) ? statusInput : "pending",
  };
}

function buildAcceptanceEmailHtml(firstName: string): string {
  return `
    <div style="font-family:Arial,Helvetica,sans-serif;color:#171717;">
      <h2 style="color:#2563eb;">Welcome to the Dominica Public Service Union, ${escapeHtml(firstName)}!</h2>
      <p>We're pleased to confirm that your membership application has been reviewed and accepted.</p>
      <p>You are now an active member of the Dominica Public Service Union (DPSU). Thank you for joining us in
      standing together for workers' rights and benefits.</p>
      <p style="margin-top:24px;color:#525252;font-size:14px;">If you have any questions, please contact us at
      dominicapsu@gmail.com.</p>
      <p style="margin-top:24px;">&mdash; Dominica Public Service Union</p>
    </div>
  `;
}

async function sendActivationEmailIfNeeded(
  previousStatus: ApplicationStatusValue,
  next: { status: ApplicationStatusValue; email: string; firstName: string }
) {
  if (next.status !== "active" || previousStatus === "active") return;
  if (!isMailerConfigured()) {
    console.error("Application marked active but email is not configured; confirmation not sent to:", next.email);
    return;
  }
  try {
    await sendEmail({
      to: next.email,
      subject: "Your DPSU Membership Has Been Confirmed",
      html: buildAcceptanceEmailHtml(next.firstName),
    });
  } catch (err) {
    console.error("Failed to send membership acceptance email:", err);
  }
}

export async function createApplication(_prevState: string | null, formData: FormData): Promise<string | null> {
  const session = await verifySession();
  const data = readApplicationForm(formData);

  if (!data.firstName || !data.lastName || !data.email || !data.membershipSignature) {
    return "First name, last name, email, and signature are required.";
  }

  const created = await prisma.membershipApplication.create({ data });
  // "pending" is always the starting status for a brand new record, so this
  // can only fire if someone creates a new application already marked active.
  await sendActivationEmailIfNeeded("pending", created);
  await logAdminAction(session, "application.create", {
    id: created.id,
    details: `${created.firstName} ${created.lastName}`,
  });
  revalidatePath("/admin");
  revalidatePath("/admin/applications");
  redirect(`/admin/applications/${created.id}`);
}

export async function updateApplication(
  id: string,
  _prevState: string | null,
  formData: FormData
): Promise<string | null> {
  const session = await verifySession();
  const data = readApplicationForm(formData);

  if (!data.firstName || !data.lastName || !data.email || !data.membershipSignature) {
    return "First name, last name, email, and signature are required.";
  }

  const existing = await prisma.membershipApplication.findUniqueOrThrow({
    where: { id },
    select: { status: true },
  });

  const updated = await prisma.membershipApplication.update({ where: { id }, data });
  await sendActivationEmailIfNeeded(existing.status, updated);
  await logAdminAction(session, "application.update", {
    id,
    details:
      `${updated.firstName} ${updated.lastName}` +
      (existing.status !== updated.status ? ` (status ${existing.status} → ${updated.status})` : ""),
  });

  revalidatePath("/admin");
  revalidatePath("/admin/applications");
  revalidatePath(`/admin/applications/${id}`);
  return "Saved.";
}

export async function updateApplicationStatus(id: string, status: string) {
  const session = await verifySession();
  if (!isApplicationStatus(status)) return;

  const existing = await prisma.membershipApplication.findUniqueOrThrow({
    where: { id },
    select: { status: true },
  });

  const updated = await prisma.membershipApplication.update({ where: { id }, data: { status } });
  await sendActivationEmailIfNeeded(existing.status, updated);
  await logAdminAction(session, "application.status", {
    id,
    details: `${updated.firstName} ${updated.lastName}: ${existing.status} → ${updated.status}`,
  });

  revalidatePath("/admin");
  revalidatePath("/admin/applications");
  revalidatePath(`/admin/applications/${id}`);
}

export async function deleteApplication(id: string) {
  const session = await verifySession();
  const deleted = await prisma.membershipApplication.delete({
    where: { id },
    select: { firstName: true, lastName: true, email: true },
  });
  await logAdminAction(session, "application.delete", {
    id,
    details: `${deleted.firstName} ${deleted.lastName} <${deleted.email}>`,
  });
  revalidatePath("/admin");
  revalidatePath("/admin/applications");
  redirect("/admin/applications");
}

export async function createAdmin(_prevState: string | null, formData: FormData): Promise<string | null> {
  const session = await verifySession();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");

  if (!email || !password) {
    return "Email and password are required.";
  }
  if (password.length < MIN_PASSWORD_LENGTH) {
    return `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`;
  }

  const existing = await findAdminByEmail(email);
  if (existing) {
    return "An admin with that email already exists.";
  }

  const passwordHash = await hashPassword(password);
  const created = await prisma.adminUser.create({ data: { email, passwordHash } });
  await logAdminAction(session, "admin.create", { id: created.id, details: email });

  revalidatePath("/admin/team");
  return `Admin account created for ${email}.`;
}

export async function deleteAdmin(id: string) {
  const session = await verifySession();
  if (id === session.adminId) {
    return; // never allow removing the account you're currently signed in as
  }

  const adminCount = await prisma.adminUser.count();
  if (adminCount <= 1) {
    return; // never allow removing the last remaining admin account
  }

  const removed = await prisma.adminUser.delete({ where: { id }, select: { email: true } });
  await logAdminAction(session, "admin.delete", { id, details: removed.email });
  revalidatePath("/admin/team");
}

// For an admin who lost their authenticator device. Also signs them out
// everywhere; they can sign back in with just their password and re-enrol.
export async function resetAdminTwoFactor(id: string) {
  const session = await verifySession();
  if (id === session.adminId) return; // use the Account page for your own

  const target = await prisma.adminUser.update({
    where: { id },
    data: { totpSecret: null, totpEnabledAt: null, totpLastStep: null, sessionVersion: { increment: 1 } },
    select: { email: true },
  });
  await logAdminAction(session, "admin.reset_2fa", { id, details: target.email });
  revalidatePath("/admin/team");
}
