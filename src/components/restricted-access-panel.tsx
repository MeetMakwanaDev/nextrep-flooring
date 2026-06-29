import Link from "next/link";
import { getPortalRoleLabel, type PortalRole } from "@/lib/portal-role";

type RestrictedAccessPanelProps = {
  role: PortalRole;
  title: string;
  detail: string;
  actionHref?: string;
  actionLabel?: string;
};

export default function RestrictedAccessPanel({
  role,
  title,
  detail,
  actionHref,
  actionLabel,
}: RestrictedAccessPanelProps) {
  return (
    <section className="panel-section p-4">
      <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)]">
        Restricted Access
      </div>
      <h3 className="mt-1.5 text-xl font-semibold tracking-tight text-[var(--ink-strong)]">
        {title}
      </h3>
      <p className="mt-3 max-w-2xl text-sm leading-7 text-[var(--ink-soft)]">
        Your current role is{" "}
        <span className="font-medium text-[var(--ink-strong)]">
          {getPortalRoleLabel(role)}
        </span>
        . {detail}
      </p>
      {actionHref && actionLabel ? (
        <Link
          href={actionHref}
          className="mt-5 inline-flex border border-[var(--line-soft)] bg-white px-4 py-3 text-sm font-medium text-[var(--ink-strong)]"
        >
          {actionLabel}
        </Link>
      ) : null}
    </section>
  );
}
