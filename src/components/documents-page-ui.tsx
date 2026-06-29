import { useState } from "react";
import ConfirmationModal from "@/components/confirmation-modal";
import { type DocumentLibraryItem } from "@/lib/document-center";
import {
  formatOfficeDocumentName,
  type DocumentFolderKey,
  type DocumentMessageTone,
  type OfficeLibraryFile,
} from "@/lib/documents-page-helpers";
import { openAuthenticatedDocument } from "@/lib/open-authenticated-document";

export function DocumentsHeaderPanel() {
  return (
    <section className="panel-shell p-3 lg:p-3.5">
      <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
            Document Control
          </div>
          <h2 className="mt-0.5 text-lg font-semibold tracking-tight text-[var(--ink-strong)]">
            Company document library
          </h2>
        </div>
      </div>
    </section>
  );
}

export function DocumentFoldersSidebar({
  activeFolder,
  jobDocumentCount,
  waiverDocumentCount,
  officeLibraryCount,
  uploadCount,
  onSelectFolder,
}: {
  activeFolder: DocumentFolderKey;
  jobDocumentCount: number;
  waiverDocumentCount: number;
  officeLibraryCount: number;
  uploadCount: number;
  onSelectFolder: (folder: DocumentFolderKey) => void;
}) {
  return (
    <aside className="border-b border-[var(--line-soft)] bg-[var(--panel-alt)] p-4 xl:border-b-0 xl:border-r">
      <h3 className="text-sm font-semibold tracking-tight text-[var(--ink-strong)]">Folders</h3>
      <div className="mt-3 space-y-2">
        <DocumentFolderButton
          label="Job Documents"
          count={jobDocumentCount}
          active={activeFolder === "job-documents"}
          onClick={() => onSelectFolder("job-documents")}
        />
        <DocumentFolderButton
          label="Waivers"
          count={waiverDocumentCount}
          active={activeFolder === "waivers"}
          onClick={() => onSelectFolder("waivers")}
        />
        <DocumentFolderButton
          label="Office Library"
          count={officeLibraryCount}
          active={activeFolder === "office-library"}
          onClick={() => onSelectFolder("office-library")}
        />
        <DocumentFolderButton
          label="Uploads"
          count={uploadCount}
          active={activeFolder === "uploads"}
          onClick={() => onSelectFolder("uploads")}
        />
      </div>
    </aside>
  );
}

export function RemoveOfficeFileConfirmation({
  file,
  busy,
  onCancel,
  onConfirm,
}: {
  file: OfficeLibraryFile;
  busy: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <ConfirmationModal
      title="Remove office file?"
      body={
        <div>
          <div>
            Remove <span className="font-semibold">{formatOfficeDocumentName(file.name)}</span> from the shared
            office library.
          </div>
          <div className="mt-3">This does not affect job documents, installer documents, or generated forms.</div>
        </div>
      }
      confirmLabel="Remove File"
      busyLabel="Removing..."
      busy={busy}
      onCancel={onCancel}
      onConfirm={onConfirm}
    />
  );
}

export function DocumentAction({
  item,
  onDocumentMessage,
}: {
  item: DocumentLibraryItem;
  onDocumentMessage: (message: string, tone?: DocumentMessageTone) => void;
}) {
  const label = item.actionLabel ?? "Open";
  const [opening, setOpening] = useState(false);

  if (item.href && item.requiresAuth) {
    return (
      <button
        type="button"
        disabled={opening}
        aria-busy={opening}
        onClick={async () => {
          onDocumentMessage("");
          setOpening(true);
          try {
            await openAuthenticatedDocument(item.href || "");
          } catch (error) {
            onDocumentMessage(error instanceof Error ? error.message : "Could not open document.", "danger");
          } finally {
            setOpening(false);
          }
        }}
        className="border border-[var(--accent-dark)] bg-[var(--accent-dark)] px-3 py-2 text-sm font-semibold text-white disabled:opacity-55"
      >
        {opening ? "Opening..." : label}
      </button>
    );
  }

  if (item.href) {
    return (
      <a
        href={item.href}
        target="_blank"
        rel="noopener noreferrer"
        className="border border-[var(--accent-dark)] bg-[var(--accent-dark)] px-3 py-2 text-sm font-semibold text-white"
      >
        {label}
      </a>
    );
  }

  return null;
}

export function DocumentFolderButton({
  label,
  count,
  active = false,
  onClick,
}: {
  label: string;
  count: number;
  active?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      aria-label={`${active ? "Showing" : "Show"} ${label}: ${count} file${count === 1 ? "" : "s"}`}
      onClick={onClick}
      className={`flex w-full items-center justify-between gap-3 rounded-[4px] border px-3 py-2 text-left text-sm ${
        active
          ? "border-blue-200 bg-blue-50 text-blue-800"
          : "border-[var(--line-soft)] bg-white text-[var(--ink-soft)] hover:border-[var(--line-strong)] hover:bg-white"
      }`}
    >
      <span className="font-semibold">{label}</span>
      <span className="text-xs font-medium text-[var(--ink-muted)]">{count}</span>
    </button>
  );
}

export function StoredOfficeDocumentRow({
  title,
  description,
  category,
  location,
  selected,
  onClick,
}: {
  title: string;
  description: string;
  category: string;
  location: string;
  selected: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`grid w-full min-w-0 grid-cols-1 gap-2 px-4 py-3 text-left hover:bg-[var(--panel-alt)] sm:grid-cols-[minmax(0,1fr)_150px] ${
        selected ? "bg-[var(--panel-subtle)]" : "bg-white"
      }`}
    >
      <span className="min-w-0">
        <span className="block truncate font-semibold text-[var(--ink-strong)]">{title}</span>
        <span className="mt-1 block truncate text-xs text-[var(--ink-muted)]">{description}</span>
      </span>
      <span className="min-w-0 text-sm sm:text-right">
        <span className="block font-semibold text-[var(--ink-strong)]">{category}</span>
        <span className="mt-1 block truncate text-xs text-[var(--ink-muted)]">{location}</span>
      </span>
    </button>
  );
}

export function OfficeFileRow({
  title,
  detail,
  sizeLabel,
  dateLabel,
  selected,
  onClick,
}: {
  title: string;
  detail: string;
  sizeLabel: string;
  dateLabel: string;
  selected: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`grid w-full min-w-0 grid-cols-1 gap-2 px-4 py-3 text-left hover:bg-[var(--panel-alt)] sm:grid-cols-[minmax(0,1fr)_150px] ${
        selected ? "bg-[var(--panel-subtle)]" : "bg-white"
      }`}
    >
      <span className="min-w-0">
        <span className="block truncate font-semibold text-[var(--ink-strong)]">{title}</span>
        <span className="mt-1 block truncate text-xs text-[var(--ink-muted)]">{detail}</span>
      </span>
      <span className="min-w-0 text-sm sm:text-right">
        <span className="block font-semibold text-[var(--ink-strong)]">{sizeLabel}</span>
        <span className="mt-1 block text-xs text-[var(--ink-muted)]">{dateLabel}</span>
      </span>
    </button>
  );
}

export function JobDocumentRow({
  fileName,
  documentType,
  packetLabel,
  includeOnPacket,
  jobNumber,
  customerName,
  dateLabel,
  selected,
  onClick,
}: {
  fileName: string;
  documentType: string;
  packetLabel: string;
  includeOnPacket: boolean;
  jobNumber: string;
  customerName: string;
  dateLabel: string;
  selected: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`grid w-full min-w-0 grid-cols-1 gap-2 px-4 py-3 text-left hover:bg-[var(--panel-alt)] sm:grid-cols-[minmax(0,1fr)_150px] ${
        selected ? "bg-[var(--panel-subtle)]" : "bg-white"
      }`}
    >
      <span className="min-w-0">
        <span className="block truncate font-semibold text-[var(--ink-strong)]">{fileName}</span>
        <span className="mt-1 flex min-w-0 flex-wrap items-center gap-1.5">
          <span className="inline-flex border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-semibold text-[var(--ink-soft)]">
            {documentType}
          </span>
          <span
            className={
              includeOnPacket
                ? "inline-flex border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700"
                : "inline-flex border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-semibold text-slate-600"
            }
          >
            {packetLabel}
          </span>
        </span>
      </span>
      <span className="min-w-0 text-sm sm:text-right">
        <span className="block font-semibold text-[var(--ink-strong)]">{jobNumber}</span>
        <span className="mt-1 block truncate text-xs text-[var(--ink-muted)]">{customerName}</span>
        <span className="mt-1 block text-xs text-[var(--ink-muted)]">{dateLabel}</span>
      </span>
    </button>
  );
}
