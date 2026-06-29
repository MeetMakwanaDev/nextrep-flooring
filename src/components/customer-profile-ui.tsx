import type { ReactNode } from "react";
import Link from "next/link";
import {
  getDisplayPhone,
  getPhoneFieldIssue,
} from "@/lib/contact-fields";
import {
  getCustomerAccountSignalDotClass,
  getCustomerAccountSummaryClass,
  type CustomerAccountSignal,
} from "@/lib/customer-detail-page-helpers";
import { formatPaymentTermsLabel } from "@/lib/invoice-terms";
import { cleanDisplayValue } from "@/lib/job-workflow";

export function MiniMetric({ label, value }: { label: string; value: string }) {
  return (
    <div className="border border-[var(--line-soft)] bg-white px-3 py-2">
      <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
        {label}
      </div>
      <div className="mt-1 text-sm font-semibold text-[var(--ink-strong)]">{value}</div>
    </div>
  );
}

export function CustomerProfilePanel({
  customerId,
  customerName,
  displayName,
  contactName,
  address,
  phone,
  email,
  paymentTermsDays,
  canDelete,
  deleting,
  children,
  onEditProfile,
  onEditPhone,
  onEditEmail,
  onDelete,
}: {
  customerId: string;
  customerName: string;
  displayName: string;
  contactName: string;
  address: string;
  phone: string;
  email: string;
  paymentTermsDays: number | string | null | undefined;
  canDelete: boolean;
  deleting: boolean;
  children?: ReactNode;
  onEditProfile: () => void;
  onEditPhone: () => void;
  onEditEmail: () => void;
  onDelete: () => void;
}) {
  const displayPhone = getDisplayPhone(phone);
  const cleanEmail = cleanDisplayValue(email);
  const cleanContactName = cleanDisplayValue(contactName);
  const shouldShowContactName =
    Boolean(cleanContactName) && cleanContactName.toLowerCase() !== cleanDisplayValue(displayName).toLowerCase();

  return (
    <section className="panel-shell p-5 lg:p-6">
      <div className="flex flex-col gap-5 xl:flex-row xl:items-start xl:justify-between">
        <div id="customer-profile" className="min-w-0 flex-1 scroll-mt-28">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
                Customer Information
              </div>
              <h2 className="mt-2 text-[2.05rem] font-semibold tracking-tight text-[var(--ink-strong)]">
                {displayName || "Customer"}
              </h2>
              <div className="mt-2 text-[15px] text-[var(--ink-soft)]">
                {address || "No customer address on file."}
              </div>
              {shouldShowContactName ? (
                <div className="mt-2 text-[13px] font-medium text-[var(--ink-strong)]">
                  Primary Contact: {cleanContactName}
                </div>
              ) : null}
            </div>

            <button
              type="button"
              onClick={onEditProfile}
              className="w-fit border border-[var(--line-soft)] bg-white px-3 py-2 text-[12px] font-medium text-[var(--ink-soft)] hover:border-[var(--line-strong)]"
            >
              Edit Profile
            </button>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-[var(--ink-soft)]">
            {displayPhone ? (
              <span>{displayPhone}</span>
            ) : (
              <button
                type="button"
                onClick={onEditPhone}
                className="font-semibold text-[var(--ink-strong)] underline-offset-2 hover:underline"
              >
                {getPhoneFieldIssue(phone) ? "Review phone field" : "Add phone"}
              </button>
            )}
            <span className="text-[var(--ink-muted)]" aria-hidden="true">
              /
            </span>
            {cleanEmail ? (
              <span className="break-all">{cleanEmail}</span>
            ) : (
              <button
                type="button"
                onClick={onEditEmail}
                className="font-semibold text-[var(--ink-strong)] underline-offset-2 hover:underline"
              >
                Add email
              </button>
            )}
            <span className="text-[var(--ink-muted)]" aria-hidden="true">
              /
            </span>
            <span>Terms {formatPaymentTermsLabel(paymentTermsDays)}</span>
          </div>
        </div>

        <div className="flex flex-wrap gap-3 xl:justify-end">
          <Link
            href={`/jobs/new?customerId=${customerId}`}
            className="border border-[var(--accent-dark)] bg-[var(--accent-dark)] px-5 py-2.5 text-[13px] font-medium text-white"
          >
            New Job
          </Link>
          <button
            type="button"
            onClick={onDelete}
            disabled={!canDelete || deleting}
            aria-label={`Delete customer ${customerName}`}
            className="border border-[#d9a29d] bg-white px-4 py-2.5 text-[13px] font-medium text-[#8d3d34] disabled:opacity-50"
          >
            {deleting ? "Deleting..." : "Delete"}
          </button>
        </div>
      </div>
      {children ? <div className="mt-6">{children}</div> : null}
    </section>
  );
}

export function CustomerAccountPulse({
  summary,
  signals,
  onSelect,
}: {
  summary: string;
  signals: CustomerAccountSignal[];
  onSelect: (signal: CustomerAccountSignal) => void;
}) {
  return (
    <div className="border border-[var(--line-soft)] bg-[var(--panel-alt)] p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="text-[13px] font-semibold text-[var(--ink-strong)]">Account Pulse</div>
        <span className={`px-3 py-1 text-[11px] font-semibold ${getCustomerAccountSummaryClass(summary)}`}>
          {summary}
        </span>
      </div>
      <div className="mt-4 grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
        {signals.map((signal) => (
          <button
            key={signal.label}
            type="button"
            aria-label={`${signal.label}: ${signal.value}`}
            onClick={() => onSelect(signal)}
            className="border border-white bg-white px-3 py-2.5 text-left transition hover:border-[var(--line-strong)] hover:bg-[var(--panel-alt)] focus:outline-none focus:ring-2 focus:ring-slate-300"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
                {signal.label}
              </div>
              <span className={`h-2.5 w-2.5 rounded-full ${getCustomerAccountSignalDotClass(signal.status)}`} />
            </div>
            <div className="mt-1.5 text-[13px] font-semibold text-[var(--ink-strong)]">
              {signal.value}
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}
