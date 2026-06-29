"use client";

import { ReactNode, useEffect, useId, useRef } from "react";
import { lockBodyScroll } from "@/lib/body-scroll-lock";

type WorkflowModalProps = {
  title: ReactNode;
  eyebrow?: ReactNode;
  subtitle?: ReactNode;
  headerActions?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  onClose: () => void;
  busy?: boolean;
  closeLabel?: string;
  closeOnBackdrop?: boolean;
  maxWidthClassName?: string;
  bodyClassName?: string;
};

function getFocusableElements(root: HTMLElement) {
  return Array.from(
    root.querySelectorAll<HTMLElement>(
      'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'
    )
  ).filter((element) => !element.hasAttribute("disabled") && element.getAttribute("aria-hidden") !== "true");
}

export default function WorkflowModal({
  title,
  eyebrow,
  subtitle,
  headerActions,
  children,
  footer,
  onClose,
  busy = false,
  closeLabel = "Close",
  closeOnBackdrop = true,
  maxWidthClassName = "max-w-5xl",
  bodyClassName = "p-4",
}: WorkflowModalProps) {
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const previousActiveElementRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  const busyRef = useRef(busy);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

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
        onCloseRef.current();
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-3 sm:p-4"
      onMouseDown={(event) => {
        if (closeOnBackdrop && event.target === event.currentTarget && !busy) {
          onClose();
        }
      }}
    >
      <section
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={`flex max-h-[90vh] w-full flex-col overflow-hidden rounded-[5px] border border-[var(--line-soft)] bg-white shadow-[0_22px_70px_rgba(15,23,42,0.18)] outline-none ${maxWidthClassName}`}
      >
        <div className="flex shrink-0 flex-col gap-3 border-b border-[var(--line-soft)] bg-white px-4 py-3 md:flex-row md:items-start md:justify-between">
          <div className="min-w-0">
            {eyebrow ? (
              <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)]">
                {eyebrow}
              </div>
            ) : null}
            <h3 id={titleId} className="mt-1 text-lg font-semibold tracking-tight text-[var(--ink-strong)]">
              {title}
            </h3>
            {subtitle ? <div className="mt-1.5 text-sm text-[var(--ink-muted)]">{subtitle}</div> : null}
          </div>

          <div className="flex shrink-0 flex-wrap gap-2">
            {headerActions}
            <button
              type="button"
              onClick={onClose}
              disabled={busy}
              aria-busy={busy}
              className="rounded-[4px] border border-[var(--line-soft)] bg-white px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.12em] text-[var(--ink-soft)] disabled:opacity-50"
            >
              {closeLabel}
            </button>
          </div>
        </div>

        <div className={`min-h-0 flex-1 overflow-auto overscroll-contain ${bodyClassName}`}>{children}</div>

        {footer ? (
          <div className="shrink-0 border-t border-[var(--line-soft)] bg-white px-4 py-3 shadow-[0_-8px_20px_rgba(15,23,42,0.035)]">
            {footer}
          </div>
        ) : null}
      </section>
    </div>
  );
}
