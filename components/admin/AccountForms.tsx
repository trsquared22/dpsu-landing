"use client";

import { useActionState, useEffect, useRef } from "react";

import {
  changePassword,
  confirmTwoFactorSetup,
  disableTwoFactor,
  type AccountFormState,
} from "@/app/admin/account-actions";

const inputClass =
  "w-full rounded-lg border border-black/10 bg-white px-3 py-2 text-sm text-neutral-900 focus:border-forest focus:outline-none focus:ring-2 focus:ring-forest/20";
const labelClass = "mb-1 block text-xs font-medium text-neutral-600";
const buttonClass =
  "rounded-lg bg-forest px-5 py-2 text-sm text-white transition hover:bg-forest-dark disabled:cursor-not-allowed disabled:opacity-60";

function StatusMessage({ state }: { state: AccountFormState | null }) {
  if (!state) return null;
  return <p className={`text-sm ${state.ok ? "text-green-700" : "text-red-600"}`}>{state.message}</p>;
}

function CodeInput({ id }: { id: string }) {
  return (
    <input
      id={id}
      name="code"
      inputMode="numeric"
      pattern="[0-9 ]{6,7}"
      maxLength={7}
      autoComplete="one-time-code"
      required
      className={inputClass + " max-w-40 tracking-widest"}
    />
  );
}

export function ChangePasswordForm({ minLength }: { minLength: number }) {
  const [state, formAction, isPending] = useActionState(changePassword, null);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state?.ok) formRef.current?.reset();
  }, [state]);

  return (
    <form ref={formRef} action={formAction} className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div>
          <label htmlFor="currentPassword" className={labelClass}>Current password</label>
          <input id="currentPassword" name="currentPassword" type="password" autoComplete="current-password" required className={inputClass} />
        </div>
        <div>
          <label htmlFor="newPassword" className={labelClass}>New password</label>
          <input id="newPassword" name="newPassword" type="password" autoComplete="new-password" minLength={minLength} required className={inputClass} />
        </div>
        <div>
          <label htmlFor="confirmPassword" className={labelClass}>Confirm new password</label>
          <input id="confirmPassword" name="confirmPassword" type="password" autoComplete="new-password" minLength={minLength} required className={inputClass} />
        </div>
      </div>
      <StatusMessage state={state} />
      <button type="submit" disabled={isPending} className={buttonClass}>
        {isPending ? "Saving..." : "Change Password"}
      </button>
    </form>
  );
}

export function ConfirmTwoFactorForm() {
  const [state, formAction, isPending] = useActionState(confirmTwoFactorSetup, null);
  return (
    <form action={formAction} className="space-y-3">
      <div>
        <label htmlFor="setupCode" className={labelClass}>Enter the 6-digit code the app shows</label>
        <CodeInput id="setupCode" />
      </div>
      <StatusMessage state={state} />
      <button type="submit" disabled={isPending} className={buttonClass}>
        {isPending ? "Checking..." : "Turn On Two-Factor"}
      </button>
    </form>
  );
}

export function DisableTwoFactorForm() {
  const [state, formAction, isPending] = useActionState(disableTwoFactor, null);
  return (
    <form action={formAction} className="space-y-3">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="disablePassword" className={labelClass}>Your password</label>
          <input id="disablePassword" name="password" type="password" autoComplete="current-password" required className={inputClass} />
        </div>
        <div>
          <label htmlFor="disableCode" className={labelClass}>Current code from your app</label>
          <CodeInput id="disableCode" />
        </div>
      </div>
      <StatusMessage state={state} />
      <button
        type="submit"
        disabled={isPending}
        className="rounded-lg border border-red-200 px-5 py-2 text-sm text-red-700 transition hover:bg-red-50 disabled:opacity-60"
      >
        {isPending ? "Turning off..." : "Turn Off Two-Factor"}
      </button>
    </form>
  );
}
