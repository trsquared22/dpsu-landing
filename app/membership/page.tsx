"use client";

import { useState, type ChangeEvent, type FormEvent } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { emptyMembershipForm, type MembershipFormData } from "@/lib/membership";

const inputClass =
  "w-full rounded-lg border border-black/10 bg-white px-4 py-2.5 text-neutral-900 placeholder:text-neutral-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20";
const labelClass = "mb-1.5 block text-sm font-medium text-neutral-700";

function Field({
  label,
  children,
  className = "",
}: {
  label: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <label className={`block ${className}`}>
      <span className={labelClass}>{label}</span>
      {children}
    </label>
  );
}

export default function MembershipPage() {
  const [formData, setFormData] = useState<MembershipFormData>(emptyMembershipForm);
  const [status, setStatus] = useState<"idle" | "submitting" | "success" | "error">("idle");
  const [errorMessage, setErrorMessage] = useState("");
  const [confirmationSent, setConfirmationSent] = useState(true);

  function handleChange(e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) {
    const { name, value, type } = e.target;
    const checked = (e.target as HTMLInputElement).checked;
    setFormData((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value,
    }));
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setStatus("submitting");
    setErrorMessage("");

    try {
      const res = await fetch("/api/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });
      const result = await res.json().catch(() => ({ ok: false }));
      if (!res.ok || !result.ok) {
        throw new Error(result.error || "Something went wrong. Please try again.");
      }
      setConfirmationSent(result.confirmationSent !== false);
      setStatus("success");
    } catch (err) {
      setStatus("error");
      setErrorMessage(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    }
  }

  if (status === "success") {
    return (
      <main className="relative overflow-hidden bg-neutral-50 py-32 text-center text-neutral-900">
        <div className="absolute inset-0 bg-grid-pattern" />
        <div className="relative mx-auto max-w-lg px-6">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
          >
            <h1 className="mb-4 text-3xl font-bold md:text-4xl">Application received!</h1>
            <p className="mb-8 text-neutral-600">
              Thank you for applying to the Dominica Public Service Union.{" "}
              {confirmationSent ? (
                <>
                  We&rsquo;ve emailed a confirmation to{" "}
                  <span className="font-medium text-neutral-900">{formData.email}</span>, and our team will follow up
                  soon.
                </>
              ) : (
                <>
                  We couldn&rsquo;t send a confirmation email to{" "}
                  <span className="font-medium text-neutral-900">{formData.email}</span>, but your application was
                  received and our team will follow up soon. If that address is wrong, contact us at
                  dominicapsu@gmail.com.
                </>
              )}
            </p>
            <Link
              href="/"
              className="inline-block rounded-lg bg-blue-600 px-8 py-3 text-white shadow-[0_0_30px_rgba(37,99,235,0.3)] transition hover:bg-blue-700"
            >
              Back to home
            </Link>
          </motion.div>
        </div>
      </main>
    );
  }

  return (
    <main className="relative overflow-hidden bg-neutral-50 py-32 text-neutral-900">
      <div className="absolute inset-0 bg-grid-pattern" />
      <div className="relative mx-auto max-w-3xl px-6">
        <Link href="/" className="mb-6 inline-block text-sm text-blue-600 hover:underline">
          &larr; Back to home
        </Link>

        <h1 className="mb-3 text-4xl font-bold md:text-5xl">Application for Membership</h1>
        <p className="mb-12 text-lg text-neutral-600">
          Join the Dominica Public Service Union and authorize your monthly subscription deduction in one step.
        </p>

        <form onSubmit={handleSubmit} className="space-y-10">
          {/* Honeypot: hidden from people and screen readers; bots that fill it are ignored by the server. */}
          <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
            <label>
              Website
              <input
                type="text"
                name="website"
                value={formData.website}
                onChange={handleChange}
                tabIndex={-1}
                autoComplete="off"
              />
            </label>
          </div>

          {/* Membership Application */}
          <section className="rounded-2xl border border-black/10 bg-white p-8 shadow-sm">
            <h2 className="mb-6 text-xl font-semibold">Membership Application</h2>

            <div className="mb-6 flex gap-6">
              <label className="flex items-center gap-2 text-sm text-neutral-700">
                <input
                  type="radio"
                  name="gender"
                  value="woman"
                  checked={formData.gender === "woman"}
                  onChange={handleChange}
                  required
                />
                Woman
              </label>
              <label className="flex items-center gap-2 text-sm text-neutral-700">
                <input
                  type="radio"
                  name="gender"
                  value="man"
                  checked={formData.gender === "man"}
                  onChange={handleChange}
                  required
                />
                Man
              </label>
            </div>

            <div className="mb-4 grid gap-4 sm:grid-cols-3">
              <Field label="First name">
                <input
                  className={inputClass}
                  name="firstName"
                  value={formData.firstName}
                  onChange={handleChange}
                  required
                />
              </Field>
              <Field label="Middle name">
                <input className={inputClass} name="middleName" value={formData.middleName} onChange={handleChange} />
              </Field>
              <Field label="Last name">
                <input
                  className={inputClass}
                  name="lastName"
                  value={formData.lastName}
                  onChange={handleChange}
                  required
                />
              </Field>
            </div>

            <div className="mb-4 space-y-3">
              <Field label="Home/mailing address">
                <input
                  className={inputClass}
                  name="addressLine1"
                  value={formData.addressLine1}
                  onChange={handleChange}
                  placeholder="Street address"
                  required
                />
              </Field>
              <input
                className={inputClass}
                name="addressLine2"
                value={formData.addressLine2}
                onChange={handleChange}
                placeholder="Village / town (optional)"
              />
              <input
                className={inputClass}
                name="addressLine3"
                value={formData.addressLine3}
                onChange={handleChange}
                placeholder="Parish (optional)"
              />
            </div>

            <div className="mb-4 grid gap-4 sm:grid-cols-3">
              <Field label="Telephone (home)">
                <input className={inputClass} name="phoneHome" value={formData.phoneHome} onChange={handleChange} />
              </Field>
              <Field label="Telephone (work)">
                <input className={inputClass} name="phoneWork" value={formData.phoneWork} onChange={handleChange} />
              </Field>
              <Field label="Telephone (cell)">
                <input
                  className={inputClass}
                  name="phoneCell"
                  value={formData.phoneCell}
                  onChange={handleChange}
                  required
                />
              </Field>
            </div>

            <div className="mb-4 grid gap-4 sm:grid-cols-2">
              <Field label="Date of birth">
                <input
                  type="date"
                  className={inputClass}
                  name="dateOfBirth"
                  value={formData.dateOfBirth}
                  onChange={handleChange}
                  required
                />
              </Field>
              <Field label="Occupation">
                <input
                  className={inputClass}
                  name="occupation"
                  value={formData.occupation}
                  onChange={handleChange}
                  required
                />
              </Field>
            </div>

            <Field label="Personal email address" className="mb-6">
              <input
                type="email"
                className={inputClass}
                name="email"
                value={formData.email}
                onChange={handleChange}
                placeholder="you@example.com"
                required
              />
            </Field>

            <p className="mb-4 text-sm text-neutral-600">
              I hereby apply for membership in the Dominica Public Service Union (DPSU). I agree to abide by all the
              rules and regulations of the Union and to support the Union to the best of my ability.
            </p>

            <label className="mb-4 flex items-start gap-2 text-sm text-neutral-700">
              <input
                type="checkbox"
                name="agreeTerms"
                checked={formData.agreeTerms}
                onChange={handleChange}
                className="mt-1"
                required
              />
              I agree to the statement above.
            </label>

            <Field label="Signature (type your full name)">
              <input
                className={inputClass}
                name="membershipSignature"
                value={formData.membershipSignature}
                onChange={handleChange}
                placeholder="Full name"
                required
              />
            </Field>
          </section>

          {/* Salary Deduction Authorization */}
          <section className="rounded-2xl border border-black/10 bg-white p-8 shadow-sm">
            <h2 className="mb-6 text-xl font-semibold">Salary Deduction Authorization</h2>

            <div className="mb-4 grid gap-4 sm:grid-cols-2">
              <Field label="Ministry">
                <input
                  className={inputClass}
                  name="ministry"
                  value={formData.ministry}
                  onChange={handleChange}
                  required
                />
              </Field>
              <Field label="Place of work">
                <input
                  className={inputClass}
                  name="placeOfWork"
                  value={formData.placeOfWork}
                  onChange={handleChange}
                  required
                />
              </Field>
            </div>

            <Field label="To: The Votes Clerk / Accounting Officer" className="mb-4">
              <input
                className={inputClass}
                name="accountingOfficer"
                value={formData.accountingOfficer}
                onChange={handleChange}
                placeholder="Department or officer name (optional)"
              />
            </Field>

            <p className="mb-4 text-sm text-neutral-600">
              I hereby authorize you to deduct the sum of twenty-five dollars ($25.00) or any amount that may be decided
              from time to time by the general membership, from my salary beginning the month below and every month
              thereafter to be paid to the Dominica Public Service Union as subscription fees.
            </p>

            <Field label="Deduction starts (month/year)" className="mb-4">
              <input
                type="month"
                className={inputClass}
                name="deductionStartMonth"
                value={formData.deductionStartMonth}
                onChange={handleChange}
                required
              />
            </Field>

            <p className="mb-4 text-sm text-neutral-600">
              I agree to notify the Executive Committee in writing of my intention to stop deductions.
            </p>

            <label className="mb-6 flex items-start gap-2 text-sm text-neutral-700">
              <input
                type="checkbox"
                name="agreeDeduction"
                checked={formData.agreeDeduction}
                onChange={handleChange}
                className="mt-1"
                required
              />
              I agree to the statement above.
            </label>

            <Field label="Witness full name (optional)">
              <input
                className={inputClass}
                name="witnessName"
                value={formData.witnessName}
                onChange={handleChange}
              />
            </Field>
          </section>

          {status === "error" && (
            <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {errorMessage} Your details are still filled in, so you can press &ldquo;Try again&rdquo; below.
            </div>
          )}

          <motion.button
            type="submit"
            disabled={status === "submitting"}
            whileHover={{ scale: status === "submitting" ? 1 : 1.05 }}
            whileTap={{ scale: status === "submitting" ? 1 : 0.95 }}
            className="w-full rounded-lg bg-blue-600 px-8 py-3 text-white shadow-[0_0_30px_rgba(37,99,235,0.3)] transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
          >
            {status === "submitting" ? "Submitting..." : status === "error" ? "Try again" : "Submit Application"}
          </motion.button>
        </form>
      </div>
    </main>
  );
}
