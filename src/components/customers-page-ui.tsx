import Link from "next/link";
import { EmptyPanel, FeedbackMessage, LoadingPanel } from "@/components/feedback-state";
import SearchSuggestionInput from "@/components/search-suggestion-input";
import { getDisplayPhone } from "@/lib/contact-fields";
import { formatCurrency } from "@/lib/customer-financials";
import {
  formatShortDateLabel,
  getCustomerAddressBlock,
  getCustomerAvatarClass,
  getCustomerDisplayName,
  getCustomerInitials,
  getCustomerLocation,
  getJobDisplayNumber,
  getJobMaterialLabel,
  getJobQuantityLabel,
  getSimpleJobStatusClass,
  type CustomerDirectoryFilter,
  type CustomerJobRow,
  type CustomerSearchSuggestion,
  type CustomerSearchRow,
} from "@/lib/customers-page-helpers";
import { cleanDisplayValue, getVisibleWorkspaceNote } from "@/lib/job-workflow";

export function CustomerDirectoryWorkspace({
  canWork,
  message,
  loading,
  directoryFilter,
  onDirectoryFilterChange,
  search,
  onSearchChange,
  searchSuggestions,
  onSelectSuggestion,
  hasCustomerSearch,
  visibleCustomers,
  filteredCustomerCount,
  selectedCustomer,
  selectedCustomerJobs,
  onSelectCustomer,
}: {
  canWork: boolean;
  message: string;
  loading: boolean;
  directoryFilter: CustomerDirectoryFilter;
  onDirectoryFilterChange: (filter: CustomerDirectoryFilter) => void;
  search: string;
  onSearchChange: (value: string) => void;
  searchSuggestions: CustomerSearchSuggestion[];
  onSelectSuggestion: (suggestion: CustomerSearchSuggestion) => void;
  hasCustomerSearch: boolean;
  visibleCustomers: CustomerSearchRow[];
  filteredCustomerCount: number;
  selectedCustomer: CustomerSearchRow | null;
  selectedCustomerJobs: CustomerJobRow[];
  onSelectCustomer: (customerId: string) => void;
}) {
  return (
    <section className="flex flex-col gap-3">
      <div className="flex justify-end">
        {canWork ? (
          <Link
            href="/customers/new"
            className="inline-flex h-9 items-center rounded-[4px] bg-blue-600 px-4 text-sm font-semibold text-white shadow-[0_8px_18px_rgba(37,99,235,0.16)] transition hover:bg-blue-700"
          >
            + New Customer
          </Link>
        ) : null}
      </div>

      {message ? <FeedbackMessage>{message}</FeedbackMessage> : null}

      <div className="grid gap-4 xl:grid-cols-[400px_minmax(0,1fr)] xl:items-start">
        <section className="overflow-hidden rounded-[6px] border border-[var(--line-soft)] bg-white shadow-[0_10px_30px_rgba(15,23,42,0.05)]">
          <div className="grid gap-2 border-b border-[var(--line-soft)] bg-white p-3 sm:grid-cols-[150px_minmax(0,1fr)]">
            <select
              value={directoryFilter}
              onChange={(event) => onDirectoryFilterChange(event.target.value as CustomerDirectoryFilter)}
              className="h-10 rounded-[4px] border border-[var(--line-soft)] bg-white px-3 text-sm text-[var(--ink-soft)] outline-none focus:border-[var(--line-strong)]"
              aria-label="Customer filter"
            >
              <option value="all">All Customers</option>
              <option value="active">Active Work</option>
              <option value="balance">Open Balance</option>
              <option value="contact">Contact Review</option>
            </select>
            <SearchSuggestionInput
              id="customer-search"
              placeholder="Search customers..."
              value={search}
              onChange={onSearchChange}
              suggestions={searchSuggestions}
              onSelectSuggestion={(suggestion) => onSelectSuggestion(suggestion as CustomerSearchSuggestion)}
              inputClassName="h-10 w-full rounded-[4px] border border-[var(--line-soft)] bg-white px-3 text-sm text-[var(--ink-strong)] outline-none placeholder:text-[var(--ink-muted)] focus:border-[var(--line-strong)]"
            />
          </div>
          <div className="flex items-center justify-between border-b border-[var(--line-soft)] px-4 py-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--ink-muted)]">
            <span>Customer</span>
            <span>Last Activity</span>
          </div>

          {loading ? (
            <LoadingPanel label="Loading customers..." />
          ) : visibleCustomers.length === 0 ? (
            <EmptyPanel label={hasCustomerSearch ? "No customers match that search." : "No customers are available yet."} />
          ) : (
            <div className="max-h-[calc(100vh-15rem)] overflow-auto">
              {visibleCustomers.map((row) => (
                <CustomerSearchResult
                  key={row.customer.id}
                  row={row}
                  selected={selectedCustomer?.customer.id === row.customer.id}
                  onSelect={() => onSelectCustomer(row.customer.id)}
                />
              ))}
            </div>
          )}

          {!loading && filteredCustomerCount > visibleCustomers.length ? (
            <div className="border-t border-[var(--line-soft)] px-4 py-3 text-sm text-[var(--ink-muted)]">
              Showing {visibleCustomers.length} of {filteredCustomerCount}. Search to narrow the list.
            </div>
          ) : null}
        </section>

        <CustomerDetailPanel row={selectedCustomer} jobs={selectedCustomerJobs} loading={loading} />
      </div>
    </section>
  );
}

export function CustomerSearchResult({
  row,
  selected,
  onSelect,
}: {
  row: CustomerSearchRow;
  selected: boolean;
  onSelect: () => void;
}) {
  const displayName = getCustomerDisplayName(row.customer);
  const location = getCustomerLocation(row.customer);
  const avatarClass = getCustomerAvatarClass(row.customer.id);

  return (
    <button
      type="button"
      onClick={onSelect}
      className={`block w-full cursor-pointer border-b border-[var(--line-soft)] px-4 py-3 text-left transition last:border-b-0 hover:bg-[#f7faff] ${
        selected ? "bg-[#eef5ff]" : "bg-white"
      }`}
      aria-pressed={selected}
      aria-label={`Show customer workspace for ${displayName}`}
    >
      <div className="grid grid-cols-[2.5rem_minmax(0,1fr)_auto] items-center gap-3">
        <div className={`grid h-9 w-9 place-items-center rounded-full text-xs font-semibold ${avatarClass}`}>
          {getCustomerInitials(row.customer)}
        </div>

        <div className="min-w-0">
          <div className="truncate text-sm font-semibold text-[var(--ink-strong)]">{displayName}</div>
          <div className="mt-1 truncate text-xs text-[var(--ink-muted)]">{location}</div>
        </div>

        <div className="whitespace-nowrap text-xs text-[var(--ink-muted)]">
          {formatShortDateLabel(row.lastActivityDate)}
        </div>
      </div>
    </button>
  );
}

export function CustomerDetailPanel({
  row,
  jobs,
  loading,
}: {
  row: CustomerSearchRow | null;
  jobs: CustomerJobRow[];
  loading: boolean;
}) {
  if (loading) {
    return (
      <section className="panel-section p-4">
        <LoadingPanel label="Loading customer detail..." />
      </section>
    );
  }

  if (!row) {
    return (
      <section className="panel-section p-4">
        <EmptyPanel label="No customer selected." />
      </section>
    );
  }

  const displayName = getCustomerDisplayName(row.customer);
  const primaryContactName = cleanDisplayValue(row.customer.primary_contact_name);
  const billingAddress = getCustomerAddressBlock(row.customer);
  const phone = getDisplayPhone(row.customer.phone);
  const email = cleanDisplayValue(row.customer.email);
  const note = getVisibleWorkspaceNote(row.customer.notes);
  const hasOpenBalance = row.openBalanceDue > 0.01;
  const badgeLabel = row.totalJobs >= 3 ? "Preferred" : row.openJobs > 0 ? "Active" : "";
  const avatarClass = getCustomerAvatarClass(row.customer.id);
  const openInvoiceLabel =
    row.openInvoiceCount > 0
      ? `${row.openInvoiceCount} open invoice${row.openInvoiceCount === 1 ? "" : "s"}`
      : "No open invoices";

  return (
    <aside className="overflow-hidden rounded-[6px] border border-[var(--line-soft)] bg-white shadow-[0_10px_30px_rgba(15,23,42,0.05)]">
      <div className="flex flex-col gap-3 border-b border-[var(--line-soft)] px-5 py-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-4">
          <div className={`grid h-14 w-14 shrink-0 place-items-center rounded-full text-base font-semibold ${avatarClass}`}>
            {getCustomerInitials(row.customer)}
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="truncate text-xl font-semibold tracking-tight text-[var(--ink-strong)]">{displayName}</h3>
              {badgeLabel ? (
                <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
                  {badgeLabel}
                </span>
              ) : null}
            </div>
            <div className="mt-1 text-sm text-[var(--ink-muted)]">Customer workspace / {getCustomerLocation(row.customer)}</div>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Link href={`/customers/${row.customer.id}`} className="inline-flex h-9 items-center rounded-[4px] border border-[var(--line-soft)] bg-white px-4 text-sm font-semibold text-[var(--ink-soft)] hover:border-[var(--line-strong)]">
            Open Workspace
          </Link>
        </div>
      </div>

      <div className="grid border-b border-[var(--line-soft)] md:grid-cols-2">
        <section className="border-b border-[var(--line-soft)] px-5 py-4 md:border-b-0 md:border-r">
          <div className="text-sm font-semibold text-[var(--ink-strong)]">Contact</div>
          <div className="mt-3 space-y-2 text-sm text-[var(--ink-soft)]">
            <div className="font-medium text-[var(--ink-strong)]">{displayName}</div>
            {primaryContactName && primaryContactName.toLowerCase() !== displayName.toLowerCase() ? (
              <div>Primary contact: {primaryContactName}</div>
            ) : null}
            <div className="text-blue-700">{phone || "No phone on file"}</div>
            <div className="break-all text-blue-700">{email || "No email on file"}</div>
          </div>
        </section>
        <section className="px-5 py-4">
          <div className="text-sm font-semibold text-[var(--ink-strong)]">Addresses</div>
          <div className="mt-3 whitespace-pre-line text-sm leading-6 text-[var(--ink-soft)]">
            {billingAddress || "No billing address on file"}
          </div>
          <div className="mt-2 text-xs text-[var(--ink-muted)]">Customer billing address</div>
        </section>
      </div>

      <section className="border-b border-[var(--line-soft)]">
        <div className="px-5 py-4">
          <h4 className="text-sm font-semibold text-[var(--ink-strong)]">Recent Jobs</h4>
        </div>
        {jobs.length === 0 ? (
          <div className="border-t border-[var(--line-soft)] px-5 py-5 text-sm text-[var(--ink-muted)]">No linked jobs yet.</div>
        ) : (
          <table className="w-full border-t border-[var(--line-soft)] text-sm">
            <thead>
              <tr className="text-left text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--ink-muted)]">
                <th className="px-5 py-2">Job #</th>
                <th className="px-3 py-2">Job Name</th>
                <th className="px-3 py-2">Date</th>
                <th className="px-3 py-2">Status</th>
                <th className="px-5 py-2 text-right">Total</th>
              </tr>
            </thead>
            <tbody>
              {jobs.map((job) => (
                <tr key={job.id} className="border-t border-[var(--line-soft)]">
                  <td className="px-5 py-3">
                    <Link href={`/jobs/${job.id}`} className="font-semibold text-blue-700 hover:underline">
                      {getJobDisplayNumber(job)}
                    </Link>
                  </td>
                  <td className="px-3 py-3">
                    <div className="font-medium text-[var(--ink-strong)]">{getJobMaterialLabel(job)}</div>
                    <div className="mt-1 truncate text-xs text-[var(--ink-muted)]">
                      {cleanDisplayValue(job.install_address) || getJobQuantityLabel(job) || "No install address"}
                    </div>
                  </td>
                  <td className="px-3 py-3 text-[var(--ink-soft)]">{formatShortDateLabel(job.install_date || job.completion_date)}</td>
                  <td className="px-3 py-3">
                    <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${getSimpleJobStatusClass(job.status)}`}>
                      {cleanDisplayValue(job.status) || "Open"}
                    </span>
                  </td>
                  <td className="px-5 py-3 text-right font-semibold text-[var(--ink-strong)]">--</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <div className="border-t border-[var(--line-soft)] px-5 py-3">
          <Link href={`/jobs?customerId=${row.customer.id}`} className="text-sm font-semibold text-blue-700 hover:underline">
            View all jobs
          </Link>
        </div>
      </section>

      <div className="grid gap-px bg-[var(--line-soft)] md:grid-cols-2">
        <section className="bg-white px-5 py-4">
          <h4 className="text-sm font-semibold text-[var(--ink-strong)]">Account Summary</h4>
          <div className="mt-4 space-y-2 text-sm">
            <div className="flex justify-between gap-4">
              <span className="text-[var(--ink-muted)]">Outstanding Balance</span>
              <span className={`font-semibold ${hasOpenBalance ? "text-red-700" : "text-[var(--ink-strong)]"}`}>
                {hasOpenBalance ? formatCurrency(row.openBalanceDue) : "$0.00"}
              </span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-[var(--ink-muted)]">{openInvoiceLabel}</span>
              <span className="font-semibold text-[var(--ink-strong)]">
                {row.openInvoiceRefs.slice(0, 2).join(", ") || "--"}
              </span>
            </div>
            <div className="pt-1 text-xs leading-5 text-[var(--ink-muted)]">
              Last Payment<br />
              {row.lastPaymentDate
                ? `${formatShortDateLabel(row.lastPaymentDate)} ${formatCurrency(row.lastPaymentAmount)}`
                : "No payment history"}
            </div>
          </div>
        </section>
        <section className="bg-white px-5 py-4">
          <h4 className="text-sm font-semibold text-[var(--ink-strong)]">Notes</h4>
          <div className="mt-4 whitespace-pre-line text-sm leading-6 text-[var(--ink-soft)]">
            {note || "No customer note saved."}
          </div>
          <Link href={`/customers/${row.customer.id}?focus=notes`} className="mt-4 inline-flex text-sm font-semibold text-blue-700 hover:underline">
            View all notes
          </Link>
        </section>
      </div>
    </aside>
  );
}
