import { describe, expect, it } from "vitest";

import { parseMembershipForm, validateMembershipForm, type MembershipFormData } from "@/lib/membership";
import { toMembershipApplicationData } from "@/lib/membership-db";

const valid = {
  gender: "female",
  firstName: "Ada",
  lastName: "Lovelace",
  addressLine1: "1 Main St",
  phoneCell: "767-555-0100",
  dateOfBirth: "1990-01-01",
  email: "ada@example.com",
  occupation: "Clerk",
  membershipSignature: "Ada Lovelace",
  paymentMethod: "over_the_counter",
  firstPaymentDate: "2026-01-01",
  agreeTerms: true,
};

function parseOk(raw: unknown): MembershipFormData {
  const result = parseMembershipForm(raw);
  if (typeof result === "string") throw new Error(result);
  return result;
}

describe("parseMembershipForm", () => {
  it("accepts a valid body and fills in missing optional fields", () => {
    const data = parseOk(valid);
    expect(data.middleName).toBe("");
    expect(data.agreeDeduction).toBe(false);
    expect(validateMembershipForm(data)).toBeNull();
  });

  it("rejects non-object bodies", () => {
    expect(parseMembershipForm(null)).toBe("Invalid request body.");
    expect(parseMembershipForm([1, 2])).toBe("Invalid request body.");
    expect(parseMembershipForm("hi")).toBe("Invalid request body.");
  });

  it("rejects non-string values instead of crashing", () => {
    expect(parseMembershipForm({ ...valid, firstName: { $ne: 1 } })).toMatch(/firstName/);
  });

  it("only treats literal true as agreement", () => {
    expect(parseOk({ ...valid, agreeTerms: "true" }).agreeTerms).toBe(false);
  });

  it("enforces length limits", () => {
    expect(parseMembershipForm({ ...valid, firstName: "x".repeat(201) })).toMatch(/too long/);
    expect(parseMembershipForm({ ...valid, membershipSignature: "x".repeat(201) })).toMatch(/too long/);
  });

  it("only allows PNG data-URL signatures", () => {
    expect(parseMembershipForm({ ...valid, membershipSignature: "data:image/png;base64,AAAA" })).not.toBeTypeOf(
      "string"
    );
    expect(parseMembershipForm({ ...valid, membershipSignature: "data:image/svg+xml,<svg/>" })).toBe(
      "Invalid signature format."
    );
    expect(parseMembershipForm({ ...valid, membershipSignature: "data:text/html,<b>" })).toBe(
      "Invalid signature format."
    );
  });

  it("rejects unknown gender values", () => {
    expect(parseMembershipForm({ ...valid, gender: "<b>" })).toMatch(/gender/);
  });
});

describe("validateMembershipForm", () => {
  it("requires salary-deduction fields only for that payment method", () => {
    const data = parseOk({ ...valid, paymentMethod: "salary_deduction" });
    expect(validateMembershipForm(data)).toBe("Missing required field: establishment");
  });

  it("requires a ministry for Government Establishments", () => {
    const data = parseOk({
      ...valid,
      paymentMethod: "salary_deduction",
      establishment: "Government Establishments",
      placeOfWork: "Roseau",
      deductionStartMonth: "2026-02",
      agreeDeduction: true,
    });
    expect(validateMembershipForm(data)).toBe("Missing required field: ministryDepartment");
  });

  it("rejects malformed emails", () => {
    expect(validateMembershipForm(parseOk({ ...valid, email: "not-an-email" }))).toMatch(/email/);
  });
});

describe("toMembershipApplicationData", () => {
  it("drops salary-deduction fields for over-the-counter applicants", () => {
    const row = toMembershipApplicationData(
      parseOk({ ...valid, establishment: "Left over", deductionStartMonth: "2026-02", agreeDeduction: true })
    );
    expect(row.establishment).toBeNull();
    expect(row.deductionStartMonth).toBeNull();
    expect(row.agreeDeduction).toBe(false);
    expect(row.firstPaymentDate).toBe("2026-01-01");
  });

  it("drops the first payment date for salary-deduction applicants", () => {
    const row = toMembershipApplicationData(
      parseOk({ ...valid, paymentMethod: "salary_deduction", establishment: "X", agreeDeduction: true })
    );
    expect(row.firstPaymentDate).toBeNull();
    expect(row.establishment).toBe("X");
    expect(row.agreeDeduction).toBe(true);
  });
});
