"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import AppShell from "@/components/app-shell";
import AuthStateScreen from "@/components/auth-state-screen";
import { LoadingPanel } from "@/components/feedback-state";
import {
  PurchaseOrdersWorkspace,
  cleanPurchaseOrderValue,
  getPurchaseOrderCustomerName,
  getPurchaseOrderStatusLabel,
  isPurchaseOrderDispatched,
  isPurchaseOrderDueForCloseout,
  isPurchaseOrderScheduled,
  matchesPurchaseOrderQuickFilter,
  type InstallerRow,
  type JobPoRow,
  type JobRow,
  type PoQuickFilter,
} from "@/components/purchase-orders-page-ui";
import RestrictedAccessPanel from "@/components/restricted-access-panel";
import { isMissingRelationError } from "@/lib/customer-financials";
import { formatJobNumber } from "@/lib/job-workflow";
import { getPortalAsyncErrorMessage, withPortalDataTimeout } from "@/lib/portal-async";
import { portalHasMinRole, usePortalIdentity } from "@/lib/portal-role";
import { supabase } from "@/lib/supabase";

export default function PurchaseOrdersPage() {
  const identity = usePortalIdentity();
  const canView = portalHasMinRole(identity.role, "office_staff");
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [poAvailable, setPoAvailable] = useState(true);
  const [rows, setRows] = useState<JobPoRow[]>([]);
  const [jobs, setJobs] = useState<JobRow[]>([]);
  const [installers, setInstallers] = useState<InstallerRow[]>([]);
  const [statusFilter, setStatusFilter] = useState("All");
  const [quickFilter, setQuickFilter] = useState<PoQuickFilter>("all");
  const [search, setSearch] = useState("");

  const loadPurchaseOrders = useCallback(async () => {
    if (!canView || !identity.authenticated) return;

    setLoading(true);
    setMessage("");

    try {
      const { data: poData, error: poError } = await withPortalDataTimeout(
        supabase
          .from("job_pos")
          .select("id, job_id, po_number, po_type, material_type, material_label, status, installer_id, schedule_date, arrival_window, include_in_packet, packet_printed_at, dispatched_at, closed_out_at, created_at")
          .order("schedule_date", { ascending: false, nullsFirst: false })
          .order("created_at", { ascending: false })
          .limit(200),
        "Purchase order work order rows"
      );

      if (poError) {
        if (isMissingRelationError(poError, "job_pos")) {
          setPoAvailable(false);
          setRows([]);
          return;
        }
        setMessage(poError.message);
        setRows([]);
        return;
      }

      const poRows = (poData as JobPoRow[]) ?? [];
      setRows(poRows);
      setPoAvailable(true);

      const jobIds = Array.from(new Set(poRows.map((row) => row.job_id).filter(Boolean)));
      const installerIds = Array.from(new Set(poRows.map((row) => row.installer_id).filter(Boolean))) as string[];

      if (jobIds.length > 0) {
        const { data: jobData, error: jobError } = await withPortalDataTimeout(
          supabase
            .from("jobs")
            .select("id, job_number, install_address, customers(id, name)")
            .in("id", jobIds),
          "Purchase order linked jobs"
        );

        if (jobError) {
          console.warn("Purchase order linked job load error:", jobError);
          setJobs([]);
        } else {
          setJobs((jobData as JobRow[]) ?? []);
        }
      } else {
        setJobs([]);
      }

      if (installerIds.length > 0) {
        const { data: installerData, error: installerError } = await withPortalDataTimeout(
          supabase.from("installers").select("id, name").in("id", installerIds),
          "Purchase order linked installers"
        );

        if (installerError) {
          console.warn("Purchase order linked installer load error:", installerError);
          setInstallers([]);
        } else {
          setInstallers((installerData as InstallerRow[]) ?? []);
        }
      } else {
        setInstallers([]);
      }
    } catch (error) {
      setMessage(getPortalAsyncErrorMessage(error, "Purchase orders could not be loaded."));
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [canView, identity.authenticated]);

  useEffect(() => {
    void loadPurchaseOrders();
  }, [loadPurchaseOrders]);

  const jobMap = useMemo(() => new Map(jobs.map((job) => [job.id, job])), [jobs]);
  const installerMap = useMemo(() => new Map(installers.map((installer) => [installer.id, installer])), [installers]);
  const statusOptions = useMemo(
    () => ["All", ...Array.from(new Set(rows.map((row) => getPurchaseOrderStatusLabel(row)))).sort()],
    [rows]
  );

  const filteredRows = useMemo(() => {
    const normalizedSearch = search.toLowerCase().trim();
    return rows.filter((row) => {
      const job = jobMap.get(row.job_id);
      const installer = row.installer_id ? installerMap.get(row.installer_id) : null;
      const status = getPurchaseOrderStatusLabel(row);
      if (!matchesPurchaseOrderQuickFilter(row, quickFilter)) return false;
      if (statusFilter !== "All" && status !== statusFilter) return false;
      if (!normalizedSearch) return true;
      return [
        row.po_number,
        row.po_type,
        row.material_type,
        row.material_label,
        status,
        cleanPurchaseOrderValue(
          job?.job_number === null || job?.job_number === undefined ? "" : formatJobNumber(job.job_number)
        ),
        getPurchaseOrderCustomerName(job),
        job?.install_address,
        installer?.name,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(normalizedSearch);
    });
  }, [installerMap, jobMap, quickFilter, rows, search, statusFilter]);

  const scheduledCount = rows.filter(isPurchaseOrderScheduled).length;
  const dispatchedCount = rows.filter(isPurchaseOrderDispatched).length;
  const closeoutCount = rows.filter(isPurchaseOrderDueForCloseout).length;
  const summaryFilters: Array<{ id: PoQuickFilter; label: string; value: number }> = [
    { id: "all", label: "Work Orders", value: rows.length },
    { id: "scheduled", label: "Scheduled", value: scheduledCount },
    { id: "closeout", label: "Needs Closeout", value: closeoutCount },
    { id: "dispatched", label: "Dispatched", value: dispatchedCount },
  ];

  if (identity.loading) return <AuthStateScreen state="checking" />;
  if (!identity.authenticated) return <AuthStateScreen state="redirecting" />;

  return (
    <AppShell title="PO / Work Orders" userEmail={identity.userEmail}>
      {!canView ? (
        <RestrictedAccessPanel
          role={identity.role}
          title="PO / work-order records are not available for your role"
          detail="Work-order records stay inside office access."
        />
      ) : loading ? (
        <LoadingPanel label="Loading work orders..." />
      ) : (
        <PurchaseOrdersWorkspace
          message={message}
          poAvailable={poAvailable}
          filteredRows={filteredRows}
          jobMap={jobMap}
          installerMap={installerMap}
          statusOptions={statusOptions}
          statusFilter={statusFilter}
          quickFilter={quickFilter}
          search={search}
          summaryFilters={summaryFilters}
          onStatusFilterChange={setStatusFilter}
          onQuickFilterChange={setQuickFilter}
          onSearchChange={setSearch}
        />
      )}
    </AppShell>
  );
}
