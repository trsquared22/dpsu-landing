import { redirect } from "next/navigation";

import { decryptPending2fa } from "@/lib/auth/session";
import { getPending2faToken } from "@/lib/auth/cookies";
import { TwoFactorLoginForm } from "@/components/admin/TwoFactorLoginForm";

// Second login step for admins with two-factor on. Only reachable for a few
// minutes after a correct password (the pending-2FA cookie).
export default async function VerifyTwoFactorPage() {
  if (!(await decryptPending2fa(await getPending2faToken()))) {
    redirect("/admin/login");
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-neutral-50 px-6">
      <div className="w-full max-w-sm rounded-2xl border border-black/10 bg-white p-8 shadow-sm">
        <h1 className="mb-2 text-xl font-semibold text-neutral-900">Enter your code</h1>
        <p className="mb-6 text-sm text-neutral-500">
          Open your authenticator app and enter the 6-digit code shown for DPSU Admin.
        </p>
        <TwoFactorLoginForm />
      </div>
    </main>
  );
}
