"use client";

import {
  FOLLOW_UP_CONTACT_OUTCOMES,
  FOLLOW_UP_QUEUE_DISPOSITIONS,
  type FollowUpContactModalState,
  type FollowUpContactOutcome,
  type FollowUpQueueDisposition,
  getFollowUpCategoryLabel,
} from "@/lib/calls-page-helpers";

type CallsFollowUpContactModalProps = {
  modal: FollowUpContactModalState;
  saving: boolean;
  onCancel: () => void;
  onNotesChange: (notes: string) => void;
  onOutcomeChange: (outcome: FollowUpContactOutcome) => void;
  onQueueDispositionChange: (disposition: FollowUpQueueDisposition) => void;
  onSave: () => void;
};

export function CallsFollowUpContactModal({
  modal,
  saving,
  onCancel,
  onNotesChange,
  onOutcomeChange,
  onQueueDispositionChange,
  onSave,
}: CallsFollowUpContactModalProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 px-4 py-8">
      <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto border border-[var(--line-soft)] bg-white p-4 shadow-[0_18px_55px_rgba(15,23,42,0.2)]">
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)]">
              Log Contact
            </div>
            <h3 className="mt-1.5 text-xl font-semibold text-[var(--ink-strong)]">
              {modal.item.title}
            </h3>
            <div className="mt-1 text-sm text-[var(--ink-muted)]">
              {getFollowUpCategoryLabel(modal.item.category)} follow-up / {modal.item.contact || "No contact on file"}
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={saving}
            className="border border-[var(--line-soft)] bg-[var(--panel-alt)] px-3 py-2 text-xs font-semibold disabled:opacity-50"
          >
            Close
          </button>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="space-y-2">
            <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)]">
              Outcome
            </span>
            <select
              value={modal.outcome}
              onChange={(event) => onOutcomeChange(event.target.value as FollowUpContactOutcome)}
              className="w-full border border-[var(--line-soft)] bg-white px-3 py-2 text-sm"
            >
              {FOLLOW_UP_CONTACT_OUTCOMES.map((outcome) => (
                <option key={outcome.value} value={outcome.value}>
                  {outcome.label}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-2">
            <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)]">
              Queue
            </span>
            <select
              value={modal.queueDisposition}
              onChange={(event) => onQueueDispositionChange(event.target.value as FollowUpQueueDisposition)}
              className="w-full border border-[var(--line-soft)] bg-white px-3 py-2 text-sm"
            >
              {FOLLOW_UP_QUEUE_DISPOSITIONS.map((disposition) => (
                <option key={disposition.value} value={disposition.value}>
                  {disposition.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        <label className="mt-4 block space-y-2">
          <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)]">
            Notes
          </span>
          <textarea
            value={modal.notes}
            onChange={(event) => onNotesChange(event.target.value)}
            rows={4}
            className="w-full border border-[var(--line-soft)] bg-white px-3 py-2 text-sm"
            placeholder="What happened on the call, text, or email?"
          />
        </label>

        <div className="mt-4 flex justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            disabled={saving}
            className="border border-[var(--line-soft)] bg-white px-3 py-2 text-sm font-semibold text-[var(--ink-soft)] disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onSave}
            disabled={saving}
            className="border border-slate-900 bg-slate-900 px-3 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
          >
            {saving ? "Saving..." : "Save Contact"}
          </button>
        </div>
      </div>
    </div>
  );
}
