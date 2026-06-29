import Link from "next/link";
import { InstallerInfoItem as InfoItem } from "@/components/installer-detail-ui";
import {
  formatInstallerPayMoney,
  formatLinkedJobDate,
  getInstallerPayReviewCustomerName,
  getInstallerPayReviewDisplayLines,
  getInstallerPayReviewWorkOrderNumber,
  type InstallerPayReview,
  type InstallerPayWeekSummary,
} from "@/lib/installer-detail-page-helpers";
import {
  formatWeekEndingReference,
  getInstallerPayStatusLabel,
} from "@/lib/installer-pay";
import { cleanDisplayValue } from "@/lib/job-workflow";

export type InstallerFinancialsSummary = {
  weekly: InstallerPayWeekSummary[];
  approvedTotal: number;
  readyTotal: number;
  exportedTotal: number;
};

export default function InstallerFinancialsPanel({
  installerName,
  financials,
  payReviews,
  canWork,
  onPrintWeek,
  onReopenWeek,
}: {
  installerName: string | null;
  financials: InstallerFinancialsSummary;
  payReviews: InstallerPayReview[];
  canWork: boolean;
  onPrintWeek: (week: InstallerPayWeekSummary) => void;
  onReopenWeek: (week: InstallerPayWeekSummary) => void;
}) {
  return (
    <section
      id="installer-financials"
      className="panel-shell scroll-mt-28 p-6 lg:p-7"
    >
      <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
        <div>
          <div className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--ink-muted)]">
            Financials
          </div>
          <h3 className="mt-2 text-2xl font-semibold tracking-tight text-[var(--ink-strong)]">
            Pay checks and adjustments
          </h3>
        </div>

        <Link
          href={`/installer-pay?search=${encodeURIComponent(cleanDisplayValue(installerName) || "")}`}
          className="inline-flex border border-[var(--accent-dark)] bg-[var(--accent-dark)] px-4 py-3 text-sm font-semibold text-white"
        >
          Open Installer Pay
        </Link>
      </div>

      <div className="mt-5 grid gap-4 md:grid-cols-4">
        <InfoItem label="Approved" value={formatInstallerPayMoney(financials.approvedTotal)} />
        <InfoItem label="Ready" value={formatInstallerPayMoney(financials.readyTotal)} />
        <InfoItem label="Exported" value={formatInstallerPayMoney(financials.exportedTotal)} />
        <InfoItem label="Pay Rows" value={String(payReviews.length)} />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1.12fr)_minmax(320px,0.88fr)]">
        <section className="border border-[var(--line-soft)] bg-white p-5">
          <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
            <div className="text-sm font-semibold text-[var(--ink-strong)]">Weekly Pay</div>
            <button
              type="button"
              aria-label="Preview latest installer bill"
              onClick={() => {
                const latestWeek = financials.weekly[0];
                if (latestWeek) onPrintWeek(latestWeek);
              }}
              disabled={financials.weekly.length === 0}
              className="inline-flex border border-[var(--line-soft)] bg-white px-3 py-2 text-xs font-semibold text-[var(--ink-soft)] transition hover:border-[var(--line-strong)] disabled:cursor-not-allowed disabled:opacity-50"
            >
              Preview Bill
            </button>
          </div>
          <div className="mt-4 overflow-x-auto">
            <table className="min-w-full border-collapse text-sm">
              <thead>
                <tr className="text-left text-xs uppercase tracking-[0.14em] text-[var(--ink-muted)]">
                  <th className="border border-[var(--line-soft)] px-3 py-3 font-semibold">Week</th>
                  <th className="border border-[var(--line-soft)] px-3 py-3 font-semibold">Rows</th>
                  <th className="border border-[var(--line-soft)] px-3 py-3 font-semibold">Approved</th>
                  <th className="border border-[var(--line-soft)] px-3 py-3 font-semibold">Ready</th>
                  <th className="border border-[var(--line-soft)] px-3 py-3 font-semibold">Exported</th>
                  <th className="border border-[var(--line-soft)] px-3 py-3 font-semibold">Bill</th>
                </tr>
              </thead>
              <tbody>
                {financials.weekly.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="border border-[var(--line-soft)] px-3 py-6 text-center text-[var(--ink-muted)]">
                      No installer pay rows yet.
                    </td>
                  </tr>
                ) : (
                  financials.weekly.map((week) => (
                    <tr key={week.weekStart}>
                      <td className="border border-[var(--line-soft)] px-3 py-3 font-medium text-[var(--ink-strong)]">
                        {formatWeekEndingReference(week.weekEnd)}
                        <div className="mt-1 text-xs font-normal text-[var(--ink-muted)]">
                          {formatLinkedJobDate(week.weekStart)} - {formatLinkedJobDate(week.weekEnd)}
                        </div>
                      </td>
                      <td className="border border-[var(--line-soft)] px-3 py-3 text-[var(--ink-soft)]">
                        {week.rows.length}
                      </td>
                      <td className="border border-[var(--line-soft)] px-3 py-3 text-[var(--ink-soft)]">
                        {formatInstallerPayMoney(week.approvedTotal)}
                      </td>
                      <td className="border border-[var(--line-soft)] px-3 py-3 text-[var(--ink-soft)]">
                        {formatInstallerPayMoney(week.readyTotal)}
                      </td>
                      <td className="border border-[var(--line-soft)] px-3 py-3 text-[var(--ink-soft)]">
                        {formatInstallerPayMoney(week.exportedTotal)}
                      </td>
                      <td className="border border-[var(--line-soft)] px-3 py-3">
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            aria-label={`Preview installer bill for week ending ${week.weekEnd}`}
                            onClick={() => onPrintWeek(week)}
                            className="border border-[var(--line-soft)] bg-white px-3 py-2 text-xs font-semibold text-[var(--ink-soft)] transition hover:border-[var(--line-strong)]"
                          >
                            Preview
                          </button>
                          {week.exportedTotal > 0 ? (
                            <button
                              type="button"
                              aria-label={`Reopen installer bill for week ending ${week.weekEnd}`}
                              onClick={() => onReopenWeek(week)}
                              disabled={!canWork}
                              className="border border-[var(--line-soft)] bg-white px-3 py-2 text-xs font-semibold text-[var(--ink-soft)] transition hover:border-[var(--line-strong)] disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              Reopen
                            </button>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>

        <section className="border border-[var(--line-soft)] bg-white p-4">
          <div className="flex items-baseline justify-between gap-3">
            <div className="text-sm font-semibold text-[var(--ink-strong)]">Recent Pay Rows</div>
            <div className="text-xs text-[var(--ink-muted)]">{payReviews.length} total</div>
          </div>
          <div className="mt-3">
            {payReviews.length === 0 ? (
              <div className="border border-dashed border-[var(--line-soft)] bg-[var(--panel-alt)] px-4 py-5 text-center text-sm text-[var(--ink-muted)]">
                No pay records yet.
              </div>
            ) : (
              <div className="space-y-3">
                <div className="grid gap-2 border-y border-[var(--line-soft)] py-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)] sm:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)_auto_auto]">
                  <div>Work Order</div>
                  <div>Pay Lines</div>
                  <div className="sm:text-right">Status</div>
                  <div className="sm:text-right">Pay</div>
                </div>
                {payReviews.slice(0, 8).map((review) => {
                  const displayLines = getInstallerPayReviewDisplayLines(review);
                  return (
                    <article
                      key={review.id}
                      className="border border-[var(--line-soft)] bg-[var(--panel-alt)]"
                    >
                      <div className="grid gap-2 border-b border-[var(--line-soft)] bg-white px-3 py-2 sm:grid-cols-[minmax(0,1fr)_auto]">
                        <div className="min-w-0">
                          <div className="truncate text-sm font-semibold text-[var(--ink-strong)]">
                            {getInstallerPayReviewCustomerName(review)}
                          </div>
                          <div className="mt-0.5 text-xs text-[var(--ink-muted)]">
                            {getInstallerPayReviewWorkOrderNumber(review)} / {formatLinkedJobDate(review.work_date)}
                          </div>
                        </div>
                        <div className="flex items-center gap-2 sm:justify-end">
                          <span className="inline-flex border border-[var(--line-soft)] bg-white px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--ink-muted)]">
                            {getInstallerPayStatusLabel(review.status)}
                          </span>
                          <span className="text-sm font-semibold text-[var(--ink-strong)]">
                            {formatInstallerPayMoney(review.approved_pay)}
                          </span>
                        </div>
                      </div>

                      <div className="divide-y divide-[var(--line-soft)]">
                        {displayLines.slice(0, 4).map((line) => (
                          <div
                            key={`${review.id}:${line.id}`}
                            className="grid gap-2 px-3 py-2 text-xs sm:grid-cols-[minmax(0,1fr)_76px_82px_80px]"
                          >
                            <div className="min-w-0">
                              <div className="truncate font-medium text-[var(--ink-strong)]" title={line.work}>
                                {line.work}
                              </div>
                              {line.detail || line.note ? (
                                <div className="mt-0.5 line-clamp-2 text-[11px] leading-4 text-[var(--ink-muted)]">
                                  {[line.detail, line.note].filter(Boolean).join(" / ")}
                                </div>
                              ) : null}
                            </div>
                            <div className="text-[var(--ink-soft)] sm:text-right">
                              {line.quantity || "--"}
                            </div>
                            <div className="text-[var(--ink-soft)] sm:text-right">
                              {line.rate || "--"}
                            </div>
                            <div className="font-semibold text-[var(--ink-strong)] sm:text-right">
                              {formatInstallerPayMoney(line.amount)}
                            </div>
                          </div>
                        ))}
                        {displayLines.length > 4 ? (
                          <div className="px-3 py-2 text-[11px] font-semibold text-[var(--ink-muted)]">
                            +{displayLines.length - 4} more pay line{displayLines.length - 4 === 1 ? "" : "s"}
                          </div>
                        ) : null}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      </div>
    </section>
  );
}
