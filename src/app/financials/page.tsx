"use client";

import {
  ChangeEvent,
  FormEvent,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useRouter } from "next/navigation";
import AppShell from "@/components/app-shell";
import AuthStateScreen from "@/components/auth-state-screen";
import { FeedbackMessage } from "@/components/feedback-state";
import RestrictedAccessPanel from "@/components/restricted-access-panel";
import {
  FinancialBalanceQueueModal,
  FinancialManualBalanceModal,
} from "@/components/financials-balance-modals";
import FinancialImportSection from "@/components/financial-import-section";
import FinancialsInstallerBillsSection from "@/components/financials-installer-bills-section";
import {
  CustomerReceivablesSection,
  FinancialsOverviewSection,
} from "@/components/financials-overview-sections";
import {
  FinancialFeatureSetupPanel,
  FinancialViewOnlyNotice,
} from "@/components/financials-page-ui";
import { downloadCsvFile } from "@/lib/csv-export";
import {
  getOptionalFeatureMessage,
  isMissingOptionalRelation,
} from "@/lib/optional-data";
import {
  attachInstallerBillJobPoRows,
  getInstallerBillDashboardModel,
  initializeInstallerBillRows,
  type InstallerBillJobPoRow,
  type InstallerBillRow,
} from "@/lib/installer-bill-groups";
import { isMissingRelationError } from "@/lib/customer-financials";
import { getPortalAsyncErrorMessage, withPortalDataTimeout } from "@/lib/portal-async";
import { portalCanViewOperations, portalCanWork, usePortalIdentity } from "@/lib/portal-role";
import { supabase } from "@/lib/supabase";
import { useBodyScrollLock } from "@/lib/use-body-scroll-lock";
import {
  EMPTY_FINANCIAL_BALANCE_TOTALS,
  PAGE_SIZE,
  type CustomerJobCountRow,
  type CustomerOption,
  type CustomerFinancialSnapshotPayload,
  type FinancialBalanceTotals,
  type FinancialInvoiceRollupRow,
  type FinancialOpenInvoiceReferenceRow,
  type FinancialRow,
  type JobSummary,
  type ManualBalanceAdjustmentMode,
  type ManualBalanceHistoryRow,
  type ManualBalanceInvoiceRow,
  type ManualBalancePreferredRow,
  attachFinancialRelatedContext,
  buildCustomerFinancialSnapshotPayloadFromInvoices,
  buildFinancialManualBalanceSaveModel,
  buildOpenInvoiceRefsByCustomer,
  buildFinancialPageExportModel,
  buildXeroImportPreviewMessage,
  buildXeroImportResultMessage,
  cleanDisplayValue,
  formatMoneyForInput,
  getBalanceValue,
  getFinancialSearchSuggestions,
  getManualBalanceSelectionModel,
  getOpenBalanceCollectionQueue,
  isMissingUpsertConstraintError,
  isSingleManualBalanceInvoice,
  parseMoneyInput,
  summarizeFinancialRows,
  summarizeCustomerJobs,
  summarizeFinancialBalanceTotals,
} from "@/lib/financials-page-helpers";
import {
  buildInvoicePayload,
  buildXeroInvoiceJobMatchesForPreview,
  buildXeroPreview,
  getImportPreviewGaps,
  getImportPreviewImpact,
  getPreviewInvoices,
  isInvoicePaidInFull,
} from "@/lib/xero-financial-import";
import {
  parseCsvText,
  roundMoney,
} from "@/lib/xero-financial-import-parser";
import {
  type CustomerFinancialImportRow,
  type ExistingJobForImport,
  type ExistingJobLineForImport,
  type InvoiceImportRow,
  type XeroImportPreview,
} from "@/lib/xero-financial-import-types";

export default function FinancialsPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [importing, setImporting] = useState(false);
  const [featureReady, setFeatureReady] = useState(true);
  const [message, setMessage] = useState("");
  const [importPreview, setImportPreview] = useState<XeroImportPreview | null>(null);
  const [manualBalanceModalOpen, setManualBalanceModalOpen] = useState(false);
  const [balanceQueueModalOpen, setBalanceQueueModalOpen] = useState(false);
  useBodyScrollLock(Boolean(manualBalanceModalOpen || balanceQueueModalOpen));
  const portalIdentity = usePortalIdentity();
  const canViewFinancials = portalCanViewOperations(portalIdentity.role, portalIdentity.roleSource);
  const canWork = portalCanWork(portalIdentity.role, portalIdentity.roleSource);

  const [customers, setCustomers] = useState<CustomerOption[]>([]);
  const [records, setRecords] = useState<FinancialRow[]>([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [balanceFilter, setBalanceFilter] = useState("open");
  const [page, setPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [installerBillRows, setInstallerBillRows] = useState<InstallerBillRow[]>([]);
  const [installerBillSearch, setInstallerBillSearch] = useState("");
  const [installerBillStatusFilter, setInstallerBillStatusFilter] = useState("active");
  const [installerBillYearFilter, setInstallerBillYearFilter] = useState("all");
  const [financialBalanceTotals, setFinancialBalanceTotals] = useState<FinancialBalanceTotals>(
    EMPTY_FINANCIAL_BALANCE_TOTALS
  );

  const [manualBalanceRows, setManualBalanceRows] = useState<FinancialRow[]>([]);
  const [manualBalanceRowsLoading, setManualBalanceRowsLoading] = useState(false);
  const [manualBalanceHistoryRows, setManualBalanceHistoryRows] = useState<ManualBalanceHistoryRow[]>([]);
  const [selectedFinancialId, setSelectedFinancialId] = useState("");
  const [manualBalanceEditing, setManualBalanceEditing] = useState(false);
  const [manualAdjustmentMode, setManualAdjustmentMode] = useState<ManualBalanceAdjustmentMode>("direct");
  const [manualAdjustmentAmount, setManualAdjustmentAmount] = useState("");
  const [manualAdjustmentNote, setManualAdjustmentNote] = useState("");

  const [customerId, setCustomerId] = useState("");
  const [xeroContactId, setXeroContactId] = useState("");
  const [xeroInvoiceId, setXeroInvoiceId] = useState("");
  const [invoiceStatus, setInvoiceStatus] = useState("Awaiting Payment");
  const [invoiceTotal, setInvoiceTotal] = useState("");
  const [amountPaid, setAmountPaid] = useState("");
  const [balanceDue, setBalanceDue] = useState("");

  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));

  const totals = useMemo(() => summarizeFinancialRows(records), [records]);

  const collectionQueue = useMemo(() => getOpenBalanceCollectionQueue(records), [records]);

  const installerBillDashboard = useMemo(
    () =>
      getInstallerBillDashboardModel({
        rows: installerBillRows,
        search: installerBillSearch,
        statusFilter: installerBillStatusFilter,
        yearFilter: installerBillYearFilter,
      }),
    [installerBillRows, installerBillSearch, installerBillStatusFilter, installerBillYearFilter]
  );
  const installerBillYears = installerBillDashboard.years;
  const installerBillSummary = installerBillDashboard.summary;
  const installerBillWeekRollups = installerBillDashboard.weekRollups;
  const visibleInstallerBillWeekRollups = installerBillDashboard.visibleWeekRollups;

  const manualBalanceSelection = useMemo(
    () =>
      getManualBalanceSelectionModel({
        rows: manualBalanceRows,
        selectedFinancialId,
      }),
    [manualBalanceRows, selectedFinancialId]
  );
  const manualBalanceOptions = manualBalanceSelection.options;
  const selectedManualBalanceRow = manualBalanceSelection.selectedRow;
  const selectedManualBalanceCustomerName = manualBalanceSelection.selectedCustomerName;
  const selectedManualBalanceContext = manualBalanceSelection.selectedContext;

  const importGaps = useMemo(
    () => (importPreview ? getImportPreviewGaps(importPreview, customers) : null),
    [customers, importPreview]
  );
  const importImpact = useMemo(
    () => (importPreview ? getImportPreviewImpact(importPreview) : null),
    [importPreview]
  );

  const financialSearchSuggestions = useMemo(
    () => getFinancialSearchSuggestions({ customers, records, search }),
    [customers, records, search]
  );

  function updateFinancialSearch(nextSearch: string) {
    setSearch(nextSearch);
    setPage(1);
  }

  function openBalanceQueue() {
    setSearch("");
    setBalanceFilter("open");
    setStatusFilter("all");
    setPage(1);
    setBalanceQueueModalOpen(true);
  }

  function closeBalanceQueueModal() {
    setBalanceQueueModalOpen(false);
    setSearch("");
    setBalanceFilter("open");
    setStatusFilter("all");
    setPage(1);
  }

  function resetManualBalanceAdjustment() {
    setSelectedFinancialId("");
    setCustomerId("");
    setXeroContactId("");
    setXeroInvoiceId("");
    setInvoiceStatus("Awaiting Payment");
    setInvoiceTotal("");
    setAmountPaid("");
    setBalanceDue("");
    setManualAdjustmentMode("direct");
    setManualAdjustmentAmount("");
    setManualAdjustmentNote("");
    setManualBalanceEditing(false);
    setManualBalanceHistoryRows([]);
  }

  function populateManualBalanceFromRow(row: FinancialRow) {
    setSelectedFinancialId(row.id);
    setCustomerId(row.customer_id || "");
    setXeroContactId(cleanDisplayValue(row.xero_contact_id));
    setXeroInvoiceId(cleanDisplayValue(row.xero_invoice_id));
    setInvoiceStatus(cleanDisplayValue(row.invoice_status) || "Awaiting Payment");
    setInvoiceTotal(formatMoneyForInput(row.invoice_total));
    setAmountPaid(formatMoneyForInput(row.amount_paid));
    setBalanceDue(formatMoneyForInput(row.balance_due));
    setManualAdjustmentMode("direct");
    setManualAdjustmentAmount("");
    setManualAdjustmentNote("");
    setManualBalanceEditing(false);
    void loadManualBalanceHistory(row);
  }

  async function loadManualBalanceRows(preferredRow?: ManualBalancePreferredRow) {
    setManualBalanceRowsLoading(true);
    try {
      const { data, error } = await withPortalDataTimeout(
        supabase
          .from("invoices")
          .select(
            "id, customer_id, invoice_number, xero_invoice_id, invoice_total, amount_paid, balance_due, invoice_status, xero_contact_name, xero_contact_email, last_synced_at, updated_at, created_at, customers(id, name, phone, email, address, city, state, zip)"
          )
          .gt("balance_due", 0.01)
          .order("balance_due", { ascending: false, nullsFirst: false })
          .limit(500),
        "Manual balance options"
      );

      if (error) throw error;

      const rows = (((data as ManualBalanceInvoiceRow[]) ?? [])
        .filter(isSingleManualBalanceInvoice)
        .map((invoice) => ({
          id: invoice.id,
          customer_id: invoice.customer_id,
          xero_contact_id:
            cleanDisplayValue(invoice.xero_contact_email) ||
            cleanDisplayValue(invoice.xero_contact_name) ||
            null,
          xero_invoice_id:
            cleanDisplayValue(invoice.xero_invoice_id) ||
            cleanDisplayValue(invoice.invoice_number) ||
            null,
          invoice_total: invoice.invoice_total,
          amount_paid: invoice.amount_paid,
          balance_due: invoice.balance_due,
          invoice_status: invoice.invoice_status,
          last_synced_at: invoice.last_synced_at,
          customers: invoice.customers,
        })) as FinancialRow[]).sort(
        (left, right) => getBalanceValue(right) - getBalanceValue(left)
      );
      setManualBalanceRows(rows);

      const preferredFinancialId = preferredRow ? cleanDisplayValue(preferredRow.id) : "";
      const preferredInvoiceId = preferredRow ? cleanDisplayValue(preferredRow.xero_invoice_id).toLowerCase() : "";
      const preferredCustomerId = preferredRow ? cleanDisplayValue(preferredRow.customer_id) : "";
      const selectedRow =
        rows.find((row) => preferredFinancialId && row.id === preferredFinancialId) ||
        rows.find((row) => preferredInvoiceId && cleanDisplayValue(row.xero_invoice_id).toLowerCase() === preferredInvoiceId) ||
        rows.find((row) => preferredCustomerId && row.customer_id === preferredCustomerId) ||
        (selectedFinancialId ? rows.find((row) => row.id === selectedFinancialId) : null) ||
        rows[0] ||
        null;

      if (selectedRow) populateManualBalanceFromRow(selectedRow);
      else resetManualBalanceAdjustment();
    } catch (error) {
      console.error("Manual balance option load failed:", error);
      setManualBalanceRows([]);
      setMessage(getPortalAsyncErrorMessage(error, "Open balances could not be loaded for manual adjustment."));
    } finally {
      setManualBalanceRowsLoading(false);
    }
  }

  async function loadManualBalanceHistory(row: FinancialRow) {
    try {
      const query = supabase
        .from("invoices")
        .select(
          "id, invoice_number, xero_invoice_id, invoice_status, invoice_total, amount_paid, balance_due, notes, last_synced_at, updated_at, created_at"
        )
        .eq("id", row.id)
        .order("updated_at", { ascending: false, nullsFirst: false })
        .limit(1);

      const { data, error } = await withPortalDataTimeout(query, "Manual balance history");

      if (error) {
        if (isMissingRelationError(error, "invoices")) {
          setManualBalanceHistoryRows([]);
          return;
        }
        throw error;
      }

      setManualBalanceHistoryRows((data as ManualBalanceHistoryRow[]) ?? []);
    } catch (error) {
      console.error("Manual balance history load failed:", error);
      setManualBalanceHistoryRows([]);
    }
  }

  function openManualBalanceModal(preferredRow?: ManualBalancePreferredRow) {
    setManualBalanceModalOpen(true);
    setManualBalanceEditing(false);
    void loadManualBalanceRows(preferredRow);
  }

  function closeManualBalanceModal() {
    setManualBalanceModalOpen(false);
    resetManualBalanceAdjustment();
  }

  function handleManualBalanceRowChange(financialId: string) {
    const row = manualBalanceOptions.find((option) => option.id === financialId);
    if (row) populateManualBalanceFromRow(row);
  }

  function applyManualAdjustment(mode: ManualBalanceAdjustmentMode, amountValue: string) {
    setManualAdjustmentMode(mode);

    if (!selectedManualBalanceRow) {
      setManualAdjustmentAmount(amountValue);
      return;
    }

    if (mode === "direct") {
      setManualAdjustmentAmount("");
      setInvoiceTotal(formatMoneyForInput(selectedManualBalanceRow.invoice_total));
      setAmountPaid(formatMoneyForInput(selectedManualBalanceRow.amount_paid));
      setBalanceDue(formatMoneyForInput(selectedManualBalanceRow.balance_due));
      return;
    }

    setManualAdjustmentAmount(amountValue);

    const parsedAmount = parseMoneyInput(amountValue);
    if (parsedAmount === null || Number.isNaN(parsedAmount)) return;

    const direction = mode === "increase" ? 1 : -1;
    const currentTotal = Number(selectedManualBalanceRow.invoice_total || 0);
    const currentBalance = Number(selectedManualBalanceRow.balance_due || 0);

    setInvoiceTotal(formatMoneyForInput(Math.max(0, currentTotal + direction * parsedAmount)));
    setBalanceDue(formatMoneyForInput(currentBalance + direction * parsedAmount));
    setAmountPaid(formatMoneyForInput(selectedManualBalanceRow.amount_paid));
  }

  function handleExportFinancialPage() {
    const exportModel = buildFinancialPageExportModel(page, records);
    downloadCsvFile(exportModel.fileName, exportModel.headers, exportModel.rows);
  }

  const loadFinancials = useCallback(async () => {
    setLoading(true);
    setMessage("");

    try {
      const term = search.trim();
      let matchingCustomerIds: string[] = [];

      if (term) {
        const ilike = `%${term}%`;
        const { data: customerMatches } = await withPortalDataTimeout(
          supabase
            .from("customers")
            .select("id")
            .or(`name.ilike.${ilike},phone.ilike.${ilike},email.ilike.${ilike},address.ilike.${ilike},city.ilike.${ilike},state.ilike.${ilike}`)
            .limit(500),
          "Financial customer search"
        );

        matchingCustomerIds = (customerMatches || []).map((customer) => customer.id);
      }

      const query = supabase
        .from("customer_financials")
        .select(
          "id, customer_id, xero_contact_id, xero_invoice_id, invoice_total, amount_paid, balance_due, invoice_status, last_synced_at, customers(id, name, phone, email, address, city, state, zip)",
          { count: "exact" }
        )
        .order("balance_due", { ascending: false, nullsFirst: false })
        .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);

      if (statusFilter !== "all") {
        query.eq("invoice_status", statusFilter);
      }

      if (balanceFilter === "open") {
        query.gt("balance_due", 0.01);
      } else if (balanceFilter === "paid") {
        query.gte("balance_due", -0.01).lte("balance_due", 0.01);
      } else if (balanceFilter === "credit") {
        query.lt("balance_due", -0.01);
      }

      if (term) {
        const ilike = `%${term}%`;
        const filters = [
          `xero_contact_id.ilike.${ilike}`,
          `xero_invoice_id.ilike.${ilike}`,
          `invoice_status.ilike.${ilike}`,
        ];
        if (matchingCustomerIds.length > 0) {
          filters.push(`customer_id.in.(${matchingCustomerIds.join(",")})`);
        }
        query.or(filters.join(","));
      }

      const { data, error, count } = await withPortalDataTimeout(query, "Financial balances");

      if (error) {
        if (isMissingOptionalRelation(error)) {
          setFeatureReady(false);
          setRecords([]);
          setTotalCount(0);
          setInstallerBillRows([]);
          setFinancialBalanceTotals(EMPTY_FINANCIAL_BALANCE_TOTALS);
        } else {
          setMessage(error.message);
          setRecords([]);
          setTotalCount(0);
          setInstallerBillRows([]);
          setFinancialBalanceTotals(EMPTY_FINANCIAL_BALANCE_TOTALS);
        }
        return;
      }

      setFeatureReady(true);

      const { data: balanceSummaryRows, error: balanceSummaryError } =
        await withPortalDataTimeout(
          supabase.from("customer_financials").select("customer_id, balance_due").limit(10000),
          "Financial balance summary"
        );

      if (balanceSummaryError) {
        console.error("Financial balance summary load error:", balanceSummaryError);
      } else {
        const balances = (balanceSummaryRows as Pick<FinancialRow, "customer_id" | "balance_due">[]) ?? [];
        setFinancialBalanceTotals(summarizeFinancialBalanceTotals(balances));
      }

      const { data: installerBillsData, error: installerBillsError } =
        await withPortalDataTimeout(
          supabase
            .from("installer_pay_reviews")
            .select(
              "id, job_id, installer_id, work_date, status, estimated_pay, approved_pay, review_notes, approved_at, exported_at, installers(id, name, company), jobs(id, job_number, customers(name))"
            )
            .order("work_date", { ascending: false, nullsFirst: false })
            .limit(500),
          "Installer bill ledger"
        );

      if (installerBillsError) {
        if (
          !isMissingRelationError(installerBillsError, "installer_pay_reviews") &&
          !isMissingOptionalRelation(installerBillsError)
        ) {
          console.error("Installer bill ledger load error:", installerBillsError);
        }
        setInstallerBillRows([]);
      } else {
        let rows = initializeInstallerBillRows((installerBillsData as InstallerBillRow[]) ?? []);
        const installerBillJobIds = Array.from(new Set(rows.map((row) => row.job_id).filter(Boolean)));

        if (installerBillJobIds.length > 0) {
          const { data: jobPosRows, error: jobPosError } = await withPortalDataTimeout(
            supabase
              .from("job_pos")
              .select("id, job_id, po_number, installer_id, schedule_date")
              .in("job_id", installerBillJobIds),
            "Installer bill PO labels"
          );

          if (jobPosError && !isMissingRelationError(jobPosError, "job_pos")) {
            console.error("Installer bill PO label load error:", jobPosError);
          } else {
            rows = attachInstallerBillJobPoRows(rows, (jobPosRows as InstallerBillJobPoRow[]) ?? []);
          }
        }

        setInstallerBillRows(rows);
      }

      const financialRows = (data as FinancialRow[]) ?? [];
      const customerIds = Array.from(
        new Set(financialRows.map((row) => row.customer_id).filter(Boolean))
      );
      let jobSummaries = new Map<string, JobSummary>();
      let openInvoiceRefsByCustomer = new Map<string, { refs: string[]; count: number }>();

      if (customerIds.length > 0) {
        const [
          { data: jobsData, error: jobsError },
          { data: openInvoicesData, error: openInvoicesError },
        ] = await withPortalDataTimeout(
          Promise.all([
            supabase
              .from("jobs")
              .select("id, customer_id, status, closed_out_at, closeout_state")
              .in("customer_id", customerIds)
              .limit(10000),
            supabase
              .from("invoices")
              .select("customer_id, invoice_number, xero_invoice_id, balance_due, invoice_status")
              .in("customer_id", customerIds)
              .gt("balance_due", 0.01)
              .order("balance_due", { ascending: false, nullsFirst: false }),
          ]),
          "Financial related context"
        );

        if (jobsError) {
          console.error("Financial job summary load error:", jobsError);
        } else {
          jobSummaries = summarizeCustomerJobs((jobsData as CustomerJobCountRow[]) ?? []);
        }

        if (openInvoicesError) {
          if (!isMissingRelationError(openInvoicesError, "invoices")) {
            console.error("Financial open invoice refs load error:", openInvoicesError);
          }
        } else {
          openInvoiceRefsByCustomer = buildOpenInvoiceRefsByCustomer(
            (openInvoicesData as FinancialOpenInvoiceReferenceRow[]) ?? []
          );
        }
      }

      setRecords(
        attachFinancialRelatedContext({
          rows: financialRows,
          jobSummaries,
          openInvoiceRefsByCustomer,
        })
      );
      setTotalCount(count || 0);
    } catch (error) {
      console.error("Financial balances load failure:", error);
      setRecords([]);
      setTotalCount(0);
      setInstallerBillRows([]);
      setFinancialBalanceTotals(EMPTY_FINANCIAL_BALANCE_TOTALS);
      setMessage(getPortalAsyncErrorMessage(error, "Financial balances could not be loaded."));
    } finally {
      setLoading(false);
    }
  }, [balanceFilter, page, search, statusFilter]);

  const loadCustomers = useCallback(async () => {
    try {
      const { data, error } = await withPortalDataTimeout(
        supabase
          .from("customers")
          .select("id, name, phone, email, address, city, state, zip")
          .order("name", { ascending: true })
          .limit(10000),
        "Financial customer list"
      );

      if (!error) setCustomers((data as CustomerOption[]) ?? []);
    } catch (error) {
      console.error("Financial customer list load failure:", error);
      setCustomers([]);
    }
  }, []);

  useEffect(() => {
    if (!portalIdentity.loading && !portalIdentity.authenticated) {
      router.push("/login");
    }
  }, [portalIdentity.authenticated, portalIdentity.loading, router]);

  useEffect(() => {
    if (portalIdentity.loading || !portalIdentity.authenticated || !canViewFinancials) {
      return;
    }

    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled) {
        void Promise.all([loadCustomers(), loadFinancials()]);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [
    canViewFinancials,
    loadCustomers,
    loadFinancials,
    portalIdentity.authenticated,
    portalIdentity.loading,
  ]);

  async function loadExistingImportedInvoiceIdsForPreview(preview: XeroImportPreview) {
    const previewInvoiceIds = new Set(
      getPreviewInvoices(preview).map((invoice) => cleanDisplayValue(invoice.invoiceId)).filter(Boolean)
    );
    if (previewInvoiceIds.size === 0) return [];

    const { data, error } = await withPortalDataTimeout(
      supabase
        .from("invoices")
        .select("invoice_number, xero_invoice_id")
        .limit(10000),
      "Load existing Xero financial records"
    );

    if (error) {
      if (!isMissingRelationError(error, "invoices")) {
        console.error("Existing Xero financial record load failed:", error);
      }
      return [];
    }

    return Array.from(
      new Set(
        ((data || []) as Array<{ invoice_number: string | null; xero_invoice_id: string | null }>)
          .flatMap((invoice) => [invoice.invoice_number, invoice.xero_invoice_id])
          .map(cleanDisplayValue)
          .filter((invoiceId) => invoiceId && previewInvoiceIds.has(invoiceId))
      )
    );
  }

  async function loadXeroInvoiceJobMatchesForPreview(preview: XeroImportPreview) {
    const matchedGroups = preview.matched.filter((group) => group.customerId);
    if (matchedGroups.length === 0) return [];

    const { data: jobsData, error: jobsError } = await withPortalDataTimeout(
      supabase
        .from("jobs")
        .select("id, customer_id, created_at, job_number, install_address, install_date, final_install_date, material_type, material_details, quantity, unit, notes")
        .limit(10000),
      "Load jobs for Xero financial matching"
    );

    if (jobsError) {
      console.error("Xero job match load failed:", jobsError);
      return [];
    }

    const existingJobs = (jobsData || []) as ExistingJobForImport[];
    const existingJobIds = existingJobs.map((job) => job.id);
    const existingLineItemsByJobId = new Map<string, ExistingJobLineForImport[]>();

    if (existingJobIds.length > 0) {
      const { data: lineItemsData, error: lineItemsError } = await withPortalDataTimeout(
        supabase
          .from("job_line_items")
          .select("job_id, line_scope, material_type, material_label, line_details, quantity, unit")
          .in("job_id", existingJobIds),
        "Load job lines for Xero financial matching"
      );

      if (lineItemsError && !isMissingRelationError(lineItemsError, "job_line_items")) {
        console.error("Xero job line match load failed:", lineItemsError);
      }

      ((lineItemsData || []) as ExistingJobLineForImport[]).forEach((line) => {
        const currentLines = existingLineItemsByJobId.get(line.job_id) || [];
        currentLines.push(line);
        existingLineItemsByJobId.set(line.job_id, currentLines);
      });
    }

    return buildXeroInvoiceJobMatchesForPreview({
      existingJobs,
      existingLineItemsByJobId,
      preview,
    });
  }

  async function saveCustomerFinancialSnapshots(payload: CustomerFinancialImportRow[], label: string) {
    if (payload.length === 0) return null;

    const { error } = await withPortalDataTimeout(
      supabase.from("customer_financials").upsert(payload, {
        onConflict: "customer_id",
      }),
      label
    );

    if (!error) return null;
    if (!isMissingUpsertConstraintError(error)) return error;

    for (const row of payload) {
      const { data: existing, error: lookupError } = await withPortalDataTimeout(
        supabase
          .from("customer_financials")
          .select("id")
          .eq("customer_id", row.customer_id)
          .limit(1),
        `${label} fallback lookup`
      );

      if (lookupError) return lookupError;

      if ((existing || []).length > 0) {
        const { error: updateError } = await withPortalDataTimeout(
          supabase
            .from("customer_financials")
            .update(row)
            .eq("customer_id", row.customer_id),
          `${label} fallback update`
        );
        if (updateError) return updateError;
      } else {
        const { error: insertError } = await withPortalDataTimeout(
          supabase.from("customer_financials").insert(row),
          `${label} fallback insert`
        );
        if (insertError) return insertError;
      }
    }

    return null;
  }

  async function saveInvoiceRows(payload: InvoiceImportRow[], label: string) {
    if (payload.length === 0) return null;

    const { error } = await withPortalDataTimeout(
      supabase.from("invoices").upsert(payload, {
        onConflict: "invoice_number",
      }),
      label
    );

    if (!error) return null;
    if (!isMissingUpsertConstraintError(error)) return error;

    for (const row of payload) {
      const invoiceNumber = cleanDisplayValue(row.invoice_number);
      const { data: existing, error: lookupError } = await withPortalDataTimeout(
        supabase
          .from("invoices")
          .select("id")
          .eq("invoice_number", invoiceNumber)
          .limit(100),
        `${label} fallback lookup`
      );

      if (lookupError) return lookupError;

      if ((existing || []).length > 0) {
        const { error: updateError } = await withPortalDataTimeout(
          supabase
            .from("invoices")
            .update(row)
            .eq("invoice_number", invoiceNumber),
          `${label} fallback update`
        );
        if (updateError) return updateError;
      } else {
        const { error: insertError } = await withPortalDataTimeout(
          supabase.from("invoices").insert(row),
          `${label} fallback insert`
        );
        if (insertError) return insertError;
      }
    }

    return null;
  }

  async function rebuildCustomerFinancialSnapshotFromInvoices(targetCustomerId: string, label: string) {
    const { data, error } = await withPortalDataTimeout(
      supabase
        .from("invoices")
        .select(
          "invoice_number, xero_invoice_id, invoice_status, invoice_total, amount_paid, balance_due, xero_contact_name, xero_contact_email, notes, last_synced_at, updated_at, created_at"
        )
        .eq("customer_id", targetCustomerId)
        .limit(1000),
      `${label} invoice rollup`
    );

    if (error) return { error, payload: null };

    const invoices = ((data as FinancialInvoiceRollupRow[]) ?? []);
    const payload = buildCustomerFinancialSnapshotPayloadFromInvoices({
      fallbackLastSyncedAt: new Date().toISOString(),
      invoices,
      targetCustomerId,
    });

    return {
      error: await saveCustomerFinancialSnapshots([payload], label),
      payload,
    };
  }

  async function persistXeroImportBatch(preview: XeroImportPreview, note: string) {
    const invoices = getPreviewInvoices(preview);
    if (invoices.length === 0) return null;
    const importedInvoiceIds = new Set(preview.matched.flatMap((group) => group.invoices.map((invoice) => invoice.invoiceId)));
    const jobMatchesByInvoice = new Map(preview.invoiceJobMatches.map((match) => [match.invoiceId, match]));

    const { data: batch, error: batchError } = await withPortalDataTimeout(
      supabase
        .from("import_batches")
        .insert({
          source_type: "xero_sales_invoices",
          source_name: "xero_csv",
          source_filename: preview.fileName,
          row_count: preview.sourceRows,
          success_count: importedInvoiceIds.size,
          failure_count: invoices.length - importedInvoiceIds.size,
          notes: note,
        })
        .select("id")
        .single(),
      "Save Xero import batch"
    );

    if (batchError) {
      if (isMissingRelationError(batchError, "import_batches")) return null;
      return batchError;
    }

    const { error: rowsError } = await withPortalDataTimeout(
      supabase.from("import_rows").insert(
        invoices.map((invoice) => ({
          batch_id: batch.id,
          external_id: invoice.invoiceId,
          target_table: importedInvoiceIds.has(invoice.invoiceId) ? "invoices" : "xero_invoice_import_review",
          target_id: jobMatchesByInvoice.get(invoice.invoiceId)?.jobId ?? null,
          row_status: importedInvoiceIds.has(invoice.invoiceId) ? "imported" : "needs_review",
          raw_payload: {
            ...invoice,
            sourceFileName: preview.fileName,
            jobMatch: jobMatchesByInvoice.get(invoice.invoiceId) ?? null,
            reviewReason: importedInvoiceIds.has(invoice.invoiceId) ? null : "No existing customer match.",
          },
        }))
      ),
      "Save Xero import rows"
    );

    if (rowsError && !isMissingRelationError(rowsError, "import_rows")) {
      return rowsError;
    }

    return null;
  }

  async function handleSaveFinancial(e: FormEvent) {
    e.preventDefault();
    if (!canWork) {
      setMessage("Read-only access cannot change financial records.");
      return;
    }

    const saveModel = buildFinancialManualBalanceSaveModel({
      amountPaid,
      balanceDue,
      customerId,
      customers,
      invoiceStatus,
      invoiceTotal,
      lastSyncedAt: new Date().toISOString(),
      manualAdjustmentAmount,
      manualAdjustmentMode,
      manualAdjustmentNote,
      manualBalanceEditing,
      selectedFinancialId,
      selectedManualBalanceRow,
      xeroContactId,
      xeroInvoiceId,
    });

    if (!saveModel.ok) {
      setMessage(saveModel.error);
      return;
    }

    setSaving(true);
    setMessage("");

    try {
      const { error: invoiceUpdateError } = await withPortalDataTimeout(
        supabase
          .from("invoices")
          .update(saveModel.invoicePayload)
          .eq("id", saveModel.selectedFinancialId),
        "Save manual balance adjustment invoice"
      );

      if (invoiceUpdateError) throw invoiceUpdateError;

      const { error: rollupError } = await rebuildCustomerFinancialSnapshotFromInvoices(
        saveModel.customerId,
        "Refresh customer financial rollup"
      );

      if (rollupError) throw rollupError;

      closeManualBalanceModal();
      await loadFinancials();
      setMessage("Manual balance adjustment saved.");
    } catch (error) {
      console.error("Financial snapshot save failed:", error);
      setMessage(getPortalAsyncErrorMessage(error, "Manual balance adjustment could not be saved."));
    } finally {
      setSaving(false);
    }
  }

  async function handleXeroFileSelected(event: ChangeEvent<HTMLInputElement>) {
    if (!canWork) {
      setMessage("Read-only access cannot import financial records.");
      return;
    }
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    if (!file.name.toLowerCase().endsWith(".csv")) {
      setMessage("Use the Xero sales invoice CSV export for this importer.");
      return;
    }

    const text = await file.text();
    const rows = parseCsvText(text);
    const basePreview = buildXeroPreview(rows, customers, file.name);
    const existingImportedInvoiceIds = await loadExistingImportedInvoiceIdsForPreview(basePreview);
    const invoiceJobMatches = await loadXeroInvoiceJobMatchesForPreview(basePreview);
    const preview = {
      ...basePreview,
      existingImportedInvoiceIds,
      invoiceJobMatches,
    };
    setImportPreview(preview);
    const previewInvoiceCount = getPreviewInvoices(preview).length;
    setMessage(
      buildXeroImportPreviewMessage({
        previewInvoiceCount,
        matchedCustomerCount: preview.matched.length,
        unmatchedCustomerCount: preview.unmatched.length,
        matchedJobLinkCount: invoiceJobMatches.length,
        existingFinancialRecordCount: existingImportedInvoiceIds.length,
      })
    );
  }

  async function handleImportMatchedFinancialRecords() {
    if (!canWork) {
      setMessage("Read-only access cannot change financial records.");
      return;
    }
    if (!importPreview || getPreviewInvoices(importPreview).length === 0) return;

    setImporting(true);
    setMessage("");

    try {
      const resolvedGroups = importPreview.matched.filter((group) => group.customerId);

      if (resolvedGroups.length === 0) {
        const batchError = await persistXeroImportBatch(
          importPreview,
          "Financial-record import preview only. No existing customer matches were found; no portal jobs or customers were created."
        );
        if (batchError) throw batchError;
        setImportPreview(null);
        setMessage("No financial records were imported because this CSV had no existing customer matches. Rows were saved for review.");
        return;
      }

      const invoicePayload = buildInvoicePayload(
        resolvedGroups,
        importPreview.fileName,
        importPreview.invoiceJobMatches
      );
      if (invoicePayload.length > 0) {
        const invoiceError = await saveInvoiceRows(invoicePayload, "Import Xero financial records");

        if (invoiceError) {
          throw invoiceError;
        }
      }

      const affectedCustomerIds = Array.from(
        new Set(resolvedGroups.map((group) => group.customerId).filter((id): id is string => Boolean(id)))
      );
      const financialPayload: CustomerFinancialSnapshotPayload[] = [];

      for (const customerId of affectedCustomerIds) {
        const { error: financeError, payload } = await rebuildCustomerFinancialSnapshotFromInvoices(
          customerId,
          "Import Xero financial balances"
        );
        if (financeError) throw financeError;
        if (payload) financialPayload.push(payload);
      }

      const syncedInvoices = resolvedGroups.flatMap((group) => group.invoices);
      const paidOrClearCount = syncedInvoices.filter(
        (invoice) => isInvoicePaidInFull(invoice) || Math.abs(roundMoney(invoice.due)) <= 0.01
      ).length;
      const creditTotal = roundMoney(
        syncedInvoices.reduce(
          (sum, invoice) => sum + (roundMoney(invoice.due) < -0.01 ? Math.abs(roundMoney(invoice.due)) : 0),
          0
        )
      );
      const openBalanceAfterSync = financialPayload.reduce(
        (sum, row) => sum + Number(row.balance_due || 0),
        0
      );
      const openCustomerCount = financialPayload.filter((row) => Number(row.balance_due || 0) > 0.01).length;

      const batchError = await persistXeroImportBatch(
        importPreview,
        "Financial-record import from Xero CSV. Unmatched rows were held for review; no portal jobs or customers were created."
      );
      if (batchError) {
        throw batchError;
      }

      setImportPreview(null);
      await loadFinancials();
      setMessage(
        buildXeroImportResultMessage({
          invoiceUpdateCount: invoicePayload.length,
          paidOrClearCount,
          creditTotal,
          openBalanceAfterSync,
          openDueCustomerCount: openCustomerCount,
          matchedJobLinkCount: importPreview.invoiceJobMatches.length,
          unmatchedCustomerCount: importPreview.unmatched.length,
        })
      );
    } catch (error) {
      console.error("Xero financial import failed:", error);
      setMessage(getPortalAsyncErrorMessage(error, "Xero financial records could not be imported."));
    } finally {
      setImporting(false);
    }
  }

  if (portalIdentity.loading) return <AuthStateScreen state="checking" />;

  if (!portalIdentity.authenticated) return <AuthStateScreen state="redirecting" />;

  return (
    <AppShell title="Financials" userEmail={portalIdentity.userEmail}>
      <div className="space-y-4">
        {!canViewFinancials ? (
          <RestrictedAccessPanel
            role={portalIdentity.role}
            title="Financials are not available for your role"
            detail="Balance controls and imported invoice data stay inside operational and read-only portal access."
          />
        ) : (
          <>
        <FinancialsOverviewSection
          collectionQueue={collectionQueue}
          financialBalanceTotals={financialBalanceTotals}
          installerBillSummary={installerBillSummary}
          totals={totals}
          onViewOpenBalances={openBalanceQueue}
        />

        {message ? <FeedbackMessage>{message}</FeedbackMessage> : null}

        {!featureReady ? (
          <FinancialFeatureSetupPanel message={getOptionalFeatureMessage("Customer financial tracking")} />
        ) : (
          <>
            <CustomerReceivablesSection
              collectionQueue={collectionQueue}
              loading={loading}
              onOpenManualBalance={openManualBalanceModal}
              onViewOpenBalances={openBalanceQueue}
            />

            <FinancialsInstallerBillsSection
              installerBillSummary={installerBillSummary}
              installerBillWeekRollups={installerBillWeekRollups}
              installerBillYearFilter={installerBillYearFilter}
              installerBillYears={installerBillYears}
              loading={loading}
              search={installerBillSearch}
              statusFilter={installerBillStatusFilter}
              visibleInstallerBillWeekRollups={visibleInstallerBillWeekRollups}
              onSearchChange={setInstallerBillSearch}
              onStatusFilterChange={setInstallerBillStatusFilter}
              onYearFilterChange={setInstallerBillYearFilter}
            />

            {!canWork && <FinancialViewOnlyNotice />}

            <FinancialImportSection
              canImportPreview={Boolean(importPreview && getPreviewInvoices(importPreview).length > 0)}
              canWork={canWork}
              importGaps={importGaps}
              importImpact={importImpact}
              importing={importing}
              importPreview={importPreview}
              loading={loading}
              recordCount={records.length}
              onClearPreview={() => setImportPreview(null)}
              onExportCurrentView={handleExportFinancialPage}
              onFileSelected={handleXeroFileSelected}
              onImportMatchedRecords={() => void handleImportMatchedFinancialRecords()}
            />
          </>
        )}

        {balanceQueueModalOpen && (
          <FinancialBalanceQueueModal
            balanceFilter={balanceFilter}
            financialSearchSuggestions={financialSearchSuggestions}
            loading={loading}
            page={page}
            records={records}
            search={search}
            statusFilter={statusFilter}
            totalCount={totalCount}
            totalPages={totalPages}
            totals={totals}
            onBalanceFilterChange={setBalanceFilter}
            onClose={closeBalanceQueueModal}
            onOpenManualBalance={openManualBalanceModal}
            onPageChange={setPage}
            onSearchChange={updateFinancialSearch}
            onStatusFilterChange={setStatusFilter}
          />
        )}

        {manualBalanceModalOpen && (
          <FinancialManualBalanceModal
            amountPaid={amountPaid}
            balanceDue={balanceDue}
            canWork={canWork}
            invoiceStatus={invoiceStatus}
            invoiceTotal={invoiceTotal}
            manualAdjustmentAmount={manualAdjustmentAmount}
            manualAdjustmentMode={manualAdjustmentMode}
            manualAdjustmentNote={manualAdjustmentNote}
            manualBalanceEditing={manualBalanceEditing}
            manualBalanceHistoryRows={manualBalanceHistoryRows}
            manualBalanceOptions={manualBalanceOptions}
            manualBalanceRowsLoading={manualBalanceRowsLoading}
            saving={saving}
            selectedFinancialId={selectedFinancialId}
            selectedManualBalanceContext={selectedManualBalanceContext}
            selectedManualBalanceCustomerName={selectedManualBalanceCustomerName}
            selectedManualBalanceRow={selectedManualBalanceRow}
            xeroInvoiceId={xeroInvoiceId}
            onAmountPaidChange={setAmountPaid}
            onApplyManualAdjustment={applyManualAdjustment}
            onBalanceDueChange={setBalanceDue}
            onCancelEdit={() => selectedManualBalanceRow && populateManualBalanceFromRow(selectedManualBalanceRow)}
            onClose={closeManualBalanceModal}
            onInvoiceStatusChange={setInvoiceStatus}
            onInvoiceTotalChange={setInvoiceTotal}
            onManualAdjustmentNoteChange={setManualAdjustmentNote}
            onSelectFinancialId={handleManualBalanceRowChange}
            onStartEdit={() => setManualBalanceEditing(true)}
            onSubmit={handleSaveFinancial}
            onXeroInvoiceIdChange={setXeroInvoiceId}
          />
        )}

          </>
        )}
      </div>
    </AppShell>
  );
}
