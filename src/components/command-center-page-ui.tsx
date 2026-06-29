import Link from "next/link";
import type { ReactNode } from "react";
import {
  getCommandCenterQuantitySummary,
  type CommandFeedItemData,
  type CommandTaskRowData,
  type CommandCenterWorkspaceJob,
} from "@/lib/command-center-page-helpers";
import { getJobPhaseLabel } from "@/lib/job-workflow";
import {
  getOperationalArrivalWindow,
  getOperationalDateScopedJob,
  getOperationalMaterialSummary,
  getOperationalRelatedName,
  getOperationalWorkOrderNumber,
} from "@/lib/operational-workspace";

export function CommandScheduleVisitRow({ job, date }: { job: CommandCenterWorkspaceJob; date: string }) {
  const phaseLabel = getJobPhaseLabel(job.derivedPhase);
  const scopedJob = getOperationalDateScopedJob(job, date);
  const workOrderNumber = getOperationalWorkOrderNumber(job, date);
  const customerName = getOperationalRelatedName(job.customers);

  return (
    <Link
      href={`/jobs/${job.id}`}
      aria-label={`Open ${workOrderNumber} for ${customerName}`}
      className="grid min-h-[66px] gap-3 px-4 py-3 text-sm transition hover:bg-[#f8fbff] sm:grid-cols-[74px_minmax(0,1fr)_auto] sm:items-center"
    >
      <div className="text-[13px] font-semibold text-[var(--ink-strong)]">
        {getOperationalArrivalWindow(job, date) || "--"}
      </div>
      <div className="min-w-0">
        <div className="truncate text-[13px] font-semibold text-[var(--ink-strong)]">
          {customerName}
        </div>
        <div className="mt-1 truncate text-[12px] text-[var(--ink-muted)]">
          {getOperationalMaterialSummary(scopedJob)} - {getCommandCenterQuantitySummary(scopedJob)}
        </div>
      </div>
      <div className="rounded-full bg-blue-50 px-2.5 py-1 text-[11px] font-semibold text-blue-700">
        {phaseLabel}
      </div>
    </Link>
  );
}

export function CommandQuickAction({ href, label, icon }: { href: string; label: string; icon: string }) {
  return (
    <Link
      href={href}
      aria-label={label}
      className="flex min-h-[88px] flex-col items-center justify-center gap-2 border border-[#e7ecf3] bg-[#f8faff] px-3 py-4 text-center text-[13px] font-semibold text-[#24364a] shadow-[0_1px_1px_rgba(15,23,42,0.02)] transition hover:border-blue-200 hover:bg-white"
    >
      <span className="grid h-8 w-8 place-items-center rounded-[6px] border border-blue-100 bg-white text-[13px] font-semibold text-[#2c415a] shadow-[0_6px_18px_rgba(30,64,175,0.06)]">
        {icon}
      </span>
      {label}
    </Link>
  );
}

export function CommandFeedItem({
  title,
  detail,
  href,
  tone,
}: {
  title: string;
  detail: string;
  href: string;
  tone: CommandFeedItemData["tone"];
}) {
  const toneClasses: Record<CommandFeedItemData["tone"], string> = {
    purple: "bg-violet-500",
    blue: "bg-blue-500",
    green: "bg-emerald-500",
    cyan: "bg-cyan-500",
  };

  return (
    <Link
      href={href}
      aria-label={`${title}: ${detail}`}
      className="grid grid-cols-[auto_minmax(0,1fr)] gap-3 px-3 py-2.5 text-sm transition hover:bg-[#f8fbff]"
    >
      <span className={`mt-1 h-2 w-2 rounded-full ${toneClasses[tone]}`} />
      <span className="min-w-0">
        <span className="block truncate text-[13px] font-semibold text-[var(--ink-strong)]">{title}</span>
        <span className="mt-0.5 block truncate text-[12px] text-[var(--ink-muted)]">{detail}</span>
      </span>
    </Link>
  );
}

export function CommandStatTile({
  label,
  value,
  detail,
  trend,
  href,
}: {
  label: string;
  value: string;
  detail: string;
  trend?: string;
  href: string;
}) {
  return (
    <Link
      href={href}
      aria-label={`${label}: ${value}. ${trend ? `${trend}. ` : ""}${detail}`}
      className="min-h-[132px] rounded-[8px] border border-[#e7ecf3] bg-white px-7 py-5 shadow-[0_10px_28px_rgba(15,23,42,0.045)] transition hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-[0_16px_34px_rgba(15,23,42,0.07)]"
    >
      <div className="text-[13px] font-semibold text-[#66748a]">
        {label}
      </div>
      <div className="mt-5 flex items-end justify-between gap-4">
        <div className="text-[30px] font-semibold leading-none tracking-tight text-[#07111f]">{value}</div>
        <div className="text-right">
          {trend ? <div className="text-[13px] font-semibold text-emerald-600">{trend}</div> : null}
          <div className="mt-1 text-[11px] font-medium text-[var(--ink-muted)]">{detail}</div>
        </div>
      </div>
    </Link>
  );
}

export function CommandActionPanel({
  eyebrow,
  title,
  href,
  action,
  children,
}: {
  eyebrow: string;
  title: string;
  href: string;
  action: string;
  children: ReactNode;
}) {
  return (
    <section className="overflow-hidden rounded-[8px] border border-[#e7ecf3] bg-white shadow-[0_10px_28px_rgba(15,23,42,0.04)]">
      <div className="flex min-h-[48px] items-center justify-between gap-3 border-b border-[#e7ecf3] px-5 py-3">
        <div>
          {eyebrow ? (
            <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--ink-muted)]">
              {eyebrow}
            </div>
          ) : null}
          <h3 className={`${eyebrow ? "mt-1" : ""} text-[15px] font-semibold tracking-tight text-[var(--ink-strong)]`}>
            {title}
          </h3>
        </div>
        {action ? (
          <Link
            href={href}
            className="shrink-0 text-xs font-semibold text-blue-700 hover:text-blue-900"
          >
            {action}
          </Link>
        ) : null}
      </div>
      <div className="p-3">{children}</div>
    </section>
  );
}

export function CommandTaskRow({ task }: { task: CommandTaskRowData }) {
  return (
    <Link
      href={task.href}
      aria-label={`${task.title}: ${task.subject}. ${task.due}`}
      className="grid min-h-[58px] grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-3 px-4 py-3 text-sm transition hover:bg-[#f8fbff]"
    >
      <span className="mt-0.5 h-4 w-4 rounded-full border-2 border-blue-300 bg-white" />
      <span className="min-w-0">
        <span className="block truncate text-[13px] font-semibold text-[var(--ink-strong)]">{task.title}</span>
        <span className="mt-0.5 block truncate text-[12px] text-[var(--ink-muted)]">{task.subject}</span>
      </span>
      <span className="whitespace-nowrap pt-0.5 text-[11px] font-semibold text-[var(--ink-muted)]">{task.due}</span>
    </Link>
  );
}
