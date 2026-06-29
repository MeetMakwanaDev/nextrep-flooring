"use client";

import Link from "next/link";

export type QueueFilterStripItem = {
  id: string;
  label: string;
  value: number | string;
  active?: boolean;
  href?: string;
  title?: string;
  ariaLabel?: string;
  disabled?: boolean;
  onClick?: () => void;
};

type QueueFilterStripProps = {
  items: QueueFilterStripItem[];
  secondaryItems?: QueueFilterStripItem[];
  className?: string;
  ariaLabel?: string;
};

export default function QueueFilterStrip({
  items,
  secondaryItems = [],
  className = "",
  ariaLabel = "Queue filters",
}: QueueFilterStripProps) {
  return (
    <div
      className={`flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between ${className}`}
      role="group"
      aria-label={ariaLabel}
    >
      <div className="flex flex-wrap items-center gap-1.5 rounded-[7px] border border-[var(--line-soft)] bg-white p-1">
        {items.map((item) => (
          <QueueFilterControl key={item.id} item={item} />
        ))}
      </div>

      {secondaryItems.length > 0 && (
        <div className="flex flex-wrap gap-3 text-xs font-semibold uppercase tracking-[0.12em]">
          {secondaryItems.map((item) => (
            <QueueFilterControl key={item.id} item={item} variant="secondary" />
          ))}
        </div>
      )}
    </div>
  );
}

function QueueFilterControl({
  item,
  variant = "primary",
}: {
  item: QueueFilterStripItem;
  variant?: "primary" | "secondary";
}) {
  const actionLabel =
    item.ariaLabel ??
    `${item.active ? "Showing" : "Show"} ${item.label}: ${item.value}${
      item.title ? `. ${item.title}` : ""
    }`;
  const content =
    variant === "secondary" ? (
      <>
        {item.label}
        <span className="ml-1 tabular-nums">{item.value}</span>
      </>
    ) : (
      <>
        <span>{item.label}</span>
        <span
          className={`min-w-6 border px-1.5 py-0.5 text-center text-[11px] tabular-nums ${
            item.active
              ? "border-slate-300 bg-white text-[var(--ink-strong)]"
              : "border-[var(--line-soft)] bg-[var(--panel-alt)] text-[var(--ink-muted)]"
          }`}
        >
          {item.value}
        </span>
      </>
    );

  const className =
    variant === "secondary"
      ? `inline-flex items-center border-b py-1 transition ${
          item.active
            ? "border-slate-500 text-[var(--ink-strong)]"
            : "border-transparent text-[var(--ink-muted)] hover:text-[var(--ink-strong)]"
        }`
      : `inline-flex min-h-8 items-center gap-1.5 rounded-[5px] border px-2.5 py-1 text-sm font-semibold transition focus:outline-none focus:ring-2 focus:ring-slate-300 ${
          item.active
            ? "border-slate-300 bg-[var(--panel-subtle)] text-[var(--ink-strong)]"
            : "border-transparent bg-transparent text-[var(--ink-soft)] hover:border-[var(--line-soft)] hover:bg-[var(--panel-alt)]"
        } ${item.disabled ? "cursor-not-allowed opacity-60" : ""}`;

  if (item.href) {
    return (
      <Link
        href={item.href}
        aria-current={item.active ? "page" : undefined}
        aria-label={actionLabel}
        title={item.title}
        className={className}
      >
        {content}
      </Link>
    );
  }

  if (item.onClick) {
    return (
      <button
        type="button"
        onClick={item.onClick}
        aria-pressed={item.active}
        aria-label={actionLabel}
        title={item.title}
        disabled={item.disabled}
        className={className}
      >
        {content}
      </button>
    );
  }

  return (
    <div title={item.title} className={className}>
      {content}
    </div>
  );
}
