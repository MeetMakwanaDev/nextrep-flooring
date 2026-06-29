import type { QuoteWorkspaceTab } from "@/lib/sales-page-helpers";

export type QuoteStatusTimelineStep = {
  label: string;
  detail: string;
  complete: boolean;
};

export type QuoteReadinessItem = {
  label: string;
  ready: boolean;
  targetTab: QuoteWorkspaceTab;
};

export type QuoteHandoffPreviewItem = {
  label: string;
  ready: boolean;
};

export type QuoteWorkspaceNextAction = {
  detail: string;
  disabled: boolean;
  label: string;
  onAction: () => void;
};

function getQuoteWorkspaceTabLabel(tab: QuoteWorkspaceTab) {
  switch (tab) {
    case "customer":
      return "Customer";
    case "scope":
      return "Work Scope";
    case "materials":
      return "Materials";
    case "labor":
    case "pricing":
      return "Pricing";
    case "notes":
    case "overview":
      return "Overview";
    case "documents":
      return "Documents";
    case "approval":
      return "Approval";
    case "handoff":
      return "Handoff";
    case "history":
      return "History";
    default:
      return "Overview";
  }
}

export function QuoteReadinessPanel({
  items,
  onSelectTab,
}: {
  items: QuoteReadinessItem[];
  onSelectTab: (tab: QuoteWorkspaceTab) => void;
}) {
  return (
    <section className="border border-[var(--line-soft)] bg-white p-3">
      <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
        Quote Readiness
      </div>
      <div className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-1 2xl:grid-cols-2">
        {items.map((item) => (
          <button
            key={item.label}
            type="button"
            onClick={() => onSelectTab(item.targetTab)}
            aria-label={`${item.ready ? "Ready" : "Needs work"}: ${item.label}. Open Quote ${getQuoteWorkspaceTabLabel(item.targetTab)} tab`}
            className="flex min-w-0 items-center gap-2 text-left text-sm"
          >
            <span
              aria-hidden="true"
              className={`grid h-4 w-4 shrink-0 place-items-center rounded-full border text-[10px] font-bold ${
                item.ready
                  ? "border-emerald-500 bg-emerald-500 text-white"
                  : "border-slate-300 bg-white text-transparent"
              }`}
            >
              OK
            </span>
            <span className={item.ready ? "text-[var(--ink-strong)]" : "text-[var(--ink-muted)]"}>
              {item.label}
            </span>
          </button>
        ))}
      </div>
    </section>
  );
}

export function QuoteHandoffPreviewPanel({ items }: { items: QuoteHandoffPreviewItem[] }) {
  return (
    <section className="border border-[var(--line-soft)] bg-white p-3">
      <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
        Handoff Preview
      </div>
      <div className="mt-3 space-y-2">
        {items.map((item) => (
          <div key={item.label} className="flex items-center justify-between gap-3 text-sm">
            <span className="text-[var(--ink-strong)]">{item.label}</span>
            <span
              className={`border px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.1em] ${
                item.ready
                  ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                  : "border-slate-200 bg-slate-50 text-slate-600"
              }`}
            >
              {item.ready ? "Ready" : "Pending"}
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}

export function QuoteNextActionPanel({
  detail,
  label,
  disabled,
  onAction,
}: QuoteWorkspaceNextAction) {
  return (
    <section className="border border-[var(--line-soft)] bg-white p-3">
      <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
        Next Actions
      </div>
      <div className="mt-2 text-sm text-[var(--ink-muted)]">{detail}</div>
      <button
        type="button"
        onClick={onAction}
        disabled={disabled}
        className="mt-3 w-full border border-[var(--accent-dark)] bg-[var(--accent-dark)] px-3 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
      >
        {label}
      </button>
    </section>
  );
}

export function QuoteWorkspaceSidebar({
  handoffItems,
  nextAction,
  notesPreview,
  onOpenNotes,
  onSelectReadinessTab,
  readinessItems,
  statusDetail,
  statusSteps,
}: {
  handoffItems: QuoteHandoffPreviewItem[];
  nextAction: QuoteWorkspaceNextAction;
  notesPreview: string;
  onOpenNotes: () => void;
  onSelectReadinessTab: (tab: QuoteWorkspaceTab) => void;
  readinessItems: QuoteReadinessItem[];
  statusDetail: string;
  statusSteps: QuoteStatusTimelineStep[];
}) {
  const activeStatusIndex = statusSteps.findIndex((step) => !step.complete);
  const currentStatusIndex = activeStatusIndex === -1 ? Math.max(statusSteps.length - 1, 0) : activeStatusIndex;
  const currentStatus = statusSteps[currentStatusIndex];
  const completedStatusCount = statusSteps.filter((step) => step.complete).length;
  const statusTitle = statusSteps.map((step) => `${step.label}: ${step.detail}`).join(" | ");

  return (
    <aside className="grid gap-3 lg:grid-cols-2 2xl:grid-cols-3">
      <QuoteReadinessPanel items={readinessItems} onSelectTab={onSelectReadinessTab} />
      <section className="border border-[var(--line-soft)] bg-white p-3 lg:row-span-2">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
              Quote Stage
            </div>
            <div className="mt-1 text-sm font-semibold text-[var(--ink-strong)]">
              {currentStatus?.label ?? "Draft"}
            </div>
          </div>
          <span className="shrink-0 border border-[var(--line-soft)] bg-[var(--panel-alt)] px-2 py-1 text-[10px] font-semibold text-[var(--ink-muted)]">
            Stage {Math.min(completedStatusCount + 1, statusSteps.length)} of {statusSteps.length}
          </span>
        </div>
        <div className="mt-2 text-sm leading-5 text-[var(--ink-soft)]">{statusDetail}</div>
        <div
          className="mt-3 space-y-1.5"
          title={statusTitle}
          aria-label={`Quote status: ${statusTitle}`}
        >
          {statusSteps.map((step, index) => (
            <div
              key={step.label}
              title={`${step.label}: ${step.detail}`}
              className={`grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 border px-2 py-1.5 text-[11px] leading-4 ${
                step.complete
                  ? "border-emerald-200 bg-emerald-50"
                  : index === currentStatusIndex
                    ? "border-blue-200 bg-blue-50"
                    : "border-slate-200 bg-white"
              }`}
            >
              <span className="flex min-w-0 items-center gap-1.5 font-semibold text-[var(--ink-strong)]">
                <span
                  className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                    step.complete ? "bg-emerald-500" : index === currentStatusIndex ? "bg-blue-500" : "bg-slate-300"
                  }`}
                />
                <span className="min-w-0 truncate">{step.label}</span>
              </span>
              <span className="max-w-[9rem] text-right text-[10px] text-[var(--ink-muted)]">{step.detail}</span>
            </div>
          ))}
        </div>
      </section>
      <section className="border border-[var(--line-soft)] bg-white p-3">
        <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
          Notes
        </div>
        <div className="mt-3 border border-[var(--line-soft)] bg-white px-3 py-2 text-sm text-[var(--ink-muted)]">
          {notesPreview || "No quote notes saved."}
        </div>
        <button
          type="button"
          onClick={onOpenNotes}
          className="mt-3 ops-action-link px-3 py-2 text-xs font-semibold"
        >
          Edit Notes
        </button>
      </section>
      <QuoteHandoffPreviewPanel items={handoffItems} />
      <QuoteNextActionPanel {...nextAction} />
    </aside>
  );
}
