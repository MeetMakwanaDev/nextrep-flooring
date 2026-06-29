"use client";

import ConfirmationModal from "@/components/confirmation-modal";
import OperationalDrilldownModal from "@/components/operational-drilldown-modal";
import { Field } from "@/components/job-workspace-ui";
import { cleanDisplayValue, formatJobNumber } from "@/lib/job-workflow";
import type { JobDispatchStatusReset } from "@/lib/job-detail-page-helpers";

const jobModalControlClassName =
  "w-full border border-[var(--line-soft)] bg-white px-3 py-2 text-sm text-[var(--ink-strong)] outline-none focus:border-[var(--line-strong)] disabled:bg-[var(--panel-alt)]";

const jobModalPanelClassName = "border border-[var(--line-soft)] bg-[var(--panel-alt)] p-3";

const jobModalInsetClassName = "border border-[var(--line-soft)] bg-white p-3";

const jobModalNoteClassName =
  "whitespace-pre-wrap border border-[var(--line-soft)] bg-[var(--panel-alt)] p-3 text-sm text-[var(--ink-soft)]";

type JobInstallerNotesModalProps = {
  pendingNote: string;
  saving: boolean;
  visibleNotes: string;
  onClose: () => void;
  onConfirm: () => void;
  onPendingNoteChange: (value: string) => void;
};

type JobDeleteDocumentModalProps = {
  deletingDocumentId: string | null;
  document: {
    id: string;
    file_name: string;
  };
  onCancel: () => void;
  onConfirm: () => void;
};

type JobDispatchStatusResetModalProps = {
  customerName: string;
  dispatchStateLabel: string;
  hasPacketPrintMark: boolean;
  jobNumber: number | null | undefined;
  packetPrintStateLabel: string;
  pendingType: JobDispatchStatusReset;
  resetting: boolean;
  onCancel: () => void;
  onConfirm: () => void;
};

export function JobDeleteDocumentModal({
  deletingDocumentId,
  document,
  onCancel,
  onConfirm,
}: JobDeleteDocumentModalProps) {
  return (
    <ConfirmationModal
      title="Delete Document"
      body={
        <div className="space-y-4">
          <p>
            Remove <span className="font-semibold text-[var(--ink-strong)]">{document.file_name}</span> from
            this job?
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className={jobModalPanelClassName}>
              <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
                Changes
              </div>
              <div className="mt-2 text-sm text-[var(--ink-soft)]">
                The document is removed from this job and will no longer appear in packet/document lists.
              </div>
            </div>
            <div className={jobModalPanelClassName}>
              <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
                Stays
              </div>
              <div className="mt-2 text-sm text-[var(--ink-soft)]">
                Job details, schedule, packet marks, dispatch marks, and other documents stay unchanged.
              </div>
            </div>
          </div>
        </div>
      }
      busy={deletingDocumentId === document.id}
      confirmLabel="Delete Document"
      busyLabel="Deleting..."
      onCancel={onCancel}
      onConfirm={onConfirm}
    />
  );
}

export function JobDispatchStatusResetModal({
  customerName,
  dispatchStateLabel,
  hasPacketPrintMark,
  jobNumber,
  packetPrintStateLabel,
  pendingType,
  resetting,
  onCancel,
  onConfirm,
}: JobDispatchStatusResetModalProps) {
  return (
    <ConfirmationModal
      title={pendingType === "dispatch" ? "Clear Dispatch Mark" : "Clear Packet Print Mark"}
      body={
        <div className="space-y-4">
          <div className={jobModalInsetClassName}>
            This only clears the portal status marker. It does not recall an email, undo paper already printed, or
            change the scheduled route.
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className={jobModalPanelClassName}>
              <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
                Current
              </div>
              <div className="mt-2 text-sm font-semibold text-[var(--ink-strong)]">
                {pendingType === "dispatch" ? dispatchStateLabel : packetPrintStateLabel}
              </div>
            </div>
            <div className={jobModalPanelClassName}>
              <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
                After Reset
              </div>
              <div className="mt-2 text-sm font-semibold text-[var(--ink-strong)]">
                {pendingType === "dispatch" && hasPacketPrintMark ? "Packet printed" : "Ready for dispatch"}
              </div>
            </div>
          </div>
          <div className="text-sm text-[var(--ink-muted)]">
            Job {formatJobNumber(jobNumber)} / {customerName}
          </div>
        </div>
      }
      confirmLabel={pendingType === "dispatch" ? "Clear Dispatch Mark" : "Clear Print Mark"}
      busyLabel="Clearing..."
      busy={resetting}
      tone="danger"
      onCancel={onCancel}
      onConfirm={onConfirm}
    />
  );
}

export function JobInstallerNotesModal({
  pendingNote,
  saving,
  visibleNotes,
  onClose,
  onConfirm,
  onPendingNoteChange,
}: JobInstallerNotesModalProps) {
  return (
    <OperationalDrilldownModal
      eyebrow="Job Workspace"
      title="Installer Notes"
      body={
        <div className="space-y-4">
          <Field label="New Installer Note">
            <textarea
              rows={4}
              value={pendingNote}
              onChange={(event) => onPendingNoteChange(event.target.value)}
              className={jobModalControlClassName}
              autoFocus
            />
          </Field>
          <div>
            <div className="mb-2 text-xs font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)]">
              Saved Notes
            </div>
            {cleanDisplayValue(visibleNotes) ? (
              <div className={jobModalNoteClassName}>{visibleNotes}</div>
            ) : (
              <div className="border border-dashed border-[var(--line-soft)] bg-[var(--panel-alt)] p-3 text-sm text-[var(--ink-muted)]">
                No installer notes saved yet.
              </div>
            )}
          </div>
        </div>
      }
      confirmLabel="Add Note"
      busyLabel="Saving..."
      busy={saving}
      tone="primary"
      confirmDisabled={!cleanDisplayValue(pendingNote)}
      onCancel={onClose}
      onConfirm={onConfirm}
    />
  );
}
