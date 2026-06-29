"use client";

import { WorkspacePanel } from "@/components/job-workspace-panel";

export type JobScheduleSummaryFact = {
  label: string;
  value: string;
};

export type JobScheduleDayItem = {
  arrivalLabel: string;
  installerLabel: string;
  poNumber: string;
  tradeLabel: string;
  onEdit: () => void;
};

export type JobScheduleDayColumn = {
  date: string;
  dayLabel: string;
  weekdayLabel: string;
  items: JobScheduleDayItem[];
};

export type JobScheduleDetailRow = {
  arrivalLabel: string;
  installerLabel: string;
  poNumber: string;
  scheduleLabel: string;
  onEdit: () => void;
};

export function JobScheduleTabPanel({
  dayColumns,
  detailRows,
  onScheduleActivePo,
  scheduleTitle,
  showScheduleAction,
  summaryFacts,
}: {
  dayColumns: JobScheduleDayColumn[];
  detailRows: JobScheduleDetailRow[];
  onScheduleActivePo: () => void;
  scheduleTitle: string;
  showScheduleAction: boolean;
  summaryFacts: JobScheduleSummaryFact[];
}) {
  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
      <WorkspacePanel
        title={scheduleTitle}
        action={
          showScheduleAction ? (
            <button
              type="button"
              onClick={onScheduleActivePo}
              aria-label="Schedule selected PO"
              className="ops-primary-action px-3 py-2 text-xs font-semibold"
            >
              Schedule
            </button>
          ) : null
        }
      >
        <div className="mb-3 grid gap-px overflow-hidden border border-[var(--line-soft)] bg-[var(--line-soft)] sm:grid-cols-3">
          {summaryFacts.map((fact) => (
            <div key={fact.label} className="bg-white px-3 py-2">
              <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--ink-muted)]">
                {fact.label}
              </div>
              <div className="mt-1 truncate text-sm font-semibold text-[var(--ink-strong)]" title={fact.value}>
                {fact.value}
              </div>
            </div>
          ))}
        </div>
        <div className="grid min-h-[420px] grid-cols-7 overflow-hidden border border-[var(--line-soft)]">
          {dayColumns.map((day) => (
            <div key={`schedule-day-${day.date}`} className="min-w-0 border-r border-[var(--line-soft)] last:border-r-0">
              <div className="border-b border-[var(--line-soft)] bg-[var(--panel-alt)] px-2 py-2 text-center">
                <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--ink-muted)]">
                  {day.weekdayLabel}
                </div>
                <div className="mt-0.5 text-sm font-semibold text-[var(--ink-strong)]">{day.dayLabel}</div>
              </div>
              <div className="space-y-2 p-2">
                {day.items.map((item) => (
                  <button
                    key={`day-${day.date}-${item.poNumber}`}
                    type="button"
                    onClick={item.onEdit}
                    aria-label={`Edit schedule for ${item.poNumber}: ${item.tradeLabel}. ${item.installerLabel}. ${item.arrivalLabel}`}
                    className="block w-full border border-[#b7cdf8] bg-[#eef5ff] px-2 py-2 text-left text-xs text-[#244e8a]"
                  >
                    <span className="block font-semibold">{item.poNumber}</span>
                    <span className="mt-1 block truncate">{item.tradeLabel}</span>
                    <span className="mt-1 block truncate">{item.installerLabel}</span>
                    <span className="mt-1 block truncate">{item.arrivalLabel}</span>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </WorkspacePanel>
      <WorkspacePanel title="Schedule Detail">
        <div className="space-y-3">
          {detailRows.map((row) => (
            <button
              key={`schedule-detail-${row.poNumber}`}
              type="button"
              onClick={row.onEdit}
              aria-label={`Edit schedule for ${row.poNumber}: ${row.scheduleLabel}. ${row.installerLabel}. ${row.arrivalLabel}`}
              className="block w-full border border-[var(--line-soft)] bg-white px-3 py-3 text-left hover:bg-[var(--panel-alt)]"
            >
              <div className="font-semibold text-[var(--ink-strong)]">{row.poNumber}</div>
              <div className="mt-1 text-sm text-[var(--ink-soft)]">{row.scheduleLabel}</div>
              <div className="mt-1 text-xs text-[var(--ink-muted)]">{row.installerLabel}</div>
              <div className="mt-1 text-xs text-[var(--ink-muted)]">{row.arrivalLabel}</div>
            </button>
          ))}
        </div>
      </WorkspacePanel>
    </div>
  );
}
