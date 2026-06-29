"use client";

import Link from "next/link";
import OperationalDrilldownModal from "@/components/operational-drilldown-modal";
import type { SalesLead } from "@/lib/sales-workspace";
import { formatJobLabel, type CustomerJobSummary } from "@/lib/sales-page-helpers";

type SalesLeadHandoffModalProps = {
  lead: SalesLead;
  linkedJob: CustomerJobSummary | null;
  canManage: boolean;
  savingConversion: boolean;
  savingJob: boolean;
  onClose: () => void;
  onCreateCustomer: () => void;
  onCreateJob: () => void;
};

export default function SalesLeadHandoffModal({
  lead,
  linkedJob,
  canManage,
  savingConversion,
  savingJob,
  onClose,
  onCreateCustomer,
  onCreateJob,
}: SalesLeadHandoffModalProps) {
  return (
    <OperationalDrilldownModal
      eyebrow="Customer Handoff"
      title={lead.lead_name}
      onClose={onClose}
      busy={savingConversion}
      maxWidthClassName="max-w-3xl"
      bodyClassName="p-5"
    >
      <section
        id="sales-customer-handoff"
        className="scroll-mt-28 border border-[var(--line-soft)] bg-white p-4"
      >
        <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)]">
          Customer Handoff
        </div>
        <div className="mt-3 space-y-3 text-sm">
          <div className="flex items-center justify-between gap-3 border border-[var(--line-soft)] bg-[var(--panel-alt)] px-3 py-2">
            <div>
              <div className="font-semibold text-[var(--ink-strong)]">Customer</div>
              <div className="text-xs text-[var(--ink-muted)]">
                {lead.customer_id ? "Linked profile" : "Lead only"}
              </div>
            </div>
            {lead.customer_id ? (
              canManage ? (
                <Link
                  href={`/customers/${lead.customer_id}`}
                  className="border border-[var(--line-soft)] bg-white px-3 py-2 text-xs font-semibold text-[var(--ink-soft)]"
                >
                  Open
                </Link>
              ) : (
                <span className="text-xs font-semibold text-[var(--ink-muted)]">Linked</span>
              )
            ) : (
              canManage && (
                <button
                  type="button"
                  onClick={onCreateCustomer}
                  disabled={savingConversion}
                  className="border border-[var(--accent-dark)] bg-[var(--accent-dark)] px-3 py-2 text-xs font-semibold text-white disabled:opacity-50"
                >
                  {savingConversion ? "Creating..." : "Create Customer"}
                </button>
              )
            )}
          </div>

          <div className="flex items-center justify-between gap-3 border border-[var(--line-soft)] bg-[var(--panel-alt)] px-3 py-2">
            <div>
              <div className="font-semibold text-[var(--ink-strong)]">Job</div>
              <div className="text-xs text-[var(--ink-muted)]">
                {linkedJob ? `${formatJobLabel(linkedJob)} / ${linkedJob.status || "--"}` : "No linked job"}
              </div>
            </div>
            {linkedJob ? (
              <Link
                href={`/jobs/${linkedJob.id}`}
                className="border border-[var(--line-soft)] bg-white px-3 py-2 text-xs font-semibold text-[var(--ink-soft)]"
              >
                Open
              </Link>
            ) : (
              lead.customer_id &&
              canManage && (
                <button
                  type="button"
                  onClick={onCreateJob}
                  disabled={savingJob}
                  className="border border-slate-900 bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                >
                  {savingJob ? "Creating..." : "Create Job"}
                </button>
              )
            )}
          </div>
        </div>
      </section>
    </OperationalDrilldownModal>
  );
}
