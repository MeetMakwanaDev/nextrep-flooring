"use client";

import { ReactNode, type RefObject } from "react";

export function Field({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div>
      <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--ink-muted)]">
        {label}
      </label>
      {children}
    </div>
  );
}

export function ToggleCard({
  checked,
  onChange,
  label,
  description,
  className = "",
  inputRef,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  label: string;
  description?: string;
  className?: string;
  inputRef?: RefObject<HTMLInputElement | null>;
}) {
  return (
    <label
      className={`flex items-start gap-3 border px-3 py-2.5 ${
        checked
          ? "border-[var(--accent-dark)] bg-blue-50"
          : "border-[var(--line-soft)] bg-white hover:border-[var(--line-strong)]"
      } ${className}`.trim()}
    >
      <input ref={inputRef} type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} />
      <div>
        <div className="text-sm font-semibold text-[var(--ink-strong)]">{label}</div>
        {description ? <div className="mt-0.5 text-xs leading-5 text-[var(--ink-muted)]">{description}</div> : null}
      </div>
    </label>
  );
}

export function InfoTile({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div className="border border-[var(--line-soft)] bg-[var(--panel-alt)] px-3 py-2">
      <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">{label}</div>
      <div className="mt-1 truncate text-sm font-semibold text-[var(--ink-strong)]" title={value}>
        {value}
      </div>
    </div>
  );
}

export function FactRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="grid grid-cols-[130px_minmax(0,1fr)] gap-3 border-b border-[var(--line-soft)] py-2 last:border-b-0">
      <div className="text-xs font-medium text-[var(--ink-muted)]">{label}</div>
      <div className="min-w-0 truncate text-sm font-semibold text-[var(--ink-strong)]" title={value}>
        {value}
      </div>
    </div>
  );
}

export function ChecklistRow({
  label,
  detail,
  ready,
  status,
}: {
  label: string;
  detail: string;
  ready: boolean;
  status?: "ready" | "needed" | "optional";
}) {
  const effectiveStatus = status ?? (ready ? "ready" : "needed");
  const statusClass =
    effectiveStatus === "ready"
      ? "border-[#bdd7c8] bg-[#f0f7f3] text-[#285640]"
      : effectiveStatus === "optional"
        ? "border-[var(--line-soft)] bg-[var(--panel-alt)] text-[var(--ink-muted)]"
        : "border-[#e7cf95] bg-[#fff8e5] text-[#6f4f14]";
  const statusLabel = effectiveStatus === "ready" ? "Ready" : effectiveStatus === "optional" ? "Optional" : "Needed";

  return (
    <div className="flex items-start justify-between gap-3 border-b border-[var(--line-soft)] py-2 last:border-b-0">
      <div className="min-w-0">
        <div className="text-sm font-semibold text-[var(--ink-strong)]">{label}</div>
        <div className="mt-0.5 truncate text-xs text-[var(--ink-muted)]" title={detail}>
          {detail}
        </div>
      </div>
      <span className={`shrink-0 border px-2 py-0.5 text-[11px] font-semibold ${statusClass}`}>{statusLabel}</span>
    </div>
  );
}
