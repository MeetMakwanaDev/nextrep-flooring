export const DEFAULT_PAYMENT_TERMS_DAYS = 0;
export const PAYMENT_TERMS_DAY_OPTIONS = [0, 7, 15, 30, 45, 60] as const;

export function normalizePaymentTermsDays(value: number | string | null | undefined) {
  const parsed =
    typeof value === "number"
      ? value
      : typeof value === "string" && value.trim()
        ? Number(value)
        : DEFAULT_PAYMENT_TERMS_DAYS;

  if (!Number.isFinite(parsed)) return DEFAULT_PAYMENT_TERMS_DAYS;
  return Math.min(Math.max(Math.trunc(parsed), 0), 365);
}

export function formatPaymentTermsLabel(value: number | string | null | undefined) {
  const days = normalizePaymentTermsDays(value);
  return days > 0 ? `Net ${days}` : "Due on receipt";
}

export function getInvoiceDueDateFromTerms({
  invoiceDate,
  paymentTermsDays,
}: {
  invoiceDate: string | null | undefined;
  paymentTermsDays: number | string | null | undefined;
}) {
  if (!invoiceDate) return null;

  const datePart = invoiceDate.slice(0, 10);
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(datePart);
  if (!match) return null;

  const [, year, month, day] = match;
  const dueDate = new Date(
    Date.UTC(Number(year), Number(month) - 1, Number(day) + normalizePaymentTermsDays(paymentTermsDays))
  );

  if (Number.isNaN(dueDate.getTime())) return null;
  return dueDate.toISOString().slice(0, 10);
}
