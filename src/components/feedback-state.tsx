import type { ReactNode } from "react";

export type FeedbackTone = "neutral" | "warning" | "danger" | "success";

const toneClasses: Record<FeedbackTone, string> = {
  neutral: "border-[var(--line-soft)] bg-[var(--panel-alt)] text-[var(--ink-soft)]",
  warning: "border-[#cbd5e1] bg-[var(--warning-soft)] text-[#334155]",
  danger: "border-[#e5bbb5] bg-[var(--danger-soft)] text-[#8d3d34]",
  success: "border-[#cbd5e1] bg-[var(--success-soft)] text-[#334155]",
};

type FeedbackMessageProps = {
  children: ReactNode;
  tone?: FeedbackTone;
  className?: string;
};

export function FeedbackMessage({
  children,
  tone = "neutral",
  className = "",
}: FeedbackMessageProps) {
  return (
    <div
      role={tone === "danger" ? "alert" : "status"}
      className={`rounded-[7px] border px-4 py-3 text-sm ${toneClasses[tone]} ${className}`}
    >
      {children}
    </div>
  );
}

type EmptyPanelProps = {
  label: string;
  detail?: string;
  className?: string;
};

export function EmptyPanel({ label, detail, className = "" }: EmptyPanelProps) {
  return (
    <div
      className={`rounded-[7px] border border-dashed border-[var(--line-strong)] bg-[var(--panel-alt)] p-3 text-sm text-[var(--ink-muted)] ${className}`}
    >
      <div className="font-medium text-[var(--ink-soft)]">{label}</div>
      {detail ? <div className="mt-1.5 leading-6">{detail}</div> : null}
    </div>
  );
}

type LoadingPanelProps = {
  label: string;
  className?: string;
};

export function LoadingPanel({ label, className = "" }: LoadingPanelProps) {
  return <EmptyPanel label={label} className={className} />;
}
