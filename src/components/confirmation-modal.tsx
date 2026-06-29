"use client";

import { ReactNode, useEffect, useId, useRef } from "react";
import { lockBodyScroll } from "@/lib/body-scroll-lock";

type ConfirmationModalProps = {
  title: string;
  body: ReactNode;
  confirmLabel: string;
  busyLabel?: string;
  busy?: boolean;
  tone?: "danger" | "primary" | "neutral";
  confirmDisabled?: boolean;
  confirmDisabledReason?: ReactNode;
  confirmPhrase?: string;
  confirmText?: string;
  onConfirmTextChange?: (value: string) => void;
  onCancel: () => void;
  onConfirm: () => void;
};

function getFocusableElements(root: HTMLElement) {
  return Array.from(
    root.querySelectorAll<HTMLElement>(
      'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'
    )
  ).filter((element) => !element.hasAttribute("disabled") && element.getAttribute("aria-hidden") !== "true");
}

export default function ConfirmationModal({
  title,
  body,
  confirmLabel,
  busyLabel = "Working...",
  busy = false,
  tone = "danger",
  confirmDisabled = false,
  confirmDisabledReason,
  confirmPhrase,
  confirmText = "",
  onConfirmTextChange,
  onCancel,
  onConfirm,
}: ConfirmationModalProps) {
  const titleId = useId();
  const bodyId = useId();
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const previousActiveElementRef = useRef<HTMLElement | null>(null);
  const onCancelRef = useRef(onCancel);
  const busyRef = useRef(busy);
  const needsPhrase = Boolean(confirmPhrase);
  const canConfirm = !confirmDisabled && (!needsPhrase || confirmText.trim() === confirmPhrase);
  const confirmButtonClass = {
    danger: "border border-red-700 bg-red-700 text-white hover:bg-red-800",
    primary:
      "border border-[var(--accent-dark)] bg-[var(--accent-dark)] text-white hover:opacity-95",
    neutral:
      "border border-[var(--line-strong)] bg-[var(--ink-strong)] text-white hover:opacity-95",
  }[tone];

  useEffect(() => {
    onCancelRef.current = onCancel;
  }, [onCancel]);

  useEffect(() => {
    busyRef.current = busy;
  }, [busy]);

  useEffect(() => {
    previousActiveElementRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const unlockBodyScroll = lockBodyScroll();
    window.setTimeout(() => {
      if (!dialogRef.current || dialogRef.current.contains(document.activeElement)) return;
      dialogRef.current.focus({ preventScroll: true });
    }, 0);

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !busyRef.current) {
        onCancelRef.current();
        return;
      }

      if (event.key !== "Tab" || !dialogRef.current) {
        return;
      }

      const focusableElements = getFocusableElements(dialogRef.current);

      if (focusableElements.length === 0) {
        event.preventDefault();
        dialogRef.current.focus();
        return;
      }

      const firstElement = focusableElements[0];
      const lastElement = focusableElements[focusableElements.length - 1];
      const activeElement = document.activeElement;

      if (event.shiftKey && activeElement === firstElement) {
        event.preventDefault();
        lastElement.focus();
      } else if (!event.shiftKey && activeElement === lastElement) {
        event.preventDefault();
        firstElement.focus();
      }
    }

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      unlockBodyScroll();
      window.removeEventListener("keydown", handleKeyDown);
      const previousActiveElement = previousActiveElementRef.current;
      if (previousActiveElement && document.contains(previousActiveElement)) {
        previousActiveElement.focus({ preventScroll: true });
      }
    };
  }, []);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !busy) {
          onCancel();
        }
      }}
    >
      <section
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={bodyId}
        tabIndex={-1}
        className="flex max-h-[88vh] w-full max-w-lg flex-col overflow-hidden rounded-[7px] border border-[var(--line-soft)] bg-white shadow-[0_18px_55px_rgba(15,23,42,0.16)] outline-none"
      >
        <div className="flex shrink-0 items-start justify-between gap-4 border-b border-[var(--line-soft)] bg-white p-4">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)]">
              Confirm Action
            </div>
            <h3 id={titleId} className="mt-2 text-xl font-semibold tracking-tight text-[var(--ink-strong)]">
              {title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="rounded-[6px] border border-[var(--line-soft)] bg-white px-3 py-2 text-xs font-semibold uppercase tracking-[0.12em] text-[var(--ink-soft)] disabled:opacity-50"
          >
            Close
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-auto overscroll-contain p-4">
          <div id={bodyId} className="text-sm leading-6 text-[var(--ink-soft)]">
            {body}
          </div>

          {confirmPhrase ? (
            <>
              <div className="mt-5 border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
                Type <span className="font-semibold">{confirmPhrase}</span> to confirm.
              </div>
              <input
                value={confirmText}
                onChange={(event) => onConfirmTextChange?.(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") event.preventDefault();
                }}
                className="mt-4 w-full border border-[var(--line-strong)] px-3 py-2.5 text-sm outline-none focus:border-[var(--accent-dark)]"
                autoFocus
              />
            </>
          ) : null}

          {confirmDisabledReason ? (
            <div className="mt-5 border border-[var(--line-soft)] bg-[var(--panel-alt)] px-4 py-3 text-sm text-[var(--ink-soft)]">
              {confirmDisabledReason}
            </div>
          ) : null}
        </div>

        <div className="flex shrink-0 flex-col-reverse gap-2 border-t border-[var(--line-soft)] bg-white p-4 shadow-[0_-8px_20px_rgba(15,23,42,0.035)] sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="rounded-[6px] border border-[var(--line-soft)] px-4 py-2.5 text-sm font-medium text-[var(--ink-soft)] hover:bg-[var(--panel-alt)] disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={!canConfirm || busy}
            aria-busy={busy}
            className={`rounded-[6px] px-4 py-2.5 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50 ${confirmButtonClass}`}
          >
            {busy ? busyLabel : confirmLabel}
          </button>
        </div>
      </section>
    </div>
  );
}
