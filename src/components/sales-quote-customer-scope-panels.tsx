import { QuoteLinesMiniTable } from "@/components/sales-quote-lines-panel";
import type { SalesQuoteLine } from "@/lib/sales-workspace";

export function QuoteCustomerTabPanel({
  addressLabel,
  customerLinkLabel,
  emailLabel,
  jobLinkLabel,
  leadName,
  onEditCustomer,
  phoneLabel,
  salespersonLabel,
}: {
  addressLabel: string;
  customerLinkLabel: string;
  emailLabel: string;
  jobLinkLabel: string;
  leadName: string;
  onEditCustomer: () => void;
  phoneLabel: string;
  salespersonLabel: string;
}) {
  const contactRows = [
    { label: "Phone", value: phoneLabel },
    { label: "Email", value: emailLabel },
    { label: "Sales", value: salespersonLabel },
  ];
  const linkRows = [
    { label: "Customer", value: customerLinkLabel },
    { label: "Job", value: jobLinkLabel },
  ];

  return (
    <section className="border border-[var(--line-soft)] bg-white">
      <div className="flex flex-col gap-3 border-b border-[var(--line-soft)] px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
            Customer / Lead
          </div>
          <div className="mt-1 truncate text-lg font-semibold text-[var(--ink-strong)]">{leadName}</div>
        </div>
        <button
          type="button"
          onClick={onEditCustomer}
          className="w-fit border border-[var(--line-soft)] bg-white px-3 py-2 text-xs font-semibold text-[var(--ink-soft)]"
        >
          Edit Customer Info
        </button>
      </div>
      <div className="grid gap-px bg-[var(--line-soft)] md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)_240px]">
        <div className="bg-white p-4">
          <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
            Contact
          </div>
          <div className="mt-3 grid gap-2 text-sm">
            {contactRows.map((row) => (
              <div key={row.label} className="grid grid-cols-[76px_minmax(0,1fr)] gap-3">
                <span className="text-[var(--ink-muted)]">{row.label}</span>
                <span className="min-w-0 truncate font-medium text-[var(--ink-strong)]">{row.value}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="bg-white p-4">
          <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
            Job Address
          </div>
          <div className="mt-3 text-sm font-semibold leading-6 text-[var(--ink-strong)]">{addressLabel}</div>
        </div>
        <div className="bg-white p-4">
          <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
            Linked Records
          </div>
          <div className="mt-3 grid gap-2 text-sm">
            {linkRows.map((row) => (
              <div key={row.label} className="flex justify-between gap-3">
                <span className="text-[var(--ink-muted)]">{row.label}</span>
                <span className="font-semibold text-[var(--ink-strong)]">{row.value}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

export function QuoteScopeTabPanel({
  emptyLabel,
  lineCount,
  lines,
  materialOnlyLineCount = 0,
  materialOnlyWorkGroupCount = 0,
  onAddQuoteLine,
  onEditLine,
  onOpenMaterials,
  onRemoveLine,
  workGroupCount,
}: {
  emptyLabel: string;
  lineCount: number;
  lines: SalesQuoteLine[];
  materialOnlyLineCount?: number;
  materialOnlyWorkGroupCount?: number;
  onAddQuoteLine: () => void;
  onEditLine: (line: SalesQuoteLine) => void;
  onOpenMaterials: () => void;
  onRemoveLine?: (line: SalesQuoteLine) => void;
  workGroupCount: number;
}) {
  return (
    <section className="border border-[var(--line-soft)] bg-white">
      <div className="flex flex-col gap-2 border-b border-[var(--line-soft)] px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
            Work Scope
          </div>
          <div className="mt-1 text-sm text-[var(--ink-muted)]">
            {lineCount} labor line{lineCount === 1 ? "" : "s"} across {workGroupCount} work group
            {workGroupCount === 1 ? "" : "s"}.
          </div>
        </div>
        <button type="button" onClick={onAddQuoteLine} className="ops-primary-action px-3 py-2 text-xs font-semibold">
          Add Labor Lines
        </button>
      </div>
      {materialOnlyLineCount > 0 ? (
        <div className="border-b border-amber-200 bg-amber-50 px-4 py-3">
          <div className="text-sm font-semibold text-amber-950">
            {materialOnlyLineCount} material line{materialOnlyLineCount === 1 ? "" : "s"} need a work-order decision.
          </div>
          <div className="mt-1 max-w-3xl text-xs leading-5 text-amber-900">
            Attach material to labor/install scope before job creation, or handle it as an explicit material-only sale before approval.
            {materialOnlyWorkGroupCount > 0
              ? ` ${materialOnlyWorkGroupCount} material-only work group${materialOnlyWorkGroupCount === 1 ? "" : "s"} remain blocked from handoff.`
              : ""}
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={onAddQuoteLine} className="ops-action-link bg-white px-3 py-2 text-xs font-semibold">
              Add Labor Lines
            </button>
            <button type="button" onClick={onOpenMaterials} className="ops-action-link bg-white px-3 py-2 text-xs font-semibold">
              Open Materials
            </button>
          </div>
        </div>
      ) : null}
      <QuoteLinesMiniTable lines={lines} emptyLabel={emptyLabel} onEditLine={onEditLine} onRemoveLine={onRemoveLine} />
    </section>
  );
}

export function QuoteMaterialsTabPanel({
  emptyLabel,
  lines,
  onAddMaterial,
  onEditLine,
  onRemoveLine,
  summary,
}: {
  emptyLabel: string;
  lines: SalesQuoteLine[];
  onAddMaterial: () => void;
  onEditLine: (line: SalesQuoteLine) => void;
  onRemoveLine?: (line: SalesQuoteLine) => void;
  summary: string;
}) {
  return (
    <section className="border border-[var(--line-soft)] bg-white">
      <div className="flex flex-col gap-2 border-b border-[var(--line-soft)] px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
            Materials
          </div>
          <div className="mt-1 text-sm text-[var(--ink-muted)]">{summary}</div>
        </div>
        <button type="button" onClick={onAddMaterial} className="ops-primary-action px-3 py-2 text-xs font-semibold">
          Attach Material
        </button>
      </div>
      <QuoteLinesMiniTable lines={lines} emptyLabel={emptyLabel} onEditLine={onEditLine} onRemoveLine={onRemoveLine} />
    </section>
  );
}
