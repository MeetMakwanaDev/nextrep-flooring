"use client";

import { ReactNode } from "react";
import WorkflowModal from "@/components/workflow-modal";

type OperationalTone = "primary" | "neutral" | "danger";

type OperationalDrilldownModalProps = {
  title: ReactNode;
  eyebrow?: ReactNode;
  subtitle?: ReactNode;
  headerActions?: ReactNode;
  body?: ReactNode;
  children?: ReactNode;
  footer?: ReactNode;
  onClose?: () => void;
  onCancel?: () => void;
  onConfirm?: () => void;
  busy?: boolean;
  closeLabel?: string;
  closeOnBackdrop?: boolean;
  maxWidthClassName?: string;
  bodyClassName?: string;
  confirmLabel?: string;
  busyLabel?: string;
  confirmDisabled?: boolean;
  confirmDisabledReason?: ReactNode;
  tone?: OperationalTone;
};

const confirmToneClassName: Record<OperationalTone, string> = {
  primary: "border-[var(--accent-dark)] bg-[var(--accent-dark)] text-white hover:bg-[var(--ink-strong)]",
  neutral: "border-[var(--line-strong)] bg-[var(--ink-strong)] text-white hover:opacity-95",
  danger: "border-red-700 bg-red-700 text-white hover:bg-red-800",
};

export default function OperationalDrilldownModal({
  title,
  eyebrow,
  subtitle,
  headerActions,
  body,
  children,
  footer,
  onClose,
  onCancel,
  onConfirm,
  busy = false,
  closeLabel = "Close",
  closeOnBackdrop = true,
  maxWidthClassName = "max-w-5xl",
  bodyClassName = "p-4",
  confirmLabel,
  busyLabel = "Working...",
  confirmDisabled = false,
  confirmDisabledReason,
  tone = "primary",
}: OperationalDrilldownModalProps) {
  const close = onClose ?? onCancel ?? (() => {});
  const showActionFooter = Boolean(confirmLabel && onConfirm);
  const actionDisabled = busy || confirmDisabled;

  return (
    <WorkflowModal
      eyebrow={eyebrow}
      title={title}
      subtitle={subtitle}
      headerActions={headerActions}
      onClose={close}
      busy={busy}
      closeLabel={closeLabel}
      closeOnBackdrop={closeOnBackdrop}
      maxWidthClassName={maxWidthClassName}
      bodyClassName={bodyClassName}
      footer={
        footer ??
        (showActionFooter ? (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0 text-sm text-[var(--ink-muted)]">
              {confirmDisabledReason ? (
                <div className="border border-slate-200 bg-slate-50 px-3 py-2 text-slate-800">
                  {confirmDisabledReason}
                </div>
              ) : null}
            </div>
            <div className="flex shrink-0 flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={close}
                disabled={busy}
                className="rounded-[4px] border border-[var(--line-soft)] bg-white px-3.5 py-2 text-sm font-medium text-[var(--ink-soft)] hover:bg-[var(--panel-alt)] disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={onConfirm}
                disabled={actionDisabled}
                aria-busy={busy}
                className={`rounded-[4px] border px-3.5 py-2 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50 ${confirmToneClassName[tone]}`}
              >
                {busy ? busyLabel : confirmLabel}
              </button>
            </div>
          </div>
        ) : undefined)
      }
    >
      {children ?? body}
    </WorkflowModal>
  );
}
