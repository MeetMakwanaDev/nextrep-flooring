"use client";

import OperationalDrilldownModal from "@/components/operational-drilldown-modal";
import { Field, InfoTile } from "@/components/job-workspace-ui";
import { DOCUMENT_FILE_INPUT_ACCEPT } from "@/lib/document-upload-policy";
import { cleanDisplayValue } from "@/lib/job-workflow";
import { formatDateLabel } from "@/lib/job-detail-page-helpers";

const jobModalControlClassName =
  "w-full border border-[var(--line-soft)] bg-white px-3 py-2 text-sm text-[var(--ink-strong)] outline-none focus:border-[var(--line-strong)] disabled:bg-[var(--panel-alt)]";

const jobModalPanelClassName = "border border-[var(--line-soft)] bg-[var(--panel-alt)] p-3";

const jobModalInsetClassName = "border border-[var(--line-soft)] bg-white p-3";

type JobCloseoutWorkflowModalProps = {
  blockerMessage: string | null;
  closeoutSaving: boolean;
  closedOut: boolean;
  completionNoWaiverReason: string;
  completionWaiverSigned: string;
  customerName: string;
  customerSurveyed: boolean;
  finalInstallDate: string | null | undefined;
  installDate: string;
  primaryWorkOrderNumber: string;
  waiverDocumentCount: number;
  onCancel: () => void;
  onCompletionNoWaiverReasonChange: (value: string) => void;
  onCompletionSpokeToCustomerChange: (value: string) => void;
  onCompletionWaiverSignedChange: (value: string) => void;
  onConfirm: () => void;
  onWaiverFileChange: (file: File | null) => void;
};

type JobCloseoutConfirmModalProps = {
  closeoutSaving: boolean;
  closeoutWaiverFile: File | null;
  completionNoWaiverReason: string;
  completionWaiverSigned: string;
  customerName: string;
  customerSurveyed: boolean;
  finalInstallDate: string | null | undefined;
  installDate: string;
  message: string;
  primaryWorkOrderNumber: string;
  waiverDocumentCount: number;
  onCancel: () => void;
  onConfirm: () => void;
};

export function JobCloseoutWorkflowModal({
  blockerMessage,
  closeoutSaving,
  closedOut,
  completionNoWaiverReason,
  completionWaiverSigned,
  customerName,
  customerSurveyed,
  finalInstallDate,
  installDate,
  primaryWorkOrderNumber,
  waiverDocumentCount,
  onCancel,
  onCompletionNoWaiverReasonChange,
  onCompletionSpokeToCustomerChange,
  onCompletionWaiverSignedChange,
  onConfirm,
  onWaiverFileChange,
}: JobCloseoutWorkflowModalProps) {
  return (
    <OperationalDrilldownModal
      eyebrow="Closeout"
      title={closedOut ? "Closeout Complete" : "Job Closeout"}
      body={
        <div className="space-y-5">
          <div className="grid gap-3 sm:grid-cols-2">
            <InfoTile label="Work Order" value={`${primaryWorkOrderNumber} / ${customerName}`} />
            <InfoTile label="Final Install Date" value={formatDateLabel(finalInstallDate || installDate)} />
          </div>

          {closedOut ? (
            <div className="border border-[var(--line-soft)] bg-[var(--panel-alt)] px-3 py-2.5 text-sm text-[var(--ink-soft)]">
              This job has already been closed out. The history tab keeps the closeout record with the job.
            </div>
          ) : (
            <>
              <div className="border border-[var(--line-soft)] bg-[var(--panel-alt)] p-3">
                <div className="text-sm font-semibold text-[var(--ink-strong)]">Waiver</div>
                <div className="mt-3 flex flex-wrap gap-4 text-sm text-[var(--ink-soft)]">
                  <label className="inline-flex items-center gap-2">
                    <input
                      type="radio"
                      name="closeout-waiver-modal"
                      checked={completionWaiverSigned === "yes"}
                      onChange={() => {
                        onCompletionWaiverSignedChange("yes");
                        onCompletionNoWaiverReasonChange("");
                      }}
                    />
                    Waiver on file
                  </label>
                  <label className="inline-flex items-center gap-2">
                    <input
                      type="radio"
                      name="closeout-waiver-modal"
                      checked={completionWaiverSigned === "no"}
                      onChange={() => onCompletionWaiverSignedChange("no")}
                    />
                    No waiver
                  </label>
                </div>

                {completionWaiverSigned === "yes" ? (
                  <div className="mt-4 space-y-3">
                    <div className="border border-[var(--line-soft)] bg-white px-3 py-2.5 text-sm text-[var(--ink-soft)]">
                      Existing waiver files:{" "}
                      <span className="font-semibold text-[var(--ink-strong)]">{waiverDocumentCount}</span>
                    </div>
                    <input
                      type="file"
                      accept={DOCUMENT_FILE_INPUT_ACCEPT}
                      onChange={(event) => onWaiverFileChange(event.target.files?.[0] ?? null)}
                      className={jobModalControlClassName}
                    />
                  </div>
                ) : null}

                {completionWaiverSigned === "no" ? (
                  <div className="mt-4">
                    <Field label="No Waiver Reason">
                      <input
                        value={completionNoWaiverReason}
                        onChange={(event) => onCompletionNoWaiverReasonChange(event.target.value)}
                        className={jobModalControlClassName}
                      />
                    </Field>
                  </div>
                ) : null}
              </div>

              <div className="border border-[var(--line-soft)] bg-[var(--panel-alt)] p-3">
                <div className="text-sm font-semibold text-[var(--ink-strong)]">Customer Contact</div>
                <label className="mt-4 flex items-center gap-3 text-sm text-[var(--ink-strong)]">
                  <input
                    type="checkbox"
                    checked={customerSurveyed}
                    onChange={(event) => onCompletionSpokeToCustomerChange(event.target.checked ? "yes" : "")}
                    className="h-4 w-4 rounded border-[var(--line-soft)]"
                  />
                  Customer contacted / survey logged
                </label>
              </div>

              {blockerMessage ? (
                <div className="border border-[var(--line-soft)] bg-[var(--panel-alt)] px-3 py-2.5 text-sm text-[var(--ink-soft)]">
                  {blockerMessage}
                </div>
              ) : null}
            </>
          )}
        </div>
      }
      confirmLabel={closedOut ? "Done" : "Review Closeout"}
      tone="primary"
      onCancel={onCancel}
      onConfirm={onConfirm}
      busy={closeoutSaving}
      busyLabel="Saving..."
    />
  );
}

export function JobCloseoutConfirmModal({
  closeoutSaving,
  closeoutWaiverFile,
  completionNoWaiverReason,
  completionWaiverSigned,
  customerName,
  customerSurveyed,
  finalInstallDate,
  installDate,
  message,
  primaryWorkOrderNumber,
  waiverDocumentCount,
  onCancel,
  onConfirm,
}: JobCloseoutConfirmModalProps) {
  return (
    <OperationalDrilldownModal
      eyebrow="Closeout"
      title="Complete Closeout"
      body={
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className={jobModalPanelClassName}>
              <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
                Work Order
              </div>
              <div className="mt-2 text-sm font-semibold text-[var(--ink-strong)]">
                {primaryWorkOrderNumber}
              </div>
              <div className="mt-1 text-xs text-[var(--ink-muted)]">{customerName}</div>
            </div>
            <div className={jobModalPanelClassName}>
              <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
                Final Install Date
              </div>
              <div className="mt-2 text-sm font-semibold text-[var(--ink-strong)]">
                {formatDateLabel(finalInstallDate || installDate)}
              </div>
              <div className="mt-1 text-xs text-[var(--ink-muted)]">Status changes to Complete</div>
            </div>
          </div>

          <div className={jobModalInsetClassName}>
            <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
              Closeout Checks
            </div>
            <div className="mt-3 grid gap-2 text-sm">
              <div className="border border-[var(--line-soft)] bg-[var(--panel-alt)] px-3 py-2">
                <span className="font-semibold text-[var(--ink-strong)]">Waiver: </span>
                {completionWaiverSigned === "yes"
                  ? closeoutWaiverFile
                    ? `Uploading ${closeoutWaiverFile.name}`
                    : `${waiverDocumentCount} waiver file${waiverDocumentCount === 1 ? "" : "s"} on job`
                  : `No waiver - ${cleanDisplayValue(completionNoWaiverReason)}`}
              </div>
              <div className="border border-[var(--line-soft)] bg-[var(--panel-alt)] px-3 py-2">
                <span className="font-semibold text-[var(--ink-strong)]">Customer Contact: </span>
                {customerSurveyed ? "Completed" : "Pending"}
              </div>
            </div>
          </div>

          {message ? (
            <div className="border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-800">
              {message}
            </div>
          ) : null}
        </div>
      }
      confirmLabel="Complete Closeout"
      busyLabel="Closing Out..."
      busy={closeoutSaving}
      tone="primary"
      onCancel={onCancel}
      onConfirm={onConfirm}
    />
  );
}
