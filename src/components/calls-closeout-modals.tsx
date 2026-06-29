"use client";

import { DOCUMENT_FILE_INPUT_ACCEPT } from "@/lib/document-upload-policy";
import { getOperationalRelatedName } from "@/lib/operational-workspace";
import {
  NO_CONTACT_REASONS,
  type SurveyModalState,
  type WaiverModalState,
  getCallWorkOrderNumber,
} from "@/lib/calls-page-helpers";

type CallsSurveyModalProps = {
  modal: SurveyModalState;
  saving: boolean;
  onCancel: () => void;
  onHadIssueChange: (value: "yes" | "no") => void;
  onIssueNoteChange: (value: string) => void;
  onNoContactReasonChange: (value: string) => void;
  onSave: () => void;
  onSpokeChange: (value: "yes" | "no") => void;
};

type CallsWaiverModalProps = {
  modal: WaiverModalState;
  saving: boolean;
  onCancel: () => void;
  onFileChange: (file: File | null) => void;
  onModeChange: (mode: "upload" | "no-waiver") => void;
  onNoteChange: (value: string) => void;
  onSave: () => void;
};

export function CallsSurveyModal({
  modal,
  saving,
  onCancel,
  onHadIssueChange,
  onIssueNoteChange,
  onNoContactReasonChange,
  onSave,
  onSpokeChange,
}: CallsSurveyModalProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 px-4 py-8">
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto border border-[var(--line-soft)] bg-white p-4 shadow-[0_18px_55px_rgba(15,23,42,0.2)]">
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)]">
              Customer Survey
            </div>
            <h3 className="mt-1.5 text-xl font-semibold text-[var(--ink-strong)]">
              {getCallWorkOrderNumber(modal.job)} {getOperationalRelatedName(modal.job.customers)}
            </h3>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="border border-[var(--line-soft)] bg-[var(--panel-alt)] px-3 py-2 text-xs font-semibold"
          >
            Close
          </button>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="space-y-2">
            <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)]">
              Spoke to customer?
            </span>
            <select
              value={modal.spoke}
              onChange={(event) => onSpokeChange(event.target.value as "yes" | "no")}
              className="w-full border border-[var(--line-soft)] bg-white px-3 py-2 text-sm"
            >
              <option value="yes">Yes</option>
              <option value="no">No</option>
            </select>
          </label>

          {modal.spoke === "yes" ? (
            <label className="space-y-2">
              <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)]">
                Any issues?
              </span>
              <select
                value={modal.hadIssue}
                onChange={(event) => onHadIssueChange(event.target.value as "yes" | "no")}
                className="w-full border border-[var(--line-soft)] bg-white px-3 py-2 text-sm"
              >
                <option value="no">No</option>
                <option value="yes">Yes</option>
              </select>
            </label>
          ) : (
            <label className="space-y-2">
              <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)]">
                Reason
              </span>
              <select
                value={modal.noContactReason}
                onChange={(event) => onNoContactReasonChange(event.target.value)}
                className="w-full border border-[var(--line-soft)] bg-white px-3 py-2 text-sm"
              >
                {NO_CONTACT_REASONS.map((reason) => (
                  <option key={reason} value={reason}>
                    {reason}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>

        {modal.spoke === "yes" && modal.hadIssue === "yes" ? (
          <label className="mt-4 block space-y-2">
            <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)]">
              Issue note
            </span>
            <textarea
              value={modal.issueNote}
              onChange={(event) => onIssueNoteChange(event.target.value)}
              rows={4}
              className="w-full border border-[var(--line-soft)] bg-white px-3 py-2 text-sm"
              placeholder="What needs to be known before this is closed out?"
            />
          </label>
        ) : null}

        <div className="mt-4 flex justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="border border-[var(--line-soft)] bg-white px-3 py-2 text-sm font-semibold text-[var(--ink-soft)]"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onSave}
            disabled={saving}
            className="border border-slate-900 bg-slate-900 px-3 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
          >
            {saving ? "Saving..." : "Save Survey Step"}
          </button>
        </div>
      </div>
    </div>
  );
}

export function CallsWaiverModal({
  modal,
  saving,
  onCancel,
  onFileChange,
  onModeChange,
  onNoteChange,
  onSave,
}: CallsWaiverModalProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 px-4 py-8">
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto border border-[var(--line-soft)] bg-white p-4 shadow-[0_18px_55px_rgba(15,23,42,0.2)]">
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)]">
              Waiver
            </div>
            <h3 className="mt-1.5 text-xl font-semibold text-[var(--ink-strong)]">
              {getCallWorkOrderNumber(modal.job)} {getOperationalRelatedName(modal.job.customers)}
            </h3>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="border border-[var(--line-soft)] bg-[var(--panel-alt)] px-3 py-2 text-xs font-semibold"
          >
            Close
          </button>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="space-y-2">
            <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)]">
              Waiver action
            </span>
            <select
              value={modal.mode}
              onChange={(event) => onModeChange(event.target.value as "upload" | "no-waiver")}
              className="w-full border border-[var(--line-soft)] bg-white px-3 py-2 text-sm"
            >
              <option value="upload">Upload signed waiver</option>
              <option value="no-waiver">No waiver</option>
            </select>
          </label>

          {modal.mode === "upload" ? (
            <label className="space-y-2">
              <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)]">
                File
              </span>
              <input
                type="file"
                accept={DOCUMENT_FILE_INPUT_ACCEPT}
                onChange={(event) => onFileChange(event.target.files?.[0] ?? null)}
                className="w-full border border-[var(--line-soft)] bg-white px-3 py-2 text-sm"
              />
            </label>
          ) : null}
        </div>

        <label className="mt-4 block space-y-2">
          <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)]">
            Note
          </span>
          <textarea
            value={modal.note}
            onChange={(event) => onNoteChange(event.target.value)}
            rows={3}
            className="w-full border border-[var(--line-soft)] bg-white px-3 py-2 text-sm"
            placeholder={modal.mode === "upload" ? "Optional waiver note" : "Optional reason or context"}
          />
        </label>

        <div className="mt-4 flex justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="border border-[var(--line-soft)] bg-white px-3 py-2 text-sm font-semibold text-[var(--ink-soft)]"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onSave}
            disabled={saving}
            className="border border-slate-900 bg-slate-900 px-3 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
          >
            {saving ? "Saving..." : "Save Waiver Step"}
          </button>
        </div>
      </div>
    </div>
  );
}
