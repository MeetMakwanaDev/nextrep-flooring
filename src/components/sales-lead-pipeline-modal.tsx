"use client";

import Link from "next/link";
import OperationalDrilldownModal from "@/components/operational-drilldown-modal";
import { PipelineSignalBadges, ReadinessCard } from "@/components/sales-page-ui";
import type { SalesLead } from "@/lib/sales-workspace";
import {
  getPipelineRepairAction,
  type CustomerJobSummary,
  type PipelineRepairAction,
  type PipelineSignal,
  type PipelineSignalNextAction,
  type SalesConversionReadiness,
  type SalesLeadPipelineHealth,
} from "@/lib/sales-page-helpers";

type SalesLeadPipelineModalProps = {
  canManage: boolean;
  conversionReadiness: SalesConversionReadiness | null;
  lead: SalesLead;
  linkedJob: CustomerJobSummary | null;
  priorityNextAction: PipelineSignalNextAction | null;
  prioritySignal: PipelineSignal | null;
  quoteApprovalRecorded: boolean;
  quoteLineCount: number;
  saving: boolean;
  savingConversion: boolean;
  savingJob: boolean;
  pipelineHealth: SalesLeadPipelineHealth | undefined;
  onClose: () => void;
  onCreateCustomer: () => void;
  onCreateJob: () => void;
  onOpenApproval: () => void;
  onOpenDetails: () => void;
  onOpenDocuments: () => void;
  onOpenQuote: () => void;
  onRunPipelineAction: (action: PipelineRepairAction | null) => void;
};

export default function SalesLeadPipelineModal({
  canManage,
  conversionReadiness,
  lead,
  linkedJob,
  priorityNextAction,
  prioritySignal,
  quoteApprovalRecorded,
  quoteLineCount,
  saving,
  savingConversion,
  savingJob,
  pipelineHealth,
  onClose,
  onCreateCustomer,
  onCreateJob,
  onOpenApproval,
  onOpenDetails,
  onOpenDocuments,
  onOpenQuote,
  onRunPipelineAction,
}: SalesLeadPipelineModalProps) {
  const hasReadySignal = pipelineHealth?.signals.some((signal) => signal.tone === "ready");

  return (
    <OperationalDrilldownModal
      eyebrow="Pipeline"
      title={`${lead.lead_name} readiness`}
      onClose={onClose}
      busy={saving}
      maxWidthClassName="max-w-6xl"
      bodyClassName="p-5"
    >
      <div>
        {prioritySignal && priorityNextAction ? (
          <section className="mt-5 border border-[#d9bf75] bg-[#fff9e8] p-4 text-[#704f15] first:mt-0">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#8a6419]">
                  Recommended Next Step
                </div>
                <div className="mt-2 text-xl font-semibold tracking-tight text-[#5f4210]">
                  {priorityNextAction.title}
                </div>
                <div className="mt-1 max-w-3xl text-sm text-[#704f15]">
                  {priorityNextAction.detail}
                </div>
              </div>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center lg:justify-end">
                <PipelineSignalBadges
                  health={pipelineHealth}
                  onSignalAction={(signal) => onRunPipelineAction(getPipelineRepairAction(signal))}
                />
                <button
                  type="button"
                  onClick={() => onRunPipelineAction(getPipelineRepairAction(prioritySignal))}
                  className="border border-[#d9bf75] bg-white px-4 py-3 text-sm font-semibold text-[#704f15] hover:border-[#b78324]"
                >
                  {priorityNextAction.buttonLabel}
                </button>
              </div>
            </div>
          </section>
        ) : hasReadySignal ? (
          <section className="mt-5 border border-slate-200 bg-slate-50 p-4 text-slate-700 first:mt-0">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-700">
                  Recommended Next Step
                </div>
                <div className="mt-2 text-xl font-semibold tracking-tight text-slate-900">
                  Lead checks are clear
                </div>
                <div className="mt-1 text-sm text-slate-700">
                  Continue quote work, send to sold review, or open the customer/job handoff.
                </div>
              </div>
              <PipelineSignalBadges health={pipelineHealth} />
            </div>
          </section>
        ) : null}

        {conversionReadiness && (
          <section
            id="sales-conversion-readiness"
            className="mt-5 border border-[var(--line-soft)] bg-white p-4 first:mt-0"
          >
            <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)]">
                  Conversion Readiness
                </div>
                <div className="mt-2 text-2xl font-semibold tracking-tight text-[var(--ink-strong)]">
                  {conversionReadiness.label}
                </div>
                <div className="mt-2 text-sm text-[var(--ink-muted)]">
                  {conversionReadiness.readyCount} of {conversionReadiness.totalCount} handoff checks ready.
                </div>
              </div>
              <div className="min-w-[160px]">
                <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
                  <span>Ready</span>
                  <span>{conversionReadiness.percent}%</span>
                </div>
                <div className="mt-2 h-2 overflow-hidden bg-[var(--panel-alt)]">
                  <div
                    className="h-full bg-[var(--accent-dark)]"
                    style={{ width: `${conversionReadiness.percent}%` }}
                  />
                </div>
              </div>
            </div>

            <div className="mt-4 grid gap-3 md:grid-cols-3 xl:grid-cols-6">
              <ReadinessCard
                label="Lead"
                ready={conversionReadiness.items.lead.ready}
                detail={conversionReadiness.items.lead.detail}
                actionLabel="Edit lead details"
                onAction={onOpenDetails}
              >
                <button
                  type="button"
                  onClick={onOpenDetails}
                  className="border border-[var(--line-soft)] bg-white px-3 py-2 text-xs font-semibold text-[var(--ink-soft)]"
                >
                  Edit Details
                </button>
              </ReadinessCard>
              <ReadinessCard
                label="Quote"
                ready={conversionReadiness.items.quote.ready}
                detail={conversionReadiness.items.quote.detail}
                actionLabel={quoteLineCount > 0 ? "Review quote lines" : "Create quote"}
                onAction={onOpenQuote}
              >
                <button
                  type="button"
                  onClick={onOpenQuote}
                  className="border border-[var(--line-soft)] bg-white px-3 py-2 text-xs font-semibold text-[var(--ink-soft)]"
                >
                  {quoteLineCount > 0 ? "Open Quote" : "Create Quote"}
                </button>
              </ReadinessCard>
              <ReadinessCard
                label="Approval"
                ready={conversionReadiness.items.approval.ready}
                detail={conversionReadiness.items.approval.detail}
                actionLabel="Approve quote"
                onAction={onOpenApproval}
              >
                <button
                  type="button"
                  onClick={onOpenApproval}
                  className="border border-[var(--line-soft)] bg-white px-3 py-2 text-xs font-semibold text-[var(--ink-soft)]"
                >
                  {quoteApprovalRecorded ? "Update" : "Record"}
                </button>
              </ReadinessCard>
              <ReadinessCard
                label="Docs"
                ready={conversionReadiness.items.documents.ready}
                detail={conversionReadiness.items.documents.detail}
                actionLabel="Open lead documents"
                onAction={onOpenDocuments}
              >
                <button
                  type="button"
                  onClick={onOpenDocuments}
                  className="border border-[var(--line-soft)] bg-white px-3 py-2 text-xs font-semibold text-[var(--ink-soft)]"
                >
                  Open Docs
                </button>
              </ReadinessCard>
              <ReadinessCard
                label="Customer"
                ready={conversionReadiness.items.customer.ready}
                detail={conversionReadiness.items.customer.detail}
                actionHref={lead.customer_id ? `/customers/${lead.customer_id}` : undefined}
                actionLabel={lead.customer_id ? "Open customer" : undefined}
              >
                {lead.customer_id ? (
                  <Link
                    href={`/customers/${lead.customer_id}`}
                    className="border border-[var(--line-soft)] bg-white px-3 py-2 text-xs font-semibold text-[var(--ink-soft)]"
                  >
                    Open
                  </Link>
                ) : (
                  canManage && (
                    <button
                      type="button"
                      onClick={onCreateCustomer}
                      disabled={savingConversion}
                      className="border border-[var(--accent-dark)] bg-[var(--accent-dark)] px-3 py-2 text-xs font-semibold text-white disabled:opacity-50"
                    >
                      {savingConversion ? "Creating..." : "Create"}
                    </button>
                  )
                )}
              </ReadinessCard>
              <ReadinessCard
                label="Job"
                ready={conversionReadiness.items.job.ready}
                detail={conversionReadiness.items.job.detail}
                actionHref={linkedJob ? `/jobs/${linkedJob.id}` : undefined}
                actionLabel={linkedJob ? "Open job" : undefined}
              >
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
                      {savingJob ? "Creating..." : "Create"}
                    </button>
                  )
                )}
              </ReadinessCard>
            </div>
          </section>
        )}
      </div>
    </OperationalDrilldownModal>
  );
}
