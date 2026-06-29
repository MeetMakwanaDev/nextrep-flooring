import Link from "next/link";
import {
  getOperationalArrivalWindow,
  getOperationalInstallerName,
  getOperationalRelatedCityState,
  getOperationalRelatedName,
  getOperationalRelatedPhone,
  getOperationalTimeBlock,
  getOperationalWorkOrderNumber,
} from "@/lib/operational-workspace";
import {
  formatOfficeAppointmentType,
  formatReadableDate,
  formatShortDate,
  formatTimeLabel,
  getCompactScheduleTimeRangeLabel,
  getLeadDisplayName,
  getLeadLocation,
  getScheduleMaterialLabel,
  getScheduleQuantityLabel,
  type OfficeScheduleAppointment,
  type OfficeScheduleLead,
  type ScheduleJob,
  type ScheduleSelection,
} from "@/lib/schedule-page-helpers";
import { cleanDisplayValue } from "@/lib/job-workflow";
export function ScheduleSelectionPanel({
  nextWorkDays,
  normalizedSelectedDate,
  selectedDayOfficeAppointments,
  selectedDaySummary,
  selectedInstallerScheduleJob,
  selectedOfficeAppointment,
  selectedOfficeLead,
  selectedScheduleSelection,
  upcomingWorkTotals,
  onAssignInstaller,
  onDateChange,
}: {
  nextWorkDays: Array<{ date: string; jobs: number }>;
  normalizedSelectedDate: string;
  selectedDayOfficeAppointments: OfficeScheduleAppointment[];
  selectedDaySummary: { jobs: number };
  selectedInstallerScheduleJob: ScheduleJob | null;
  selectedOfficeAppointment: OfficeScheduleAppointment | null;
  selectedOfficeLead: OfficeScheduleLead | null | undefined;
  selectedScheduleSelection: ScheduleSelection | null;
  upcomingWorkTotals: { jobs: number };
  onAssignInstaller: (job: ScheduleJob) => void;
  onDateChange: (date: string) => void;
}) {
  const selectedDate = selectedScheduleSelection?.date || normalizedSelectedDate;

  return (
    <aside className="bg-white">
      <div className="border-b border-[var(--line-soft)] px-3 py-2.5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--ink-muted)]">
              Selected
            </div>
            <h3 className="mt-0.5 text-base font-semibold text-[var(--ink-strong)]">
              {selectedInstallerScheduleJob
                ? getOperationalWorkOrderNumber(selectedInstallerScheduleJob, selectedScheduleSelection?.date)
                : selectedOfficeAppointment
                  ? formatOfficeAppointmentType(selectedOfficeAppointment.appointment_type)
                  : formatReadableDate(normalizedSelectedDate)}
            </h3>
          </div>
          {selectedInstallerScheduleJob ? (
            <span className="bg-blue-50 px-1.5 py-0.5 text-[11px] font-semibold text-blue-700">
              {cleanDisplayValue(selectedInstallerScheduleJob.status) || "Scheduled"}
            </span>
          ) : null}
        </div>
      </div>

      {selectedInstallerScheduleJob ? (
        <div className="space-y-3 p-3 text-xs">
          <div>
            <div className="font-semibold text-[var(--ink-strong)]">
              {getOperationalRelatedName(selectedInstallerScheduleJob.customers)}
            </div>
            <div className="mt-0.5 text-[var(--ink-muted)]">
              {getOperationalRelatedCityState(selectedInstallerScheduleJob.customers) ||
                cleanDisplayValue(selectedInstallerScheduleJob.install_address)}
            </div>
          </div>
          <div>
            <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--ink-muted)]">Time</div>
            <div className="mt-0.5 font-semibold text-[var(--ink-strong)]">
              {formatReadableDate(selectedDate)}
            </div>
            <div className="text-[var(--ink-muted)]">
              {getCompactScheduleTimeRangeLabel(
                getOperationalArrivalWindow(selectedInstallerScheduleJob, selectedScheduleSelection?.date) ||
                  getOperationalTimeBlock(selectedInstallerScheduleJob, selectedScheduleSelection?.date)
              )}
            </div>
          </div>
          <div>
            <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--ink-muted)]">Work</div>
            <div className="mt-0.5 text-[var(--ink-strong)]">
              {getScheduleMaterialLabel(selectedInstallerScheduleJob, selectedScheduleSelection?.date)}
            </div>
            <div className="text-[var(--ink-muted)]">
              {getScheduleQuantityLabel(selectedInstallerScheduleJob, selectedScheduleSelection?.date)}
            </div>
          </div>
          <div>
            <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--ink-muted)]">Installer</div>
            <div className="mt-0.5 text-[var(--ink-strong)]">
              {getOperationalInstallerName(selectedInstallerScheduleJob, selectedScheduleSelection?.date) !== "--"
                ? getOperationalInstallerName(selectedInstallerScheduleJob, selectedScheduleSelection?.date)
                : "Unassigned"}
            </div>
          </div>
          <div>
            <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--ink-muted)]">Customer</div>
            <div className="mt-0.5 text-[var(--ink-strong)]">
              {getOperationalRelatedPhone(selectedInstallerScheduleJob.customers) || "No phone on file"}
            </div>
          </div>
          <div className="flex gap-2 pt-2">
            <button
              type="button"
              onClick={() => onAssignInstaller(selectedInstallerScheduleJob)}
              className="flex-1 rounded-[4px] border border-[var(--line-soft)] bg-white px-2.5 py-1.5 text-xs font-semibold text-[var(--ink-soft)]"
            >
              Edit Job
            </button>
            <Link
              href={`/jobs/${selectedInstallerScheduleJob.id}`}
              className="flex-1 rounded-[4px] bg-blue-600 px-2.5 py-1.5 text-center text-xs font-semibold text-white"
            >
              View Job
            </Link>
          </div>
        </div>
      ) : selectedOfficeAppointment ? (
        <div className="space-y-3 p-3 text-xs">
          <div>
            <div className="font-semibold text-[var(--ink-strong)]">{getLeadDisplayName(selectedOfficeLead)}</div>
            <div className="mt-0.5 text-[var(--ink-muted)]">{getLeadLocation(selectedOfficeLead) || "No address saved"}</div>
          </div>
          <div>
            <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--ink-muted)]">Time</div>
            <div className="mt-0.5 font-semibold text-[var(--ink-strong)]">
              {formatTimeLabel(selectedOfficeAppointment.starts_at)}
            </div>
            <div className="text-[var(--ink-muted)]">
              {new Date(selectedOfficeAppointment.starts_at).toLocaleDateString()}
            </div>
          </div>
          <div>
            <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--ink-muted)]">Type</div>
            <div className="mt-0.5 text-[var(--ink-strong)]">
              {formatOfficeAppointmentType(selectedOfficeAppointment.appointment_type)}
            </div>
          </div>
          <div>
            <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--ink-muted)]">Assigned</div>
            <div className="mt-0.5 text-[var(--ink-strong)]">
              {cleanDisplayValue(selectedOfficeAppointment.salesperson_name) || "Unassigned"}
            </div>
          </div>
          <div>
            <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--ink-muted)]">Notes</div>
            <div className="mt-0.5 whitespace-pre-line text-[var(--ink-muted)]">
              {cleanDisplayValue(selectedOfficeAppointment.notes) || "No notes saved."}
            </div>
          </div>
          <Link
            href={`/sales?leadId=${selectedOfficeAppointment.lead_id}`}
            className="block rounded-[4px] bg-blue-600 px-2.5 py-1.5 text-center text-xs font-semibold text-white"
          >
            Open Lead
          </Link>
        </div>
      ) : (
        <div className="space-y-3 p-3 text-xs">
          <div>
            <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--ink-muted)]">Day Summary</div>
            <div className="mt-1.5 grid grid-cols-2 gap-px overflow-hidden rounded-[4px] border border-[var(--line-soft)] bg-[var(--line-soft)]">
              <div className="bg-white p-2.5">
                <div className="text-[10px] uppercase tracking-[0.12em] text-[var(--ink-muted)]">Jobs</div>
                <div className="mt-0.5 text-base font-semibold text-[var(--ink-strong)]">{selectedDaySummary.jobs}</div>
              </div>
              <div className="bg-white p-2.5">
                <div className="text-[10px] uppercase tracking-[0.12em] text-[var(--ink-muted)]">Office</div>
                <div className="mt-0.5 text-base font-semibold text-[var(--ink-strong)]">
                  {selectedDayOfficeAppointments.length}
                </div>
              </div>
            </div>
          </div>
          <div>
            <div className="flex items-center justify-between gap-3 border-b border-[var(--line-soft)] pb-2">
              <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--ink-muted)]">
                Next Work Days
              </div>
              <div className="text-xs font-semibold text-[var(--ink-muted)]">
                {upcomingWorkTotals.jobs} jobs
              </div>
            </div>
            {nextWorkDays.length > 0 ? (
              <div className="mt-2 space-y-1.5">
                {nextWorkDays.map((row) => (
                  <button
                    key={`selected-next-work-${row.date}`}
                    type="button"
                    onClick={() => onDateChange(row.date)}
                    className="grid w-full grid-cols-[4rem_minmax(0,1fr)] gap-2 border border-[var(--line-soft)] bg-white px-2 py-1.5 text-left text-xs hover:border-[var(--line-strong)]"
                  >
                    <span className="font-semibold text-[var(--ink-strong)]">{formatShortDate(row.date)}</span>
                    <span className="truncate text-[var(--ink-muted)]">
                      {row.jobs} job{row.jobs === 1 ? "" : "s"} scheduled
                    </span>
                  </button>
                ))}
              </div>
            ) : (
              <div className="mt-2 border border-[var(--line-soft)] bg-[var(--panel-alt)] px-3 py-2 text-xs text-[var(--ink-muted)]">
                No upcoming installer work.
              </div>
            )}
          </div>
        </div>
      )}
    </aside>
  );
}
