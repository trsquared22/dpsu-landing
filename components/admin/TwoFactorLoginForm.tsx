"use client";

import Link from "next/link";
import { useActionState } from "react";

import { verifyTwoFactor } from "@/app/admin/actions";

export function TwoFactorLoginForm() {
  const [error, formAction, isPending] = useActionState(verifyTwoFactor, null);

  return (
    <form action={formAction} className="space-y-4">
      <div>
        <label htmlFor="code" className="mb-1.5 block text-sm font-medium text-neutral-700">
          Authentication code
        </label>
        <input
          id="code"
          name="code"
          inputMode="numeric"
          pattern="[0-9 ]{6,7}"
          maxLength={7}
          autoComplete="one-time-code"
          autoFocus
          required
          className="w-full rounded-lg border border-black/10 bg-white px-4 py-2.5 text-center text-lg tracking-[0.4em] text-neutral-900 focus:border-forest focus:outline-none focus:ring-2 focus:ring-forest/20"
        />
      </div>
      {error && <p className="text-sm text-red-600">{error}</p>}
      <button
        type="submit"
        disabled={isPending}
        className="w-full rounded-lg bg-forest px-4 py-2.5 text-white transition hover:bg-forest-dark disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isPending ? "Checking..." : "Verify"}
      </button>
      <p className="text-center text-xs text-neutral-500">
        Lost your device? Ask another admin to reset your two-factor from the Team page.{" "}
        <Link href="/admin/login" className="text-forest hover:underline">
          Back to sign in
        </Link>
      </p>
    </form>
  );
}
