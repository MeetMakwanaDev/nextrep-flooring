"use client";

import type { RefObject } from "react";
import { QuoteLinesMiniTable } from "@/components/sales-quote-lines-panel";
import TableMessageRow from "@/components/table-message-row";
import { formatSimpleDateLabel } from "@/lib/sales-page-helpers";
import type { SalesLeadDocument, SalesQuoteLine } from "@/lib/sales-workspace";

export type QuotePricingRow = {
  label: string;
  value: string;
};

export function QuotePricingTabPanel({
  laborLines,
  laborSellLabel,
  onEditLine,
  onOpenQuoteTotalEditor,
  onPickLaborLines,
  onRemoveLine,
  onReviewLines,
  pricingRows,
  reviewLineCount,
  totalLabel,
}: {
  laborLines: SalesQuoteLine[];
  laborSellLabel: string;
  onEditLine: (line: SalesQuoteLine) => void;
  onOpenQuoteTotalEditor: () => void;
  onPickLaborLines: () => void;
  onRemoveLine?: (line: SalesQuoteLine) => void;
  onReviewLines: () => void;
  pricingRows: QuotePricingRow[];
  reviewLineCount: number;
  totalLabel: string;
}) {
  return (
    <div className="space-y-3">
      {reviewLineCount > 0 ? (
        <section className="flex flex-col gap-3 border border-amber-200 bg-amber-50 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-amber-800">
              Needs Review
            </div>
            <div className="mt-1 text-sm text-amber-950">
              {reviewLineCount} quote line{reviewLineCount === 1 ? "" : "s"} must be cleared before this quote can move forward.
            </div>
          </div>
          <button
            type="button"
            onClick={onReviewLines}
            className="w-fit border border-amber-300 bg-white px-3 py-2 text-xs font-semibold text-amber-900 hover:border-amber-500"
          >
            Review Lines
          </button>
        </section>
      ) : null}
      <button
        type="button"
        onClick={onOpenQuoteTotalEditor}
        className="block w-full border border-[var(--line-soft)] bg-white p-4 text-left transition hover:border-[var(--line-strong)] hover:bg-[var(--panel-alt)] focus:border-[var(--line-strong)] focus:outline-none"
      >
        <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
          Pricing
        </div>
        <div className="mt-3 divide-y divide-[var(--line-soft)] text-sm">
          {pricingRows.map((row) => (
            <div key={row.label} className="flex items-center justify-between gap-4 py-2">
              <span className="text-[var(--ink-muted)]">{row.label}</span>
              <span className="font-semibold text-[var(--ink-strong)]">{row.value}</span>
            </div>
          ))}
          <div className="flex items-center justify-between gap-4 pt-3 text-base">
            <span className="font-semibold text-[var(--ink-strong)]">Total Price</span>
            <span className="text-xl font-semibold text-[var(--ink-strong)]">{totalLabel}</span>
          </div>
        </div>
        <div className="mt-4 w-fit border border-[var(--accent-dark)] bg-[var(--accent-dark)] px-3 py-2 text-xs font-semibold text-white">
          Edit Pricing
        </div>
      </button>
      <section className="border border-[var(--line-soft)] bg-white">
        <div className="flex flex-col gap-2 border-b border-[var(--line-soft)] px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
              Labor Pricing
            </div>
            <div className="mt-1 text-sm text-[var(--ink-muted)]">
              {laborLines.length} line{laborLines.length === 1 ? "" : "s"} / {laborSellLabel}.
            </div>
          </div>
          <button type="button" onClick={onPickLaborLines} className="ops-primary-action px-3 py-2 text-xs font-semibold">
            Pick Labor Lines
          </button>
        </div>
        <QuoteLinesMiniTable
          lines={laborLines}
          emptyLabel="No labor pricing lines entered. Add them from Work Scope or pick from the labor catalog."
          onEditLine={onEditLine}
          onRemoveLine={onRemoveLine}
        />
      </section>
    </div>
  );
}

export function QuoteDocumentsTabPanel({
  documentType,
  documentTypeOptions,
  documents,
  includeInPacket,
  onDefaultUploadClick,
  onDocumentTypeChange,
  onIncludeInPacketChange,
  onOpenDocument,
  onTogglePacket,
  onUploadFile,
  packetCount,
  savingDocumentId,
  totalCount,
  uploadInputRef,
  uploading,
}: {
  documentType: string;
  documentTypeOptions: readonly string[];
  documents: SalesLeadDocument[];
  includeInPacket: boolean;
  onDefaultUploadClick: () => void;
  onDocumentTypeChange: (value: string) => void;
  onIncludeInPacketChange: (value: boolean) => void;
  onOpenDocument: (document: SalesLeadDocument) => void;
  onTogglePacket: (document: SalesLeadDocument, includeInPacket: boolean) => void;
  onUploadFile: (file: File | undefined) => void;
  packetCount: number;
  savingDocumentId: string | null;
  totalCount: number;
  uploadInputRef: RefObject<HTMLInputElement | null>;
  uploading: boolean;
}) {
  return (
    <section className="border border-[var(--line-soft)] bg-white">
      <div className="flex flex-col gap-3 border-b border-[var(--line-soft)] px-4 py-3 xl:flex-row xl:items-center xl:justify-between">
        <div>
          <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
            Documents
          </div>
          <div className="mt-1 text-sm text-[var(--ink-muted)]">
            {packetCount} included / {totalCount} total
          </div>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-end">
          <select
            value={documentType}
            onChange={(event) => onDocumentTypeChange(event.target.value)}
            className="min-h-9 border border-[var(--line-soft)] bg-white px-3 py-2 text-xs font-semibold text-[var(--ink-soft)] outline-none focus:border-[var(--line-strong)]"
            aria-label="Document type"
          >
            {documentTypeOptions.map((type) => (
              <option key={type} value={type}>
                {type}
              </option>
            ))}
          </select>
          <label className="inline-flex min-h-9 items-center gap-2 border border-[var(--line-soft)] bg-white px-3 py-2 text-xs font-semibold text-[var(--ink-soft)]">
            <input
              type="checkbox"
              checked={includeInPacket}
              onChange={(event) => onIncludeInPacketChange(event.target.checked)}
              className="h-4 w-4"
            />
            Packet
          </label>
          <button
            type="button"
            onClick={onDefaultUploadClick}
            disabled={uploading}
            className="ops-primary-action px-3 py-2 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-50"
          >
            {uploading ? "Uploading..." : "Upload Document"}
          </button>
          <input
            ref={uploadInputRef}
            type="file"
            accept=".pdf,image/png,image/jpeg,.doc,.docx,.xls,.xlsx,.csv,.txt"
            disabled={uploading}
            onChange={(event) => {
              onUploadFile(event.target.files?.[0]);
              event.target.value = "";
            }}
            className="sr-only"
          />
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="ops-table min-w-[760px]">
          <thead>
            <tr>
              <th>Name</th>
              <th>Type</th>
              <th>Packet</th>
              <th>Uploaded</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {documents.length === 0 ? (
              <TableMessageRow colSpan={5} label="No documents uploaded for this quote." />
            ) : (
              documents.map((document) => (
                <tr key={document.id}>
                  <td className="font-semibold text-[var(--ink-strong)]">{document.file_name}</td>
                  <td>{document.document_type || "Document"}</td>
                  <td>{document.include_on_work_order ? "Included" : "Not included"}</td>
                  <td>{formatSimpleDateLabel(document.created_at)}</td>
                  <td>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => onOpenDocument(document)}
                        className="text-xs font-semibold text-blue-700"
                      >
                        Open
                      </button>
                      <button
                        type="button"
                        onClick={() => onTogglePacket(document, !document.include_on_work_order)}
                        disabled={savingDocumentId === document.id}
                        className="text-xs font-semibold text-[var(--ink-soft)] disabled:opacity-50"
                      >
                        {savingDocumentId === document.id
                          ? "Saving..."
                          : document.include_on_work_order
                            ? "Remove from packet"
                            : "Include in packet"}
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export type QuoteApprovalNotice = {
  detail: string;
  tone: "ready" | "waiting";
  title: string;
};

export function QuoteApprovalTabPanel({
  approvalButtonLabel,
  approvalDocuments,
  notice,
  onOpenApproval,
  onOpenDocument,
}: {
  approvalButtonLabel: string;
  approvalDocuments: SalesLeadDocument[];
  notice: QuoteApprovalNotice;
  onOpenApproval: () => void;
  onOpenDocument: (document: SalesLeadDocument) => void;
}) {
  const noticeClass =
    notice.tone === "ready"
      ? "border-emerald-200 bg-emerald-50 text-emerald-950"
      : "border-blue-200 bg-blue-50 text-blue-950";

  return (
    <div className="grid gap-3 lg:grid-cols-[1fr_0.8fr]">
      <section className="border border-[var(--line-soft)] bg-white p-4">
        <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
          Approval
        </div>
        <div className={`mt-3 border p-3 text-sm ${noticeClass}`}>
          <div className="font-semibold">{notice.title}</div>
          {notice.detail ? <div className="mt-1">{notice.detail}</div> : null}
        </div>
        <button
          type="button"
          onClick={onOpenApproval}
          className="mt-4 border border-[var(--accent-dark)] bg-[var(--accent-dark)] px-3 py-2 text-xs font-semibold text-white"
        >
          {approvalButtonLabel}
        </button>
      </section>
      <section className="border border-[var(--line-soft)] bg-white p-4">
        <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
          Approval Documents
        </div>
        <div className="mt-3 space-y-2">
          {approvalDocuments.length === 0 ? (
            <div className="text-sm text-[var(--ink-muted)]">No approval documents uploaded.</div>
          ) : (
            approvalDocuments.map((document) => (
              <button
                key={document.id}
                type="button"
                onClick={() => onOpenDocument(document)}
                className="block w-full border border-[var(--line-soft)] bg-white px-3 py-2 text-left text-sm font-semibold text-[var(--ink-strong)]"
              >
                {document.file_name}
              </button>
            ))
          )}
        </div>
      </section>
    </div>
  );
}

export type QuoteHistoryRow = {
  dateLabel: string;
  id: string;
  notes: string | null;
  summary: string;
  typeLabel: string;
};

export function QuoteHistoryTabPanel({
  activityRows,
  onAddActivity,
}: {
  activityRows: QuoteHistoryRow[];
  onAddActivity: () => void;
}) {
  return (
    <section className="border border-[var(--line-soft)] bg-white p-4">
      <div className="flex items-center justify-between gap-3">
        <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
          Quote History
        </div>
        <button type="button" onClick={onAddActivity} className="text-xs font-semibold text-blue-700">
          Add Activity
        </button>
      </div>
      <div className="mt-4 space-y-3">
        {activityRows.length === 0 ? (
          <div className="text-sm text-[var(--ink-muted)]">No activity saved yet.</div>
        ) : (
          activityRows.map((activity) => (
            <div key={activity.id} className="border-l-2 border-blue-500 bg-[var(--panel-alt)] px-3 py-2">
              <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                <div className="text-sm font-semibold text-[var(--ink-strong)]">{activity.summary}</div>
                <div className="text-xs text-[var(--ink-muted)]">{activity.dateLabel}</div>
              </div>
              <div className="mt-1 text-xs font-semibold uppercase tracking-[0.12em] text-[var(--ink-muted)]">
                {activity.typeLabel}
              </div>
              {activity.notes ? (
                <div className="mt-2 whitespace-pre-line text-xs leading-5 text-[var(--ink-muted)]">
                  {activity.notes}
                </div>
              ) : null}
            </div>
          ))
        )}
      </div>
    </section>
  );
}
