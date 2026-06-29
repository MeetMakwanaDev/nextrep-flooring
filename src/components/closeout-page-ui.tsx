import Link from "next/link";
import TableMessageRow from "@/components/table-message-row";
import {
  deriveJobPhase,
  getCloseoutReadiness,
  getJobPhaseLabel,
} from "@/lib/job-workflow";
import type {
  JobLineItemRow,
  JobScheduleEntryRow,
  OperationalJobRecord,
  OperationalRelatedRow,
} from "@/lib/operational-workspace";
import {
  getOperationalInstallerName,
  getOperationalMaterialSummary,
  getOperationalRelatedName,
  getOperationalSummaryDate,
  getOperationalWorkOrderNumber,
} from "@/lib/operational-workspace";

export type CloseoutQueueJob = OperationalJobRecord & {
  id: string;
  job_number: number | null;
  status: string | null;
  job_phase: string | null;
  install_date: string | null;
  final_install_date: string | null;
  closeout_state: string | null;
  closed_out_at: string | null;
  completion_waiver_signed: boolean | null;
  completion_spoke_to_customer: boolean | null;
  completion_no_waiver_reason: string | null;
  customers?: OperationalRelatedRow;
  installers?: OperationalRelatedRow;
  schedule_entries?: JobScheduleEntryRow[] | null;
  line_items?: JobLineItemRow[] | null;
  waiver_document_count?: number;
};

type CloseoutReadiness = ReturnType<typeof getCloseoutReadiness>;

function formatDateLabel(value: string | null | undefined) {
  if (!value) return "--";
  const parsed = value.includes("T") ? new Date(value) : new Date(`${value}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return "--";
  return parsed.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function getCloseoutBadgeClass(label: string) {
  if (label === "Ready to Close Out") return "text-slate-700";
  if (label === "Install Date Not Passed") return "text-[var(--ink-muted)]";
  return "text-[var(--ink-soft)]";
}

function getCloseoutDotClass(label: string) {
  if (label === "Ready to Close Out") return "bg-slate-500";
  if (label === "Install Date Not Passed") return "bg-slate-300";
  return "bg-[#c98a35]";
}

function getCloseoutTableLabel(readiness: CloseoutReadiness) {
  if (readiness.ready) return "Ready to Close Out";
  if (!readiness.installDatePassed) return "Install Date Not Passed";

  const needs: string[] = [];
  if (!readiness.spokeIndicated) needs.push("Contact");
  if (!readiness.waiverIndicated) {
    needs.push("Waiver Decision");
  } else if (readiness.waiverSigned === true && !readiness.waiverDocumentReady) {
    needs.push("Waiver Upload");
  } else if (readiness.waiverSigned === false && !readiness.noWaiverReasonFilled) {
    needs.push("No-Waiver Reason");
  }

  return needs.length > 0 ? `Need ${needs.join(" + ")}` : readiness.label;
}

export function CloseoutStat({ label, value }: { label: string; value: number }) {
  return (
    <div className="panel-section p-4">
      <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)]">{label}</div>
      <div className="mt-2 text-3xl font-semibold text-[var(--ink-strong)]">{value}</div>
    </div>
  );
}

export function CloseoutQueueTable({
  jobs,
  loading,
}: {
  jobs: CloseoutQueueJob[];
  loading: boolean;
}) {
  return (
    <div className="table-wrap mt-5">
      <table className="ops-table">
        <thead>
          <tr>
            <th>Job</th>
            <th>Customer</th>
            <th>Installer</th>
            <th>Install</th>
            <th>Material</th>
            <th>Closeout</th>
          </tr>
        </thead>
        <tbody>
          {loading ? (
            <TableMessageRow colSpan={6} label="Loading closeout..." />
          ) : jobs.length === 0 ? (
            <TableMessageRow colSpan={6} label="No jobs need closeout right now." />
          ) : (
            jobs.map((job) => {
              const readiness = getCloseoutReadiness(job);
              const closeoutLabel = getCloseoutTableLabel(readiness);
              const closeoutHref = `/jobs/${job.id}?tab=closeout&focus=closeout`;
              const workOrderNumber = getOperationalWorkOrderNumber(job, getOperationalSummaryDate(job));

              return (
                <tr key={job.id}>
                  <td>
                    <Link
                      href={closeoutHref}
                      aria-label={`Finish closeout for ${workOrderNumber}`}
                      className="font-semibold text-[var(--accent-dark)] underline-offset-2 hover:underline"
                    >
                      #{workOrderNumber}
                    </Link>
                    <div className="mt-1 text-xs uppercase tracking-[0.14em] text-[var(--ink-muted)]">
                      {getJobPhaseLabel(deriveJobPhase(job))}
                    </div>
                  </td>
                  <td>{getOperationalRelatedName(job.customers)}</td>
                  <td>{getOperationalInstallerName(job)}</td>
                  <td>{formatDateLabel(getOperationalSummaryDate(job))}</td>
                  <td>{getOperationalMaterialSummary(job)}</td>
                  <td>
                    <span className={`inline-flex items-center gap-2 whitespace-nowrap text-sm font-semibold ${getCloseoutBadgeClass(readiness.label)}`}>
                      <span className={`h-2 w-2 rounded-full ${getCloseoutDotClass(readiness.label)}`} />
                      {closeoutLabel}
                    </span>
                  </td>
                </tr>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  );
}
