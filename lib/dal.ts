import "server-only";

import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { decryptSession, SESSION_COOKIE_NAME } from "./auth/session";
import { prisma } from "./db";

export const verifySession = cache(async () => {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const session = await decryptSession(token);

  if (!session) {
    redirect("/admin/login");
  }

  // The JWT alone stays valid for its full lifetime, so also confirm the admin
  // still exists and the session hasn't been revoked (password change or
  // "sign out everywhere" bump sessionVersion).
  const admin = await prisma.adminUser.findUnique({
    where: { id: session.adminId },
    select: { id: true, email: true, sessionVersion: true },
  });
  if (!admin || admin.sessionVersion !== session.sessionVersion) {
    redirect("/admin/login");
  }

  return { adminId: admin.id, email: admin.email };
});

export const getCurrentAdmin = cache(async () => {
  const session = await verifySession();
  return { id: session.adminId, email: session.email };
});
