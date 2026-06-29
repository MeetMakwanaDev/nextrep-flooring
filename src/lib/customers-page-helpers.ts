import { getDisplayPhone, getMisfiledContactName } from "@/lib/contact-fields";
import { formatCurrency, type InvoiceRow } from "@/lib/customer-financials";
import { cleanDisplayValue } from "@/lib/job-workflow";

export type CustomerRow = {
  id: string;
  name: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  city?: string | null;
  state?: string | null;
  notes: string | null;
  primary_contact_name?: string | null;
};

export type CustomerJobRow = {
  id: string;
  customer_id: string | null;
  job_number: number | null;
  status: string | null;
  closeout_state: string | null;
  closed_out_at: string | null;
  customer_not_ready_until: string | null;
  job_phase: string | null;
  material_type: string | null;
  material_details: string | null;
  quantity: number | null;
  unit: string | null;
  install_address: string | null;
  material_received: boolean | null;
  installer_id: string | null;
  packet_printed_at: string | null;
  dispatched_at: string | null;
  install_date: string | null;
  completion_date: string | null;
};

export type CustomerSearchRow = {
  customer: CustomerRow;
  openJobs: number;
  closedJobs: number;
  totalJobs: number;
  awaitingMaterialJobs: number;
  closeoutJobs: number;
  nextInstallDate: string | null;
  lastInstallDate: string | null;
  jobNumbers: Array<number | null>;
  openBalanceDue: number;
  openInvoiceCount: number;
  overdueInvoiceCount: number;
  openInvoiceRefs: string[];
  lastActivityDate: string | null;
  lastPaymentDate: string | null;
  lastPaymentAmount: number;
  phoneMissing: boolean;
  emailMissing: boolean;
  addressMissing: boolean;
};

export type CustomerDirectoryFilter = "all" | "active" | "balance" | "contact";
export type CustomerSearchSuggestion = {
  value: string;
  category: string;
  detail: string;
  href: string;
  key: string;
  priority: number;
};

export const CUSTOMER_SEARCH_SUGGESTION_LIMIT = 12;
export const CUSTOMER_RESULT_LIMIT = 36;

export function formatDateLabel(value: string | null | undefined) {
  if (!value) return "--";
  return new Date(`${value}T00:00:00`).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function formatShortDateLabel(value: string | null | undefined) {
  if (!value) return "--";
  return new Date(`${value.slice(0, 10)}T00:00:00`).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function normalizeSearch(value: string | null | undefined) {
  return cleanDisplayValue(value).toLowerCase();
}

export function normalizeDigits(value: string | null | undefined) {
  return cleanDisplayValue(value).replace(/\D/g, "");
}

export function getTextSearchTerms(value: string) {
  const term = normalizeSearch(value);
  if (!term) return [];

  const withNumberWords = term
    .replace(/\bone\b/g, "1")
    .replace(/\btwo\b/g, "2")
    .replace(/\bthree\b/g, "3")
    .replace(/\bfour\b/g, "4")
    .replace(/\bfive\b/g, "5")
    .replace(/\bsix\b/g, "6")
    .replace(/\bseven\b/g, "7")
    .replace(/\beight\b/g, "8")
    .replace(/\bnine\b/g, "9");

  return Array.from(new Set([term, withNumberWords]));
}

export function shouldUseNumericSearch(value: string) {
  const cleaned = cleanDisplayValue(value);
  const digits = normalizeDigits(cleaned);
  if (digits.length < 3) return false;

  const letters = cleaned.replace(/[^a-z]/gi, "").toLowerCase();
  return !letters;
}

export function getCustomerDisplayName(customer: CustomerRow) {
  const customerName = cleanDisplayValue(customer.name);
  const misfiledContactName = getMisfiledContactName(customer.phone);

  if (
    misfiledContactName &&
    customerName &&
    !customerName.toLowerCase().includes(misfiledContactName.toLowerCase())
  ) {
    return `${customerName} ${misfiledContactName}`;
  }

  return customerName || "Unnamed Customer";
}

export function getCustomerInitials(customer: CustomerRow) {
  const name = getCustomerDisplayName(customer);
  const parts = name.split(/\s+/).filter(Boolean);
  const initials = parts.length > 1 ? `${parts[0][0]}${parts[1][0]}` : name.slice(0, 2);
  return initials.toUpperCase();
}

export function getCustomerAvatarClass(id: string) {
  const palette = [
    "bg-blue-100 text-blue-700",
    "bg-emerald-100 text-emerald-700",
    "bg-amber-100 text-amber-800",
    "bg-violet-100 text-violet-700",
    "bg-rose-100 text-rose-700",
    "bg-sky-100 text-sky-700",
  ];
  const colorIndex = id.split("").reduce((total, char) => total + char.charCodeAt(0), 0);
  return palette[colorIndex % palette.length];
}

export function getCustomerLocation(customer: CustomerRow) {
  const city = cleanDisplayValue(customer.city);
  const state = cleanDisplayValue(customer.state);
  if (city && state) return `${city}, ${state}`;
  return city || state || cleanDisplayValue(customer.address) || "No location saved";
}

export function getCustomerAddressBlock(customer: CustomerRow) {
  return [
    cleanDisplayValue(customer.address),
    [cleanDisplayValue(customer.city), cleanDisplayValue(customer.state)].filter(Boolean).join(", "),
  ]
    .filter(Boolean)
    .join("\n");
}

export function getInvoiceReference(invoice: InvoiceRow) {
  const rawReference = cleanDisplayValue(invoice.invoice_number) || cleanDisplayValue(invoice.xero_invoice_id);
  return rawReference.split(",").map((part) => cleanDisplayValue(part)).filter(Boolean)[0] || "";
}

export function getCustomerSearchText(row: CustomerSearchRow) {
  return [
    getCustomerDisplayName(row.customer),
    row.customer.primary_contact_name,
    row.customer.name,
    row.customer.phone,
    getDisplayPhone(row.customer.phone),
    row.customer.email,
  ]
    .map((value) => normalizeSearch(value))
    .filter(Boolean)
    .join(" ");
}

export function getCustomerSearchRank(row: CustomerSearchRow, term: string) {
  if (!term) {
    return row.openJobs > 0 ? 0 : row.closeoutJobs > 0 ? 1 : row.nextInstallDate ? 2 : 3;
  }

  const name = normalizeSearch(row.customer.name);
  const phone = normalizeSearch(getDisplayPhone(row.customer.phone) || row.customer.phone);
  const email = normalizeSearch(row.customer.email);

  if (name.startsWith(term)) return 0;
  if (name.includes(term)) return 1;
  if (phone.includes(term) || email.includes(term)) return 2;
  return 3;
}

export function getJobDisplayNumber(job: CustomerJobRow) {
  return job.job_number ? String(job.job_number) : "Unnumbered";
}

export function getJobMaterialLabel(job: CustomerJobRow) {
  return [cleanDisplayValue(job.material_type), cleanDisplayValue(job.material_details)]
    .filter(Boolean)
    .join(" / ") || "Work order";
}

export function getJobQuantityLabel(job: CustomerJobRow) {
  if (!job.quantity) return "";
  return `${job.quantity} ${cleanDisplayValue(job.unit) || ""}`.trim();
}

export function getSimpleJobStatusClass(status: string | null | undefined) {
  const normalized = cleanDisplayValue(status).toLowerCase();
  if (normalized.includes("complete") || normalized.includes("closed")) {
    return "bg-emerald-50 text-emerald-700";
  }
  if (normalized.includes("schedule") || normalized.includes("install")) {
    return "bg-blue-50 text-blue-700";
  }
  if (normalized.includes("await") || normalized.includes("pending")) {
    return "bg-amber-50 text-amber-800";
  }
  return "bg-slate-100 text-slate-600";
}

export function getCustomerDirectorySuggestions(rows: CustomerSearchRow[], search: string): CustomerSearchSuggestion[] {
  const textTerms = getTextSearchTerms(search);
  const term = textTerms[0] ?? "";
  const termDigits = normalizeDigits(search);
  const useNumericSearch = shouldUseNumericSearch(search);
  const suggestions = new Map<string, CustomerSearchSuggestion>();

  rows.forEach((row) => {
    const displayName = getCustomerDisplayName(row.customer);
    const primaryContactName = cleanDisplayValue(row.customer.primary_contact_name);
    const phone = getDisplayPhone(row.customer.phone);
    const balanceDetail =
      row.openBalanceDue > 0.01
        ? `${row.overdueInvoiceCount > 0 ? "Overdue balance" : "Open balance"} ${formatCurrency(row.openBalanceDue)}`
        : "";
    const detail = [
      phone,
      primaryContactName && primaryContactName.toLowerCase() !== displayName.toLowerCase()
        ? `Contact ${primaryContactName}`
        : "",
      cleanDisplayValue(row.customer.email),
      row.openJobs > 0 ? `${row.openJobs} open job${row.openJobs === 1 ? "" : "s"}` : "",
      balanceDetail,
      row.nextInstallDate ? `Next ${formatDateLabel(row.nextInstallDate)}` : "",
    ]
      .filter(Boolean)
      .join(" / ");

    const key = `customer:${row.customer.id}`;
    if (!suggestions.has(key)) {
      suggestions.set(key, {
        value: displayName,
        category: "Customer",
        detail,
        href: `/customers/${row.customer.id}`,
        key,
        priority: row.openJobs > 0 ? 0 : row.closeoutJobs > 0 ? 1 : 2,
      });
    }
  });

  return Array.from(suggestions.values())
    .filter((suggestion) => {
      if (textTerms.length === 0 && !useNumericSearch) return false;
      const haystack = `${suggestion.value} ${suggestion.category} ${suggestion.detail}`.toLowerCase();
      const suggestionDigits = normalizeDigits(`${suggestion.value} ${suggestion.detail}`);
      return (
        textTerms.some((textTerm) => haystack.includes(textTerm)) ||
        Boolean(useNumericSearch && termDigits && suggestionDigits.includes(termDigits))
      );
    })
    .sort((left, right) => {
      const leftValue = left.value.toLowerCase();
      const rightValue = right.value.toLowerCase();
      const leftStarts = term && leftValue.startsWith(term) ? 0 : 1;
      const rightStarts = term && rightValue.startsWith(term) ? 0 : 1;
      return leftStarts - rightStarts || left.priority - right.priority || left.value.localeCompare(right.value);
    })
    .slice(0, CUSTOMER_SEARCH_SUGGESTION_LIMIT);
}

export function filterCustomerDirectoryRows(
  rows: CustomerSearchRow[],
  filter: CustomerDirectoryFilter,
  search: string
) {
  const textTerms = getTextSearchTerms(search);
  const term = textTerms[0] ?? "";
  const termDigits = normalizeDigits(search);
  const useNumericSearch = shouldUseNumericSearch(search);

  return rows
    .filter((row) => {
      if (filter === "active" && row.openJobs <= 0) return false;
      if (filter === "balance" && row.openBalanceDue <= 0.01) return false;
      if (filter === "contact" && !row.phoneMissing && !row.emailMissing && !row.addressMissing) {
        return false;
      }
      if (!term && !useNumericSearch) return true;
      const haystack = getCustomerSearchText(row);
      const phoneDigits = normalizeDigits(row.customer.phone);
      return (
        textTerms.some((textTerm) => haystack.includes(textTerm)) ||
        Boolean(useNumericSearch && termDigits && phoneDigits.includes(termDigits))
      );
    })
    .sort((left, right) => {
      const rankDifference = getCustomerSearchRank(left, term) - getCustomerSearchRank(right, term);
      if (rankDifference !== 0) return rankDifference;
      if (right.openJobs !== left.openJobs) return right.openJobs - left.openJobs;
      if (right.closeoutJobs !== left.closeoutJobs) return right.closeoutJobs - left.closeoutJobs;
      if (left.nextInstallDate && right.nextInstallDate && left.nextInstallDate !== right.nextInstallDate) {
        return left.nextInstallDate.localeCompare(right.nextInstallDate);
      }
      if (left.nextInstallDate && !right.nextInstallDate) return -1;
      if (!left.nextInstallDate && right.nextInstallDate) return 1;
      return getCustomerDisplayName(left.customer).localeCompare(getCustomerDisplayName(right.customer));
    });
}
