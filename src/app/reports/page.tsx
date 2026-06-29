"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import AppShell from "@/components/app-shell";
import AuthStateScreen from "@/components/auth-state-screen";
import { FeedbackMessage } from "@/components/feedback-state";
import RestrictedAccessPanel from "@/components/restricted-access-panel";
import { ReportsWorkspace } from "@/components/reports-page-ui";
import { downloadCsvFile } from "@/lib/csv-export";
import { isMissingRelationError } from "@/lib/customer-financials";
import { getPortalAsyncErrorMessage, withPortalDataTimeout } from "@/lib/portal-async";
import {
  buildOperationalScheduleEntriesFromJobPos,
  type JobLineItemRow,
  type JobPoScheduleRow,
  type JobScheduleEntryRow,
  enrichOperationalJobs,
  getOperationalRelatedId,
} from "@/lib/operational-workspace";
import { portalCanViewOperations, usePortalIdentity } from "@/lib/portal-role";
import {
  REPORT_MODES,
  type DerivedReportJob,
  type FinancialReportRow,
  type ReportFilters,
  type ReportJob,
  type ReportSort,
  buildCustomerSummaryReportRows,
  buildDefaultReportFilters,
  buildCurrentReportExportData,
  buildDerivedReportRows,
  getFilteredProductionReportRows,
  getFilteredFinancialReportRows,
  getFilteredReportJobRows,
  getReportInstallerOptions,
  getReportMaterialOptions,
  getReportSortForMode,
  normalizeReportMode,
  openPrintableReport,
  summarizeFinancialReportRows,
  summarizeReportProductionTotals,
} from "@/lib/reports-page-helpers";
import { supabase } from "@/lib/supabase";

export default function ReportsPage() {
  return (
    <Suspense fallback={<AuthStateScreen state="loading" />}>
      <ReportsPageContent />
    </Suspense>
  );
}

function ReportsPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const identity = usePortalIdentity();

  const [loading, setLoading] = useState(true);
  const [jobs, setJobs] = useState<ReportJob[]>([]);
  const [financialRows, setFinancialRows] = useState<FinancialReportRow[]>([]);
  const [message, setMessage] = useState("");
  const [reportFilters, setReportFilters] = useState(() => buildDefaultReportFilters());
  const canViewReports = portalCanViewOperations(identity.role, identity.roleSource);
  const reportMode = normalizeReportMode(searchParams.get("report"));
  const activeReport = REPORT_MODES.find((report) => report.id === reportMode) ?? REPORT_MODES[0];
  const activeReportFilters = useMemo(
    () => ({
      ...reportFilters,
      sort: getReportSortForMode(reportMode, reportFilters.sort),
    }),
    [reportFilters, reportMode]
  );
  const reportStartDate = activeReportFilters.startDate;
  const reportEndDate = activeReportFilters.endDate;

  const loadJobs = useCallback(async () => {
    setLoading(true);
    setMessage("");

    try {
      const { data, error } = await withPortalDataTimeout(
        supabase
          .from("jobs")
          .select(
            "id, job_number, job_type, status, job_phase, material_type, material_details, quantity, unit, install_address, install_date, final_install_date, arrival_window, material_location, dispatch_state, packet_printed_at, dispatched_at, completion_date, closeout_state, customer_not_ready_until, installer_id, material_received, closed_out_at, created_at, customers(id, name, phone, email, address, city, state), installers(id, name)"
          )
          .order("job_number", { ascending: false }),
        "Reports jobs"
      );

      if (error) {
        setJobs([]);
        setMessage(error.message);
        return;
      }

      const baseRows = ((data ?? []) as ReportJob[]) ?? [];
      const jobIds = baseRows.map((job) => job.id);
      let scheduleEntries: JobScheduleEntryRow[] = [];
      let lineItems: JobLineItemRow[] = [];

      if (jobIds.length > 0) {
        const [
          { data: scheduleData, error: scheduleError },
          { data: lineItemData, error: lineItemError },
          { data: poScheduleData, error: poScheduleError },
        ] =
          await withPortalDataTimeout(Promise.all([
          supabase
            .from("job_schedule_entries")
            .select(
              "id, job_id, job_po_id, job_po_visit_id, installer_id, schedule_date, arrival_window, route_order, stop_label, is_active, notes, installers(id, name, email)"
            )
            .in("job_id", jobIds),
          supabase
            .from("job_line_items")
            .select(
              "id, job_id, job_po_id, line_order, material_type, material_label, quantity, unit, line_scope, line_details, include_in_packet, is_primary"
            )
            .in("job_id", jobIds),
          supabase
            .from("job_pos")
            .select(
              "id, job_id, po_number, po_type, material_type, material_label, status, installer_id, schedule_date, arrival_window, route_order, include_in_packet, notes, installers(id, name, email)"
            )
            .in("job_id", jobIds),
        ]), "Reports job details");

        if (scheduleError) {
          if (!isMissingRelationError(scheduleError, "job_schedule_entries")) {
            console.error("Reports schedule entry load error:", scheduleError);
          }
        } else {
          scheduleEntries = (scheduleData as JobScheduleEntryRow[]) ?? [];
        }

        if (lineItemError) {
          if (!isMissingRelationError(lineItemError, "job_line_items")) {
            console.error("Reports line item load error:", lineItemError);
          }
        } else {
          lineItems = (lineItemData as JobLineItemRow[]) ?? [];
        }

        if (poScheduleError) {
          if (!isMissingRelationError(poScheduleError, "job_pos")) {
            console.error("Reports PO schedule load error:", poScheduleError);
          }
        } else {
          scheduleEntries = [
            ...scheduleEntries,
            ...buildOperationalScheduleEntriesFromJobPos((poScheduleData as JobPoScheduleRow[]) ?? []),
          ];
        }
      }

      setJobs(enrichOperationalJobs(baseRows, scheduleEntries, lineItems) as ReportJob[]);

      const { data: financialData, error: financialError } = await withPortalDataTimeout(
        supabase
          .from("customer_financials")
          .select(
            "id, customer_id, xero_contact_id, xero_invoice_id, invoice_status, invoice_total, amount_paid, balance_due, last_synced_at, customers(id, name, phone, email, address, city, state)"
          )
          .order("balance_due", { ascending: false, nullsFirst: false })
          .limit(500),
        "Report financial rows"
      );

      if (financialError) {
        if (!isMissingRelationError(financialError, "customer_financials")) {
          console.error("Reports financial load error:", financialError);
        }
        setFinancialRows([]);
      } else {
        setFinancialRows(((financialData ?? []) as FinancialReportRow[]) ?? []);
      }
    } catch (error) {
      console.error("Reports load failure:", error);
      setJobs([]);
      setMessage(getPortalAsyncErrorMessage(error, "Reports could not be loaded."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!identity.loading && !identity.authenticated) {
      router.push("/login");
    }
  }, [identity.authenticated, identity.loading, router]);

  useEffect(() => {
    if (identity.loading || !identity.authenticated || !canViewReports) return;

    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled) {
        void loadJobs();
      }
    });

    return () => {
      cancelled = true;
    };
  }, [canViewReports, identity.authenticated, identity.loading, loadJobs]);

  function handleRefreshReport() {
    void loadJobs();
  }

  function handleReportFilterChange(updates: Partial<ReportFilters>) {
    setReportFilters((current) => ({ ...current, ...updates }));
  }

  function handleReportSortChange(sort: ReportSort) {
    setReportFilters((current) => ({ ...current, sort }));
  }

  function handleResetReportFilters() {
    setReportFilters(buildDefaultReportFilters());
  }

  const jobsWithDerived = useMemo<DerivedReportJob[]>(
    () => jobs.flatMap(buildDerivedReportRows),
    [jobs]
  );

  const closedInRange = useMemo(
    () => getFilteredProductionReportRows({ filters: activeReportFilters, jobs: jobsWithDerived }),
    [activeReportFilters, jobsWithDerived]
  );

  const reportJobRows = useMemo(
    () => getFilteredReportJobRows({ filters: activeReportFilters, jobs: jobsWithDerived }),
    [activeReportFilters, jobsWithDerived]
  );

  const filteredFinancialRows = useMemo(
    () =>
      getFilteredFinancialReportRows({
        filters: activeReportFilters,
        rows: financialRows,
        reportEndDate,
        reportStartDate,
      }),
    [activeReportFilters, financialRows, reportEndDate, reportStartDate]
  );

  const customerSummaryFinancialRows = useMemo(() => {
    if (reportMode !== "customer" || activeReportFilters.material === "all") return filteredFinancialRows;

    const matchingCustomerIds = new Set(
      reportJobRows
        .map((job) => getOperationalRelatedId(job.customers))
        .filter(Boolean)
    );

    if (matchingCustomerIds.size === 0) return [];

    return filteredFinancialRows.filter((row) => {
      const customerId = getOperationalRelatedId(row.customers) || row.customer_id;
      return Boolean(customerId && matchingCustomerIds.has(customerId));
    });
  }, [activeReportFilters.material, filteredFinancialRows, reportJobRows, reportMode]);

  const customerSummaryRows = useMemo(
    () =>
      buildCustomerSummaryReportRows({
        financialRows: customerSummaryFinancialRows,
        jobRows: reportJobRows,
        sort: activeReportFilters.sort,
      }),
    [activeReportFilters.sort, customerSummaryFinancialRows, reportJobRows]
  );

  const reportInstallerOptions = useMemo(() => getReportInstallerOptions(jobsWithDerived), [jobsWithDerived]);
  const reportMaterialOptions = useMemo(() => getReportMaterialOptions(jobsWithDerived), [jobsWithDerived]);

  const reportInstallerCount = useMemo(
    () => getReportInstallerOptions(reportJobRows).length,
    [reportJobRows]
  );

  const productionInstallerCount = useMemo(
    () => getReportInstallerOptions(closedInRange).length,
    [closedInRange]
  );

  const financialSummary = useMemo(
    () => summarizeFinancialReportRows(filteredFinancialRows),
    [filteredFinancialRows]
  );

  const productionTotals = useMemo(() => summarizeReportProductionTotals(closedInRange), [closedInRange]);

  function handleCurrentReportPdfExport() {
    const report = buildCurrentReportExportData({
      closedInRange,
      customerSummaryRows,
      filteredFinancialRows,
      reportEndDate,
      reportJobRows,
      reportMode,
      reportStartDate,
    });
    const opened = openPrintableReport({
      title: report.title,
      subtitle: report.subtitle,
      columns: report.columns,
      rows: report.rows.map((row) => row.map((cell) => String(cell ?? ""))),
    });
    if (!opened) setMessage("Report print could not start from this browser.");
  }

  function handleCurrentReportCsvExport(label: "Excel" | "CSV") {
    const report = buildCurrentReportExportData({
      closedInRange,
      customerSummaryRows,
      filteredFinancialRows,
      reportEndDate,
      reportJobRows,
      reportMode,
      reportStartDate,
    });
    downloadCsvFile(`${report.fileName}${label === "Excel" ? "-excel" : ""}.csv`, report.columns, report.rows);
    setMessage(`${label} export downloaded.`);
  }

  if (identity.loading) {
    return <AuthStateScreen state="checking" />;
  }

  if (!identity.authenticated) return <AuthStateScreen state="redirecting" />;

  return (
    <AppShell title="Reports" userEmail={identity.userEmail}>
      <div className="space-y-4">
        {!canViewReports ? (
          <RestrictedAccessPanel
            role={identity.role}
            title="Reports are not available for your role"
            detail="Production and financial reports stay inside operational and read-only portal access."
          />
        ) : (
          <>
        {message ? <FeedbackMessage>{message}</FeedbackMessage> : null}

        <ReportsWorkspace
          reportMode={reportMode}
          activeReportLabel={activeReport.label}
          loading={loading}
          financialSummary={financialSummary}
          customerSummaryRows={customerSummaryRows}
          filteredFinancialRows={filteredFinancialRows}
          reportJobRows={reportJobRows}
          closedInRange={closedInRange}
          filters={activeReportFilters}
          productionTotals={productionTotals}
          installerOptions={reportInstallerOptions}
          installerCount={reportMode === "production" ? productionInstallerCount : reportInstallerCount}
          materialOptions={reportMaterialOptions}
          onFilterChange={handleReportFilterChange}
          onRefresh={handleRefreshReport}
          onResetFilters={handleResetReportFilters}
          onSortChange={handleReportSortChange}
          onExportPdf={handleCurrentReportPdfExport}
          onExportCsv={handleCurrentReportCsvExport}
        />

          </>
        )}
      </div>
    </AppShell>
  );
}
