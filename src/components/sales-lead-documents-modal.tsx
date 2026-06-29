"use client";

import type { RefObject } from "react";
import OperationalDrilldownModal from "@/components/operational-drilldown-modal";
import type { SalesLead, SalesLeadDocument } from "@/lib/sales-workspace";
import {
  cleanDisplayValue,
  SALES_LEAD_DOCUMENT_TYPES,
  type LeadDocumentRepairItem,
  type SalesLeadDocumentType,
} from "@/lib/sales-page-helpers";

type SalesLeadDocumentsModalProps = {
  lead: SalesLead;
  documents: SalesLeadDocument[];
  packetDocuments: SalesLeadDocument[];
  repairItems: LeadDocumentRepairItem[];
  documentType: SalesLeadDocumentType;
  includeInPacket: boolean;
  uploading: boolean;
  savingDocumentId: string | null;
  documentTypeSelectRef: RefObject<HTMLSelectElement | null>;
  uploadActionRef: RefObject<HTMLButtonElement | null>;
  uploadInputRef: RefObject<HTMLInputElement | null>;
  firstFloorPlanPacketButtonRef: RefObject<HTMLButtonElement | null>;
  onClose: () => void;
  onDocumentTypeChange: (documentType: SalesLeadDocumentType) => void;
  onIncludeInPacketChange: (includeInPacket: boolean) => void;
  onDefaultUploadClick: () => void;
  onUploadFile: (file: File | null | undefined) => void;
  onUploadPreset: (documentType: SalesLeadDocumentType, includeInPacket: boolean) => void;
  onOpenDocument: (document: SalesLeadDocument) => void;
  onTogglePacket: (document: SalesLeadDocument, includeInPacket: boolean) => void;
};

export default function SalesLeadDocumentsModal({
  lead,
  documents,
  packetDocuments,
  repairItems,
  documentType,
  includeInPacket,
  uploading,
  savingDocumentId,
  documentTypeSelectRef,
  uploadActionRef,
  uploadInputRef,
  firstFloorPlanPacketButtonRef,
  onClose,
  onDocumentTypeChange,
  onIncludeInPacketChange,
  onDefaultUploadClick,
  onUploadFile,
  onUploadPreset,
  onOpenDocument,
  onTogglePacket,
}: SalesLeadDocumentsModalProps) {
  return (
    <OperationalDrilldownModal
      eyebrow="Lead Documents"
      title={lead.lead_name}
      onClose={onClose}
      busy={uploading}
      maxWidthClassName="max-w-5xl"
      bodyClassName="p-5"
    >
      <section
        id="sales-lead-documents"
        className="scroll-mt-28 border border-[#aac6dc] bg-[#eef6fb] p-4"
      >
        <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)]">
              Lead Documents
            </div>
            <div className="mt-1 text-sm text-[var(--ink-muted)]">
              {packetDocuments.length} packet document{packetDocuments.length === 1 ? "" : "s"} / {documents.length} total.
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <select
              ref={documentTypeSelectRef}
              value={documentType}
              onChange={(event) => onDocumentTypeChange(event.target.value as SalesLeadDocumentType)}
              className="border border-[var(--line-soft)] bg-[var(--panel-alt)] px-3 py-2 text-xs font-semibold text-[var(--ink-soft)] outline-none focus:border-[var(--line-strong)] focus:bg-white"
            >
              {SALES_LEAD_DOCUMENT_TYPES.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </select>
            <label className="inline-flex items-center gap-2 border border-[var(--line-soft)] bg-white px-3 py-2 text-xs font-semibold text-[var(--ink-soft)]">
              <input
                type="checkbox"
                checked={includeInPacket}
                onChange={(event) => onIncludeInPacketChange(event.target.checked)}
                className="h-4 w-4"
              />
              Packet
            </label>
            <button
              ref={uploadActionRef}
              type="button"
              onClick={onDefaultUploadClick}
              disabled={uploading}
              className="border border-[var(--accent-dark)] bg-[var(--accent-dark)] px-3 py-2 text-xs font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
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

        {repairItems.length > 0 && (
          <div className="mt-4 border border-[var(--line-soft)] bg-[var(--panel-alt)]">
            <div className="border-b border-[var(--line-soft)] bg-white px-3 py-2">
              <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
                Document Review
              </div>
            </div>
            <div className="divide-y divide-[var(--line-soft)]">
              {repairItems.map((item) => (
                <div
                  key={item.label}
                  className="flex flex-col gap-3 px-3 py-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`border px-2 py-1 text-[11px] font-semibold uppercase tracking-[0.1em] ${
                          item.tone === "blocked"
                            ? "border-[#d9a29d] bg-[#fff1ef] text-[#8d3d34]"
                            : item.tone === "warning"
                              ? "border-[var(--line-soft)] bg-[var(--panel-alt)] text-[var(--ink-soft)]"
                              : "border-slate-200 bg-slate-50 text-slate-700"
                        }`}
                      >
                        {item.tone === "blocked" ? "needed" : item.tone === "warning" ? "review" : "ready"}
                      </span>
                      <span className="font-semibold text-[var(--ink-strong)]">{item.label}</span>
                    </div>
                    <div className="mt-1 text-sm text-[var(--ink-muted)]">{item.detail}</div>
                  </div>
                  <button
                    type="button"
                    onClick={item.onAction}
                    disabled={item.disabled}
                    className="w-fit border border-[var(--line-soft)] bg-white px-3 py-2 text-xs font-semibold text-[var(--ink-soft)] hover:border-[var(--line-strong)] disabled:opacity-50"
                  >
                    {item.actionLabel}
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="mt-4 grid gap-2 md:grid-cols-2">
          {documents.length === 0 ? (
            <div className="border border-dashed border-[var(--line-strong)] bg-[var(--panel-alt)] px-3 py-3 text-sm text-[var(--ink-muted)] md:col-span-2">
              <div className="font-semibold text-[var(--ink-strong)]">No lead documents yet.</div>
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => onUploadPreset("Customer Approval/Doc", true)}
                  disabled={uploading}
                  className="border border-[var(--accent-dark)] bg-[var(--accent-dark)] px-3 py-2 text-xs font-semibold text-white disabled:opacity-50"
                >
                  {uploading ? "Uploading..." : "Upload Customer Approval/Doc"}
                </button>
                <button
                  type="button"
                  onClick={() => onUploadPreset("Floor Plan", true)}
                  disabled={uploading}
                  className="border border-[var(--line-soft)] bg-white px-3 py-2 text-xs font-semibold text-[var(--ink-soft)] disabled:opacity-50"
                >
                  Upload Floor Plan
                </button>
              </div>
            </div>
          ) : (
            documents.map((document) => (
              <div key={document.id} className="border border-[var(--line-soft)] bg-[var(--panel-alt)] p-3">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <div className="break-words font-semibold text-[var(--ink-strong)]">
                      {document.file_name}
                    </div>
                    <div className="mt-1 text-xs font-semibold uppercase tracking-[0.1em] text-[var(--ink-muted)]">
                      {document.document_type || "Document"} / {document.include_on_work_order ? "Packet" : "Internal"}
                    </div>
                  </div>
                  <span
                    className={`w-fit border px-2 py-1 text-xs font-semibold ${
                      document.include_on_work_order
                        ? "border-slate-200 bg-white text-slate-700"
                        : "border-[var(--line-soft)] bg-white text-[var(--ink-soft)]"
                    }`}
                  >
                    {document.include_on_work_order ? "Included" : "Not Included"}
                  </span>
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => onOpenDocument(document)}
                    className="border border-[var(--line-soft)] bg-white px-3 py-2 text-xs font-semibold text-[var(--ink-soft)]"
                  >
                    Open
                  </button>
                  <button
                    ref={
                      !document.include_on_work_order &&
                      cleanDisplayValue(document.document_type).toLowerCase() === "floor plan"
                        ? firstFloorPlanPacketButtonRef
                        : undefined
                    }
                    type="button"
                    onClick={() => onTogglePacket(document, !document.include_on_work_order)}
                    disabled={savingDocumentId === document.id}
                    className="border border-[var(--line-soft)] bg-white px-3 py-2 text-xs font-semibold text-[var(--ink-soft)] disabled:opacity-50"
                  >
                    {savingDocumentId === document.id
                      ? "Saving..."
                      : document.include_on_work_order
                        ? "Remove From Packet"
                        : "Include In Packet"}
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </section>
    </OperationalDrilldownModal>
  );
}
