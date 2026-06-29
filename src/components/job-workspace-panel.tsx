import type { ReactNode } from "react";

export function WorkspacePanel({
  title,
  eyebrow,
  action,
  children,
  className = "",
}: {
  title: string;
  eyebrow?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`panel-section overflow-hidden ${className}`.trim()}>
      <div className="flex min-h-[48px] items-center justify-between gap-3 border-b border-[var(--line-soft)] px-4 py-3">
        <div className="min-w-0">
          {eyebrow ? (
            <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)]">
              {eyebrow}
            </div>
          ) : null}
          <h3 className="truncate text-sm font-semibold text-[var(--ink-strong)]">{title}</h3>
        </div>
        {action ? <div className="shrink-0">{action}</div> : null}
      </div>
      <div className="p-4">{children}</div>
    </section>
  );
}
