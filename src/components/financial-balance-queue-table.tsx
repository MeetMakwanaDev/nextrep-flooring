import Link from "next/link";
import InlineRepairLink from "@/components/inline-repair-link";
import TableMessageRow from "@/components/table-message-row";
import {
  FinancialStatusBadge,
  JobCountLinks,
} from "@/components/financials-page-ui";
import { getDisplayPhone, getPhoneFieldIssue } from "@/lib/contact-fields";
import { formatDateLabel, formatMoney } from "@/lib/optional-data";
import {
  type FinancialRow,
  cleanDisplayValue,
  getBalanceValue,
  getCustomer,
  getCustomerLocation,
  getCustomerName,
  getFinancialInvoiceCellLabel,
  isOpenDueBalance,
} from "@/lib/financials-page-helpers";

type FinancialBalanceQueueTableProps = {
  loading: boolean;
  page: number;
  records: FinancialRow[];
  totalPages: number;
  onOpenManualBalance: (row: FinancialRow) => void;
  onPageChange: (page: number | ((current: number) => number)) => void;
};

export default function FinancialBalanceQueueTable({
  loading,
  page,
  records,
  totalPages,
  onOpenManualBalance,
  onPageChange,
}: FinancialBalanceQueueTableProps) {
  return (
    <>
      <div className="mt-4 overflow-hidden border border-[var(--line-soft)] bg-white">
        <table className="ops-table">
          <thead>
            <tr>
              <th>Customer</th>
              <th>Invoice</th>
              <th className="text-right">Amounts</th>
              <th>Jobs</th>
              <th>Sync</th>
              <th className="text-right">Open</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <TableMessageRow colSpan={6} label="Loading balances..." />
            ) : records.length === 0 ? (
              <TableMessageRow colSpan={6} label="No financial records match this view." />
            ) : (
              records.map((row) => {
                const customer = getCustomer(row);
                const customerPhone = getDisplayPhone(customer?.phone);
                const customerPhoneIssue = getPhoneFieldIssue(customer?.phone);
                const customerEmail = cleanDisplayValue(customer?.email);
                const xeroContact = cleanDisplayValue(row.xero_contact_id);
                const customerLocation = getCustomerLocation(row);
                const canAdjustBalance = isOpenDueBalance(getBalanceValue(row));
                const invoiceLabel = getFinancialInvoiceCellLabel(row);

                return (
                  <tr key={row.id}>
                    <td>
                      <div className="min-w-0">
                        <Link
                          href={`/customers/${row.customer_id}`}
                          className="font-semibold text-[var(--ink-strong)] underline-offset-2 hover:underline"
                        >
                          {getCustomerName(row)}
                        </Link>
                        <div className="mt-0.5 truncate text-xs text-[var(--ink-muted)]">
                          {customerLocation !== "--" ? (
                            customerLocation
                          ) : (
                            <InlineRepairLink href={`/customers/${row.customer_id}?focus=address`}>
                              Add customer address
                            </InlineRepairLink>
                          )}
                        </div>
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-[var(--ink-muted)]">
                        {customerPhone || customerEmail ? (
                          customerPhone || customerEmail
                        ) : (
                          <>
                            {xeroContact ? <span>{xeroContact}</span> : null}
                            <InlineRepairLink href={`/customers/${row.customer_id}?focus=phone`}>
                              {customerPhoneIssue ? "Review phone" : "Add phone"}
                            </InlineRepairLink>
                            <InlineRepairLink href={`/customers/${row.customer_id}?focus=email`}>
                              Add email
                            </InlineRepairLink>
                          </>
                        )}
                      </div>
                    </td>
                    <td>
                      <FinancialStatusBadge status={row.invoice_status} balance={getBalanceValue(row)} />
                      <div className="mt-1 text-sm font-medium text-[var(--ink-strong)]">
                        {invoiceLabel}
                      </div>
                    </td>
                    <td className="text-right">
                      <div className="space-y-0.5 text-xs text-[var(--ink-muted)]">
                        <div>
                          Total <span className="font-medium text-[var(--ink-soft)]">{formatMoney(row.invoice_total)}</span>
                        </div>
                        <div>
                          Paid <span className="font-medium text-[var(--ink-soft)]">{formatMoney(row.amount_paid)}</span>
                        </div>
                      </div>
                      <div className="mt-1 text-sm font-semibold text-[var(--ink-strong)]">
                        {canAdjustBalance ? (
                          <button
                            type="button"
                            onClick={() => onOpenManualBalance(row)}
                            className="font-semibold text-[var(--ink-strong)] underline-offset-4 hover:underline focus:outline-none focus:ring-2 focus:ring-[var(--line-strong)]"
                            aria-label={`Adjust balance for ${getCustomerName(row)}`}
                          >
                            {formatMoney(row.balance_due)}
                          </button>
                        ) : (
                          formatMoney(row.balance_due)
                        )}
                      </div>
                    </td>
                    <td>
                      <JobCountLinks customerId={row.customer_id} summary={row.jobSummary} />
                    </td>
                    <td>{formatDateLabel(row.last_synced_at)}</td>
                    <td className="text-right">
                      <Link
                        href={`/customers/${row.customer_id}`}
                        className="text-xs font-semibold text-blue-700 underline-offset-4 hover:underline"
                      >
                        Open customer
                      </Link>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <div className="text-sm text-[var(--ink-muted)]">
          Page {page} of {totalPages}
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => onPageChange((current) => Math.max(1, current - 1))}
            disabled={page <= 1}
            className="border border-[var(--line-soft)] bg-white px-4 py-2 text-sm font-medium text-[var(--ink-soft)] disabled:opacity-50"
          >
            Prev
          </button>
          <button
            type="button"
            onClick={() => onPageChange((current) => Math.min(totalPages, current + 1))}
            disabled={page >= totalPages}
            className="border border-[var(--line-soft)] bg-white px-4 py-2 text-sm font-medium text-[var(--ink-soft)] disabled:opacity-50"
          >
            Next
          </button>
        </div>
      </div>
    </>
  );
}
