import QRCode from "qrcode";

import { prisma } from "@/lib/db";
import { verifySession } from "@/lib/dal";
import { MIN_PASSWORD_LENGTH } from "@/lib/auth/password";
import { totpUri } from "@/lib/auth/totp";
import { cancelTwoFactorSetup, signOutEverywhere, startTwoFactorSetup } from "@/app/admin/account-actions";
import { ChangePasswordForm, ConfirmTwoFactorForm, DisableTwoFactorForm } from "@/components/admin/AccountForms";
import { ConfirmSubmitButton } from "@/components/admin/ConfirmSubmitButton";

const cardClass = "rounded-2xl border border-black/10 bg-white p-6";

function formatSecret(secret: string) {
  return secret.match(/.{1,4}/g)?.join(" ") ?? secret;
}

export default async function AccountPage() {
  const session = await verifySession();
  const admin = await prisma.adminUser.findUniqueOrThrow({
    where: { id: session.adminId },
    select: { email: true, totpSecret: true, totpEnabledAt: true },
  });

  const settingUp = !admin.totpEnabledAt && admin.totpSecret;
  const qrDataUrl = settingUp
    ? await QRCode.toDataURL(totpUri(admin.totpSecret!, admin.email), { margin: 1, width: 200 })
    : null;

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-semibold text-neutral-900">Account</h1>

      <section className={cardClass}>
        <h2 className="mb-1 text-sm font-medium text-neutral-700">Two-factor authentication</h2>
        {admin.totpEnabledAt ? (
          <>
            <p className="mb-4 text-sm text-neutral-500">
              <span className="font-medium text-green-700">On</span> since{" "}
              {admin.totpEnabledAt.toLocaleDateString("en-US", { timeZone: "America/Dominica" })}. You&apos;ll be
              asked for a code from your authenticator app each time you sign in.
            </p>
            <DisableTwoFactorForm />
          </>
        ) : settingUp ? (
          <div className="space-y-4">
            <ol className="list-decimal space-y-1 pl-5 text-sm text-neutral-600">
              <li>Install an authenticator app (Google Authenticator, Microsoft Authenticator, Authy, 1Password…).</li>
              <li>Scan this QR code with it, or type the setup key in manually.</li>
              <li>Enter the 6-digit code it shows to finish.</li>
            </ol>
            {/* eslint-disable-next-line @next/next/no-img-element -- generated data: URL */}
            <img src={qrDataUrl!} alt="Two-factor setup QR code" width={200} height={200} className="rounded-lg border border-black/10" />
            <p className="text-xs text-neutral-500">
              Setup key: <code className="select-all rounded bg-neutral-100 px-1.5 py-0.5 text-neutral-800">{formatSecret(admin.totpSecret!)}</code>
            </p>
            <ConfirmTwoFactorForm />
            <form action={cancelTwoFactorSetup}>
              <button type="submit" className="text-xs text-neutral-500 hover:underline">
                Cancel setup
              </button>
            </form>
          </div>
        ) : (
          <>
            <p className="mb-4 text-sm text-neutral-500">
              <span className="font-medium text-amber-700">Off.</span> Add a second step to sign-in so a stolen
              password alone can&apos;t open the admin area. Strongly recommended — this area holds members&apos;
              personal details.
            </p>
            <form action={startTwoFactorSetup}>
              <button type="submit" className="rounded-lg bg-forest px-5 py-2 text-sm text-white transition hover:bg-forest-dark">
                Set Up Two-Factor
              </button>
            </form>
          </>
        )}
      </section>

      <section className={cardClass}>
        <h2 className="mb-1 text-sm font-medium text-neutral-700">Change password</h2>
        <p className="mb-4 text-xs text-neutral-500">
          At least {MIN_PASSWORD_LENGTH} characters. Changing it signs out your other devices.
        </p>
        <ChangePasswordForm minLength={MIN_PASSWORD_LENGTH} />
      </section>

      <section className={cardClass}>
        <h2 className="mb-1 text-sm font-medium text-neutral-700">Sign out everywhere</h2>
        <p className="mb-4 text-xs text-neutral-500">
          Ends every session for {admin.email}, including this one. Use this if you signed in on a shared or lost
          device.
        </p>
        <form action={signOutEverywhere}>
          <ConfirmSubmitButton
            message="Sign out of every device, including this one?"
            className="rounded-lg border border-black/10 px-5 py-2 text-sm text-neutral-700 transition hover:bg-neutral-50"
          >
            Sign Out Everywhere
          </ConfirmSubmitButton>
        </form>
      </section>
    </div>
  );
}
