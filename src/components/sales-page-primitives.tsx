import type { ReactNode } from "react";
import ActionablePanel from "@/components/actionable-panel";

export function MetricCard({
  label,
  value,
  active = false,
  onClick,
}: {
  label: string;
  value: string;
  active?: boolean;
  onClick?: () => void;
}) {
  const classes = `border px-3 py-2.5 shadow-[0_4px_12px_rgba(15,23,42,0.035)] ${
    active ? "border-slate-300 bg-[var(--panel-subtle)]" : "border-[var(--line-soft)] bg-white/88"
  }`;
  const content = (
    <>
      <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)]">{label}</div>
      <div className="mt-1 text-base font-semibold tracking-tight text-[var(--ink-strong)]">{value}</div>
    </>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className={`${classes} text-left transition hover:border-[var(--line-strong)] hover:bg-white focus:outline-none focus:ring-2 focus:ring-slate-300`}
      >
        {content}
      </button>
    );
  }

  return <div className={classes}>{content}</div>;
}

export function ReadinessCard({
  actionHref,
  actionLabel,
  label,
  onAction,
  ready,
  detail,
  children,
}: {
  actionHref?: string;
  actionLabel?: string;
  label: string;
  onAction?: () => void;
  ready: boolean;
  detail: string;
  children?: ReactNode;
}) {
  return (
    <ActionablePanel
      actionHref={actionHref}
      ariaLabel={actionLabel ?? `${label}: ${detail}`}
      as="div"
      className="flex min-h-[150px] flex-col justify-between border border-[var(--line-soft)] bg-[var(--panel-alt)] p-3"
      onAction={onAction}
    >
      <div>
        <div className="flex items-start justify-between gap-2">
          <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)]">
            {label}
          </div>
          <span className="shrink-0 border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700">
            {ready ? "Ready" : "Review"}
          </span>
        </div>
        <div className="mt-3 text-sm font-medium leading-5 text-[var(--ink-strong)]">{detail}</div>
      </div>
      {children && <div className="mt-4 flex flex-wrap gap-2">{children}</div>}
    </ActionablePanel>
  );
}

export function InfoBlock({ label, value, wide = false }: { label: string; value: string; wide?: boolean }) {
  return (
    <div className={wide ? "md:col-span-2" : ""}>
      <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)]">{label}</div>
      <div className="mt-1 break-words font-medium text-[var(--ink-strong)]">{value}</div>
    </div>
  );
}

export function Field({
  label,
  children,
  wide = false,
}: {
  label: string;
  children: ReactNode;
  wide?: boolean;
}) {
  return (
    <div className={wide ? "md:col-span-2" : ""}>
      <label className="mb-1.5 block text-sm font-medium text-[var(--ink-strong)]">{label}</label>
      {children}
    </div>
  );
}
