"use client";

import { WorkspacePanel } from "@/components/job-workspace-panel";

export type JobDocumentGroup = {
  count: number;
  label: string;
};

export type JobDocumentRow = {
  addedLabel: string;
  fileName: string;
  id: string;
  includeOnPacket: boolean;
  packetLabel: string;
  typeLabel: string;
  updating: boolean;
  onOpen: () => void;
  onTogglePacket: () => void;
};

export type JobDocumentPreview = {
  fileName: string;
  packetLabel: string;
  typeLabel: string;
  onOpen: () => void;
};

export function JobDocumentsPanel({
  canUpload,
  documentGroups,
  documents,
  onUpload,
  previewDocument,
}: {
  canUpload: boolean;
  documentGroups: JobDocumentGroup[];
  documents: JobDocumentRow[];
  onUpload: () => void;
  previewDocument: JobDocumentPreview | null;
}) {
  return (
    <div className="grid gap-4 xl:grid-cols-[210px_minmax(0,1fr)_310px]">
      <WorkspacePanel title="Document Groups">
        <div className="space-y-2">
          {documentGroups.map((group) => (
            <div
              key={group.label}
              className="flex items-center justify-between border border-[var(--line-soft)] bg-white px-3 py-2 text-sm"
            >
              <span>{group.label}</span>
              <span className="font-semibold text-[var(--ink-strong)]">{group.count}</span>
            </div>
          ))}
        </div>
      </WorkspacePanel>
      <WorkspacePanel
        title="Documents"
        action={
          <button
            type="button"
            onClick={onUpload}
            disabled={!canUpload}
            aria-label="Upload job document"
            className="ops-primary-action px-3 py-2 text-xs font-semibold disabled:opacity-50"
          >
            Upload
          </button>
        }
      >
        <div className="table-wrap">
          <table className="ops-table text-sm">
            <thead>
              <tr>
                <th>Name</th>
                <th>Type</th>
                <th>Packet</th>
                <th>Added</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {documents.length === 0 ? (
                <tr>
                  <td colSpan={5} className="text-[var(--ink-muted)]">
                    No documents uploaded.
                  </td>
                </tr>
              ) : (
                documents.map((doc) => (
                  <tr key={`doc-row-${doc.id}`}>
                    <td className="font-semibold text-[var(--ink-strong)]">{doc.fileName}</td>
                    <td>{doc.typeLabel}</td>
                    <td>{doc.packetLabel}</td>
                    <td>{doc.addedLabel}</td>
                    <td>
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={doc.onOpen}
                          className="ops-action-link px-2.5 py-1.5 text-xs font-semibold"
                        >
                          View
                        </button>
                        <button
                          type="button"
                          onClick={doc.onTogglePacket}
                          disabled={!canUpload || doc.updating}
                          className="ops-action-link px-2.5 py-1.5 text-xs font-semibold disabled:opacity-50"
                        >
                          {doc.includeOnPacket ? "Internal" : "Packet"}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </WorkspacePanel>
      <WorkspacePanel title="Preview">
        {previewDocument ? (
          <div className="border border-[var(--line-soft)] bg-[var(--panel-alt)] p-3">
            <div className="text-sm font-semibold text-[var(--ink-strong)]">{previewDocument.fileName}</div>
            <div className="mt-1 text-xs text-[var(--ink-muted)]">
              {previewDocument.typeLabel} / {previewDocument.packetLabel}
            </div>
            <button
              type="button"
              onClick={previewDocument.onOpen}
              className="mt-4 w-full ops-primary-action px-3 py-2 text-xs font-semibold"
            >
              Open Document
            </button>
          </div>
        ) : (
          <div className="border border-dashed border-[var(--line-soft)] bg-[var(--panel-alt)] px-3 py-8 text-center text-sm text-[var(--ink-muted)]">
            No document selected.
          </div>
        )}
      </WorkspacePanel>
    </div>
  );
}
