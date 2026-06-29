import Link from "next/link";
import type { FormEvent } from "react";
import ConfirmationModal from "@/components/confirmation-modal";
import { cleanDisplayValue, formatJobNumber } from "@/lib/job-workflow";
import type { JobRow } from "@/lib/jobs-page-helpers";
import {
  formatDateLabel,
  QUICK_QUANTITY_UNIT_OPTIONS,
  type InstallerOption,
  type JobQuickAction,
  type JobWorkspaceRow,
} from "@/lib/jobs-page-helpers";
import {
  formatOperationalQty,
  getOperationalMaterialSummary,
  getOperationalRelatedName,
  getOperationalSummaryDate,
  getOperationalWorkOrderNumber,
} from "@/lib/operational-workspace";

export function JobDeleteConfirmationModal({
  job,
  confirmPhrase,
  confirmText,
  busy,
  onConfirmTextChange,
  onCancel,
  onConfirm,
}: {
  job: JobRow;
  confirmPhrase: string;
  confirmText: string;
  busy: boolean;
  onConfirmTextChange: (value: string) => void;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <ConfirmationModal
      title="Delete Job"
      body={`This permanently removes job #${formatJobNumber(job.job_number)} and its uploaded job documents.`}
      confirmLabel="Delete Job"
      busyLabel="Deleting..."
      confirmPhrase={confirmPhrase}
      confirmText={confirmText}
      busy={busy}
      onConfirmTextChange={onConfirmTextChange}
      onCancel={onCancel}
      onConfirm={onConfirm}
    />
  );
}

export function JobQuickActionModal({
  job,
  mode,
  installerOptions,
  saving,
  installDate,
  installerId,
  arrivalWindow,
  quantity,
  unit,
  onClose,
  onSubmit,
  onInstallDateChange,
  onInstallerIdChange,
  onArrivalWindowChange,
  onQuantityChange,
  onUnitChange,
}: {
  job: JobWorkspaceRow;
  mode: JobQuickAction;
  installerOptions: InstallerOption[];
  saving: boolean;
  installDate: string;
  installerId: string;
  arrivalWindow: string;
  quantity: string;
  unit: string;
  onClose: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onInstallDateChange: (value: string) => void;
  onInstallerIdChange: (value: string) => void;
  onArrivalWindowChange: (value: string) => void;
  onQuantityChange: (value: string) => void;
  onUnitChange: (value: string) => void;
}) {
  const title =
    mode === "install_date"
      ? "Set install date"
      : mode === "installer"
        ? "Assign installer"
        : mode === "arrival_window"
          ? "Set arrival window"
          : "Add quantity";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4 py-8">
      <form
        onSubmit={onSubmit}
        className="max-h-[90vh] w-full max-w-xl overflow-y-auto border border-[var(--line-soft)] bg-white p-5 shadow-[0_24px_80px_rgba(15,23,42,0.24)]"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)]">
              Quick Job Update
            </div>
            <h3 className="mt-2 text-2xl font-semibold tracking-tight text-[var(--ink-strong)]">{title}</h3>
            <div className="mt-2 text-sm text-[var(--ink-muted)]">
              Job #{formatJobNumber(job.job_number)} / {getOperationalRelatedName(job.customers)}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="border border-[var(--line-soft)] bg-white px-3 py-2 text-xs font-semibold text-[var(--ink-soft)] disabled:opacity-50"
          >
            Close
          </button>
        </div>

        <div className="mt-5">
          {mode === "install_date" ? (
            <label className="block">
              <div className="mb-2 text-sm font-semibold text-[var(--ink-strong)]">Install Date</div>
              <input
                type="date"
                value={installDate}
                onChange={(event) => onInstallDateChange(event.target.value)}
                className="w-full border border-[var(--line-soft)] bg-[var(--panel-alt)] px-4 py-3 text-sm outline-none focus:border-[var(--line-strong)] focus:bg-white"
                required
              />
            </label>
          ) : null}

          {mode === "installer" ? (
            <label className="block">
              <div className="mb-2 text-sm font-semibold text-[var(--ink-strong)]">Installer</div>
              <select
                value={installerId}
                onChange={(event) => onInstallerIdChange(event.target.value)}
                className="w-full border border-[var(--line-soft)] bg-[var(--panel-alt)] px-4 py-3 text-sm outline-none focus:border-[var(--line-strong)] focus:bg-white"
                required
              >
                <option value="">Select installer</option>
                {installerOptions.map((installer) => (
                  <option key={installer.id} value={installer.id}>
                    {cleanDisplayValue(installer.name) || cleanDisplayValue(installer.company) || "Installer"}
                  </option>
                ))}
              </select>
              {installerOptions.length === 0 ? (
                <div className="mt-2 text-xs text-[var(--ink-muted)]">No installer profiles are available.</div>
              ) : null}
            </label>
          ) : null}

          {mode === "arrival_window" ? (
            <label className="block">
              <div className="mb-2 text-sm font-semibold text-[var(--ink-strong)]">Arrival Window</div>
              <input
                value={arrivalWindow}
                onChange={(event) => onArrivalWindowChange(event.target.value)}
                className="w-full border border-[var(--line-soft)] bg-[var(--panel-alt)] px-4 py-3 text-sm outline-none focus:border-[var(--line-strong)] focus:bg-white"
                placeholder="Example: 8-10 AM"
                required
              />
            </label>
          ) : null}

          {mode === "quantity" ? (
            <div className="grid gap-4 sm:grid-cols-[1fr_0.45fr]">
              <label className="block">
                <div className="mb-2 text-sm font-semibold text-[var(--ink-strong)]">Quantity</div>
                <input
                  value={quantity}
                  onChange={(event) => onQuantityChange(event.target.value)}
                  inputMode="decimal"
                  className="w-full border border-[var(--line-soft)] bg-[var(--panel-alt)] px-4 py-3 text-sm outline-none focus:border-[var(--line-strong)] focus:bg-white"
                  placeholder="Example: 425"
                  required
                />
              </label>
              <label className="block">
                <div className="mb-2 text-sm font-semibold text-[var(--ink-strong)]">Unit</div>
                <select
                  value={unit}
                  onChange={(event) => onUnitChange(event.target.value)}
                  className="w-full border border-[var(--line-soft)] bg-[var(--panel-alt)] px-4 py-3 text-sm outline-none focus:border-[var(--line-strong)] focus:bg-white"
                >
                  {QUICK_QUANTITY_UNIT_OPTIONS.map((option) => (
                    <option key={option} value={option}>
                      {option === "SYD" ? "SY" : option}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          ) : null}
        </div>

        <div className="mt-5 flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
          <Link
            href={mode === "quantity" ? `/jobs/${job.id}?tab=materials&focus=scope_lines` : `/jobs/${job.id}?tab=schedule`}
            className="text-sm font-semibold text-[var(--accent-dark)] underline-offset-2 hover:underline"
          >
            {mode === "quantity" ? "Open full materials" : "Open full schedule"}
          </Link>
          <button
            type="submit"
            disabled={saving}
            className="border border-[var(--accent-dark)] bg-[var(--accent-dark)] px-5 py-3 text-sm font-semibold text-white disabled:opacity-50"
          >
            {saving ? "Saving..." : "Save Update"}
          </button>
        </div>
      </form>
    </div>
  );
}

export function JobMaterialReceiveModal({
  job,
  busy,
  receivedDate,
  onCancel,
  onConfirm,
  onReceivedDateChange,
}: {
  job: JobWorkspaceRow;
  busy: boolean;
  receivedDate: string;
  onCancel: () => void;
  onConfirm: () => void;
  onReceivedDateChange: (value: string) => void;
}) {
  const scheduleDate = getOperationalSummaryDate(job);

  return (
    <ConfirmationModal
      title="Receive Material"
      body={
        <div className="space-y-3">
          <p>
            Set the material received or expected date for{" "}
            <span className="font-semibold text-[var(--ink-strong)]">
              {getOperationalWorkOrderNumber(job, scheduleDate)}
            </span>
            .
          </p>
          <div className="grid gap-2 border border-[var(--line-soft)] bg-[var(--panel-alt)] p-3">
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--ink-muted)]">
                Customer
              </div>
              <div className="field-value-strong mt-0.5">{getOperationalRelatedName(job.customers)}</div>
            </div>
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--ink-muted)]">
                Material
              </div>
              <div className="field-value mt-0.5">
                {formatOperationalQty(job)} / {getOperationalMaterialSummary(job)}
              </div>
            </div>
          </div>
          <label className="block">
            <span className="mb-1 block text-xs font-semibold uppercase tracking-[0.12em] text-[var(--ink-muted)]">
              Received / Expected Date
            </span>
            <input
              type="date"
              value={receivedDate}
              onChange={(event) => onReceivedDateChange(event.target.value)}
              className="w-full border border-[var(--line-soft)] bg-white px-3 py-2 text-sm text-[var(--ink-strong)] outline-none focus:border-[var(--line-strong)]"
              required
            />
            <span className="mt-1 block text-xs text-[var(--ink-muted)]">
              Today or earlier moves this work toward scheduling. A future date keeps it in Awaiting Material until that day.
            </span>
          </label>
        </div>
      }
      confirmLabel="Save Material Date"
      busyLabel="Receiving..."
      tone="primary"
      busy={busy}
      onCancel={onCancel}
      onConfirm={onConfirm}
    />
  );
}

export function JobCloseoutModal({
  job,
  busy,
  customerContacted,
  noWaiverReason,
  waiverSigned,
  onCancel,
  onConfirm,
  onCustomerContactedChange,
  onNoWaiverReasonChange,
  onWaiverSignedChange,
}: {
  job: JobWorkspaceRow;
  busy: boolean;
  customerContacted: boolean;
  noWaiverReason: string;
  waiverSigned: string;
  onCancel: () => void;
  onConfirm: () => void;
  onCustomerContactedChange: (value: boolean) => void;
  onNoWaiverReasonChange: (value: string) => void;
  onWaiverSignedChange: (value: string) => void;
}) {
  const scheduleDate = getOperationalSummaryDate(job);
  const installDateLabel = formatDateLabel(scheduleDate || job.final_install_date || job.install_date);
  const needsNoWaiverReason = waiverSigned === "no" && !cleanDisplayValue(noWaiverReason);
  const confirmDisabled = !waiverSigned || !customerContacted || needsNoWaiverReason;

  return (
    <ConfirmationModal
      title={`Closeout ${getOperationalWorkOrderNumber(job, scheduleDate)}`}
      body={
        <div className="space-y-4">
          <div className="grid gap-3 border border-[var(--line-soft)] bg-[var(--panel-alt)] p-3 sm:grid-cols-2">
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--ink-muted)]">
                Customer
              </div>
              <div className="field-value-strong mt-0.5">{getOperationalRelatedName(job.customers)}</div>
            </div>
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--ink-muted)]">
                Final Install
              </div>
              <div className="field-value mt-0.5">{installDateLabel}</div>
            </div>
          </div>

          <fieldset className="border border-[var(--line-soft)] p-3">
            <legend className="px-1 text-xs font-semibold uppercase tracking-[0.12em] text-[var(--ink-muted)]">
              Waiver
            </legend>
            <div className="mt-2 flex flex-wrap gap-4 text-sm text-[var(--ink-strong)]">
              <label className="inline-flex items-center gap-2">
                <input
                  type="radio"
                  name="jobs-list-closeout-waiver"
                  checked={waiverSigned === "yes"}
                  onChange={() => {
                    onWaiverSignedChange("yes");
                    onNoWaiverReasonChange("");
                  }}
                />
                Waiver on file
              </label>
              <label className="inline-flex items-center gap-2">
                <input
                  type="radio"
                  name="jobs-list-closeout-waiver"
                  checked={waiverSigned === "no"}
                  onChange={() => onWaiverSignedChange("no")}
                />
                No waiver
              </label>
            </div>
            {waiverSigned === "no" ? (
              <label className="mt-3 block">
                <span className="mb-1 block text-xs font-semibold uppercase tracking-[0.12em] text-[var(--ink-muted)]">
                  No Waiver Reason
                </span>
                <input
                  value={noWaiverReason}
                  onChange={(event) => onNoWaiverReasonChange(event.target.value)}
                  className="w-full border border-[var(--line-soft)] bg-white px-3 py-2 text-sm text-[var(--ink-strong)] outline-none focus:border-[var(--line-strong)]"
                  placeholder="Example: Not required / N/A"
                />
              </label>
            ) : null}
          </fieldset>

          <label className="flex items-start gap-3 border border-[var(--line-soft)] bg-white p-3 text-sm text-[var(--ink-strong)]">
            <input
              type="checkbox"
              checked={customerContacted}
              onChange={(event) => onCustomerContactedChange(event.target.checked)}
              className="mt-1 h-4 w-4"
            />
            <span>
              <span className="block font-semibold">Customer contacted / survey logged</span>
              <span className="mt-0.5 block text-xs text-[var(--ink-muted)]">
                Completing closeout will move the job to completed production and make it available for installer pay review.
              </span>
            </span>
          </label>
        </div>
      }
      confirmLabel="Complete Closeout"
      busyLabel="Closing Out..."
      tone="primary"
      busy={busy}
      confirmDisabled={confirmDisabled}
      confirmDisabledReason={
        confirmDisabled ? "Choose a waiver option, complete customer contact, and add the no-waiver reason when needed." : null
      }
      onCancel={onCancel}
      onConfirm={onConfirm}
    />
  );
}
