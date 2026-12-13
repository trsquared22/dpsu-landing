import { Resend } from "resend";
import { fullName, validateMembershipForm, type MembershipFormData } from "@/lib/membership";

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function row(label: string, value: string): string {
  if (!value) return "";
  return `<tr><td style="padding:4px 12px 4px 0;color:#525252;white-space:nowrap;">${label}</td><td style="padding:4px 0;font-weight:600;">${escapeHtml(value)}</td></tr>`;
}

function buildInternalEmailHtml(data: MembershipFormData): string {
  const address = [data.addressLine1, data.addressLine2, data.addressLine3].filter(Boolean).join(", ");
  return `
    <div style="font-family:Arial,Helvetica,sans-serif;color:#171717;">
      <h2 style="color:#2563eb;">New DPSU Membership Application</h2>
      <table>
        ${row("Name", fullName(data))}
        ${row("Gender", data.gender)}
        ${row("Date of birth", data.dateOfBirth)}
        ${row("Address", address)}
        ${row("Phone (home)", data.phoneHome)}
        ${row("Phone (work)", data.phoneWork)}
        ${row("Phone (cell)", data.phoneCell)}
        ${row("Email", data.email)}
        ${row("Occupation", data.occupation)}
        ${row("Membership signature", data.membershipSignature)}
      </table>
      <h3 style="color:#2563eb;margin-top:24px;">Salary Deduction Authorization</h3>
      <table>
        ${row("Ministry", data.ministry)}
        ${row("Place of work", data.placeOfWork)}
        ${row("Accounting officer / dept.", data.accountingOfficer)}
        ${row("Deduction starts", data.deductionStartMonth)}
        ${row("Witness", data.witnessName)}
      </table>
      <p style="margin-top:24px;color:#525252;font-size:14px;">Submitted ${new Date().toLocaleString("en-US", { timeZone: "America/Dominica" })} (Atlantic/Dominica time).</p>
    </div>
  `;
}

// One-row spreadsheet (CSV) of the application, attached to the union's email so it opens in Excel.
const spreadsheetColumns: [string, (d: MembershipFormData) => string][] = [
  ["Submitted", () => new Date().toLocaleString("en-US", { timeZone: "America/Dominica" })],
  ["First name", (d) => d.firstName],
  ["Middle name", (d) => d.middleName],
  ["Last name", (d) => d.lastName],
  ["Gender", (d) => d.gender],
  ["Date of birth", (d) => d.dateOfBirth],
  ["Address line 1", (d) => d.addressLine1],
  ["Village / town", (d) => d.addressLine2],
  ["Parish", (d) => d.addressLine3],
  ["Phone (home)", (d) => d.phoneHome],
  ["Phone (work)", (d) => d.phoneWork],
  ["Phone (cell)", (d) => d.phoneCell],
  ["Email", (d) => d.email],
  ["Occupation", (d) => d.occupation],
  ["Membership signature", (d) => d.membershipSignature],
  ["Ministry", (d) => d.ministry],
  ["Place of work", (d) => d.placeOfWork],
  ["Accounting officer / dept.", (d) => d.accountingOfficer],
  ["Deduction starts", (d) => d.deductionStartMonth],
  ["Witness", (d) => d.witnessName],
  ["Agreed to membership terms", (d) => (d.agreeTerms ? "Yes" : "No")],
  ["Agreed to salary deduction", (d) => (d.agreeDeduction ? "Yes" : "No")],
];

function csvCell(value: string): string {
  // Stop Excel from running anything an applicant typed as a formula (e.g. "=HYPERLINK(...)").
  // Side effect: a phone typed as "+1 767..." shows as "'+1 767..." in the sheet.
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}

function buildApplicationCsv(data: MembershipFormData): string {
  const header = spreadsheetColumns.map(([label]) => csvCell(label)).join(",");
  const values = spreadsheetColumns.map(([, get]) => csvCell(String(get(data) ?? ""))).join(",");
  // The BOM makes Excel read accented names (e.g. "Bélizaire") correctly.
  return `\uFEFF${header}\r\n${values}\r\n`;
}

function spreadsheetFilename(data: MembershipFormData): string {
  const name = fullName(data).replace(/[^A-Za-z0-9]+/g, "-").replace(/^-|-$/g, "") || "applicant";
  const date = new Date().toLocaleDateString("en-CA", { timeZone: "America/Dominica" });
  return `DPSU-application-${name}-${date}.csv`;
}

function buildApplicantEmailHtml(data: MembershipFormData): string {
  return `
    <div style="font-family:Arial,Helvetica,sans-serif;color:#171717;">
      <h2 style="color:#2563eb;">Thank you for applying, ${escapeHtml(data.firstName)}!</h2>
      <p>We've received your application for membership with the Dominica Public Service Union (DPSU), along with your salary deduction authorization.</p>
      <p>A member of our team will review your application and follow up if anything further is needed.</p>
      <p style="margin-top:24px;color:#525252;font-size:14px;">If you did not submit this application, please contact us at dominicapsu@gmail.com.</p>
      <p style="margin-top:24px;">&mdash; Dominica Public Service Union</p>
    </div>
  `;
}

export async function POST(request: Request) {
  let data: MembershipFormData;
  try {
    data = await request.json();
  } catch {
    return Response.json({ ok: false, error: "Invalid request body." }, { status: 400 });
  }
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    return Response.json({ ok: false, error: "Invalid request body." }, { status: 400 });
  }

  // Honeypot tripped: pretend it worked so the bot doesn't retry, but send nothing.
  if (typeof data.website === "string" && data.website.trim() !== "") {
    return Response.json({ ok: true, confirmationSent: true });
  }

  const validationError = validateMembershipForm(data);
  if (validationError) {
    return Response.json({ ok: false, error: validationError }, { status: 400 });
  }

  const apiKey = process.env.RESEND_API_KEY;
  const fromEmail = process.env.RESEND_FROM_EMAIL || "DPSU Membership <onboarding@resend.dev>";
  const notificationEmail = process.env.DPSU_NOTIFICATION_EMAIL;

  if (!apiKey || !notificationEmail) {
    console.error(`Membership application from ${fullName(data)} received but email is not configured.`);
    return Response.json(
      { ok: false, error: "Email sending is not configured on the server yet." },
      { status: 500 }
    );
  }

  const resend = new Resend(apiKey);

  const [internalResult, applicantResult] = await Promise.allSettled([
    resend.emails.send({
      from: fromEmail,
      to: notificationEmail,
      subject: `New DPSU Membership Application: ${fullName(data)}`,
      html: buildInternalEmailHtml(data),
      attachments: [
        {
          filename: spreadsheetFilename(data),
          content: Buffer.from(buildApplicationCsv(data), "utf8"),
          contentType: "text/csv; charset=utf-8",
        },
      ],
    }),
    resend.emails.send({
      from: fromEmail,
      to: data.email,
      subject: "Your DPSU Membership Application Has Been Received",
      html: buildApplicantEmailHtml(data),
    }),
  ]);

  // Resend resolves with { data, error } instead of throwing on API errors,
  // so a fulfilled promise can still be a failed send.
  const failureReason = (result: typeof internalResult) =>
    result.status === "rejected" ? result.reason : result.value.error;
  const internalError = failureReason(internalResult);
  const applicantError = failureReason(applicantResult);

  if (internalError) {
    console.error(`Failed to send internal notification email for ${fullName(data)}:`, internalError);
  }
  if (applicantError) {
    console.error("Failed to send applicant confirmation email:", applicantError);
  }

  if (internalError) {
    // The union never received the application, so the applicant must not see "success".
    return Response.json({ ok: false, error: "We couldn't submit your application. Please try again shortly." }, { status: 502 });
  }

  return Response.json({ ok: true, confirmationSent: !applicantError });
}
