import Link from "next/link";
import { getDisplayPhone } from "@/lib/contact-fields";
import { cleanDisplayValue } from "@/lib/job-workflow";
import {
  formatCustomerAddress,
  getHandoffCheckBadge,
  getHandoffCheckClass,
  getQuoteLineLabel,
  getQuoteLineQuantityLabel,
  isSalesLeadFloorPlanDocument,
  normalizeJobMaterialType,
  type CustomerOption,
  type ExistingCustomerJob,
  type SalesHandoffCheck,
  type SalesLeadDocument,
  type SalesLeadHandoff,
  type SalesLeadQuoteLine,
} from "@/lib/new-job-page-helpers";
import { formatMoney } from "@/lib/optional-data";

export * from "@/components/new-job-form-sections";

export function MetricPanel({
  label,
  title,
  body,
}: {
  label: string;
  title: string;
  body?: string;
}) {
  return (
    <div className="border border-[var(--line-soft)] bg-white px-3 py-2.5">
      <div className="text-[10px] font-semibold uppercase tracking-[0.13em] text-[var(--ink-muted)]">
        {label}
      </div>
      <div className="mt-1 text-base font-semibold tracking-tight text-[var(--ink-strong)]">
        {title}
      </div>
      {body ? <div className="mt-2 text-sm leading-6 text-[var(--ink-muted)]">{body}</div> : null}
    </div>
  );
}

export function NewJobIntakeHeader({
  derivedStatus,
  customerTitle,
}: {
  derivedStatus: string;
  customerTitle: string;
}) {
  return (
    <section className="panel-shell p-4 lg:p-5">
      <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
            Job Intake
          </div>
          <h2 className="mt-1 text-2xl font-semibold tracking-tight text-[var(--ink-strong)]">
            Create operational job
          </h2>

          <div className="mt-3 flex flex-wrap gap-2">
            <Link href="/customers" className="ops-action-link px-3 py-2 text-sm font-semibold">
              Browse Customers
            </Link>
            <Link href="/customers/new" className="ops-action-link px-3 py-2 text-sm font-semibold">
              Add Customer First
            </Link>
          </div>
        </div>

        <div className="grid gap-2 sm:grid-cols-2 xl:min-w-[460px]">
          <MetricPanel label="Starts In" title={derivedStatus} />
          <MetricPanel label="Customer" title={customerTitle} />
        </div>
      </div>
    </section>
  );
}

export function SelectedCustomerPanel({ customer }: { customer: CustomerOption }) {
  return (
    <section className="panel-section p-4">
      <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
        Creating For Selected Customer
      </div>
      <div className="mt-2 text-lg font-semibold tracking-tight text-[var(--ink-strong)]">
        {cleanDisplayValue(customer.name) || "Customer"}
      </div>
      <div className="mt-1 text-sm text-[var(--ink-soft)]">
        {getDisplayPhone(customer.phone) || "No customer phone"}
      </div>
      <div className="mt-1 text-sm text-[var(--ink-soft)]">
        Customer address: {formatCustomerAddress(customer)}
      </div>
    </section>
  );
}

export function SalesLeadHandoffPanel({
  loadingSalesLead,
  salesLeadHandoff,
  salesLeadQuoteNumber,
  salesLeadInvoiceNumber,
  salesLeadQuoteTotal,
  salesLeadQuoteLines,
  primarySalesQuoteLine,
  salesLeadPacketDocuments,
  salesLeadHandoffChecks,
  readyCount,
  blockedCount,
  warningCount,
}: {
  loadingSalesLead: boolean;
  salesLeadHandoff: SalesLeadHandoff | null;
  salesLeadQuoteNumber: string;
  salesLeadInvoiceNumber: string;
  salesLeadQuoteTotal: number;
  salesLeadQuoteLines: SalesLeadQuoteLine[];
  primarySalesQuoteLine: SalesLeadQuoteLine | null;
  salesLeadPacketDocuments: SalesLeadDocument[];
  salesLeadHandoffChecks: SalesHandoffCheck[];
  readyCount: number;
  blockedCount: number;
  warningCount: number;
}) {
  const salesLeadHref = salesLeadHandoff
    ? `/sales?leadId=${encodeURIComponent(salesLeadHandoff.id)}`
    : "/sales";

  return (
    <section className="panel-section p-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
            Sales Handoff
          </div>
          <h3 className="mt-1 text-lg font-semibold tracking-tight text-[var(--ink-strong)]">
            {loadingSalesLead ? "Loading lead details" : salesLeadHandoff?.lead_name || "Lead details unavailable"}
          </h3>
          {salesLeadHandoff ? (
            <div className="mt-2 text-sm text-[var(--ink-muted)]">
              {salesLeadHandoff.status || "Sales lead"} / {salesLeadHandoff.salesperson_name || "No salesperson"}
            </div>
          ) : null}
        </div>
        <Link href={`${salesLeadHref}&focus=handoff`} className="ops-action-link w-fit px-3 py-2 text-sm font-semibold">
          Open Sales
        </Link>
      </div>

      {salesLeadHandoff ? (
        <div className="mt-4 grid gap-2 md:grid-cols-5">
          <MetricPanel label="Quote" title={salesLeadQuoteNumber || "--"} />
          <MetricPanel label="Invoice" title={salesLeadInvoiceNumber || "--"} />
          <MetricPanel label="Quoted" title={formatMoney(salesLeadQuoteTotal)} />
          <MetricPanel label="Quote Lines" title={String(salesLeadQuoteLines.length)} />
          <MetricPanel
            label="Primary Material"
            title={
              normalizeJobMaterialType(primarySalesQuoteLine?.material_type || salesLeadHandoff.desired_material_type) ||
              "--"
            }
          />
        </div>
      ) : null}

      {salesLeadHandoffChecks.length > 0 ? (
        <div
          className={`mt-4 border p-3 ${
            blockedCount > 0
              ? "border-red-200 bg-red-50 text-red-800"
              : warningCount > 0
                ? "border-slate-200 bg-slate-50 text-slate-800"
                : "border-slate-200 bg-slate-50 text-slate-700"
          }`}
        >
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <div className="text-xs font-semibold uppercase tracking-[0.16em]">Handoff Readiness</div>
              <div className="mt-2 text-xl font-semibold tracking-tight">
                {readyCount} of {salesLeadHandoffChecks.length} checks ready
              </div>
            </div>
            <div className="text-sm">
              {blockedCount > 0
                ? `${blockedCount} required item${blockedCount === 1 ? "" : "s"} missing.`
                : warningCount > 0
                  ? `${warningCount} review item${warningCount === 1 ? "" : "s"} before dispatch.`
                  : "Ready to create the operational job."}
            </div>
          </div>

          <div className="mt-3 grid gap-2 md:grid-cols-5">
            {salesLeadHandoffChecks.map((check) => (
              <div key={check.label} className={`border p-3 ${getHandoffCheckClass(check.tone)}`}>
                <div className="flex items-center justify-between gap-2">
                  <div className="text-[11px] font-semibold uppercase tracking-[0.14em]">{check.label}</div>
                  <span className="text-[10px] font-semibold uppercase tracking-[0.12em]">
                    {getHandoffCheckBadge(check.tone)}
                  </span>
                </div>
                <div className="mt-2 text-sm leading-5">{check.detail}</div>
                {check.actionHref && check.actionLabel ? (
                  <Link
                    href={check.actionHref}
                    className="mt-3 inline-flex border border-current bg-white/75 px-3 py-2 text-xs font-semibold"
                  >
                    {check.actionLabel}
                  </Link>
                ) : null}
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {salesLeadPacketDocuments.length > 0 ? (
        <div className="mt-4 border border-[var(--line-soft)] bg-[var(--panel-alt)] p-3">
          <div className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
            Packet Documents To Copy
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {salesLeadPacketDocuments.map((document) => (
              <span
                key={document.id}
                className="border border-[var(--line-soft)] bg-white px-3 py-2 text-xs font-semibold text-[var(--ink-soft)]"
              >
                {document.file_name}
                {isSalesLeadFloorPlanDocument(document) ? " / Floor Plan" : ""}
              </span>
            ))}
          </div>
        </div>
      ) : null}

      {salesLeadQuoteLines.length > 0 ? (
        <div className="mt-4 overflow-hidden border border-[var(--line-soft)]">
          <div className="grid grid-cols-[1.4fr_0.7fr_0.7fr] bg-[var(--panel-alt)] px-3 py-2 text-xs font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
            <span>Line</span>
            <span>Qty</span>
            <span>Sell</span>
          </div>
          {salesLeadQuoteLines.slice(0, 4).map((line) => (
            <div
              key={line.id}
              className="grid grid-cols-[1.4fr_0.7fr_0.7fr] border-t border-[var(--line-soft)] px-3 py-2 text-sm text-[var(--ink-soft)]"
            >
              <span className="font-medium text-[var(--ink-strong)]">{getQuoteLineLabel(line)}</span>
              <span>{getQuoteLineQuantityLabel(line)}</span>
              <span>{formatMoney(line.sell_price)}</span>
            </div>
          ))}
        </div>
      ) : null}
    </section>
  );
}

export function ExistingSalesLeadJobPanel({ jobId }: { jobId: string }) {
  return (
    <section className="panel-section border-red-200 bg-red-50 p-4 text-red-800">
      <div className="text-xs font-semibold uppercase tracking-[0.16em]">Existing job linked</div>
      <div className="mt-2 text-lg font-semibold text-red-900">
        This sales lead already has an operational job.
      </div>
      <div className="mt-2 text-sm">Open the linked job instead of creating another one from this handoff.</div>
      <Link
        href={`/jobs/${jobId}`}
        className="mt-4 inline-flex border border-red-300 bg-white px-4 py-2 text-sm font-semibold text-red-800 hover:border-red-500"
      >
        Open Linked Job
      </Link>
    </section>
  );
}

export function ExistingCustomerJobsPanel({
  jobs,
  reviewed,
  onReviewedChange,
}: {
  jobs: ExistingCustomerJob[];
  reviewed: boolean;
  onReviewedChange: (reviewed: boolean) => void;
}) {
  if (jobs.length === 0) return null;

  return (
    <section className="panel-section border-slate-200 bg-slate-50 p-4 text-slate-900">
      <div className="text-xs font-semibold uppercase tracking-[0.16em]">Existing customer work</div>
      <div className="mt-2 text-lg font-semibold">
        This customer already has {jobs.length} open job{jobs.length === 1 ? "" : "s"}.
      </div>
      <div className="mt-2 text-sm text-slate-800">
        Open the existing job first if this is the same work. Create a new job only for a separate scope.
      </div>
      <div className="mt-4 grid gap-2">
        {jobs.slice(0, 4).map((job) => (
          <div
            key={job.id}
            className="flex flex-col gap-2 border border-slate-200 bg-white/75 p-3 sm:flex-row sm:items-center sm:justify-between"
          >
            <div>
              <div className="font-semibold text-[var(--ink-strong)]">Job #{job.job_number ?? "--"}</div>
              <div className="mt-1 text-xs text-slate-800">
                {[job.status, job.install_date ? `Install ${job.install_date}` : ""].filter(Boolean).join(" / ") ||
                  "Open job"}
              </div>
            </div>
            <Link
              href={`/jobs/${job.id}`}
              className="w-fit border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:border-slate-500"
            >
              Open Job
            </Link>
          </div>
        ))}
      </div>
      <label className="mt-4 flex items-start gap-3 border border-slate-300 bg-white/75 p-3 text-sm">
        <input
          type="checkbox"
          checked={reviewed}
          onChange={(event) => onReviewedChange(event.target.checked)}
          className="mt-1"
        />
        <span>I checked the existing open job and this should be a separate job.</span>
      </label>
    </section>
  );
}
