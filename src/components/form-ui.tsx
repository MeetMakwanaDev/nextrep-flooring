import type { ReactNode } from "react";

export const fieldControlClassName =
  "w-full rounded-[4px] border border-[var(--line-soft)] bg-white px-3 py-2 text-sm text-[var(--ink-strong)] outline-none placeholder:text-[var(--ink-muted)] focus:border-[var(--line-strong)]";

export const primaryButtonClassName =
  "inline-flex items-center justify-center rounded-[4px] border border-slate-900 bg-slate-900 px-3.5 py-2 text-sm font-semibold text-white shadow-[0_4px_10px_rgba(23,34,43,0.035)] hover:border-slate-700 hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50";

export const secondaryButtonClassName =
  "inline-flex items-center justify-center rounded-[4px] border border-[var(--line-soft)] bg-white px-3.5 py-2 text-sm font-medium text-[var(--ink-soft)] hover:border-[var(--line-strong)] hover:text-[var(--ink-strong)]";

type FieldLabelProps = {
  children: ReactNode;
  optional?: boolean;
};

export function FieldLabel({ children, optional = false }: FieldLabelProps) {
  return (
    <label className="mb-1.5 block text-sm font-medium text-[var(--ink-strong)]">
      {children}
      {optional ? (
        <span className="ml-2 text-xs font-normal text-[var(--ink-muted)]">Optional</span>
      ) : null}
    </label>
  );
}
