import {
  getDisplayPhone,
  getOptionalEmailError,
  getOptionalPhoneError,
} from "@/lib/contact-fields";
import {
  INSTALLER_PAY_STATUS,
  formatWeekEndingReference,
  getInstallerPayStatusLabel,
  getUsableInstallerPayLineSnapshot,
  type InstallerPayLineSnapshot,
} from "@/lib/installer-pay";
import { cleanDisplayValue, isJobOpen } from "@/lib/job-workflow";
import { getOperationalWorkOrderNumber } from "@/lib/operational-workspace";

export type Installer = {
  id: string;
  created_at: string;
  name: string | null;
  company: string | null;
  phone: string | null;
  email: string | null;
  notes: string | null;
};

export type InstallerDocument = {
  name: string;
  path: string;
  created_at?: string | null;
  type: string;
};

export type InstallerLinkedJob = {
  id: string;
  job_number: number | null;
  material_type: string | null;
  status: string | null;
  job_phase: string | null;
  install_date: string | null;
  completion_date: string | null;
  customers?:
    | {
        name: string | null;
      }[]
    | {
        name: string | null;
      }
    | null;
};

export type InstallerPayReview = {
  id: string;
  job_id: string;
  work_date: string | null;
  status: string | null;
  estimated_pay: number | string | null;
  approved_pay: number | string | null;
  review_notes: string | null;
  pay_line_notes?: Record<string, string> | null;
  pay_line_snapshot?: InstallerPayLineSnapshot[] | null;
  approved_at: string | null;
  exported_at: string | null;
  jobs?:
    | {
        id: string;
        job_number: number | null;
        material_type?: string | null;
        customers?:
          | {
              name: string | null;
            }[]
          | {
              name: string | null;
            }
          | null;
      }[]
    | {
        id: string;
        job_number: number | null;
        material_type?: string | null;
        customers?:
          | {
              name: string | null;
            }[]
          | {
              name: string | null;
            }
          | null;
      }
    | null;
};

export type InstallerPayWeekSummary = {
  weekStart: string;
  weekEnd: string;
  rows: InstallerPayReview[];
  approvedTotal: number;
  readyTotal: number;
  exportedTotal: number;
};

export type InstallerLinkedJobStats = {
  totalJobs: number;
  openJobs: number;
  closedJobs: number;
};

export type InstallerPayFinancialSummary = {
  weekly: InstallerPayWeekSummary[];
  approvedRows: InstallerPayReview[];
  readyRows: InstallerPayReview[];
  exportedRows: InstallerPayReview[];
  approvedTotal: number;
  readyTotal: number;
  exportedTotal: number;
};

export type InstallerProfileFocus = "name" | "company" | "phone" | "email";
export type LinkedWorkFilter = "open" | "recent_closed" | "all";
export type InstallerProfileTab = "profile" | "financials" | "documents";
export type InstallerDetailCardDisplayRow = {
  label: string;
  detail?: string;
  tone?: "good" | "warn" | "neutral";
};
export type InstallerProfileSavePayload = {
  name: string;
  company: string | null;
  phone: string | null;
  email: string | null;
  notes: string | null;
};
export type InstallerProfileSaveModel =
  | {
      ok: true;
      payload: InstallerProfileSavePayload;
    }
  | {
      ok: false;
      error: string;
    };

export const DOCUMENT_TYPE_OPTIONS = [
  "Profile Photo",
  "Insurance",
  "License",
  "W9",
  "Agreement",
  "Other",
];
export const REQUIRED_INSTALLER_DOCUMENT_TYPES = ["Insurance", "W9", "Agreement"];
export const PROFILE_PHOTO_PREFIX = "profile-photo__";

export function isInstallerProfileFocus(value: string | null): value is InstallerProfileFocus {
  return value === "name" || value === "company" || value === "phone" || value === "email";
}

export function isInstallerDocumentType(value: string | null): value is string {
  return Boolean(value && DOCUMENT_TYPE_OPTIONS.includes(value));
}

export function isLinkedWorkFilter(value: string | null): value is LinkedWorkFilter {
  return value === "open" || value === "recent_closed" || value === "all";
}

export function parseLinkedWorkFilter(value: string | null): LinkedWorkFilter | undefined {
  if (value === "closed") return "recent_closed";
  return isLinkedWorkFilter(value) ? value : undefined;
}

export function isInstallerProfileTab(value: string | null): value is InstallerProfileTab {
  return value === "profile" || value === "financials" || value === "documents";
}

export function getInstallerDocumentUrl(installerId: string, filePath: string) {
  return `/api/documents/installer/${encodeURIComponent(installerId)}?path=${encodeURIComponent(filePath)}`;
}

export function parseInstallerDocumentType(fileName: string) {
  if (fileName.startsWith(PROFILE_PHOTO_PREFIX)) return "Profile Photo";

  const [prefix] = fileName.split("__");
  const normalized = cleanDisplayValue(prefix);
  if (!normalized) return "Other";
  return DOCUMENT_TYPE_OPTIONS.includes(normalized) ? normalized : "Other";
}

export function getInstallerDocumentDisplayName(fileName: string) {
  const delimiterIndex = fileName.indexOf("__");
  const storedName = delimiterIndex >= 0 ? fileName.slice(delimiterIndex + 2) : fileName;
  return (storedName || fileName).replace(/^\d{10,14}-/, "");
}

export function buildInstallerProfileSaveModel({
  company,
  email,
  name,
  notes,
  phone,
  profileEditing,
}: {
  company: string;
  email: string;
  name: string;
  notes: string;
  phone: string;
  profileEditing: boolean;
}): InstallerProfileSaveModel {
  if (!profileEditing) {
    return { ok: false, error: "Start editing before saving installer details." };
  }

  const cleanedName = cleanDisplayValue(name);
  const cleanedPhone = cleanDisplayValue(phone);
  const cleanedEmail = cleanDisplayValue(email);

  if (!cleanedName) {
    return { ok: false, error: "Installer name is required." };
  }

  const phoneError = getOptionalPhoneError(cleanedPhone, "Installer phone");
  if (phoneError) return { ok: false, error: phoneError };

  const emailError = getOptionalEmailError(cleanedEmail, "Installer email");
  if (emailError) return { ok: false, error: emailError };

  return {
    ok: true,
    payload: {
      name: cleanedName,
      company: cleanDisplayValue(company) || null,
      phone: cleanedPhone || null,
      email: cleanedEmail || null,
      notes: cleanDisplayValue(notes) || null,
    },
  };
}

export function formatLinkedJobDate(value: string | null | undefined) {
  if (!value) return "No install date";

  return new Date(`${value}T00:00:00`).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function parseInstallerPayAmount(value: number | string | null | undefined) {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value !== "string") return 0;
  const parsed = Number.parseFloat(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function formatInstallerPayMoney(value: number | string | null | undefined) {
  return parseInstallerPayAmount(value).toLocaleString(undefined, {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
  });
}

export function escapePrintHtml(value: string | number | null | undefined) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

export function addDateDays(dateString: string, days: number) {
  const date = new Date(`${dateString}T00:00:00`);
  date.setDate(date.getDate() + days);
  return date.toISOString().slice(0, 10);
}

export function getInstallerPayWeekStart(dateString: string | null | undefined) {
  if (!dateString) return "";
  const date = new Date(`${dateString}T00:00:00`);
  if (Number.isNaN(date.getTime())) return "";
  const day = date.getDay();
  const mondayOffset = day === 0 ? -6 : 1 - day;
  date.setDate(date.getDate() + mondayOffset);
  return date.toISOString().slice(0, 10);
}

export function getInstallerPayReviewJob(review: InstallerPayReview) {
  return Array.isArray(review.jobs) ? review.jobs[0] : review.jobs;
}

export function getInstallerPayReviewCustomerName(review: InstallerPayReview) {
  const job = getInstallerPayReviewJob(review);
  const customers = job?.customers;
  const customer = Array.isArray(customers) ? customers[0] : customers;
  return cleanDisplayValue(customer?.name) || "--";
}

export function getLinkedInstallerCustomerName(linkedJob: InstallerLinkedJob) {
  return (
    cleanDisplayValue(
      Array.isArray(linkedJob.customers)
        ? linkedJob.customers[0]?.name
        : linkedJob.customers?.name
    ) || "Customer not set"
  );
}

export function getInstallerPayReviewJobNumber(review: InstallerPayReview) {
  return getInstallerPayReviewJob(review)?.job_number ?? null;
}

export function getInstallerPayReviewWorkOrderNumber(review: InstallerPayReview) {
  const job = getInstallerPayReviewJob(review);
  if (!job) return "--";

  return getOperationalWorkOrderNumber({
    id: job.id,
    job_number: job.job_number,
    material_type: job.material_type ?? null,
    install_date: review.work_date,
  });
}

export function getInstallerLinkedWorkOrderNumber(job: InstallerLinkedJob) {
  return getOperationalWorkOrderNumber({
    id: job.id,
    job_number: job.job_number,
    material_type: job.material_type,
    install_date: job.install_date,
  });
}

export function getLocalInstallerDateTime(value: string | null) {
  const dateValue = cleanDisplayValue(value);
  if (!dateValue) return null;
  const time = new Date(`${dateValue}T00:00:00`).getTime();
  return Number.isFinite(time) ? time : null;
}

export function isLinkedJobCloseoutPending(linkedJob: InstallerLinkedJob) {
  const status = cleanDisplayValue(linkedJob.status).toLowerCase();
  const phase = cleanDisplayValue(linkedJob.job_phase).toLowerCase();

  return (
    status.includes("closeout") ||
    status.includes("completion") ||
    phase.includes("closeout") ||
    phase.includes("completion")
  );
}

export function isMissingInstallerPayLineColumns(error: { message?: string | null; details?: string | null } | null) {
  const text = `${error?.message ?? ""} ${error?.details ?? ""}`.toLowerCase();
  return text.includes("pay_line_notes") || text.includes("pay_line_snapshot");
}

export function buildInstallerDocumentStatusRows(documentCounts: Map<string, number>): InstallerDetailCardDisplayRow[] {
  const documentStatusRow = (type: string, label: string): InstallerDetailCardDisplayRow => {
    const count = documentCounts.get(type) || 0;
    return {
      label: `${label}: ${count > 0 ? "On file" : "Missing"}`,
      detail: count > 1 ? `${count} files` : "",
      tone: count > 0 ? "good" : "warn",
    };
  };

  return [
    documentStatusRow("Insurance", "Insurance"),
    documentStatusRow("W9", "W-9"),
    documentStatusRow("Agreement", "Agreement"),
    documentStatusRow("License", "License / certificate"),
  ];
}

export function buildInstallerSetupRows({
  activePayRateCount,
  installer,
  requiredDocumentMissing,
}: {
  activePayRateCount: number | null;
  installer: Installer | null;
  requiredDocumentMissing: string[];
}): InstallerDetailCardDisplayRow[] {
  if (!installer) return [];

  const missingProfileFields = [
    cleanDisplayValue(installer.name) ? "" : "name",
    cleanDisplayValue(installer.company) ? "" : "company",
    getDisplayPhone(installer.phone) ? "" : "phone",
    cleanDisplayValue(installer.email) ? "" : "email",
  ].filter(Boolean);

  const rows: InstallerDetailCardDisplayRow[] = [
    {
      label:
        missingProfileFields.length > 0
          ? `Profile missing: ${missingProfileFields.join(", ")}`
          : "Profile complete",
      tone: missingProfileFields.length > 0 ? "warn" : "good",
    },
    {
      label:
        requiredDocumentMissing.length > 0
          ? `Required docs missing: ${requiredDocumentMissing.join(", ")}`
          : "Required docs complete",
      tone: requiredDocumentMissing.length > 0 ? "warn" : "good",
    },
  ];

  if (activePayRateCount === null) {
    rows.push({ label: "Pay rate book unavailable", tone: "warn" });
  } else {
    rows.push({
      label:
        activePayRateCount > 0
          ? `Pay rate book active (${activePayRateCount} rates)`
          : "Pay rate book empty",
      tone: activePayRateCount > 0 ? "good" : "warn",
    });
  }

  return rows;
}

export function buildInstallerWorkloadRows({
  linkedJobs,
  readyPayTotal,
  approvedPayTotal,
  today = new Date(),
}: {
  linkedJobs: InstallerLinkedJob[];
  readyPayTotal: number;
  approvedPayTotal: number;
  today?: Date;
}): InstallerDetailCardDisplayRow[] {
  const todayStart = new Date(today);
  todayStart.setHours(0, 0, 0, 0);

  const openAssignedJobs = linkedJobs.filter((job) =>
    isJobOpen({ status: job.status, job_phase: job.job_phase })
  );
  const upcomingJobs = openAssignedJobs
    .map((job) => ({ job, time: getLocalInstallerDateTime(job.install_date) }))
    .filter((row): row is { job: InstallerLinkedJob; time: number } => row.time !== null && row.time >= todayStart.getTime())
    .sort((left, right) => left.time - right.time);
  const nextJob = upcomingJobs[0]?.job ?? null;
  const closeoutPendingJobs = openAssignedJobs.filter(isLinkedJobCloseoutPending).length;
  const openPayTotal = readyPayTotal + approvedPayTotal;

  return [
    {
      label: nextJob
        ? `Next: ${getInstallerLinkedWorkOrderNumber(nextJob)} on ${formatLinkedJobDate(nextJob.install_date)}`
        : "No upcoming scheduled work",
      detail: nextJob ? getLinkedInstallerCustomerName(nextJob) : "",
      tone: nextJob ? "neutral" : "good",
    },
    {
      label: `Open assigned POs: ${openAssignedJobs.length}`,
      tone: openAssignedJobs.length > 0 ? "neutral" : "good",
    },
    {
      label: `Closeout pending: ${closeoutPendingJobs}`,
      tone: closeoutPendingJobs > 0 ? "warn" : "good",
    },
    {
      label: `Open pay: ${formatInstallerPayMoney(openPayTotal)}`,
      tone: openPayTotal > 0 ? "warn" : "good",
    },
  ];
}

export function isApprovedInstallerPayStatus(status: string | null | undefined) {
  return status === INSTALLER_PAY_STATUS.APPROVED;
}

export function getInstallerLinkedJobStats(linkedJobs: InstallerLinkedJob[]): InstallerLinkedJobStats {
  const openJobs = linkedJobs.filter((job) =>
    isJobOpen({ status: job.status, job_phase: job.job_phase })
  ).length;

  return {
    totalJobs: linkedJobs.length,
    openJobs,
    closedJobs: Math.max(linkedJobs.length - openJobs, 0),
  };
}

export function summarizeInstallerPayReviews(payReviews: InstallerPayReview[]): InstallerPayFinancialSummary {
  const groups = new Map<string, InstallerPayWeekSummary>();

  payReviews.forEach((review) => {
    const weekStart = getInstallerPayWeekStart(review.work_date);
    if (!weekStart) return;
    const weekEnd = addDateDays(weekStart, 5);
    const current =
      groups.get(weekStart) ??
      {
        weekStart,
        weekEnd,
        rows: [],
        approvedTotal: 0,
        readyTotal: 0,
        exportedTotal: 0,
      };

    const amount = parseInstallerPayAmount(review.approved_pay);
    current.rows.push(review);
    if (isApprovedInstallerPayStatus(review.status)) current.approvedTotal += amount;
    if (review.status === INSTALLER_PAY_STATUS.READY) current.readyTotal += amount;
    if (review.status === INSTALLER_PAY_STATUS.EXPORTED) current.exportedTotal += amount;
    groups.set(weekStart, current);
  });

  const weekly = Array.from(groups.values()).sort((left, right) =>
    right.weekStart.localeCompare(left.weekStart)
  );
  const approvedRows = payReviews.filter((review) => isApprovedInstallerPayStatus(review.status));
  const readyRows = payReviews.filter((review) => review.status === INSTALLER_PAY_STATUS.READY);
  const exportedRows = payReviews.filter((review) => review.status === INSTALLER_PAY_STATUS.EXPORTED);

  return {
    weekly,
    approvedRows,
    readyRows,
    exportedRows,
    approvedTotal: approvedRows.reduce((total, row) => total + parseInstallerPayAmount(row.approved_pay), 0),
    readyTotal: readyRows.reduce((total, row) => total + parseInstallerPayAmount(row.approved_pay), 0),
    exportedTotal: exportedRows.reduce((total, row) => total + parseInstallerPayAmount(row.approved_pay), 0),
  };
}

export function getInstallerPayReviewDisplayNote(review: InstallerPayReview) {
  const note = cleanDisplayValue(review.review_notes);
  if (!note) return "";
  const normalizedNote = note.toLowerCase();
  if (normalizedNote.startsWith("catch-up from xero")) return "";
  if (normalizedNote.startsWith("reopened for week ending")) return "";
  return note;
}

export function getInstallerPayReviewDisplayLines(review: InstallerPayReview): InstallerPayLineSnapshot[] {
  const snapshotLines = getUsableInstallerPayLineSnapshot(review.pay_line_snapshot);
  if (snapshotLines.length > 0) return snapshotLines;

  const displayNote = getInstallerPayReviewDisplayNote(review);
  const shortNote = displayNote.length > 0 && displayNote.length <= 90 ? displayNote : "";

  return [
    {
      id: `${review.id}:reviewed-pay`,
      work: "Reviewed installer pay",
      quantity: "1",
      rate: formatInstallerPayMoney(review.approved_pay),
      detail: "",
      note: shortNote || "Line detail not captured. Reopen this week in Installer Pay to rebuild pay lines.",
      amount: parseInstallerPayAmount(review.approved_pay),
    },
  ];
}

export function buildInstallerPayWeekPrintHtml({
  installer,
  week,
}: {
  installer: Installer | null;
  week: InstallerPayWeekSummary;
}) {
  const installerName = cleanDisplayValue(installer?.name) || "Installer";
  const companyName = cleanDisplayValue(installer?.company);
  const contactLine = [getDisplayPhone(installer?.phone), cleanDisplayValue(installer?.email)]
    .filter(Boolean)
    .join(" / ");
  const rows = [...week.rows].sort((left, right) => {
    const dateCompare = (left.work_date ?? "").localeCompare(right.work_date ?? "");
    if (dateCompare !== 0) return dateCompare;
    return String(getInstallerPayReviewJobNumber(left) ?? "").localeCompare(
      String(getInstallerPayReviewJobNumber(right) ?? "")
    );
  });
  const billRows = rows.filter(
    (review) => review.status === INSTALLER_PAY_STATUS.APPROVED || review.status === INSTALLER_PAY_STATUS.EXPORTED
  );
  const totalLabel = formatInstallerPayMoney(week.approvedTotal + week.exportedTotal);
  const title = `${installerName} ${formatWeekEndingReference(week.weekEnd)}`;
  const billMarkup = rows
    .map((review) => {
      const amount = parseInstallerPayAmount(review.approved_pay);
      const lineSnapshot = getUsableInstallerPayLineSnapshot(review.pay_line_snapshot);
      const note = getInstallerPayReviewDisplayNote(review);
      const lines =
        lineSnapshot.length > 0
          ? lineSnapshot
          : [
              {
                id: `${review.id}:reviewed-pay`,
                work: "Reviewed installer pay",
                quantity: "1",
                rate: formatInstallerPayMoney(amount),
                detail: "",
                note:
                  note.length > 140
                    ? "Historical bill note on file. Reopen and save this week from Installer Pay to rebuild line-item detail."
                    : note,
                amount,
              },
            ];
      const jobTotal = lines.reduce((total, line) => total + parseInstallerPayAmount(line.amount), 0);
      const customer = getInstallerPayReviewCustomerName(review);
      const workOrder = getInstallerPayReviewWorkOrderNumber(review);

      return `
        <section class="bill-job">
          <div class="bill-job-header">
            <div>
              <strong>${escapePrintHtml(customer)}</strong>
              <span>${escapePrintHtml(workOrder)} / ${escapePrintHtml(formatLinkedJobDate(review.work_date))}</span>
            </div>
            <div class="status">${escapePrintHtml(getInstallerPayStatusLabel(review.status))}</div>
            <div class="amount">${escapePrintHtml(formatInstallerPayMoney(jobTotal))}</div>
          </div>
          <table>
            <thead>
              <tr>
                <th>Work Performed</th>
                <th>Qty</th>
                <th>Rate</th>
                <th class="amount">Pay</th>
              </tr>
            </thead>
            <tbody>
              ${lines
                .map(
                  (line) => `
                    <tr>
                      <td>${escapePrintHtml(line.work)}${
                        line.detail || line.note
                          ? `<br><span class="muted">${escapePrintHtml([line.detail, line.note].filter(Boolean).join(" / "))}</span>`
                          : ""
                      }</td>
                      <td>${escapePrintHtml(line.quantity || "--")}</td>
                      <td>${escapePrintHtml(line.rate || "--")}</td>
                      <td class="amount">${escapePrintHtml(formatInstallerPayMoney(line.amount))}</td>
                    </tr>
                  `
                )
                .join("")}
            </tbody>
          </table>
        </section>
      `;
    })
    .join("");

  return `<!doctype html>
    <html>
      <head>
        <meta charset="utf-8" />
        <title>${escapePrintHtml(title)}</title>
        <style>
          * { box-sizing: border-box; }
          body {
            margin: 0;
            color: #14212b;
            font-family: Arial, Helvetica, sans-serif;
            background: #f5f7f8;
          }
          .sheet {
            width: min(920px, calc(100vw - 28px));
            margin: 18px auto;
            background: #fff;
            border: 1px solid #d8e0e4;
            padding: 22px;
          }
          .eyebrow {
            color: #6c7b86;
            font-size: 12px;
            font-weight: 700;
            letter-spacing: 0.18em;
            text-transform: uppercase;
          }
          h1 {
            font-size: 22px;
            line-height: 1.15;
            margin: 6px 0 3px;
          }
          .header-line {
            font-size: 13px;
            line-height: 1.35;
          }
          .muted { color: #6c7b86; }
          .summary {
            display: grid;
            grid-template-columns: minmax(0, 1fr) auto;
            gap: 14px;
            align-items: end;
            border-bottom: 1px solid #d8e0e4;
            border-top: 1px solid #d8e0e4;
            margin: 14px 0;
            padding: 10px 0;
          }
          .summary-details {
            display: flex;
            flex-wrap: wrap;
            gap: 14px 28px;
          }
          .summary-item span,
          .summary-total span {
            color: #6c7b86;
            display: block;
            font-size: 10px;
            font-weight: 700;
            letter-spacing: 0.14em;
            margin-bottom: 4px;
            text-transform: uppercase;
          }
          .summary-item strong {
            display: block;
            font-size: 13px;
            font-weight: 700;
            line-height: 1.3;
          }
          .summary-total {
            min-width: 150px;
            text-align: right;
          }
          .summary-total strong {
            display: block;
            font-size: 17px;
            line-height: 1.2;
          }
          .bill-job {
            border: 1px solid #d8e0e4;
            margin-top: 10px;
            page-break-inside: avoid;
          }
          .bill-job-header {
            align-items: start;
            background: #f7f9fb;
            border-bottom: 1px solid #d8e0e4;
            display: grid;
            gap: 12px;
            grid-template-columns: minmax(0, 1fr) auto auto;
            padding: 9px 10px;
          }
          .bill-job-header strong {
            display: block;
            font-size: 12px;
          }
          .bill-job-header span {
            color: #6c7b86;
            display: block;
            font-size: 11px;
            margin-top: 2px;
          }
          .status {
            color: #6c7b86;
            font-size: 10px;
            font-weight: 700;
            letter-spacing: 0.12em;
            text-transform: uppercase;
          }
          table {
            border-collapse: collapse;
            width: 100%;
          }
          th {
            color: #6c7b86;
            font-size: 10px;
            letter-spacing: 0.14em;
            text-align: left;
            text-transform: uppercase;
          }
          th, td {
            border-bottom: 1px solid #d8e0e4;
            padding: 7px 9px;
            vertical-align: top;
          }
          tr:last-child td { border-bottom: 0; }
          td { font-size: 11px; line-height: 1.32; }
          .amount { font-weight: 700; text-align: right; white-space: nowrap; }
          .footer {
            border-top: 1px solid #d8e0e4;
            color: #6c7b86;
            font-size: 11px;
            margin-top: 18px;
            padding-top: 10px;
          }
          @media print {
            body { background: #fff; }
            .sheet { border: 0; margin: 0; padding: 0; width: 100%; }
          }
          @media (max-width: 680px) {
            .summary { grid-template-columns: 1fr; }
            .summary-total { text-align: left; }
          }
        </style>
      </head>
      <body>
        <main class="sheet">
          <div class="eyebrow">${escapePrintHtml(formatWeekEndingReference(week.weekEnd))}</div>
          <h1>${escapePrintHtml(installerName)}</h1>
          ${companyName ? `<div class="muted header-line">${escapePrintHtml(companyName)}</div>` : ""}
          ${contactLine ? `<div class="muted header-line">${escapePrintHtml(contactLine)}</div>` : ""}
          <div class="summary">
            <div class="summary-details">
              <div class="summary-item">
                <span>Week</span>
                <strong>${escapePrintHtml(formatLinkedJobDate(week.weekStart))} - ${escapePrintHtml(formatLinkedJobDate(week.weekEnd))}</strong>
              </div>
              <div class="summary-item">
                <span>Rows</span>
                <strong>${week.rows.length} total / ${billRows.length} billable</strong>
              </div>
            </div>
            <div class="summary-total">
              <span>Total Bill</span>
              <strong>${escapePrintHtml(totalLabel)}</strong>
            </div>
          </div>
          ${billMarkup}
          <div class="footer">
            Generated from Next Step Flooring installer pay. Ready total: ${escapePrintHtml(formatInstallerPayMoney(week.readyTotal))}. Exported total: ${escapePrintHtml(formatInstallerPayMoney(week.exportedTotal))}.
          </div>
        </main>
      </body>
    </html>`;
}
