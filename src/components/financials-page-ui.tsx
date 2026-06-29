import Link from "next/link";
import type { ReactNode } from "react";
import { FeedbackMessage } from "@/components/feedback-state";
import {
  EMPTY_JOB_SUMMARY,
  cleanDisplayValue,
  type JobSummary,
} from "@/lib/financials-page-helpers";

export function FinancialField({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <label className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
        {label}
      </label>
      {children}
    </div>
  );
}

export function JobCountLinks({
  customerId,
  summary,
}: {
  customerId: string;
  summary?: JobSummary;
}) {
  const counts = summary || EMPTY_JOB_SUMMARY;
  const label =
    counts.open > 0
      ? `${counts.open} open job${counts.open === 1 ? "" : "s"}`
      : counts.total > 0
        ? `${counts.total} job${counts.total === 1 ? "" : "s"}`
        : "No jobs";
  const href =
    counts.open > 0
      ? `/jobs?customerId=${customerId}&view=open`
      : `/jobs?customerId=${customerId}&view=all`;

  return (
    <div className="flex flex-wrap gap-1.5">
      <Link
        href={href}
        className="text-xs font-semibold text-blue-700 underline-offset-4 hover:underline"
      >
        {label}
      </Link>
    </div>
  );
}

export function FinancialStatusBadge({
  status,
  balance,
}: {
  status: string | null;
  balance: number;
}) {
  const cleanStatus = cleanDisplayValue(status);
  const label =
    balance < -0.01
      ? "Credit"
      : balance <= 0.01
        ? cleanStatus || "Paid"
        : cleanStatus || "Open";
  const normalized = label.toLowerCase();
  const className =
    normalized === "overdue"
      ? "border-red-200 bg-red-50 text-red-700"
      : normalized === "credit"
        ? "border-sky-200 bg-sky-50 text-sky-700"
        : normalized === "paid"
          ? "border-emerald-200 bg-emerald-50 text-emerald-700"
          : "border-amber-200 bg-amber-50 text-amber-700";

  return (
    <span className={`inline-flex border px-2 py-0.5 text-[11px] font-semibold ${className}`}>
      {label}
    </span>
  );
}

export function SignalChip({ label, value }: { label: string; value: string }) {
  return (
    <div className="inline-flex min-w-0 items-baseline gap-1.5 border-b border-[var(--line-soft)] py-0.5">
      <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--ink-muted)]">
        {label}
      </span>
      <span className="text-sm font-semibold text-[var(--ink-strong)]">{value}</span>
    </div>
  );
}

export function FinancialReadout({ label, value, detail }: { label: string; value: string; detail?: string }) {
  return (
    <div className="min-w-0 border border-[var(--line-soft)] bg-[var(--panel-alt)] px-3 py-2">
      <span className="block truncate text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
        {label}
      </span>
      <span className="mt-1 block truncate text-sm font-semibold text-[var(--ink-strong)]">{value}</span>
      {detail ? (
        <span className="mt-0.5 block truncate text-[11px] leading-4 text-[var(--ink-muted)]">{detail}</span>
      ) : null}
    </div>
  );
}

export function FinancialSimpleMetric({
  label,
  value,
  detail,
  tone = "neutral",
}: {
  label: string;
  value: string;
  detail: string;
  tone?: "neutral" | "green";
}) {
  return (
    <div className="panel-section px-4 py-3">
      <div className="text-xs font-medium text-[var(--ink-muted)]">{label}</div>
      <div className="mt-2 text-2xl font-semibold tracking-tight text-[var(--ink-strong)]">{value}</div>
      <div className={`mt-1 text-xs font-medium ${tone === "green" ? "text-green-700" : "text-[var(--ink-muted)]"}`}>
        {detail}
      </div>
    </div>
  );
}

export function FinancialFeatureSetupPanel({ message }: { message: string }) {
  return (
    <section className="panel-section p-6">
      <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)]">
        Setup
      </div>
      <h3 className="mt-2 text-2xl font-semibold tracking-tight text-[var(--ink-strong)]">
        Financial tracking setup is not complete
      </h3>
      <FeedbackMessage tone="warning" className="mt-4">
        {message}
      </FeedbackMessage>
      <div className="mt-4 text-sm text-[var(--ink-muted)]">
        Ask an owner or admin to finish the financial tracking setup, then reopen this page.
      </div>
    </section>
  );
}

export function FinancialViewOnlyNotice() {
  return (
    <section className="panel-section bg-[var(--panel-alt)] px-4 py-3 text-sm text-[var(--ink-soft)]">
      Your role is view-only for financial edits and imports.
    </section>
  );
}
