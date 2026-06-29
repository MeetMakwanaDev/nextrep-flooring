import {
  getOperationalArrivalWindow,
  getOperationalInstallerId,
  getOperationalInstallerName,
  getOperationalRelatedName,
  getOperationalTimeBlock,
  getOperationalWorkOrderNumber,
} from "@/lib/operational-workspace";
import {
  SCHEDULE_HOUR_HEIGHT,
  SCHEDULE_HOURS,
  UNASSIGNED_AGENDA_INSTALLER_ID,
  WORK_WEEK_DAY_COUNT,
  addDays,
  formatHourLabel,
  formatOfficeAppointmentType,
  formatReadableDate,
  formatShortDate,
  formatTimeLabel,
  formatWeekday,
  getCompactScheduleTimeRangeLabel,
  getLeadDisplayName,
  getOfficeAppointmentTone,
  getScheduleCardTone,
  getScheduleLaneStyle,
  getScheduleMaterialCode,
  getScheduleMaterialLabel,
  getScheduleQuantityLabel,
  getScheduleTimeRangeLabel,
  getTimeRangePosition,
  layoutScheduleBoardLanes,
  type InstallerRunOption,
  type OfficeScheduleAppointment,
  type OfficeScheduleLead,
  type ScheduleMode,
  type ScheduleSelection,
  toDateOnly,
} from "@/lib/schedule-page-helpers";
import { cleanDisplayValue } from "@/lib/job-workflow";
import { ScheduleCompactWeekBoard, type ScheduleBoardDay } from "@/components/schedule-compact-week-board";

export function ScheduleBoardPanel({
  effectiveScheduleInstallerFilterId,
  effectiveScheduleOfficeStaffFilter,
  normalizedSelectedDate,
  officeAppointmentsByDate,
  officeLeadById,
  scheduleMode,
  weekDates,
  weekInstallerOptions,
  weekOfficeStaffOptions,
  weekStart,
  weeklyScheduleBoard,
  onDateChange,
  onInstallerFilterChange,
  onOfficeStaffFilterChange,
  onOpenAgenda,
  onSelectScheduleSelection,
}: {
  effectiveScheduleInstallerFilterId: string;
  effectiveScheduleOfficeStaffFilter: string;
  normalizedSelectedDate: string;
  officeAppointmentsByDate: Map<string, OfficeScheduleAppointment[]>;
  officeLeadById: Map<string, OfficeScheduleLead>;
  scheduleMode: ScheduleMode;
  weekDates: string[];
  weekInstallerOptions: InstallerRunOption[];
  weekOfficeStaffOptions: string[];
  weekStart: string;
  weeklyScheduleBoard: ScheduleBoardDay[];
  onDateChange: (date: string) => void;
  onInstallerFilterChange: (installerId: string) => void;
  onOfficeStaffFilterChange: (staffName: string) => void;
  onOpenAgenda: () => void;
  onSelectScheduleSelection: (selection: ScheduleSelection) => void;
}) {
  return (
    <section className="min-w-0 border-b border-[var(--line-soft)] bg-white xl:border-b-0 xl:border-r">
      <div className="flex flex-col gap-2 border-b border-[var(--line-soft)] px-3 py-2 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onDateChange(addDays(weekStart, -WORK_WEEK_DAY_COUNT))}
            className="h-7 rounded-[4px] border border-[var(--line-soft)] bg-white px-2.5 text-xs font-semibold text-[var(--ink-soft)]"
            aria-label="Previous schedule week"
          >
            &lt;
          </button>
          <div className="min-w-[180px] text-center text-sm font-semibold text-[var(--ink-strong)]">
            {formatShortDate(weekStart)} - {formatShortDate(addDays(weekStart, WORK_WEEK_DAY_COUNT - 1))}
          </div>
          <button
            type="button"
            onClick={() => onDateChange(addDays(weekStart, WORK_WEEK_DAY_COUNT))}
            className="h-7 rounded-[4px] border border-[var(--line-soft)] bg-white px-2.5 text-xs font-semibold text-[var(--ink-soft)]"
            aria-label="Next schedule week"
          >
            &gt;
          </button>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {scheduleMode === "installer" ? (
            <select
              value={effectiveScheduleInstallerFilterId}
              onChange={(event) => onInstallerFilterChange(event.target.value)}
              className="h-7 min-w-[140px] rounded-[4px] border border-[var(--line-soft)] bg-white px-2 text-xs font-semibold text-[var(--ink-soft)] outline-none focus:border-[var(--line-strong)]"
              aria-label="Filter installer schedule"
            >
              <option value="">All installers</option>
              <option value={UNASSIGNED_AGENDA_INSTALLER_ID}>Unassigned</option>
              {weekInstallerOptions.map((installer) => (
                <option key={installer.id} value={installer.id}>
                  {installer.name}
                </option>
              ))}
            </select>
          ) : null}
          {scheduleMode === "office" ? (
            <select
              value={effectiveScheduleOfficeStaffFilter}
              onChange={(event) => onOfficeStaffFilterChange(event.target.value)}
              className="h-7 min-w-[140px] rounded-[4px] border border-[var(--line-soft)] bg-white px-2 text-xs font-semibold text-[var(--ink-soft)] outline-none focus:border-[var(--line-strong)]"
              aria-label="Filter office schedule"
            >
              <option value="">All staff</option>
              {weekOfficeStaffOptions.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          ) : null}
          <button
            type="button"
            onClick={() => onDateChange(toDateOnly(new Date()))}
            aria-label="Show today's schedule"
            className="h-7 rounded-[4px] border border-[var(--line-soft)] bg-white px-2.5 text-xs font-semibold text-[var(--ink-soft)]"
          >
            Today
          </button>
          <span className="h-7 rounded-[4px] border border-[var(--line-soft)] bg-[var(--panel-alt)] px-2.5 py-1.5 text-xs font-semibold text-[var(--ink-soft)]">
            Week
          </span>
        </div>
      </div>

      {scheduleMode === "all" ? (
        <ScheduleCompactWeekBoard
          normalizedSelectedDate={normalizedSelectedDate}
          officeAppointmentsByDate={officeAppointmentsByDate}
          officeLeadById={officeLeadById}
          weeklyScheduleBoard={weeklyScheduleBoard}
          onDateChange={onDateChange}
          onOpenAgenda={onOpenAgenda}
          onSelectScheduleSelection={onSelectScheduleSelection}
        />
      ) : (
        <div className="grid grid-cols-[44px_repeat(6,minmax(0,1fr))]">
          <div className="border-b border-[var(--line-soft)] bg-white" />
          {weekDates.map((date) => {
            const active = date === normalizedSelectedDate;
            return (
              <button
                key={date}
                type="button"
                onClick={() => onDateChange(date)}
                aria-label={`Show ${formatReadableDate(date)} schedule`}
                className={`min-w-0 border-b border-l border-[var(--line-soft)] px-1 py-2 text-center ${
                  active ? "bg-[var(--panel-subtle)]" : "bg-white"
                }`}
              >
                <div className="truncate text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--ink-muted)]">
                  {formatWeekday(date)}
                </div>
                <div className="text-xl font-semibold leading-tight text-[var(--ink-strong)]">
                  {new Date(`${date}T00:00:00`).getDate()}
                </div>
              </button>
            );
          })}

          <div
            className="relative border-r border-[var(--line-soft)] bg-white"
            style={{ height: SCHEDULE_HOURS.length * SCHEDULE_HOUR_HEIGHT }}
          >
            {SCHEDULE_HOURS.map((hour, index) => (
              <div
                key={hour}
                className="absolute left-0 right-0 -translate-y-2 pr-1 text-right text-[10px] font-medium text-[var(--ink-muted)]"
                style={{ top: index * SCHEDULE_HOUR_HEIGHT }}
              >
                {formatHourLabel(hour)}
              </div>
            ))}
          </div>

          {weeklyScheduleBoard.map(({ date, jobs: dayJobs }) => {
            const visibleJobs =
              scheduleMode === "office"
                ? []
                : dayJobs.filter((job) => {
                    if (!effectiveScheduleInstallerFilterId) return true;
                    const installerId = getOperationalInstallerId(job, date);
                    if (effectiveScheduleInstallerFilterId === UNASSIGNED_AGENDA_INSTALLER_ID) {
                      return !installerId;
                    }
                    return installerId === effectiveScheduleInstallerFilterId;
                  });
            const visibleAppointments =
              scheduleMode === "installer"
                ? []
                : (officeAppointmentsByDate.get(date) ?? []).filter((appointment) =>
                    effectiveScheduleOfficeStaffFilter
                      ? cleanDisplayValue(appointment.salesperson_name) === effectiveScheduleOfficeStaffFilter
                      : true
                  );
            const empty = visibleJobs.length === 0 && visibleAppointments.length === 0;
            const positionedScheduleItems = layoutScheduleBoardLanes([
              ...visibleJobs.map((job, index) => {
                const arrivalWindow = getOperationalArrivalWindow(job, date);
                const stopLabel = getOperationalTimeBlock(job, date);
                return {
                  kind: "installer" as const,
                  id: job.id,
                  job,
                  position: getTimeRangePosition(arrivalWindow || stopLabel),
                  order: index,
                };
              }),
              ...visibleAppointments.map((appointment, index) => ({
                kind: "office" as const,
                id: appointment.id,
                appointment,
                position: getTimeRangePosition(null, appointment.starts_at),
                order: visibleJobs.length + index,
              })),
            ]);

            return (
              <div
                key={date}
                className={`relative border-l border-[var(--line-soft)] ${
                  date === normalizedSelectedDate ? "bg-[var(--panel-subtle)]" : "bg-white"
                }`}
                style={{ height: SCHEDULE_HOURS.length * SCHEDULE_HOUR_HEIGHT }}
              >
                {SCHEDULE_HOURS.map((hour, index) => (
                  <div
                    key={hour}
                    className="absolute left-0 right-0 border-t border-[var(--line-soft)]"
                    style={{ top: index * SCHEDULE_HOUR_HEIGHT }}
                  />
                ))}

                {empty ? (
                  <div className="absolute inset-x-1.5 top-2 rounded-[4px] border border-dashed border-[var(--line-soft)] bg-white/70 px-1.5 py-2 text-center text-[10px] text-[var(--ink-muted)]">
                    No work
                  </div>
                ) : null}

                {positionedScheduleItems.map((scheduleItem) => {
                  if (scheduleItem.kind === "office") {
                    const appointment = scheduleItem.appointment;
                    const lead = officeLeadById.get(appointment.lead_id);
                    const label = formatOfficeAppointmentType(appointment.appointment_type);

                    return (
                      <button
                        key={`${date}-office-${appointment.id}`}
                        type="button"
                        title={`${getLeadDisplayName(lead)} / ${label} / ${formatTimeLabel(appointment.starts_at)}`}
                        onClick={() => {
                          onDateChange(date);
                          onSelectScheduleSelection({ kind: "office", id: appointment.id, date });
                        }}
                        className={`absolute z-20 overflow-hidden rounded-[5px] border px-1.5 py-1 text-left text-[9px] leading-[11px] shadow-sm transition hover:z-30 ${getOfficeAppointmentTone(appointment.appointment_type)}`}
                        style={getScheduleLaneStyle(scheduleItem)}
                      >
                        <div className="truncate font-semibold">{getLeadDisplayName(lead)}</div>
                        <div className="mt-0.5 truncate text-[8px]">{label}</div>
                        <div className="mt-0.5 truncate text-[8px] opacity-75">
                          {formatTimeLabel(appointment.starts_at)}
                        </div>
                      </button>
                    );
                  }

                  const job = scheduleItem.job;
                  const arrivalWindow = getOperationalArrivalWindow(job, date);
                  const stopLabel = getOperationalTimeBlock(job, date);
                  const installerName = getOperationalInstallerName(job, date);
                  const materialLabel = getScheduleMaterialLabel(job, date);
                  const workOrderNumber = getOperationalWorkOrderNumber(job, date);
                  const customerName = getOperationalRelatedName(job.customers);
                  const quantityLabel = getScheduleQuantityLabel(job, date);
                  const isService = workOrderNumber.endsWith("-S");
                  const materialCode = getScheduleMaterialCode(job, date, materialLabel, isService);
                  const cardTone = getScheduleCardTone(materialLabel, isService);
                  const compactLane = scheduleItem.laneCount > 1;
                  const compactTimeRangeLabel = getCompactScheduleTimeRangeLabel(arrivalWindow || stopLabel);

                  return (
                    <button
                      key={`${date}-installer-${workOrderNumber}-${job.id}`}
                      type="button"
                      title={`${workOrderNumber} / ${customerName} / ${materialLabel} / ${quantityLabel} / ${getScheduleTimeRangeLabel(arrivalWindow || stopLabel)} / ${installerName !== "--" ? installerName : "Unassigned"}`}
                      onClick={() => {
                        onDateChange(date);
                        onSelectScheduleSelection({ kind: "installer", id: job.id, date });
                      }}
                      className={`absolute z-10 overflow-hidden rounded-[5px] border px-1.5 py-1 text-left text-[9px] leading-[11px] shadow-sm transition hover:z-30 ${cardTone.card}`}
                      style={getScheduleLaneStyle(scheduleItem)}
                    >
                      <div className="flex min-w-0 items-center justify-between gap-1">
                        <span className="truncate font-semibold text-[var(--ink-strong)]">{customerName}</span>
                        <span className={`rounded-[3px] border px-1 py-0.5 text-[7px] font-bold uppercase leading-none ${cardTone.badge}`}>
                          {materialCode}
                        </span>
                      </div>
                      <div className="mt-0.5 truncate text-[8px] font-semibold text-[var(--ink-soft)]">
                        {compactLane ? workOrderNumber : `${workOrderNumber} / ${quantityLabel !== "--" ? quantityLabel : "Qty TBD"}`}
                      </div>
                      {!compactLane ? (
                        <div className="mt-0.5 truncate text-[8px] text-[var(--ink-muted)]">
                          {compactTimeRangeLabel}
                        </div>
                      ) : null}
                    </button>
                  );
                })}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
