import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { cleanDisplayValue } from "@/lib/job-workflow";
import {
  getInstallerDocumentUrl,
  type InstallerDocument,
} from "@/lib/installer-detail-page-helpers";
import { createAuthenticatedDocumentObjectUrl } from "@/lib/open-authenticated-document";

export { InstallerDocumentsPanel } from "@/components/installer-documents-panel";

export function InstallerSectionPill({
  href,
  label,
  active = false,
}: {
  href: string;
  label: string;
  active?: boolean;
}) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      aria-label={`${active ? "Showing" : "Open"} installer ${label} tab`}
      className={`inline-flex min-h-10 items-center border px-4 text-sm font-semibold transition focus:outline-none focus:ring-2 focus:ring-slate-300 ${
        active
          ? "border-[var(--accent-dark)] bg-[var(--accent-dark)] text-white"
          : "border-[var(--line-soft)] bg-[var(--panel-alt)] text-[var(--ink-soft)] hover:border-[var(--line-strong)] hover:bg-white"
      }`}
    >
      {label}
    </Link>
  );
}

export function getProfileFieldClass(editing: boolean) {
  return `w-full border border-[var(--line-soft)] px-4 py-3 outline-none ${
    editing
      ? "bg-white focus:border-[var(--line-strong)]"
      : "cursor-default bg-[var(--panel-alt)] text-[var(--ink-soft)] focus:border-[var(--line-soft)]"
  }`;
}

export function InstallerField({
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

export function InstallerInfoItem({
  label,
  value,
}: {
  label: string;
  value: string | null;
}) {
  return (
    <div className="rounded-[6px] border border-[var(--line-soft)] bg-[var(--panel-alt)] px-3 py-2">
      <div className="text-[10px] uppercase tracking-[0.14em] text-[var(--ink-muted)]">{label}</div>
      <div className="mt-1 text-sm font-semibold text-[var(--ink-strong)]">{value || "--"}</div>
    </div>
  );
}

export function LinkedWorkFilterCard({
  label,
  value,
  selected,
  onClick,
}: {
  label: string;
  value: string;
  selected: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 border px-2.5 py-1.5 text-left text-xs transition focus:outline-none focus:ring-2 focus:ring-slate-300 ${
        selected
          ? "border-[var(--line-strong)] bg-white shadow-[0_4px_12px_rgba(15,23,42,0.04)]"
          : "border-[var(--line-soft)] bg-[var(--panel-alt)] hover:border-[var(--line-strong)] hover:bg-white"
      }`}
    >
      <span className="font-semibold text-[var(--ink-soft)]">{label}</span>
      <span className="border border-[var(--line-soft)] bg-white px-1.5 py-0.5 text-[11px] font-semibold text-[var(--ink-strong)]">
        {value}
      </span>
    </button>
  );
}

export type InstallerDetailCardRow =
  | string
  | {
      label: string;
      detail?: string;
      tone?: "good" | "warn" | "neutral";
    };

function normalizeInstallerDetailCardRow(row: InstallerDetailCardRow) {
  if (typeof row === "string") {
    return {
      label: cleanDisplayValue(row),
      detail: "",
      tone: "neutral" as const,
    };
  }

  return {
    label: cleanDisplayValue(row.label),
    detail: cleanDisplayValue(row.detail),
    tone: row.tone ?? ("neutral" as const),
  };
}

function getInstallerDetailCardDotClass(tone: "good" | "warn" | "neutral") {
  if (tone === "good") return "bg-emerald-500";
  if (tone === "warn") return "bg-amber-500";
  return "bg-slate-400";
}

export function InstallerDetailCard({
  title,
  rows,
  empty,
}: {
  title: string;
  rows: InstallerDetailCardRow[];
  empty?: string;
}) {
  const visibleRows = rows.map(normalizeInstallerDetailCardRow).filter((row) => row.label);

  return (
    <section className="panel-section p-4">
      <h3 className="text-sm font-semibold tracking-tight text-[var(--ink-strong)]">{title}</h3>
      <ul className="mt-3 space-y-2 text-sm text-[var(--ink-soft)]">
        {visibleRows.length > 0 ? (
          visibleRows.map((row) => (
            <li key={`${title}-${row.label}-${row.detail}`} className="flex gap-2">
              <span
                className={`mt-2 h-1.5 w-1.5 shrink-0 rounded-full ${getInstallerDetailCardDotClass(row.tone)}`}
                aria-hidden="true"
              />
              <span>
                <span>{row.label}</span>
                {row.detail ? (
                  <span className="block text-xs text-[var(--ink-muted)]">{row.detail}</span>
                ) : null}
              </span>
            </li>
          ))
        ) : (
          <li className="text-[var(--ink-muted)]">{empty || "No details yet"}</li>
        )}
      </ul>
    </section>
  );
}

export function InstallerPerformanceMetric({ label, value }: { label: string; value: string }) {
  return (
    <div className="border-r border-[var(--line-soft)] text-center last:border-r-0">
      <div className="text-xs text-[var(--ink-muted)]">{label}</div>
      <div className="mt-1 text-2xl font-semibold tracking-tight text-[var(--ink-strong)]">{value}</div>
    </div>
  );
}

export function InstallerProfilePhotoPreview({
  profilePhoto,
  installerId,
  installerName,
  onViewError,
}: {
  profilePhoto: InstallerDocument | null;
  installerId: string;
  installerName: string;
  onViewError: (message: string) => void;
}) {
  const [photoUrl, setPhotoUrl] = useState("");
  const initials = installerName
    .split(" ")
    .map((part) => part[0] || "")
    .join("")
    .slice(0, 2)
    .toUpperCase();

  useEffect(() => {
    let cancelled = false;
    let objectUrl = "";

    async function loadSecurePhoto() {
      if (!profilePhoto) {
        setPhotoUrl("");
        return;
      }

      try {
        objectUrl = await createAuthenticatedDocumentObjectUrl(
          getInstallerDocumentUrl(installerId, profilePhoto.path)
        );
        if (!cancelled) setPhotoUrl(objectUrl);
      } catch (error) {
        if (!cancelled) {
          setPhotoUrl("");
          onViewError(error instanceof Error ? error.message : "Installer photo could not be opened.");
        }
      }
    }

    void loadSecurePhoto();

    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [installerId, installerName, onViewError, profilePhoto]);

  return (
    <div className="flex h-28 w-28 shrink-0 items-center justify-center overflow-hidden rounded-full border border-[var(--line-soft)] bg-white p-1 text-2xl font-semibold text-slate-900 shadow-sm ring-4 ring-white">
      {photoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={photoUrl}
          alt={`${installerName} profile`}
          className="h-full w-full rounded-full bg-[var(--panel-alt)] object-cover"
          style={{ objectPosition: "50% 34%" }}
        />
      ) : (
        initials || "IN"
      )}
    </div>
  );
}
