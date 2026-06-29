import Link from "next/link";
import OperationalDrilldownModal from "@/components/operational-drilldown-modal";
import {
  type DispatchJob,
  type DispatchMissingItem,
  type PendingDispatchAction,
  type PendingDispatchStatusReset,
  formatDispatchTimestamp,
} from "@/lib/dispatch-page-helpers";
import {
  getOperationalCompactTimeWindow,
  getOperationalRelatedName,
  getOperationalWorkOrderNumber,
} from "@/lib/operational-workspace";

export function DispatchConfirmModal({
  action,
  selectedDate,
  readyJobs,
  blockedJobs,
  emailRuntime,
  emailRuntimeLoading,
  getMissingDispatchItems,
  getInstallerEmail,
  getInstallerId,
  onCancel,
  onConfirm,
}: {
  action: NonNullable<PendingDispatchAction>;
  selectedDate: string;
  readyJobs: DispatchJob[];
  blockedJobs: DispatchJob[];
  emailRuntime?: {
    ready: boolean;
    provider: string;
    fromEmail: string;
    detail: string;
  } | null;
  emailRuntimeLoading?: boolean;
  getMissingDispatchItems: (job: DispatchJob) => DispatchMissingItem[];
  getInstallerEmail: (job: DispatchJob) => string;
  getInstallerId: (job: DispatchJob) => string | null;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const actionLabel = action.type === "email" ? "Send packet PDF email" : "Mark reviewed / dispatched";
  const confirmLabel = action.type === "email" ? "Send Packet Email" : "Mark Reviewed / Dispatched";
  const firstReadyJob = readyJobs[0] || action.jobs[0];
  const installerEmail = firstReadyJob ? getInstallerEmail(firstReadyJob) : "";
  const installerId = firstReadyJob ? getInstallerId(firstReadyJob) : "";
  const emailDeliveryBlocked =
    action.type === "email" && (emailRuntimeLoading || !emailRuntime?.ready || !installerEmail);

  return (
    <OperationalDrilldownModal
      eyebrow="Dispatch confirmation"
      title={actionLabel}
      subtitle={`${action.installerName} / ${selectedDate}`}
      onClose={onCancel}
      maxWidthClassName="max-w-2xl"
      bodyClassName="space-y-4 p-5"
      footer={
        <div className="flex justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="border border-[var(--line-soft)] bg-white px-4 py-2.5 text-sm font-medium text-[var(--ink-soft)]"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={readyJobs.length === 0 || emailDeliveryBlocked}
            className="border border-[var(--accent-dark)] bg-[var(--accent-dark)] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-45"
          >
            {action.type === "email" && emailRuntimeLoading ? "Checking Email..." : confirmLabel}
          </button>
        </div>
      }
    >
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="border border-[var(--line-soft)] bg-[var(--panel-alt)] p-4">
          <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)]">
            Included
          </div>
          <div className="mt-2 text-2xl font-semibold text-[var(--ink-strong)]">{readyJobs.length}</div>
        </div>
        <div className="border border-[var(--line-soft)] bg-[var(--panel-alt)] p-4">
          <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)]">
            Need Setup
          </div>
          <div className="mt-2 text-2xl font-semibold text-[var(--ink-strong)]">{blockedJobs.length}</div>
        </div>
        <div className="border border-[var(--line-soft)] bg-[var(--panel-alt)] p-4">
          <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)]">
            To
          </div>
          <div className="mt-2 break-all text-sm font-medium text-[var(--ink-strong)]">
            {action.type === "email" ? installerEmail || "Missing email" : "Not emailed"}
          </div>
        </div>
      </div>

      {action.type === "email" && (
        <div
          className={`border p-4 text-sm ${
            emailRuntime?.ready
              ? "border-emerald-200 bg-emerald-50 text-emerald-950"
              : "border-[#d9a29d] bg-[#fff1ef] text-[#8d3d34]"
          }`}
        >
          <div className="text-[11px] font-semibold uppercase tracking-[0.16em]">
            Email delivery
          </div>
          {emailRuntimeLoading ? (
            <div className="mt-2 font-semibold">Checking sender configuration...</div>
          ) : emailRuntime?.ready ? (
            <div className="mt-2 space-y-2">
              <div>
                This sends one combined packet PDF through {emailRuntime.provider || "Resend"}.
              </div>
              <div className="break-all">
                <span className="font-semibold">From:</span> {emailRuntime.fromEmail}
              </div>
            </div>
          ) : (
            <div className="mt-2 font-semibold">
              {emailRuntime?.detail || "Packet email is not configured yet."}
            </div>
          )}
        </div>
      )}

      {readyJobs.length > 0 && (
        <div className="border border-[var(--line-soft)]">
          <div className="border-b border-[var(--line-soft)] bg-[var(--panel-alt)] px-4 py-3 text-xs font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
            Jobs included
          </div>
          <div className="max-h-56 overflow-auto">
            {readyJobs.map((job) => (
              <div key={job.id} className="flex flex-col gap-3 border-b border-[var(--line-soft)] px-4 py-3 last:border-b-0 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <Link href={`/jobs/${job.id}`} className="text-sm font-semibold text-[var(--ink-strong)] underline-offset-2 hover:underline">
                    {getOperationalWorkOrderNumber(job, selectedDate)}
                  </Link>
                  <div className="mt-1 text-xs text-[var(--ink-muted)]">
                    {getOperationalRelatedName(job.customers)} / {getOperationalCompactTimeWindow(job, selectedDate)}
                  </div>
                </div>
                <div className="flex flex-wrap gap-2 sm:justify-end">
                  <span className="border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-semibold text-slate-700">
                    Included
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {blockedJobs.length > 0 && (
        <div className="border border-[var(--line-soft)] bg-[var(--panel-alt)] p-4 text-sm text-[var(--ink-soft)]">
          <div className="font-semibold text-[var(--ink-strong)]">Finish setup before including these jobs:</div>
          <div className="mt-3 space-y-2">
            {blockedJobs.map((job) => (
              <div key={job.id} className="flex flex-wrap items-center gap-2">
                <Link href={`/jobs/${job.id}`} className="font-semibold underline-offset-2 hover:underline">
                  {getOperationalWorkOrderNumber(job, selectedDate)}
                </Link>
                <span>/</span>
                {getMissingDispatchItems(job).map((item) => (
                  <Link
                    key={item.label}
                    href={item.href}
                    className="border border-[var(--line-soft)] bg-white px-2 py-1 text-xs font-semibold text-[var(--ink-soft)] transition hover:border-[var(--line-strong)]"
                  >
                    {item.label}
                  </Link>
                ))}
              </div>
            ))}
          </div>
        </div>
      )}

      {action.type === "email" && !installerEmail && (
        <div className="border border-[#d9a29d] bg-[#fff1ef] p-4 text-sm text-[#8d3d34]">
          Add an email address to this installer before sending packets.
          {installerId && (
            <Link
              href={`/installers/${installerId}?focus=email`}
              className="ml-2 font-semibold underline-offset-2 hover:underline"
            >
              Add installer email
            </Link>
          )}
        </div>
      )}
    </OperationalDrilldownModal>
  );
}

export function DispatchStatusResetModal({
  reset,
  busy,
  onCancel,
  onConfirm,
}: {
  reset: NonNullable<PendingDispatchStatusReset>;
  busy: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const job = reset.job;
  const currentState = `Dispatched${
    formatDispatchTimestamp(job.dispatched_at) ? ` ${formatDispatchTimestamp(job.dispatched_at)}` : ""
  }`;
  const nextState = job.packet_printed_at ? "Packet printed" : "Ready for dispatch";

  return (
    <OperationalDrilldownModal
      eyebrow="Dispatch recovery"
      title="Clear reviewed / dispatched mark"
      subtitle={`Work order ${getOperationalWorkOrderNumber(job)}`}
      onClose={onCancel}
      maxWidthClassName="max-w-xl"
      bodyClassName="space-y-4 p-5"
      footer={
        <div className="flex justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="border border-[var(--line-soft)] bg-white px-4 py-2.5 text-sm font-medium text-[var(--ink-soft)] disabled:opacity-50"
          >
            Keep Mark
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            className="border border-[#d9a29d] bg-[#fff1ef] px-4 py-2.5 text-sm font-semibold text-[#8d3d34] disabled:opacity-50"
          >
            {busy ? "Clearing..." : "Clear Reviewed / Dispatched"}
          </button>
        </div>
      }
    >
      <div className="border border-[var(--line-soft)] bg-white p-4 text-sm text-[var(--ink-soft)]">
        This only clears the portal status marker. It does not recall an email, unprint paper, or change the scheduled
        route.
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="border border-[var(--line-soft)] bg-[var(--panel-alt)] p-4">
          <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)]">
            Current
          </div>
          <div className="mt-2 text-sm font-semibold text-[var(--ink-strong)]">{currentState}</div>
        </div>
        <div className="border border-[var(--line-soft)] bg-[var(--panel-alt)] p-4">
          <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)]">
            After Reset
          </div>
          <div className="mt-2 text-sm font-semibold text-[var(--ink-strong)]">{nextState}</div>
        </div>
      </div>

      <div className="text-sm text-[var(--ink-muted)]">
        Customer: {getOperationalRelatedName(job.customers)}
      </div>
    </OperationalDrilldownModal>
  );
}
