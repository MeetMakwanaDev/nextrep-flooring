import SearchSuggestionInput, { type SearchSuggestion } from "@/components/search-suggestion-input";
import TableMessageRow from "@/components/table-message-row";
import { getDisplayPhone } from "@/lib/contact-fields";
import { formatMoney } from "@/lib/optional-data";
import {
  SALES_PIPELINE_FILTER_OPTIONS,
  cleanDisplayValue,
  getPipelineSignalActionLabel,
  getQuoteExpirationStatusLabel,
  type PipelineSignal,
  type PipelineSignalTone,
  type SalesBoardColumn,
  type SalesLeadPipelineHealth,
  type SalesPipelineFilter,
} from "@/lib/sales-page-helpers";
import type { SalesLead } from "@/lib/sales-workspace";

export function SalesPipelinePanel({
  loading,
  selectedPipelineFilterLabel,
  filteredLeads,
  search,
  statusFilter,
  salesSearchSuggestions,
  salesBoardColumns,
  leadPipelineHealth,
  onSearchChange,
  onStatusFilterChange,
  onSelectLead,
  onSignalAction,
}: {
  loading: boolean;
  selectedPipelineFilterLabel: string;
  filteredLeads: SalesLead[];
  search: string;
  statusFilter: SalesPipelineFilter;
  salesSearchSuggestions: SearchSuggestion[];
  salesBoardColumns: SalesBoardColumn[];
  leadPipelineHealth: Map<string, SalesLeadPipelineHealth>;
  onSearchChange: (value: string) => void;
  onStatusFilterChange: (value: SalesPipelineFilter) => void;
  onSelectLead: (leadId: string) => void;
  onSignalAction: (leadId: string, signal: PipelineSignal) => void;
}) {
  return (
    <section id="sales-pipeline" className="panel-section scroll-mt-28 overflow-hidden">
      <div className="border-b border-[var(--line-soft)] px-4 py-3">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)]">
              Open Lead Pipeline
            </div>
            <div className="mt-1 flex flex-wrap items-baseline gap-2">
              <h3 className="text-base font-semibold tracking-tight text-[var(--ink-strong)]">
                {selectedPipelineFilterLabel}
              </h3>
              <span className="text-xs text-[var(--ink-muted)]">{filteredLeads.length} shown</span>
            </div>
          </div>
          <div className="grid gap-2 sm:grid-cols-[minmax(15rem,1fr)_8.5rem] lg:w-[26rem]">
            <SearchSuggestionInput
              id="sales-pipeline-search"
              value={search}
              onChange={onSearchChange}
              suggestions={salesSearchSuggestions}
              placeholder={statusFilter === "open" ? "Search open leads" : "Search sales pipeline"}
              inputClassName="w-full rounded-[6px] border border-[var(--line-soft)] bg-white px-3 py-2 text-sm outline-none focus:border-[var(--line-strong)]"
            />
            <select
              value={statusFilter}
              onChange={(event) => onStatusFilterChange(event.target.value as SalesPipelineFilter)}
              className="w-full rounded-[6px] border border-[var(--line-soft)] bg-white px-3 py-2 text-sm outline-none focus:border-[var(--line-strong)]"
            >
              {SALES_PIPELINE_FILTER_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      <div className="border-b border-[var(--line-soft)] bg-[var(--panel-alt)] px-3 py-2">
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
          {salesBoardColumns.map((column) => (
            <div key={column.label} className="border border-[var(--line-soft)] bg-white px-3 py-2">
              <div className="truncate text-xs font-semibold text-[var(--ink-strong)]">{column.label}</div>
              <div className="mt-1 text-[11px] text-[var(--ink-muted)]">
                {column.leads.length} lead{column.leads.length === 1 ? "" : "s"}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="overflow-x-auto bg-white">
        <table className="ops-table min-w-[980px]">
          <thead>
            <tr>
              <th>Stage</th>
              <th>Lead</th>
              <th>Contact / Location</th>
              <th>Next</th>
              <th className="text-right">Quote</th>
              <th>Needs</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <TableMessageRow colSpan={6} label="Loading leads..." />
            ) : filteredLeads.length === 0 ? (
              <TableMessageRow colSpan={6} label="No leads match this queue." />
            ) : (
              filteredLeads.map((lead) => {
                const health = leadPipelineHealth.get(lead.id);
                const quoteTotal = health?.quoteTotal || lead.sold_amount || lead.quoted_amount || 0;
                const contact = getDisplayPhone(lead.phone) || cleanDisplayValue(lead.email) || "No contact";
                const location =
                  [lead.city, lead.state].filter(Boolean).join(", ") ||
                  cleanDisplayValue(lead.address_line1) ||
                  cleanDisplayValue(lead.desired_material_type) ||
                  "No location";
                const nextVisit =
                  health?.nextAppointmentLabel && health.nextAppointmentLabel !== "--"
                    ? health.nextAppointmentLabel
                    : "No visit set";
                const quoteExpiration =
                  health &&
                  (lead.status === "Quote Given" || lead.status === "Lost") &&
                  health.quoteExpirationState !== "none"
                    ? getQuoteExpirationStatusLabel({ health, leadStatus: lead.status })
                    : "";

                return (
                  <tr
                    key={lead.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => onSelectLead(lead.id)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        onSelectLead(lead.id);
                      }
                    }}
                    className="cursor-pointer transition hover:bg-[var(--panel-alt)] focus:bg-[var(--panel-alt)] focus:outline-none"
                  >
                    <td>
                      <span className="inline-flex border border-[var(--line-soft)] bg-white px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-[var(--ink-muted)]">
                        {lead.status}
                      </span>
                    </td>
                    <td>
                      <div className="font-semibold text-[var(--ink-strong)]">{lead.lead_name}</div>
                      <div className="mt-1 text-xs text-[var(--ink-muted)]">
                        {lead.salesperson_name || lead.salesperson_email || "Unassigned"}
                      </div>
                    </td>
                    <td>
                      <div className="font-medium text-[var(--ink-soft)]">{contact}</div>
                      <div className="mt-1 text-xs text-[var(--ink-muted)]">{location}</div>
                    </td>
                    <td>
                      <div className="font-medium text-[var(--ink-soft)]">{nextVisit}</div>
                      <div className="mt-1 text-xs text-[var(--ink-muted)]">
                        {quoteExpiration || cleanDisplayValue(lead.desired_material_type) || "Material open"}
                      </div>
                    </td>
                    <td className="text-right">
                      <div className="font-semibold text-[var(--ink-strong)]">{formatMoney(quoteTotal)}</div>
                      <div className="mt-1 text-xs text-[var(--ink-muted)]">
                        {health?.quoteLineCount
                          ? `${health.quoteLineCount} line${health.quoteLineCount === 1 ? "" : "s"}`
                          : "No lines"}
                      </div>
                    </td>
                    <td>
                      <PipelineSignalBadges
                        health={health}
                        labelContext={lead.lead_name}
                        showInfo={false}
                        onSignalAction={(signal) => onSignalAction(lead.id, signal)}
                      />
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function getPipelineSignalClass(tone: PipelineSignalTone) {
  switch (tone) {
    case "ready":
      return "border-transparent bg-transparent px-0 text-[var(--ink-muted)]";
    case "warning":
      return "border-amber-200 bg-amber-50 px-2 text-amber-800";
    case "review":
      return "border-slate-200 bg-white px-2 text-[var(--ink-soft)]";
    case "info":
    default:
      return "border-sky-100 bg-sky-50 px-2 text-sky-800";
  }
}

function getPipelineSignalDisplayLabel(signal: PipelineSignal) {
  if (signal.label === "Packet Docs") return "Packet docs";
  if (signal.label === "No Job") return "Job needed";
  if (signal.label === "Follow-Up") return "Follow-up";
  if (signal.label === "Lost Quote") return "Lost";
  if (signal.label === "Clear") return "No needs";
  return signal.label;
}

export function PipelineSignalBadges({
  health,
  labelContext,
  onSignalAction,
  showInfo = true,
}: {
  health: SalesLeadPipelineHealth | undefined;
  labelContext?: string;
  onSignalAction?: (signal: PipelineSignal) => void;
  showInfo?: boolean;
}) {
  if (!health) {
    return <span className="text-xs text-[var(--ink-muted)]">--</span>;
  }

  const visibleSignals = showInfo ? health.signals : health.signals.filter((signal) => signal.tone !== "info");

  return (
    <div className="flex flex-wrap gap-1.5">
      {visibleSignals.length === 0 ? (
        <span className="inline-flex h-6 items-center text-[11px] font-medium text-[var(--ink-muted)]">
          No urgent needs
        </span>
      ) : (
        visibleSignals.map((signal) => {
          const actionLabel = getPipelineSignalActionLabel(signal);
          const contextualActionLabel = actionLabel && labelContext ? `${actionLabel} for ${labelContext}` : actionLabel;
          const displayLabel = getPipelineSignalDisplayLabel(signal);
          const className = `inline-flex h-6 items-center whitespace-nowrap border text-[11px] font-medium ${getPipelineSignalClass(signal.tone)}`;

          if (!contextualActionLabel || !onSignalAction) {
            return (
              <span key={`${signal.label}-${signal.tone}`} className={className}>
                {displayLabel}
              </span>
            );
          }

          return (
            <button
              key={`${signal.label}-${signal.tone}`}
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                onSignalAction(signal);
              }}
              aria-label={contextualActionLabel}
              title={contextualActionLabel}
              className={`${className} transition hover:border-[var(--line-strong)] hover:bg-white`}
            >
              {displayLabel}
            </button>
          );
        })
      )}
    </div>
  );
}
