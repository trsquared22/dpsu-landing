import "server-only";

import { prisma } from "./db";

export type AuditAction =
  | "login"
  | "logout"
  | "application.create"
  | "application.update"
  | "application.status"
  | "application.delete"
  | "application.export"
  | "admin.create"
  | "admin.delete"
  | "admin.reset_2fa"
  | "account.password_change"
  | "account.2fa_enable"
  | "account.2fa_disable"
  | "account.sign_out_everywhere";

export const AUDIT_ACTION_LABEL: Record<AuditAction, string> = {
  login: "Signed in",
  logout: "Signed out",
  "application.create": "Added application",
  "application.update": "Edited application",
  "application.status": "Changed application status",
  "application.delete": "Deleted application",
  "application.export": "Exported applications to Excel",
  "admin.create": "Added admin",
  "admin.delete": "Removed admin",
  "admin.reset_2fa": "Reset another admin's two-factor",
  "account.password_change": "Changed own password",
  "account.2fa_enable": "Turned on two-factor",
  "account.2fa_disable": "Turned off two-factor",
  "account.sign_out_everywhere": "Signed out all own sessions",
};

// Best-effort: an audit write failing should never block the admin action
// itself, so errors are logged rather than thrown.
export async function logAdminAction(
  actor: { adminId: string; email: string },
  action: AuditAction,
  target?: { id?: string; details?: string }
) {
  try {
    await prisma.auditLog.create({
      data: {
        adminId: actor.adminId,
        adminEmail: actor.email,
        action,
        targetId: target?.id ?? null,
        details: target?.details ?? null,
      },
    });
  } catch (err) {
    console.error("Failed to write audit log entry:", action, err);
  }
}
