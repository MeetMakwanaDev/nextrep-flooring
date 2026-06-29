"use client";

import { KeyboardEvent, MouseEvent, ReactNode } from "react";
import { useRouter } from "next/navigation";

type ActionablePanelProps = {
  as?: "article" | "div" | "section";
  actionHref?: string;
  ariaLabel?: string;
  children: ReactNode;
  className?: string;
  disabled?: boolean;
  id?: string;
  onAction?: () => void;
};

function isNestedInteractiveTarget(target: EventTarget | null, currentTarget: HTMLElement) {
  if (!(target instanceof HTMLElement)) return false;
  const interactive = target.closest(
    'a, button, input, select, textarea, summary, [role="button"], [role="link"], [data-ignore-panel-action="true"]'
  );

  return Boolean(interactive && interactive !== currentTarget);
}

export default function ActionablePanel({
  as = "div",
  actionHref,
  ariaLabel,
  children,
  className = "",
  disabled = false,
  id,
  onAction,
}: ActionablePanelProps) {
  const router = useRouter();
  const actionable = !disabled && Boolean(actionHref || onAction);
  const Component = as;

  function activate() {
    if (!actionable) return;
    if (onAction) {
      onAction();
      return;
    }
    if (actionHref) {
      router.push(actionHref);
    }
  }

  function handleClick(event: MouseEvent<HTMLElement>) {
    if (isNestedInteractiveTarget(event.target, event.currentTarget)) return;
    activate();
  }

  function handleKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (event.key !== "Enter" && event.key !== " ") return;
    if (isNestedInteractiveTarget(event.target, event.currentTarget)) return;
    event.preventDefault();
    activate();
  }

  return (
    <Component
      id={id}
      aria-label={ariaLabel}
      className={`${className} ${
        actionable
          ? "cursor-pointer transition hover:border-[var(--line-strong)] hover:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-400"
          : ""
      }`}
      onClick={actionable ? handleClick : undefined}
      onKeyDown={actionable ? handleKeyDown : undefined}
      role={actionable ? "button" : undefined}
      tabIndex={actionable ? 0 : undefined}
    >
      {children}
    </Component>
  );
}
