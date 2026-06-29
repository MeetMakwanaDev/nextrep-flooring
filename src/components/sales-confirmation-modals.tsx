"use client";

import ConfirmationModal from "@/components/confirmation-modal";
import { getSalesAppointmentTypeLabel } from "@/lib/sales-page-helpers";
import type { SalesAppointment, SalesPriceRule, SalesQuoteLine } from "@/lib/sales-workspace";

type SalesQuoteLineDeleteModalProps = {
  line: SalesQuoteLine;
  saving: boolean;
  onCancel: () => void;
  onConfirm: () => void;
};

type SalesPriceRuleDeactivateModalProps = {
  rule: SalesPriceRule;
  saving: boolean;
  onCancel: () => void;
  onConfirm: () => void;
};

type SalesAppointmentCancelModalProps = {
  appointment: SalesAppointment;
  saving: boolean;
  onCancel: () => void;
  onConfirm: () => void;
};

export function SalesQuoteLineDeleteModal({
  line,
  saving,
  onCancel,
  onConfirm,
}: SalesQuoteLineDeleteModalProps) {
  const lineLabel = [line.material_type, line.product_name].filter(Boolean).join(" / ") || "This quote line";

  return (
    <ConfirmationModal
      title="Delete Quote Line"
      body={
        <div className="space-y-2">
          <p>
            <span className="font-semibold text-[var(--ink-strong)]">{lineLabel}</span> will be deleted from
            this quote.
          </p>
          <p className="text-sm text-[var(--ink-muted)]">
            Quote totals update immediately. You can undo while this page stays open.
          </p>
        </div>
      }
      confirmLabel="Delete Line"
      busyLabel="Deleting..."
      busy={saving}
      tone="danger"
      onCancel={onCancel}
      onConfirm={onConfirm}
    />
  );
}

export function SalesPriceRuleDeactivateModal({
  rule,
  saving,
  onCancel,
  onConfirm,
}: SalesPriceRuleDeactivateModalProps) {
  const ruleLabel = [rule.material_type, rule.product_name].filter(Boolean).join(" / ") || "This pricing rule";

  return (
    <ConfirmationModal
      title="Deactivate Pricing Rule"
      body={
        <div className="space-y-4">
          <p>
            <span className="font-semibold text-[var(--ink-strong)]">{ruleLabel}</span> will be removed from
            the active price book.
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="border border-[var(--line-soft)] bg-[var(--panel-alt)] p-3">
              <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
                Changes
              </div>
              <div className="mt-1 text-sm text-[var(--ink-soft)]">
                New quote drafts will stop suggesting this active rule.
              </div>
            </div>
            <div className="border border-[var(--line-soft)] bg-[var(--panel-alt)] p-3">
              <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
                Stays
              </div>
              <div className="mt-1 text-sm text-[var(--ink-soft)]">
                Existing quote lines and saved lead totals are left unchanged.
              </div>
            </div>
          </div>
        </div>
      }
      confirmLabel="Deactivate Rule"
      busyLabel="Deactivating..."
      busy={saving}
      tone="danger"
      onCancel={onCancel}
      onConfirm={onConfirm}
    />
  );
}

export function SalesAppointmentCancelModal({
  appointment,
  saving,
  onCancel,
  onConfirm,
}: SalesAppointmentCancelModalProps) {
  return (
    <ConfirmationModal
      title="Cancel Visit / Follow-Up"
      body={
        <div className="space-y-4">
          <p>
            Cancel the{" "}
            <span className="font-semibold text-[var(--ink-strong)]">
              {getSalesAppointmentTypeLabel(appointment.appointment_type)}
            </span>{" "}
            touchpoint for {new Date(appointment.starts_at).toLocaleString()}?
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="border border-[var(--line-soft)] bg-[var(--panel-alt)] p-3">
              <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
                Changes
              </div>
              <div className="mt-1 text-sm text-[var(--ink-soft)]">
                The visit is marked canceled and the lead timeline records it.
              </div>
            </div>
            <div className="border border-[var(--line-soft)] bg-[var(--panel-alt)] p-3">
              <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
                Stays
              </div>
              <div className="mt-1 text-sm text-[var(--ink-soft)]">
                Lead stage, quote lines, documents, and handoff links stay unchanged.
              </div>
            </div>
          </div>
        </div>
      }
      confirmLabel="Cancel Visit"
      busyLabel="Canceling..."
      busy={saving}
      tone="danger"
      onCancel={onCancel}
      onConfirm={onConfirm}
    />
  );
}
