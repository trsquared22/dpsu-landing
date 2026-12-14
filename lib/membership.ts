export interface MembershipFormData {
  gender: "female" | "male" | "";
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
  paymentMethod: "salary_deduction" | "over_the_counter" | "";
  establishment: string;
  ministryDepartment: string;
  placeOfWork: string;
  accountingOfficer: string;
  deductionStartMonth: string;
  firstPaymentDate: string;
  witnessName: string;
  agreeTerms: boolean;
  agreeDeduction: boolean;
}

export const emptyMembershipForm: MembershipFormData = {
  gender: "",
  firstName: "",
  middleName: "",
  lastName: "",
  addressLine1: "",
  addressLine2: "",
  addressLine3: "",
  phoneHome: "",
  phoneWork: "",
  phoneCell: "",
  dateOfBirth: "",
  email: "",
  occupation: "",
  membershipSignature: "",
  paymentMethod: "",
  establishment: "",
  ministryDepartment: "",
  placeOfWork: "",
  accountingOfficer: "",
  deductionStartMonth: "",
  firstPaymentDate: "",
  witnessName: "",
  agreeTerms: false,
  agreeDeduction: false,
};

const requiredStringFields: (keyof MembershipFormData)[] = [
  "firstName",
  "lastName",
  "addressLine1",
  "phoneCell",
  "dateOfBirth",
  "email",
  "occupation",
  "membershipSignature",
];

const MAX_TEXT_LENGTH = 200;
// A drawn signature is a PNG data URL from the signature pad; ~500 KB is far
// more than a real signature needs while still blocking abusive payloads.
const MAX_SIGNATURE_LENGTH = 500_000;
const DRAWN_SIGNATURE_PREFIX = "data:image/png;base64,";

export function isDrawnSignature(signature: string): boolean {
  return signature.startsWith(DRAWN_SIGNATURE_PREFIX);
}

// Coerces an untrusted JSON body into MembershipFormData so later code can
// safely call string methods on every field. Returns an error message if the
// body is unusable.
export function parseMembershipForm(raw: unknown): MembershipFormData | string {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return "Invalid request body.";
  }
  const input = raw as Record<string, unknown>;
  const result = { ...emptyMembershipForm } as Record<string, string | boolean>;

  for (const key of Object.keys(emptyMembershipForm) as (keyof MembershipFormData)[]) {
    const value = input[key];
    if (typeof emptyMembershipForm[key] === "boolean") {
      result[key] = value === true;
      continue;
    }
    if (value === undefined || value === null) continue;
    if (typeof value !== "string") return `Invalid value for field: ${key}`;
    const limit = key === "membershipSignature" ? MAX_SIGNATURE_LENGTH : MAX_TEXT_LENGTH;
    if (value.length > limit) return `Value too long for field: ${key}`;
    result[key] = value.trim();
  }

  const data = result as unknown as MembershipFormData;
  if (data.gender !== "" && data.gender !== "female" && data.gender !== "male") {
    return "Invalid value for field: gender";
  }
  // Anything that looks like an image must be the exact PNG data URL format
  // the signature pad produces (it gets rendered as an <img> in admin/email).
  if (data.membershipSignature.startsWith("data:") && !isDrawnSignature(data.membershipSignature)) {
    return "Invalid signature format.";
  }
  if (!isDrawnSignature(data.membershipSignature) && data.membershipSignature.length > MAX_TEXT_LENGTH) {
    return "Value too long for field: membershipSignature";
  }
  return data;
}

export function validateMembershipForm(data: MembershipFormData): string | null {
  for (const field of requiredStringFields) {
    const value = data[field];
    if (typeof value !== "string" || !value.trim()) {
      return `Missing required field: ${field}`;
    }
  }
  if (!/^\S+@\S+\.\S+$/.test(data.email)) {
    return "Please provide a valid email address.";
  }
  if (!data.agreeTerms) {
    return "You must agree to the membership rules and regulations.";
  }
  if (data.paymentMethod !== "salary_deduction" && data.paymentMethod !== "over_the_counter") {
    return "Please select a subscription payment method.";
  }
  if (data.paymentMethod === "salary_deduction") {
    if (!data.establishment.trim()) return "Missing required field: establishment";
    // Only "Government Establishments" currently has a ministry/department follow-up
    // list in Studio - other establishments with subOptions rely on the form's
    // required <select> to enforce this client-side.
    if (data.establishment === "Government Establishments" && !data.ministryDepartment.trim()) {
      return "Missing required field: ministryDepartment";
    }
    if (!data.placeOfWork.trim()) return "Missing required field: placeOfWork";
    if (!data.deductionStartMonth.trim()) return "Missing required field: deductionStartMonth";
    if (!data.agreeDeduction) {
      return "You must agree to the salary deduction authorization terms.";
    }
  } else {
    if (!data.firstPaymentDate.trim()) return "Missing required field: firstPaymentDate";
  }
  return null;
}

export function fullName(data: MembershipFormData): string {
  return [data.firstName, data.middleName, data.lastName].filter(Boolean).join(" ");
}
