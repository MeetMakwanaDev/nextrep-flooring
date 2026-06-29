import Link from "next/link";
import type { ReactNode } from "react";

type InlineRepairLinkProps = {
  href: string;
  children: ReactNode;
  ariaLabel?: string;
  className?: string;
  onClick?: () => void;
};

export default function InlineRepairLink({
  href,
  children,
  ariaLabel,
  className = "",
  onClick,
}: InlineRepairLinkProps) {
  return (
    <Link
      href={href}
      aria-label={ariaLabel}
      onClick={onClick}
      className={`inline-flex w-fit border border-slate-300 bg-white px-2 py-1 text-xs font-semibold text-[var(--ink-soft)] hover:border-slate-500 hover:text-[var(--ink-strong)] ${className}`}
    >
      {children}
    </Link>
  );
}
