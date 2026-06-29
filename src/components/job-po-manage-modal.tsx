"use client";

import ConfirmationModal from "@/components/confirmation-modal";
import { InfoTile } from "@/components/job-workspace-ui";
import {
  type JobPoVisit,
  formatCompactDateLabel,
} from "@/lib/job-detail-page-helpers";
import { cleanDisplayValue } from "@/lib/job-workflow";

const poSectionLabelClassName =
  "text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]";

export type JobPoManageTarget = {
  id?: string;
  poNumber: string;
  label: string;
  material: string;
  notes: string | null;
  scheduleDate: string | null;
  installerId: string | null;
  arrivalWindow: string | null;
  lineCount: number;
  materialLineCount: number;
  sourceLineItemIds: string[];
  visits: JobPoVisit[];
};

type JobPoManageModalProps = {
  canDelete: boolean;
  canWork: boolean;
  deletingPoId: string;
  deletingVisitId: string;
  poDeleteConfirmText: string;
  saving: boolean;
  target: JobPoManageTarget;
  getInstallerLabel: (value: string | null | undefined) => string;
  onClose: () => void;
  onConfirmDelete: () => void;
  onDeleteVisit: (visit: JobPoVisit) => void;
  onDeleteConfirmTextChange: (value: string) => void;
};

export function JobPoManageModal({
  canDelete,
  canWork,
  deletingPoId,
  deletingVisitId,
  poDeleteConfirmText,
  saving,
  target,
  getInstallerLabel,
  onClose,
  onConfirmDelete,
  onDeleteVisit,
  onDeleteConfirmTextChange,
}: JobPoManageModalProps) {
  const linkedRowsCount = target.lineCount + target.materialLineCount;
  const hasLinkedRows = linkedRowsCount > 0;
  const canDeleteTarget = Boolean(target.id || target.sourceLineItemIds.length > 0);
  const continuationVisits = target.visits.filter(
    (visit) =>
      Number(visit.visit_number) > 1 ||
      cleanDisplayValue(visit.schedule_date) !== cleanDisplayValue(target.scheduleDate)
  );

  return (
    <ConfirmationModal
      title={`Delete ${target.poNumber}`}
      body={
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <InfoTile label="PO Type" value={target.label} />
            <InfoTile label="Work Lines" value={String(target.lineCount)} />
            <InfoTile label="Materials" value={String(target.materialLineCount)} />
          </div>

          <div className="border border-[var(--line-soft)] bg-white p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className={poSectionLabelClassName}>Scheduled Visits</div>
            </div>
            <div className="mt-3 divide-y divide-[var(--line-soft)] border-y border-[var(--line-soft)]">
              <div className="grid gap-2 py-2 text-sm sm:grid-cols-[90px_1fr_1fr]">
                <span className="font-semibold text-[var(--ink-strong)]">Day 1</span>
                <span>{formatCompactDateLabel(target.scheduleDate)}</span>
                <span>{getInstallerLabel(target.installerId)}</span>
              </div>
              {continuationVisits.map((visit) => (
                <div
                  key={visit.id}
                  className="grid gap-2 py-2 text-sm sm:grid-cols-[90px_1fr_1fr_auto] sm:items-center"
                >
                  <span className="font-semibold text-[var(--ink-strong)]">
                    {visit.visit_label || `Day ${visit.visit_number || ""}`}
                  </span>
                  <span>{formatCompactDateLabel(visit.schedule_date)}</span>
                  <span>{getInstallerLabel(visit.installer_id || target.installerId)}</span>
                  <button
                    type="button"
                    onClick={() => onDeleteVisit(visit)}
                    disabled={!canWork || saving || deletingVisitId === visit.id}
                    className="w-fit border border-red-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
                  >
                    {deletingVisitId === visit.id ? "Removing..." : "Remove"}
                  </button>
                </div>
              ))}
            </div>
            <div className="mt-3 text-xs leading-5 text-[var(--ink-muted)]">
              Use the Schedule tab to change the main date or installer. Continuation days can be removed here.
            </div>
          </div>

          {hasLinkedRows ? (
            <div className="border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-800">
              Deleting this PO will also delete every linked work line, material line, and PO schedule row listed here.
            </div>
          ) : null}

          {!target.id && target.sourceLineItemIds.length > 0 ? (
            <div className="border border-amber-200 bg-amber-50 px-3 py-2.5 text-sm text-amber-900">
              This PO is being derived from line items instead of a saved PO row. Deleting it will remove those source lines so the PO does not regenerate.
            </div>
          ) : null}
        </div>
      }
      confirmLabel={hasLinkedRows ? "Delete PO + Rows" : "Delete PO"}
      busyLabel="Removing..."
      busy={deletingPoId === (target.id || target.poNumber)}
      tone="danger"
      confirmPhrase={target.poNumber}
      confirmText={poDeleteConfirmText}
      onConfirmTextChange={onDeleteConfirmTextChange}
      confirmDisabled={!canDelete || !canDeleteTarget}
      confirmDisabledReason={
        !canDelete
          ? "Only admins can delete PO rows."
          : !canDeleteTarget
            ? "This PO is derived from job-level settings. Remove or relink its work lines before deleting it here."
            : undefined
      }
      onCancel={() => {
        if (!deletingPoId) onClose();
      }}
      onConfirm={onConfirmDelete}
    />
  );
}
