import type { ReactNode } from "react";
import Link from "next/link";
import ConfirmationModal from "@/components/confirmation-modal";
import {
  formatCustomerDateLabel,
  type CustomerJobWithDerived,
} from "@/lib/customer-detail-page-helpers";
import { cleanDisplayValue, formatJobNumber } from "@/lib/job-workflow";

export function CustomerDocumentEmailItem({
  label,
  detail,
  status,
  action,
}: {
  label: string;
  detail: string;
  status: "ready" | "review";
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2 border border-[var(--line-soft)] bg-[var(--panel-alt)] px-3 py-2 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <div className="text-sm font-semibold text-[var(--ink-strong)]">{label}</div>
        <div className="mt-0.5 text-xs text-[var(--ink-muted)]">{detail}</div>
        {action ? <div className="mt-1">{action}</div> : null}
      </div>
      <span className="w-fit bg-[var(--panel)] px-2.5 py-1 text-[11px] font-semibold text-[var(--ink-soft)]">
        {status === "ready" ? "Included" : "Review"}
      </span>
    </div>
  );
}

export function CustomerDocumentEmailModal({
  job,
  customerName,
  customerEmail,
  message,
  busy,
  onCancel,
  onConfirm,
}: {
  job: CustomerJobWithDerived;
  customerName: string;
  customerEmail: string;
  message?: string;
  busy: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <ConfirmationModal
      title="Email Customer Documents"
      body={
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="border border-[var(--line-soft)] bg-[var(--panel-alt)] p-3">
              <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
                Recipient
              </div>
              <div className="mt-2 text-sm font-semibold text-[var(--ink-strong)]">
                {cleanDisplayValue(customerName) || "Customer"}
              </div>
              <div className="mt-1 break-all text-xs text-[var(--ink-muted)]">
                {cleanDisplayValue(customerEmail) || "Missing customer email"}
              </div>
            </div>
            <div className="border border-[var(--line-soft)] bg-[var(--panel-alt)] p-3">
              <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
                Job
              </div>
              <div className="mt-2 text-sm font-semibold text-[var(--ink-strong)]">
                #{formatJobNumber(job.job_number)}
              </div>
              <div className="mt-1 text-xs text-[var(--ink-muted)]">
                {formatCustomerDateLabel(job.install_date ?? job.completion_date)}
              </div>
            </div>
          </div>

          <div className="border border-[var(--line-soft)] bg-white p-3">
            <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
              Customer Attachments
            </div>
            <div className="mt-3 space-y-2">
              <CustomerDocumentEmailItem
                label="Waiver / signed completion"
                detail="The email includes saved waiver files when present; otherwise it includes a blank waiver form."
                status="review"
                action={
                  <Link
                    href={`/jobs/${job.id}?tab=documents&focus=waiver_upload`}
                    className="text-xs font-semibold text-[var(--accent-dark)] underline-offset-2 hover:underline"
                  >
                    Open waiver upload
                  </Link>
                }
              />
              <CustomerDocumentEmailItem
                label="Next Step customer guide"
                detail="Generated from this job for the customer handoff."
                status="ready"
              />
            </div>
          </div>

          <div className="border border-[var(--line-soft)] bg-[var(--panel-alt)] px-4 py-3 text-sm text-[var(--ink-soft)]">
            Installer work-order packets are separate. This sends only customer-facing documents.
          </div>

          {message ? (
            <div className="border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
              {message}
            </div>
          ) : null}
        </div>
      }
      confirmLabel="Send Customer Email"
      busyLabel="Sending..."
      busy={busy}
      tone="primary"
      onCancel={onCancel}
      onConfirm={onConfirm}
    />
  );
}
