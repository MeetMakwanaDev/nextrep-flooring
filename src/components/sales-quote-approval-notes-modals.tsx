import type { FormEvent } from "react";
import OperationalDrilldownModal from "@/components/operational-drilldown-modal";
import { Field } from "@/components/sales-page-ui";

type MaybePromise<T> = T | Promise<T>;

type QuoteModalBaseProps = {
  open: boolean;
  saving: boolean;
  onClose: () => void;
};

export function SalesQuoteNotesModal({
  leadName,
  notes,
  onClose,
  onNotesChange,
  onSubmit,
  open,
  saving,
}: QuoteModalBaseProps & {
  leadName: string;
  notes: string;
  onNotesChange: (value: string) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => MaybePromise<void>;
}) {
  if (!open) return null;

  return (
    <OperationalDrilldownModal
      eyebrow="Quote Notes"
      title={`${leadName} notes`}
      subtitle="Internal quote notes used for handoff context, follow-up, and quote preview notes."
      onClose={onClose}
      busy={saving}
      maxWidthClassName="max-w-2xl"
      bodyClassName="p-5"
      footer={
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="border border-[var(--line-soft)] bg-white px-4 py-2.5 text-sm font-semibold text-[var(--ink-soft)] disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="sales-quote-notes-form"
            disabled={saving}
            className="border border-[var(--accent-dark)] bg-[var(--accent-dark)] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
          >
            {saving ? "Saving..." : "Save Notes"}
          </button>
        </div>
      }
    >
      <form id="sales-quote-notes-form" onSubmit={onSubmit}>
        <Field label="Internal Notes" wide>
          <textarea
            value={notes}
            onChange={(event) => onNotesChange(event.target.value)}
            rows={8}
            autoFocus
            placeholder="Customer preferences, exclusions, quote context, follow-up notes, or handoff details."
            className="w-full border border-[var(--line-soft)] bg-[var(--panel-alt)] px-3 py-2 text-sm outline-none focus:border-[var(--line-strong)] focus:bg-white"
          />
        </Field>
      </form>
    </OperationalDrilldownModal>
  );
}

export function SalesQuoteApprovalModal({
  approvalMethod,
  approvalName,
  approvalNotes,
  expirationLabel,
  hasSavedApproval,
  leadName,
  onApprovalMethodChange,
  onApprovalNameChange,
  onApprovalNotesChange,
  onClose,
  onSubmit,
  open,
  quoteNumber,
  saving,
  totalLabel,
}: QuoteModalBaseProps & {
  approvalMethod: string;
  approvalName: string;
  approvalNotes: string;
  expirationLabel: string;
  hasSavedApproval: boolean;
  leadName: string;
  onApprovalMethodChange: (value: string) => void;
  onApprovalNameChange: (value: string) => void;
  onApprovalNotesChange: (value: string) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => MaybePromise<void>;
  quoteNumber: string;
  totalLabel: string;
}) {
  if (!open) return null;

  return (
    <OperationalDrilldownModal
      eyebrow="Quote Approval"
      title={hasSavedApproval ? "Quote approval" : "Approve quote"}
      subtitle={`${leadName} / Quote ${quoteNumber} / valid through ${expirationLabel}`}
      onClose={onClose}
      busy={saving}
      maxWidthClassName="max-w-2xl"
      bodyClassName="p-5"
      footer={
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="border border-[var(--line-soft)] bg-white px-4 py-2.5 text-sm font-semibold text-[var(--ink-soft)] disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="sales-quote-approval-form"
            disabled={saving}
            className="border border-[var(--accent-dark)] bg-[var(--accent-dark)] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
          >
            {saving ? "Saving..." : hasSavedApproval ? "Save Approval" : "Approve Quote"}
          </button>
        </div>
      }
    >
      <form id="sales-quote-approval-form" onSubmit={onSubmit} className="grid gap-4 md:grid-cols-2">
        <div className="border border-[var(--line-soft)] bg-[var(--panel-alt)] p-4 md:col-span-2">
          <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)]">
            Quote Summary
          </div>
          <div className="mt-2 grid gap-3 text-sm sm:grid-cols-3">
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--ink-muted)]">
                Quote
              </div>
              <div className="mt-1 font-semibold text-[var(--ink-strong)]">{quoteNumber}</div>
            </div>
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--ink-muted)]">
                Total
              </div>
              <div className="mt-1 font-semibold text-[var(--ink-strong)]">{totalLabel}</div>
            </div>
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--ink-muted)]">
                Valid Through
              </div>
              <div className="mt-1 font-semibold text-[var(--ink-strong)]">{expirationLabel}</div>
            </div>
          </div>
        </div>
        <Field label="Approved By">
          <input
            value={approvalName}
            onChange={(event) => onApprovalNameChange(event.target.value)}
            autoFocus
            className="w-full border border-[var(--line-soft)] bg-[var(--panel-alt)] px-3 py-2 text-sm outline-none focus:border-[var(--line-strong)] focus:bg-white"
          />
        </Field>
        <Field label="Confirmation Method">
          <select
            value={approvalMethod}
            onChange={(event) => onApprovalMethodChange(event.target.value)}
            className="w-full border border-[var(--line-soft)] bg-[var(--panel-alt)] px-3 py-2 text-sm outline-none focus:border-[var(--line-strong)] focus:bg-white"
          >
            <option value="Customer approved quote">Customer approved quote</option>
            <option value="Customer signed quote">Customer signed quote</option>
            <option value="Customer approved by email">Customer approved by email</option>
            <option value="Customer approved by phone">Customer approved by phone</option>
            <option value="Customer approved in person">Customer approved in person</option>
          </select>
        </Field>
        <Field label="Approval Note" wide>
          <textarea
            value={approvalNotes}
            onChange={(event) => onApprovalNotesChange(event.target.value)}
            rows={3}
            placeholder="Optional confirmation detail, email note, or signer role."
            className="w-full border border-[var(--line-soft)] bg-[var(--panel-alt)] px-3 py-2 text-sm outline-none focus:border-[var(--line-strong)] focus:bg-white"
          />
        </Field>
      </form>
    </OperationalDrilldownModal>
  );
}
