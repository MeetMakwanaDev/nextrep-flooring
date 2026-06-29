import {
  getOperationalArrivalWindow,
  getOperationalInstallerName,
  getOperationalRelatedName,
  getOperationalTimeBlock,
  getOperationalWorkOrderNumber,
} from "@/lib/operational-workspace";
import {
  formatOfficeAppointmentType,
  formatReadableDate,
  formatTimeLabel,
  formatWeekday,
  getLeadDisplayName,
  getCompactScheduleTimeRangeLabel,
  getOfficeAppointmentTone,
  getScheduleCardTone,
  getScheduleMaterialCode,
  getScheduleMaterialLabel,
  getScheduleQuantityLabel,
  getScheduleTimeRangeLabel,
  type OfficeScheduleAppointment,
  type OfficeScheduleLead,
  type ScheduleJob,
  type ScheduleSelection,
} from "@/lib/schedule-page-helpers";
import { cleanDisplayValue } from "@/lib/job-workflow";

export type ScheduleBoardDay = {
  date: string;
  jobs: ScheduleJob[];
};

export function ScheduleCompactWeekBoard({
  normalizedSelectedDate,
  officeAppointmentsByDate,
  officeLeadById,
  weeklyScheduleBoard,
  onDateChange,
  onOpenAgenda,
  onSelectScheduleSelection,
}: {
  normalizedSelectedDate: string;
  officeAppointmentsByDate: Map<string, OfficeScheduleAppointment[]>;
  officeLeadById: Map<string, OfficeScheduleLead>;
  weeklyScheduleBoard: ScheduleBoardDay[];
  onDateChange: (date: string) => void;
  onOpenAgenda: () => void;
  onSelectScheduleSelection: (selection: ScheduleSelection) => void;
}) {
  return (
    <div>
      <div className="grid grid-cols-6 border-b border-[var(--line-soft)]">
        {weeklyScheduleBoard.map(({ date, jobs: dayJobs }) => {
          const officeRows = officeAppointmentsByDate.get(date) ?? [];
          const active = date === normalizedSelectedDate;
          return (
            <button
              key={date}
              type="button"
              onClick={() => onDateChange(date)}
              aria-label={`Show ${formatReadableDate(date)} schedule: ${dayJobs.length} installer job${
                dayJobs.length === 1 ? "" : "s"
              }, ${officeRows.length} office visit${officeRows.length === 1 ? "" : "s"}`}
              className={`min-w-0 border-r border-[var(--line-soft)] px-2 py-1.5 text-left last:border-r-0 ${
                active ? "bg-[var(--panel-subtle)]" : "bg-white hover:bg-[var(--panel-alt)]"
              }`}
            >
              <div className="flex min-w-0 items-center justify-between gap-2">
                <span className="truncate text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--ink-muted)]">
                  {formatWeekday(date)}
                </span>
                <span className="shrink-0 text-[10px] font-semibold text-[var(--ink-muted)]">
                  {dayJobs.length + officeRows.length}
                </span>
              </div>
              <div className="mt-0.5 text-sm font-semibold text-[var(--ink-strong)]">
                {new Date(`${date}T00:00:00`).getDate()}
              </div>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-6">
        {weeklyScheduleBoard.map(({ date, jobs: dayJobs }) => {
          const officeRows = officeAppointmentsByDate.get(date) ?? [];
          const visibleOfficeRows = officeRows.slice(0, Math.max(0, 8 - dayJobs.length));
          const visibleCount = Math.min(dayJobs.length, 8) + visibleOfficeRows.length;
          const hiddenCount = Math.max(dayJobs.length + officeRows.length - visibleCount, 0);
          const empty = dayJobs.length === 0 && officeRows.length === 0;

          return (
            <div
              key={date}
              className={`min-w-0 border-r border-[var(--line-soft)] p-2 last:border-r-0 ${
                date === normalizedSelectedDate ? "bg-[var(--panel-subtle)]" : "bg-white"
              }`}
            >
              {empty ? (
                <div className="grid min-h-[3.25rem] place-items-center rounded-[4px] border border-dashed border-[var(--line-soft)] bg-[var(--panel-alt)] px-2 text-center text-[11px] leading-4 text-[var(--ink-muted)]">
                  No work
                </div>
              ) : (
                <div className="space-y-1.5">
                  {dayJobs.slice(0, 8).map((job) => {
                    const arrivalWindow = getOperationalArrivalWindow(job, date);
                    const stopLabel = getOperationalTimeBlock(job, date);
                    const installerName = getOperationalInstallerName(job, date);
                    const materialLabel = getScheduleMaterialLabel(job, date);
                    const workOrderNumber = getOperationalWorkOrderNumber(job, date);
                    const customerName = getOperationalRelatedName(job.customers);
                    const quantityLabel = getScheduleQuantityLabel(job, date);
                    const compactWindowLabel = getCompactScheduleTimeRangeLabel(arrivalWindow || stopLabel);
                    const isService = workOrderNumber.endsWith("-S");
                    const materialCode = getScheduleMaterialCode(job, date, materialLabel, isService);
                    const cardTone = getScheduleCardTone(materialLabel, isService);

                    return (
                      <button
                        key={`${date}-line-${workOrderNumber}-${job.id}`}
                        type="button"
                        title={`${workOrderNumber} / ${customerName} / ${getScheduleTimeRangeLabel(arrivalWindow || stopLabel)} / ${installerName !== "--" ? installerName : "Unassigned"} / ${materialLabel} / ${quantityLabel}`}
                        onClick={() => {
                          onDateChange(date);
                          onSelectScheduleSelection({ kind: "installer", id: job.id, date });
                        }}
                        className={`block w-full min-w-0 rounded-[4px] border px-1.5 py-1 text-left text-[10px] leading-3 transition ${cardTone.card}`}
                      >
                        <span className="flex min-w-0 items-start justify-between gap-1">
                          <span className="min-w-0 truncate font-semibold text-[var(--ink-strong)]">
                            {customerName}
                          </span>
                          <span className={`shrink-0 rounded-[3px] border px-1 py-0.5 text-[8px] font-bold uppercase leading-none ${cardTone.badge}`}>
                            {materialCode}
                          </span>
                        </span>
                        <span className="mt-0.5 grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-1 text-[9px] font-semibold text-[var(--ink-muted)]">
                          <span className="min-w-0 truncate">{workOrderNumber}</span>
                          <span className="shrink-0 truncate">{quantityLabel !== "--" ? quantityLabel : "Qty TBD"}</span>
                        </span>
                        <span className="mt-0.5 grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-1 text-[9px] text-[var(--ink-muted)]">
                          <span className="min-w-0 truncate">{compactWindowLabel}</span>
                          <span
                            className={`min-w-0 truncate text-right ${
                              installerName === "--" ? "font-semibold text-red-600" : ""
                            }`}
                          >
                            {installerName !== "--" ? installerName : "Unassigned"}
                          </span>
                        </span>
                      </button>
                    );
                  })}
                  {visibleOfficeRows.map((appointment) => {
                    const lead = officeLeadById.get(appointment.lead_id);
                    const label = formatOfficeAppointmentType(appointment.appointment_type);

                    return (
                      <button
                        key={`${date}-office-line-${appointment.id}`}
                        type="button"
                        title={`${getLeadDisplayName(lead)} / ${label} / ${formatTimeLabel(appointment.starts_at)} / ${cleanDisplayValue(appointment.salesperson_name) || "Unassigned"}`}
                        onClick={() => {
                          onDateChange(date);
                          onSelectScheduleSelection({ kind: "office", id: appointment.id, date });
                        }}
                        className={`block w-full min-w-0 rounded-[4px] border px-1.5 py-1 text-left text-[10px] leading-3 transition ${getOfficeAppointmentTone(appointment.appointment_type)}`}
                      >
                        <span className="flex min-w-0 items-start justify-between gap-1">
                          <span className="min-w-0 truncate font-semibold">{getLeadDisplayName(lead)}</span>
                          <span className="shrink-0 rounded-[3px] border border-blue-200 bg-white/75 px-1 py-0.5 text-[8px] font-bold uppercase leading-none text-blue-700">
                            Office
                          </span>
                        </span>
                        <span className="mt-0.5 grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-1 text-[9px] opacity-75">
                          <span className="truncate">{label}</span>
                          <span className="shrink-0">{formatTimeLabel(appointment.starts_at)}</span>
                        </span>
                      </button>
                    );
                  })}
                  {hiddenCount > 0 ? (
                    <button
                      type="button"
                      onClick={() => {
                        onDateChange(date);
                        onOpenAgenda();
                      }}
                      className="w-full rounded-[4px] border border-[var(--line-soft)] bg-[var(--panel-alt)] px-2 py-1.5 text-xs font-semibold text-[var(--ink-soft)] hover:border-[var(--line-strong)]"
                    >
                      +{hiddenCount} more
                    </button>
                  ) : null}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
