import {
  formatMonthLabel,
  formatReadableDate,
  toDateOnly,
  type OfficeScheduleAppointment,
  type ScheduleJob,
  type ScheduleMode,
} from "@/lib/schedule-page-helpers";

export function ScheduleSidebar({
  calendarDays,
  calendarMonth,
  monthJobsByDate,
  normalizedSelectedDate,
  officeAppointmentsByDate,
  scheduleMode,
  onDateChange,
  onModeChange,
  onNextMonth,
  onOpenAgenda,
  onPreviousMonth,
}: {
  calendarDays: Date[];
  calendarMonth: Date;
  monthJobsByDate: Map<string, ScheduleJob[]>;
  normalizedSelectedDate: string;
  officeAppointmentsByDate: Map<string, OfficeScheduleAppointment[]>;
  scheduleMode: ScheduleMode;
  onDateChange: (date: string) => void;
  onModeChange: (mode: ScheduleMode) => void;
  onNextMonth: () => void;
  onOpenAgenda: () => void;
  onPreviousMonth: () => void;
}) {
  const scheduleModes: Array<{ id: ScheduleMode; label: string }> = [
    { id: "all", label: "All work" },
    { id: "installer", label: "Installer work" },
    { id: "office", label: "Office visits" },
  ];

  return (
    <aside className="border-b border-[var(--line-soft)] bg-white p-2.5 xl:border-b-0 xl:border-r">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={onPreviousMonth}
          className="h-7 w-7 rounded-[4px] border border-[var(--line-soft)] text-xs font-semibold text-[var(--ink-soft)]"
          aria-label="Previous month"
        >
          &lt;
        </button>
        <div className="text-xs font-semibold text-[var(--ink-strong)]">{formatMonthLabel(calendarMonth)}</div>
        <button
          type="button"
          onClick={onNextMonth}
          className="h-7 w-7 rounded-[4px] border border-[var(--line-soft)] text-xs font-semibold text-[var(--ink-soft)]"
          aria-label="Next month"
        >
          &gt;
        </button>
      </div>

      <div className="mt-2.5 grid grid-cols-7 text-center text-[9px] font-semibold uppercase tracking-[0.1em] text-[var(--ink-muted)]">
        {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((label) => (
          <div key={label}>{label}</div>
        ))}
      </div>
      <div className="mt-1.5 grid grid-cols-7 gap-0.5">
        {calendarDays.map((day) => {
          const key = toDateOnly(day);
          const inMonth = day.getMonth() === calendarMonth.getMonth();
          const active = key === normalizedSelectedDate;
          const hasInstallerWork = (monthJobsByDate.get(key) ?? []).length > 0;
          const hasOfficeWork = (officeAppointmentsByDate.get(key) ?? []).length > 0;

          return (
            <button
              key={key}
              type="button"
              onClick={() => onDateChange(key)}
              aria-label={`Show ${formatReadableDate(key)} schedule`}
              className={`relative grid h-6 place-items-center rounded-[4px] text-[11px] font-semibold transition ${
                active
                  ? "bg-blue-600 text-white"
                  : inMonth
                    ? "text-[var(--ink-soft)] hover:bg-[var(--panel-alt)]"
                    : "text-[var(--ink-muted)]"
              }`}
            >
              {day.getDate()}
              {(hasInstallerWork || hasOfficeWork) && (
                <span className="absolute bottom-1 flex gap-0.5">
                  {hasInstallerWork ? <span className="h-0.5 w-0.5 rounded-full bg-emerald-500" /> : null}
                  {hasOfficeWork ? <span className="h-0.5 w-0.5 rounded-full bg-blue-500" /> : null}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div className="mt-3">
        <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--ink-muted)]">
          Schedule
        </div>
        <div className="mt-1.5 grid gap-1">
          {scheduleModes.map((mode) => (
            <button
              key={mode.id}
              type="button"
              onClick={() => onModeChange(mode.id)}
              className={`flex items-center justify-between rounded-[4px] border px-2 py-1.5 text-left text-xs font-semibold ${
                scheduleMode === mode.id
                  ? "border-blue-200 bg-blue-50 text-blue-800"
                  : "border-transparent text-[var(--ink-soft)] hover:border-[var(--line-soft)] hover:bg-[var(--panel-alt)]"
              }`}
            >
              <span>{mode.label}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="mt-3 space-y-1.5 border-t border-[var(--line-soft)] pt-2.5 text-xs">
        <div className="flex items-center gap-2 text-[var(--ink-soft)]">
          <span className="h-2 w-2 rounded-full bg-emerald-500" />
          Installer schedule
        </div>
        <div className="flex items-center gap-2 text-[var(--ink-soft)]">
          <span className="h-2 w-2 rounded-full bg-blue-500" />
          Office schedule
        </div>
        <button
          type="button"
          onClick={onOpenAgenda}
          className="mt-2 w-full rounded-[4px] border border-slate-900 bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-white"
        >
          Open Agenda
        </button>
      </div>
    </aside>
  );
}
