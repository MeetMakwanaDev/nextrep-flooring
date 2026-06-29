"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import OperationalDrilldownModal from "@/components/operational-drilldown-modal";
import { getDisplayPhone } from "@/lib/contact-fields";
import type { CustomerDuplicateMatch } from "@/lib/customer-duplicates";
import { formatMoney } from "@/lib/optional-data";
import type { SalesLead, SalesLeadStatus } from "@/lib/sales-workspace";
import {
  cleanDisplayValue,
  formatJobLabel,
  type CustomerJobSummary,
  type LeadReviewReadiness,
} from "@/lib/sales-page-helpers";

type SalesLeadConversionReviewModalProps = {
  duplicateMatches: CustomerDuplicateMatch[];
  duplicateOverride: boolean;
  hasHighDuplicate: boolean;
  lead: SalesLead;
  packetDocumentCount: number;
  repairActions: ReactNode;
  review: LeadReviewReadiness;
  saving: boolean;
  selectedLeadCustomerApprovalReady: boolean;
  onCancel: () => void;
  onConfirm: () => void;
  onDuplicateOverrideChange: (checked: boolean) => void;
  onLinkExistingCustomer: (customerId: string) => void;
};

type SalesLeadStatusReviewModalProps = {
  confirmLabel: string;
  confirmTone: "primary" | "neutral" | "danger";
  lead: SalesLead;
  linkedJob: CustomerJobSummary | null;
  packetDocumentCount: number;
  pendingStatus: SalesLeadStatus;
  repairActions: ReactNode;
  review: LeadReviewReadiness;
  saving: boolean;
  onCancel: () => void;
  onConfirm: () => void;
};

function ReviewList({
  items,
  title,
  tone,
}: {
  items: string[];
  title: string;
  tone: "danger" | "neutral";
}) {
  if (items.length === 0) return null;

  return (
    <div
      className={
        tone === "danger"
          ? "border border-red-200 bg-red-50 p-3 text-sm text-red-800"
          : "border border-slate-200 bg-slate-50 p-3 text-sm text-slate-800"
      }
    >
      <div className={tone === "danger" ? "font-semibold text-red-900" : "font-semibold"}>
        {title}
      </div>
      <ul className="mt-2 list-disc space-y-1 pl-5">
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </div>
  );
}

function SummaryBox({ label, value, detail }: { label: string; value: ReactNode; detail?: ReactNode }) {
  return (
    <div className="border border-[var(--line-soft)] bg-[var(--panel-alt)] p-3">
      <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
        {label}
      </div>
      <div className="mt-1 text-sm font-semibold text-[var(--ink-strong)]">{value}</div>
      {detail ? <div className="mt-1 text-xs text-[var(--ink-muted)]">{detail}</div> : null}
    </div>
  );
}

export function SalesLeadConversionReviewModal({
  duplicateMatches,
  duplicateOverride,
  hasHighDuplicate,
  lead,
  packetDocumentCount,
  repairActions,
  review,
  saving,
  selectedLeadCustomerApprovalReady,
  onCancel,
  onConfirm,
  onDuplicateOverrideChange,
  onLinkExistingCustomer,
}: SalesLeadConversionReviewModalProps) {
  const confirmDisabled = review.blockers.length > 0 || (hasHighDuplicate && !duplicateOverride);

  return (
    <OperationalDrilldownModal
      eyebrow="Sales Handoff"
      title="Create Customer Profile"
      body={
        <div className="space-y-4">
          <p>
            Create a customer profile for{" "}
            <span className="font-semibold text-[var(--ink-strong)]">{lead.lead_name}</span>{" "}
            and keep this sales lead linked for handoff history.
          </p>
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="border border-[var(--line-soft)] bg-white p-3">
              <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
                Changes
              </div>
              <div className="mt-1 text-sm text-[var(--ink-soft)]">
                Creates one customer profile, links this lead, and sends the lead to sold review when needed.
              </div>
            </div>
            <div className="border border-[var(--line-soft)] bg-white p-3">
              <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
                Stays
              </div>
              <div className="mt-1 text-sm text-[var(--ink-soft)]">
                Quote lines, lead documents, stage, and visits stay on the lead.
              </div>
            </div>
            <div className="border border-[var(--line-soft)] bg-white p-3">
              <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
                Next
              </div>
              <div className="mt-1 text-sm text-[var(--ink-soft)]">
                Start the job after customer creation, with quote and invoice references carried forward.
              </div>
            </div>
          </div>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
            <SummaryBox label="Stage" value={lead.status} />
            <SummaryBox label="Quote Total" value={formatMoney(review.quoteTotal)} />
            <SummaryBox
              label="Contact"
              value={getDisplayPhone(lead.phone) || cleanDisplayValue(lead.email) || "Missing"}
            />
            <SummaryBox
              label="Approval"
              value={selectedLeadCustomerApprovalReady ? "Recorded" : "Missing"}
            />
            <SummaryBox label="Packet Docs" value={`${packetDocumentCount} included`} detail="Floor plan optional" />
          </div>

          {duplicateMatches.length > 0 && (
            <div className="border border-slate-200 bg-slate-50 p-3 text-sm text-slate-900">
              <div className="font-semibold">Possible existing customer</div>
              <div className="mt-1 text-slate-800">
                Use an existing profile when this is the same customer so jobs, balances, and documents stay together.
              </div>
              <div className="mt-3 grid gap-2">
                {duplicateMatches.map((match) => (
                  <div
                    key={match.customer.id}
                    className="flex flex-col gap-2 border border-slate-200 bg-white/75 p-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div>
                      <div className="font-semibold text-[var(--ink-strong)]">
                        {match.customer.name || "Unnamed Customer"}
                      </div>
                      <div className="mt-1 text-xs text-slate-800">
                        {[match.customer.phone, match.customer.email, match.customer.address]
                          .filter(Boolean)
                          .join(" / ") || "No contact detail"}
                      </div>
                      <div className="mt-1 text-xs uppercase tracking-[0.12em] text-slate-700">
                        {match.reasons.join(", ")}
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Link
                        href={`/customers/${match.customer.id}`}
                        className="border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:border-slate-500"
                      >
                        Open
                      </Link>
                      <button
                        type="button"
                        onClick={() => onLinkExistingCustomer(match.customer.id)}
                        disabled={saving}
                        className="border border-[var(--accent-dark)] bg-[var(--accent-dark)] px-3 py-2 text-xs font-semibold text-white disabled:opacity-50"
                      >
                        Use This Customer
                      </button>
                    </div>
                  </div>
                ))}
              </div>
              {hasHighDuplicate ? (
                <label className="mt-3 flex items-start gap-3 border border-slate-300 bg-white/75 p-3">
                  <input
                    type="checkbox"
                    checked={duplicateOverride}
                    onChange={(event) => onDuplicateOverrideChange(event.target.checked)}
                    className="mt-1"
                  />
                  <span>I checked these matches and this lead needs a separate new customer.</span>
                </label>
              ) : null}
            </div>
          )}

          <ReviewList items={review.blockers} title="Required Before Continuing" tone="danger" />
          <ReviewList items={review.warnings} title="Needs attention" tone="neutral" />

          {repairActions}
        </div>
      }
      confirmLabel="Create Customer"
      busyLabel="Creating..."
      busy={saving}
      tone="primary"
      confirmDisabled={confirmDisabled}
      confirmDisabledReason={
        review.blockers.length > 0
          ? "Finish the required items above before creating the customer profile."
          : hasHighDuplicate && !duplicateOverride
            ? "Use the existing customer or confirm this should be a separate profile."
            : undefined
      }
      onCancel={onCancel}
      onConfirm={() => {
        if (!confirmDisabled) onConfirm();
      }}
    />
  );
}

export function SalesLeadStatusReviewModal({
  confirmLabel,
  confirmTone,
  lead,
  linkedJob,
  packetDocumentCount,
  pendingStatus,
  repairActions,
  review,
  saving,
  onCancel,
  onConfirm,
}: SalesLeadStatusReviewModalProps) {
  const confirmDisabled = review.blockers.length > 0;
  const isMovingToLost = pendingStatus === "Lost";
  const isReopeningLostQuote = lead.status === "Lost" && pendingStatus !== "Lost";

  return (
    <OperationalDrilldownModal
      eyebrow="Sales Pipeline"
      title="Change Lead Stage"
      body={
        <div className="space-y-4">
          <p>
            Move <span className="font-semibold text-[var(--ink-strong)]">{lead.lead_name}</span>{" "}
            from {lead.status} to{" "}
            <span className="font-semibold text-[var(--ink-strong)]">{pendingStatus}</span>?
          </p>
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="border border-[var(--line-soft)] bg-white p-3">
              <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
                Changes
              </div>
              <div className="mt-1 text-sm text-[var(--ink-soft)]">
                {isMovingToLost
                  ? "Moves this quote out of the active pipeline and records the stage change."
                  : isReopeningLostQuote
                    ? "Restores this quote to the active pipeline and records the stage change."
                    : "Updates the lead stage and records the stage change in activity."}
              </div>
            </div>
            <div className="border border-[var(--line-soft)] bg-white p-3">
              <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
                Stays
              </div>
              <div className="mt-1 text-sm text-[var(--ink-soft)]">
                Quotes, documents, customer, and job links are not deleted.
              </div>
            </div>
            <div className="border border-[var(--line-soft)] bg-white p-3">
              <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
                Recovery
              </div>
              <div className="mt-1 text-sm text-[var(--ink-soft)]">
                {isMovingToLost
                  ? "Use the Lost filter later to reopen the quote if the customer comes back."
                  : "The Sales recovery strip can restore the previous stage while this page stays open."}
              </div>
            </div>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            <SummaryBox label="Quote Total" value={formatMoney(review.quoteTotal)} />
            <SummaryBox label="Packet Docs" value={`${packetDocumentCount} included`} detail="Floor plan optional" />
            <SummaryBox label="Customer" value={lead.customer_id ? "Linked" : "Not created"} />
            <SummaryBox label="Job" value={linkedJob ? formatJobLabel(linkedJob) : "No job yet"} />
          </div>

          <ReviewList items={review.blockers} title="Required Before Continuing" tone="danger" />
          <ReviewList items={review.warnings} title="Needs attention" tone="neutral" />

          {repairActions}
        </div>
      }
      confirmLabel={confirmLabel}
      busyLabel="Updating..."
      busy={saving}
      tone={confirmTone}
      confirmDisabled={confirmDisabled}
      confirmDisabledReason={
        confirmDisabled ? "Finish the required items above before changing this stage." : undefined
      }
      onCancel={onCancel}
      onConfirm={() => {
        if (!confirmDisabled) onConfirm();
      }}
    />
  );
}
