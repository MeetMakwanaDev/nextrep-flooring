"use client";

import { WorkspacePanel } from "@/components/job-workspace-panel";
import { ChecklistRow, FactRow } from "@/components/job-workspace-primitives";

export type JobCloseoutChecklistRow = {
  detail: string;
  label: string;
  ready: boolean;
  status?: "ready" | "needed" | "optional";
};

export type JobCloseoutDocumentTile = {
  fileName: string;
  id: string;
  typeLabel: string;
  onOpen: () => void;
};

export type JobAuditEventRow = {
  dateLabel: string;
  id: string;
  label: string;
};

export type JobSignatureFact = {
  label: string;
  value: string;
};

export function JobCloseoutPanel({
  canCloseout,
  checklistRows,
  closeoutBlockerMessage,
  closeoutLabel,
  documentTiles,
  onCloseout,
  signatureFacts,
}: {
  canCloseout: boolean;
  checklistRows: JobCloseoutChecklistRow[];
  closeoutBlockerMessage: string | null;
  closeoutLabel: string;
  documentTiles: JobCloseoutDocumentTile[];
  onCloseout: () => void;
  signatureFacts: JobSignatureFact[];
}) {
  return (
    <div className="grid gap-4 xl:grid-cols-[0.9fr_1.1fr]">
      <WorkspacePanel
        title="Closeout Checklist"
        action={
          <button
            type="button"
            onClick={onCloseout}
            disabled={!canCloseout}
            className="ops-primary-action px-3 py-2 text-xs font-semibold disabled:opacity-50"
          >
            {closeoutLabel}
          </button>
        }
      >
        <div className="divide-y divide-[var(--line-soft)]">
          {checklistRows.map((row) => (
            <ChecklistRow key={row.label} label={row.label} detail={row.detail} ready={row.ready} status={row.status} />
          ))}
        </div>
        {closeoutBlockerMessage ? (
          <div className="mt-4 border border-[#e7cf95] bg-[#fff8e5] px-3 py-2 text-sm text-[#6f4f14]">
            {closeoutBlockerMessage}
          </div>
        ) : null}
      </WorkspacePanel>
      <WorkspacePanel title="Job Photos / Documents">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {documentTiles.map((doc) => (
            <button
              key={`closeout-doc-${doc.id}`}
              type="button"
              onClick={doc.onOpen}
              className="min-h-24 border border-[var(--line-soft)] bg-[var(--panel-alt)] p-2 text-left text-xs hover:bg-white"
            >
              <span className="block font-semibold text-[var(--ink-strong)]">{doc.typeLabel}</span>
              <span className="mt-1 block line-clamp-3 text-[var(--ink-muted)]">{doc.fileName}</span>
            </button>
          ))}
          {documentTiles.length === 0 ? (
            <div className="col-span-full border border-dashed border-[var(--line-soft)] bg-[var(--panel-alt)] px-3 py-8 text-center text-sm text-[var(--ink-muted)]">
              No closeout documents.
            </div>
          ) : null}
        </div>
      </WorkspacePanel>
      <WorkspacePanel title="Customer Signature" className="xl:col-span-2">
        <div className="grid gap-3 sm:grid-cols-2">
          {signatureFacts.map((fact) => (
            <FactRow key={fact.label} label={fact.label} value={fact.value} />
          ))}
        </div>
      </WorkspacePanel>
    </div>
  );
}
