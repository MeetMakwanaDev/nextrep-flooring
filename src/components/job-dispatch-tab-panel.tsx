"use client";

import { WorkspacePanel } from "@/components/job-workspace-panel";
import { ChecklistRow, FactRow } from "@/components/job-workspace-primitives";

export type JobDispatchFact = {
  label: string;
  value: string;
};

export type JobDispatchChecklistItem = {
  detail: string;
  label: string;
  ready: boolean;
  status?: "ready" | "needed" | "optional";
};

export function JobDispatchTabPanel({
  checklistRows,
  dispatchFacts,
  hasDispatchMark,
  onClearDispatch,
  onOpenInstallerNotes,
  onPreviewPacket,
  onPreviewWorkOrder,
  packetItems,
  visibleInstallerInstructions,
}: {
  checklistRows: JobDispatchChecklistItem[];
  dispatchFacts: JobDispatchFact[];
  hasDispatchMark: boolean;
  onClearDispatch: () => void;
  onOpenInstallerNotes: () => void;
  onPreviewPacket: () => void;
  onPreviewWorkOrder: () => void;
  packetItems: JobDispatchChecklistItem[];
  visibleInstallerInstructions: string;
}) {
  return (
    <div className="grid gap-4 xl:grid-cols-[0.85fr_0.85fr_1fr]">
      <WorkspacePanel title="Dispatch">
        {dispatchFacts.map((fact) => (
          <FactRow key={fact.label} label={fact.label} value={fact.value} />
        ))}
      </WorkspacePanel>
      <WorkspacePanel title="Dispatch Checklist">
        <div className="divide-y divide-[var(--line-soft)]">
          {checklistRows.map((row) => (
            <ChecklistRow key={row.label} label={row.label} detail={row.detail} ready={row.ready} status={row.status} />
          ))}
        </div>
      </WorkspacePanel>
      <WorkspacePanel title="Packet Contents">
        <div className="divide-y divide-[var(--line-soft)]">
          {packetItems.map((item) => (
            <ChecklistRow
              key={item.label}
              label={item.label}
              detail={item.detail}
              ready={item.ready}
              status={item.status}
            />
          ))}
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onPreviewWorkOrder}
            title="Opens the work order PDF only, without packet documents or sign-off pages."
            className="ops-action-link px-3 py-2 text-xs font-semibold"
          >
            Preview Work Order
          </button>
          <button
            type="button"
            onClick={onPreviewPacket}
            title="Opens the full installer packet with included packet documents, floor plans, and sign-off pages."
            className="ops-primary-action px-3 py-2 text-xs font-semibold"
          >
            Preview Packet
          </button>
          {hasDispatchMark ? (
            <button type="button" onClick={onClearDispatch} className="ops-action-link px-3 py-2 text-xs font-semibold">
              Clear Dispatch
            </button>
          ) : null}
        </div>
      </WorkspacePanel>
      <WorkspacePanel title="Internal Notes" className="xl:col-span-3">
        <div className="border border-[var(--line-soft)] bg-[var(--panel-alt)] px-3 py-3">
          <div className="min-h-5 text-sm text-[var(--ink-soft)]">
            {visibleInstallerInstructions || "No installer notes saved."}
          </div>
          <button
            type="button"
            onClick={onOpenInstallerNotes}
            className="mt-3 ops-action-link px-3 py-2 text-xs font-semibold"
          >
            Edit Installer Notes
          </button>
        </div>
      </WorkspacePanel>
    </div>
  );
}
