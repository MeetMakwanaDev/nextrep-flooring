import { useState, type ChangeEvent, type ReactNode, type RefObject } from "react";
import { EmptyPanel } from "@/components/feedback-state";
import { DOCUMENT_FILE_INPUT_ACCEPT, IMAGE_FILE_INPUT_ACCEPT } from "@/lib/document-upload-policy";
import {
  DOCUMENT_TYPE_OPTIONS,
  REQUIRED_INSTALLER_DOCUMENT_TYPES,
  getInstallerDocumentDisplayName,
  getInstallerDocumentUrl,
  type InstallerDocument,
} from "@/lib/installer-detail-page-helpers";
import { openAuthenticatedDocument } from "@/lib/open-authenticated-document";

function InstallerDocumentField({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div>
      <label className="mb-1.5 block text-sm font-medium text-[var(--ink-strong)]">{label}</label>
      {children}
    </div>
  );
}

function DocumentChecklistRow({
  label,
  count,
  required,
  selected,
  onSelect,
}: {
  label: string;
  count: number;
  required: boolean;
  selected: boolean;
  onSelect: () => void;
}) {
  const checked = count > 0;
  const statusText = checked ? "On file" : required ? "Missing" : "Add if needed";

  return (
    <button
      type="button"
      onClick={onSelect}
      className={`flex items-center justify-between gap-4 rounded-[8px] border px-4 py-3 text-left transition hover:border-[var(--line-strong)] hover:bg-white focus:outline-none focus:ring-2 focus:ring-slate-300 ${
        selected
          ? "border-slate-300 bg-white"
          : "border-[var(--line-soft)] bg-[var(--panel-alt)]"
      }`}
    >
      <div className="flex items-center gap-3">
        <span
          className={`flex h-5 w-5 items-center justify-center border text-xs font-semibold ${
            checked
              ? "border-[#334155] bg-[var(--success-soft)] text-[#334155]"
              : "border-[var(--line-strong)] bg-white text-transparent"
          }`}
        >
          {checked ? "OK" : ""}
        </span>
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="text-sm font-medium text-[var(--ink-strong)]">{label}</div>
            <span
              className={`px-2 py-0.5 text-[10px] font-semibold ${
                required ? "bg-[#fff1ef] text-[#8d3d34]" : "bg-white text-[var(--ink-muted)]"
              }`}
            >
              {required ? "Required" : "Optional"}
            </span>
          </div>
          <div className="text-xs text-[var(--ink-muted)]">{statusText}</div>
        </div>
      </div>

      <div className="text-sm font-semibold text-[var(--ink-soft)]">{count}</div>
    </button>
  );
}

export function InstallerDocumentsPanel({
  coreDocumentSummary,
  documents,
  documentType,
  documentCounts,
  selectedFile,
  nextDocumentUploadType,
  requiredDocumentMissing,
  installerId,
  canWork,
  canDelete,
  uploading,
  deletingDocumentPath,
  fileInputRef,
  onSelectDocumentType,
  onDocumentTypeChange,
  onFileChange,
  onUpload,
  onDeleteDocument,
  onViewError,
}: {
  coreDocumentSummary: string;
  documents: InstallerDocument[];
  documentType: string;
  documentCounts: Map<string, number>;
  selectedFile: File | null;
  nextDocumentUploadType: string;
  requiredDocumentMissing: string[];
  installerId: string;
  canWork: boolean;
  canDelete: boolean;
  uploading: boolean;
  deletingDocumentPath: string;
  fileInputRef: RefObject<HTMLInputElement | null>;
  onSelectDocumentType: (documentType: string) => void;
  onDocumentTypeChange: (documentType: string) => void;
  onFileChange: (file: File | null) => void;
  onUpload: () => void;
  onDeleteDocument: (document: InstallerDocument) => void;
  onViewError: (message: string) => void;
}) {
  return (
    <section id="installer-documents" className="panel-section scroll-mt-28 p-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
        <div>
          <div className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--ink-muted)]">
            Documents
          </div>
          <h3 className="mt-2 text-2xl font-semibold tracking-tight text-[var(--ink-strong)]">
            Installer Documents
          </h3>
          <div className="mt-1 text-sm font-medium text-[var(--ink-muted)]">{coreDocumentSummary}</div>
        </div>

        <button
          type="button"
          onClick={() => onSelectDocumentType(nextDocumentUploadType)}
          className="border border-[var(--accent-dark)] bg-[var(--accent-dark)] px-4 py-3 text-sm font-semibold text-white"
        >
          {requiredDocumentMissing.length > 0 ? "Upload Missing Doc" : "Add Document"}
        </button>
      </div>

      <div className="mt-5 grid gap-3 md:grid-cols-5">
        {DOCUMENT_TYPE_OPTIONS.map((option) => (
          <DocumentChecklistRow
            key={option}
            label={option}
            count={documentCounts.get(option) || 0}
            required={REQUIRED_INSTALLER_DOCUMENT_TYPES.includes(option)}
            selected={documentType === option}
            onSelect={() => onSelectDocumentType(option)}
          />
        ))}
      </div>

      <div id="installer-document-upload" className="mt-5 grid scroll-mt-28 gap-4 md:grid-cols-[1fr_220px_auto]">
        <InstallerDocumentField label="File">
          <input
            ref={fileInputRef}
            type="file"
            accept={documentType === "Profile Photo" ? IMAGE_FILE_INPUT_ACCEPT : DOCUMENT_FILE_INPUT_ACCEPT}
            onChange={(event: ChangeEvent<HTMLInputElement>) => onFileChange(event.target.files?.[0] ?? null)}
            className="w-full border border-[var(--line-soft)] bg-[var(--panel-alt)] px-4 py-3 text-sm outline-none focus:border-[var(--line-strong)] focus:bg-white"
          />
        </InstallerDocumentField>

        <InstallerDocumentField label="Type">
          <select
            value={documentType}
            onChange={(event) => onDocumentTypeChange(event.target.value)}
            className="w-full border border-[var(--line-soft)] bg-[var(--panel-alt)] px-4 py-3 outline-none focus:border-[var(--line-strong)] focus:bg-white"
          >
            {DOCUMENT_TYPE_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </InstallerDocumentField>

        <div className="flex items-end">
          <button
            type="button"
            onClick={onUpload}
            disabled={!canWork || !selectedFile || uploading}
            className="w-full bg-[var(--accent-muted)] px-4 py-3 text-sm font-semibold text-white disabled:opacity-50"
          >
            {uploading ? "Uploading..." : "Upload"}
          </button>
        </div>
      </div>

      <div className="mt-5 space-y-3">
        {documents.length === 0 ? (
          <EmptyPanel label="No installer documents uploaded yet." />
        ) : (
          documents.map((doc) => (
            <InstallerDocumentRow
              key={doc.path}
              doc={doc}
              installerId={installerId}
              canDelete={canDelete}
              deleting={deletingDocumentPath === doc.path}
              onDelete={() => onDeleteDocument(doc)}
              onViewError={onViewError}
            />
          ))
        )}
      </div>
    </section>
  );
}

function InstallerDocumentRow({
  doc,
  installerId,
  canDelete,
  deleting,
  onDelete,
  onViewError,
}: {
  doc: InstallerDocument;
  installerId: string;
  canDelete: boolean;
  deleting: boolean;
  onDelete: () => void;
  onViewError: (message: string) => void;
}) {
  const [opening, setOpening] = useState(false);
  const fileLabel = getInstallerDocumentDisplayName(doc.name);

  async function handleView() {
    setOpening(true);
    onViewError("");

    try {
      await openAuthenticatedDocument(getInstallerDocumentUrl(installerId, doc.path));
    } catch (error) {
      onViewError(error instanceof Error ? error.message : "Installer document could not be opened.");
    } finally {
      setOpening(false);
    }
  }

  return (
    <div className="rounded-[8px] border border-[var(--line-soft)] bg-[var(--panel-alt)] p-4">
      <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <div>
          <div className="text-sm font-medium text-[var(--ink-strong)]">{fileLabel}</div>
          <div className="mt-1 text-xs text-[var(--ink-muted)]">
            {doc.type}
            {doc.created_at ? ` / ${new Date(doc.created_at).toLocaleDateString()}` : ""}
          </div>
        </div>

        <div className="flex gap-3">
          <button
            type="button"
            onClick={() => void handleView()}
            disabled={opening}
            className="rounded-[8px] border border-[var(--line-soft)] bg-white px-4 py-2 text-sm font-medium text-[var(--ink-soft)] disabled:cursor-wait disabled:opacity-50"
          >
            {opening ? "Opening..." : "View"}
          </button>
          <button
            type="button"
            onClick={onDelete}
            disabled={!canDelete || deleting}
            className="rounded-[8px] border border-[#d9a29d] bg-white px-4 py-2 text-sm font-medium text-[#8d3d34] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {deleting ? "Deleting..." : "Delete"}
          </button>
        </div>
      </div>
    </div>
  );
}
