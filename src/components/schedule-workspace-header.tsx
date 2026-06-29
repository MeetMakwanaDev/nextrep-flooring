import Link from "next/link";
import type { ScheduleHeaderMetricItem } from "@/lib/schedule-page-helpers";

function ScheduleHeaderMetric({ label, value, detail }: { label: string; value: string; detail?: string }) {
  return (
    <div className="inline-grid min-w-[74px] gap-0.5 border border-[var(--line-soft)] bg-white px-2 py-1">
      <span className="text-[9px] font-semibold uppercase tracking-[0.08em] text-[var(--ink-muted)]">
        {label}
      </span>
      <span className="text-[11px] font-semibold leading-none text-[var(--ink-strong)]">{value}</span>
      {detail ? <span className="text-[9px] font-medium leading-none text-[var(--ink-muted)]">{detail}</span> : null}
    </div>
  );
}

export function ScheduleWorkspaceHeader({
  dispatchHref,
  metrics,
  onDateChange,
  onNext,
  onPrevious,
  onToday,
  selectedDate,
  weekLabel,
}: {
  dispatchHref: string;
  metrics: ScheduleHeaderMetricItem[];
  onDateChange: (date: string) => void;
  onNext: () => void;
  onPrevious: () => void;
  onToday: () => void;
  selectedDate: string;
  weekLabel: string;
}) {
  return (
    <div className="flex flex-col gap-2 border-b border-[var(--line-soft)] bg-white px-3 py-2.5 lg:flex-row lg:items-center lg:justify-between">
      <div className="min-w-0">
        <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
          Schedule
        </div>
        <div className="mt-0.5 flex flex-wrap items-center gap-2">
          <h2 className="text-base font-semibold tracking-tight text-[var(--ink-strong)]">{weekLabel}</h2>
          <div className="flex flex-wrap gap-1.5">
            {metrics.map((metric) => (
              <ScheduleHeaderMetric
                key={metric.label}
                label={metric.label}
                value={metric.value}
                detail={metric.detail}
              />
            ))}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <input
          type="date"
          value={selectedDate}
          onChange={(event) => onDateChange(event.target.value)}
          className="h-8 min-w-[142px] rounded-[4px] border border-[var(--line-soft)] bg-white px-2.5 text-xs font-medium outline-none focus:border-[var(--line-strong)]"
          aria-label="Work date"
        />
        <button
          type="button"
          onClick={onPrevious}
          aria-label="Show previous schedule window"
          className="ops-action-link h-8 px-2.5 text-xs font-semibold"
        >
          Prev
        </button>
        <button
          type="button"
          onClick={onToday}
          aria-label="Jump to today"
          className="ops-action-link h-8 px-2.5 text-xs font-semibold"
        >
          Today
        </button>
        <button
          type="button"
          onClick={onNext}
          aria-label="Show next schedule window"
          className="ops-action-link h-8 px-2.5 text-xs font-semibold"
        >
          Next
        </button>
        <Link href={dispatchHref} className="ops-primary-action h-8 px-3 py-2 text-xs font-semibold">
          Open Dispatch
        </Link>
      </div>
    </div>
  );
}
