"use client";

import Link from "next/link";
import { EmptyPanel } from "@/components/feedback-state";
import { LinkedWorkFilterCard } from "@/components/installer-detail-ui";
import { cleanDisplayValue, isJobOpen } from "@/lib/job-workflow";

type LinkedWorkFilter = "open" | "recent_closed" | "all";

type InstallerLinkedWorkJob = {
  id: string;
  job_number: number | null;
  status: string | null;
  job_phase: string | null;
  install_date: string | null;
  completion_date: string | null;
  material_type: string | null;
  customers?:
    | {
        name: string | null;
      }[]
    | {
        name: string | null;
      }
    | null;
};

type InstallerLinkedWorkStats = {
  closedJobs: number;
  openJobs: number;
  totalJobs: number;
};

type InstallerLinkedWorkModalProps = {
  filteredCount: number;
  filter: LinkedWorkFilter;
  installerName: string;
  jobs: InstallerLinkedWorkJob[];
  stats: InstallerLinkedWorkStats;
  onClose: () => void;
  onFilterChange: (filter: LinkedWorkFilter) => void;
  onShowMore: () => void;
  formatDate: (value: string | null | undefined) => string;
  getWorkOrderNumber: (job: InstallerLinkedWorkJob) => string;
};

function getEmptyLinkedWorkLabel(filter: LinkedWorkFilter) {
  if (filter === "open") return "No open jobs are assigned to this installer.";
  if (filter === "recent_closed") return "No recently closed jobs are assigned to this installer.";
  return "No linked jobs yet. This installer can be deleted safely.";
}

function getLinkedWorkCustomerName(job: InstallerLinkedWorkJob) {
  return (
    cleanDisplayValue(Array.isArray(job.customers) ? job.customers[0]?.name : job.customers?.name) ||
    "Customer not set"
  );
}

export default function InstallerLinkedWorkModal({
  filteredCount,
  filter,
  installerName,
  jobs,
  stats,
  onClose,
  onFilterChange,
  onShowMore,
  formatDate,
  getWorkOrderNumber,
}: InstallerLinkedWorkModalProps) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        id="installer-linked-work"
        role="dialog"
        aria-modal="true"
        aria-labelledby="installer-linked-work-title"
        className="flex max-h-[88vh] w-full max-w-6xl flex-col overflow-hidden border border-[var(--line-soft)] bg-white shadow-2xl"
      >
        <div className="flex shrink-0 flex-col gap-3 border-b border-[var(--line-soft)] bg-[var(--panel-alt)] p-4 md:flex-row md:items-start md:justify-between">
          <div>
            <div className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--ink-muted)]">
              Linked Work
            </div>
            <h3 id="installer-linked-work-title" className="mt-1.5 text-xl font-semibold tracking-tight text-[var(--ink-strong)]">
              Jobs assigned to this installer
            </h3>
          </div>

          <div className="flex flex-wrap gap-2">
            <Link
              href={`/installer-pay?search=${encodeURIComponent(installerName)}`}
              className="inline-flex border border-[var(--line-soft)] bg-white px-3 py-2 text-xs font-semibold text-[var(--ink-soft)] hover:border-[var(--line-strong)]"
            >
              Open Pay Review
            </Link>
            <button
              type="button"
              onClick={onClose}
              className="inline-flex border border-[var(--line-soft)] bg-white px-3 py-2 text-xs font-semibold text-[var(--ink-soft)] hover:border-[var(--line-strong)]"
            >
              Close
            </button>
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-auto p-4 lg:p-5">
          <div className="flex flex-wrap gap-2">
            <LinkedWorkFilterCard
              label="Open Jobs"
              value={String(stats.openJobs)}
              selected={filter === "open"}
              onClick={() => onFilterChange("open")}
            />
            <LinkedWorkFilterCard
              label="Recent Closed"
              value={String(stats.closedJobs)}
              selected={filter === "recent_closed"}
              onClick={() => onFilterChange("recent_closed")}
            />
            <LinkedWorkFilterCard
              label="All Linked"
              value={String(stats.totalJobs)}
              selected={filter === "all"}
              onClick={() => onFilterChange("all")}
            />
          </div>

          <div id="installer-linked-work-list" className="mt-4 scroll-mt-24">
            {filteredCount === 0 ? (
              <EmptyPanel label={getEmptyLinkedWorkLabel(filter)} />
            ) : (
              <div className="overflow-x-auto border border-[var(--line-soft)] bg-white">
                <table className="min-w-full border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-[var(--line-soft)] bg-[var(--panel-alt)] text-left text-[10px] uppercase tracking-[0.14em] text-[var(--ink-muted)]">
                      <th className="px-3 py-2 font-semibold">Job</th>
                      <th className="px-3 py-2 font-semibold">Customer</th>
                      <th className="px-3 py-2 font-semibold">Install Date</th>
                      <th className="px-3 py-2 font-semibold">Status</th>
                      <th className="px-3 py-2 text-right font-semibold">Open</th>
                    </tr>
                  </thead>
                  <tbody>
                    {jobs.map((job) => {
                      const open = isJobOpen({
                        status: job.status,
                        job_phase: job.job_phase,
                      });

                      return (
                        <tr
                          key={job.id}
                          className="border-b border-[var(--line-soft)] transition hover:bg-[var(--panel-alt)]"
                        >
                          <td className="whitespace-nowrap px-3 py-2.5 font-semibold text-[var(--ink-strong)]">
                            <Link href={`/jobs/${job.id}`} className="underline-offset-4 hover:underline">
                              {getWorkOrderNumber(job)}
                            </Link>
                          </td>
                          <td className="px-3 py-2.5 text-[var(--ink-soft)]">{getLinkedWorkCustomerName(job)}</td>
                          <td className="whitespace-nowrap px-3 py-2.5 text-[var(--ink-soft)]">
                            {formatDate(job.install_date)}
                          </td>
                          <td className="whitespace-nowrap px-3 py-2.5 text-[var(--ink-soft)]">
                            {open ? "Open" : "Closed"}
                          </td>
                          <td className="whitespace-nowrap px-3 py-2.5 text-right">
                            <Link
                              href={`/jobs/${job.id}`}
                              className="inline-flex border border-[var(--line-soft)] bg-white px-2.5 py-1.5 text-xs font-semibold text-[var(--ink-soft)] transition hover:border-[var(--line-strong)]"
                            >
                              Job
                            </Link>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {jobs.length < filteredCount ? (
            <button
              type="button"
              onClick={onShowMore}
              className="mt-4 border border-[var(--line-soft)] bg-white px-4 py-2.5 text-sm font-semibold text-[var(--ink-soft)] hover:border-[var(--line-strong)]"
            >
              Show More
            </button>
          ) : null}
        </div>
      </section>
    </div>
  );
}
