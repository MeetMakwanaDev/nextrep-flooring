"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import AppShell from "@/components/app-shell";
import AuthStateScreen from "@/components/auth-state-screen";
import { CustomerDirectoryWorkspace } from "@/components/customers-page-ui";
import RestrictedAccessPanel from "@/components/restricted-access-panel";
import {
  CUSTOMER_RESULT_LIMIT,
  filterCustomerDirectoryRows,
  getCustomerDirectorySuggestions,
  getInvoiceReference,
  type CustomerDirectoryFilter,
  type CustomerJobRow,
  type CustomerRow,
  type CustomerSearchRow,
} from "@/lib/customers-page-helpers";
import { cleanDisplayValue } from "@/lib/job-workflow";
import { getDisplayPhone, getPhoneFieldIssue } from "@/lib/contact-fields";
import { getPortalAsyncErrorMessage, withPortalDataTimeout } from "@/lib/portal-async";
import { portalCanViewOperations, portalCanWork, usePortalIdentity } from "@/lib/portal-role";
import { summarizeCustomerJobs } from "@/lib/customer-workspace";
import {
  aggregateCustomerBalances,
  isInvoiceOpen,
  isInvoiceOverdue,
  isMissingRelationError,
  mergeInvoicesWithFinancialFallback,
  type InvoiceRow,
  type FinancialSnapshotRow,
} from "@/lib/customer-financials";
import { JOB_INVOICE_SELECT } from "@/lib/job-financial-invoices";
import { supabase } from "@/lib/supabase";

type CustomerContactRow = {
  customer_id: string;
  full_name: string | null;
  is_primary: boolean | null;
  created_at?: string | null;
};

export default function CustomersPage() {
  return (
    <Suspense fallback={<AuthStateScreen state="loading" />}>
      <CustomersPageContent />
    </Suspense>
  );
}

function CustomersPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [loading, setLoading] = useState(true);
  const [customers, setCustomers] = useState<CustomerRow[]>([]);
  const [customerContacts, setCustomerContacts] = useState<CustomerContactRow[]>([]);
  const [jobs, setJobs] = useState<CustomerJobRow[]>([]);
  const [invoices, setInvoices] = useState<InvoiceRow[]>([]);
  const [financialSnapshots, setFinancialSnapshots] = useState<FinancialSnapshotRow[]>([]);
  const [search, setSearch] = useState("");
  const [directoryFilter, setDirectoryFilter] = useState<CustomerDirectoryFilter>("all");
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const portalIdentity = usePortalIdentity();
  const canViewCustomers = portalCanViewOperations(portalIdentity.role, portalIdentity.roleSource);
  const canWork = portalCanWork(portalIdentity.role, portalIdentity.roleSource);

  const loadWorkspace = useCallback(async () => {
    setLoading(true);
    setMessage("");

    try {
      const [
        { data: customersData, error: customersError },
        { data: contactsData, error: contactsError },
        { data: jobsData, error: jobsError },
        { data: invoicesData, error: invoicesError },
        { data: snapshotsData, error: snapshotsError },
      ] = await withPortalDataTimeout(
        Promise.all([
          supabase
            .from("customers")
            .select("id, name, phone, email, address, city, state, notes")
            .order("name", { ascending: true }),
          supabase
            .from("customer_contacts")
            .select("customer_id, full_name, is_primary, created_at")
            .order("is_primary", { ascending: false })
            .order("created_at", { ascending: false }),
          supabase
            .from("jobs")
            .select(
              "id, customer_id, job_number, status, closeout_state, closed_out_at, customer_not_ready_until, job_phase, material_type, material_details, quantity, unit, install_address, material_received, installer_id, packet_printed_at, dispatched_at, install_date, completion_date"
            ),
          supabase
            .from("invoices")
            .select(JOB_INVOICE_SELECT)
            .order("invoice_date", { ascending: false }),
          supabase
            .from("customer_financials")
            .select(
              "id, customer_id, xero_contact_id, xero_invoice_id, invoice_total, amount_paid, balance_due, invoice_status, last_synced_at, created_at"
            ),
        ]),
        "Customer search"
      );

      if (customersError) {
        setCustomers([]);
        setMessage(customersError.message);
      } else {
        setCustomers((customersData as CustomerRow[]) ?? []);
      }

      if (contactsError) {
        setCustomerContacts([]);
        if (!isMissingRelationError(contactsError, "customer_contacts")) {
          console.warn("Customer contact context load issue:", contactsError.message);
        }
      } else {
        setCustomerContacts((contactsData as CustomerContactRow[]) ?? []);
      }

      if (jobsError) {
        setJobs([]);
        setMessage((current) => current || jobsError.message);
      } else {
        setJobs((jobsData as CustomerJobRow[]) ?? []);
      }

      if (invoicesError) {
        setInvoices([]);
        if (!isMissingRelationError(invoicesError, "invoices")) {
          console.warn("Customer invoice context load issue:", invoicesError.message);
        }
      } else {
        setInvoices((invoicesData as InvoiceRow[]) ?? []);
      }

      if (snapshotsError) {
        setFinancialSnapshots([]);
        if (!isMissingRelationError(snapshotsError, "customer_financials")) {
          console.warn("Customer financial snapshot load issue:", snapshotsError.message);
        }
      } else {
        setFinancialSnapshots((snapshotsData as FinancialSnapshotRow[]) ?? []);
      }
    } catch (error) {
      console.error("Customer search load failure:", error);
      setCustomers([]);
      setJobs([]);
      setInvoices([]);
      setFinancialSnapshots([]);
      setMessage(getPortalAsyncErrorMessage(error, "Customers could not be loaded."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!portalIdentity.loading && !portalIdentity.authenticated) {
      router.push("/login");
    }
  }, [portalIdentity.authenticated, portalIdentity.loading, router]);

  useEffect(() => {
    if (portalIdentity.loading || !portalIdentity.authenticated || !canViewCustomers) {
      return;
    }

    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled) {
        void loadWorkspace();
      }
    });

    return () => {
      cancelled = true;
    };
  }, [
    canViewCustomers,
    loadWorkspace,
    portalIdentity.authenticated,
    portalIdentity.loading,
  ]);

  useEffect(() => {
    setSearch(searchParams.get("search") ?? "");
  }, [searchParams]);

  const customerFinancialSummaries = useMemo(() => {
    const mergedInvoices = mergeInvoicesWithFinancialFallback(invoices, financialSnapshots);
    return new Map(
      aggregateCustomerBalances(customers, mergedInvoices).map((summary) => [
        summary.customerId,
        summary,
      ])
    );
  }, [customers, financialSnapshots, invoices]);

  const customerRows = useMemo(() => {
    const jobSummaryMap = summarizeCustomerJobs(jobs);
    const jobNumbersByCustomer = new Map<string, Array<number | null>>();
    const activityByCustomer = new Map<string, string>();
    const primaryContactByCustomer = new Map<string, string>();

    customerContacts.forEach((contact) => {
      if (!contact.customer_id || primaryContactByCustomer.has(contact.customer_id)) return;
      const contactName = cleanDisplayValue(contact.full_name);
      if (contactName) primaryContactByCustomer.set(contact.customer_id, contactName);
    });

    jobs.forEach((job) => {
      if (!job.customer_id) return;
      const existing = jobNumbersByCustomer.get(job.customer_id) ?? [];
      existing.push(job.job_number);
      jobNumbersByCustomer.set(job.customer_id, existing);

      const activityDate = job.completion_date || job.install_date || null;
      if (activityDate && activityDate > (activityByCustomer.get(job.customer_id) ?? "")) {
        activityByCustomer.set(job.customer_id, activityDate);
      }
    });

    return customers.map<CustomerSearchRow>((customer) => {
      const jobSummary = jobSummaryMap.get(customer.id);
      const financialSummary = customerFinancialSummaries.get(customer.id);
      const openInvoices = (financialSummary?.invoices ?? []).filter(isInvoiceOpen);
      const paidInvoices = (financialSummary?.invoices ?? [])
        .filter((invoice) => Number(invoice.amount_paid || 0) > 0)
        .sort((left, right) =>
          (right.invoice_date || right.last_synced_at || right.created_at || "").localeCompare(
            left.invoice_date || left.last_synced_at || left.created_at || ""
          )
        );
      const lastPaymentInvoice = paidInvoices[0] ?? null;
      const lastPaymentDate =
        lastPaymentInvoice?.invoice_date ?? lastPaymentInvoice?.last_synced_at ?? lastPaymentInvoice?.created_at ?? null;
      const openInvoiceRefs = Array.from(
        new Set(openInvoices.map(getInvoiceReference).filter(Boolean))
      ).slice(0, 3);
      const phone = getDisplayPhone(customer.phone);
      const lastActivityDate =
        activityByCustomer.get(customer.id) ??
        financialSummary?.lastInvoiceDate ??
        financialSummary?.lastSyncedAt ??
        null;

      return {
        customer: {
          ...customer,
          primary_contact_name: primaryContactByCustomer.get(customer.id) ?? null,
        },
        openJobs: jobSummary?.openJobs ?? 0,
        closedJobs: jobSummary?.closedJobs ?? 0,
        totalJobs: jobSummary?.totalJobs ?? 0,
        awaitingMaterialJobs: jobSummary?.awaitingMaterialJobs ?? 0,
        closeoutJobs: jobSummary?.closeoutJobs ?? 0,
        nextInstallDate: jobSummary?.nextInstallDate ?? null,
        lastInstallDate: jobSummary?.lastInstallDate ?? null,
        jobNumbers: (jobNumbersByCustomer.get(customer.id) ?? []).slice(0, 4),
        openBalanceDue: financialSummary?.openBalanceDue ?? 0,
        openInvoiceCount: financialSummary?.openInvoiceCount ?? 0,
        overdueInvoiceCount:
          openInvoices.filter((invoice) => isInvoiceOverdue(invoice)).length ||
          financialSummary?.overdueInvoiceCount ||
          0,
        openInvoiceRefs,
        lastActivityDate,
        lastPaymentDate,
        lastPaymentAmount: Number(lastPaymentInvoice?.amount_paid || 0),
        phoneMissing: !phone || Boolean(getPhoneFieldIssue(customer.phone)),
        emailMissing: !cleanDisplayValue(customer.email),
        addressMissing: !cleanDisplayValue(customer.address),
      };
    });
  }, [customerContacts, customerFinancialSummaries, customers, jobs]);

  const customerSearchSuggestions = useMemo(() => {
    return getCustomerDirectorySuggestions(customerRows, search);
  }, [customerRows, search]);

  const filteredCustomers = useMemo(() => {
    return filterCustomerDirectoryRows(customerRows, directoryFilter, search);
  }, [customerRows, directoryFilter, search]);

  const hasCustomerSearch = search.trim().length > 0;
  const visibleCustomers = hasCustomerSearch
    ? filteredCustomers.slice(0, CUSTOMER_RESULT_LIMIT)
    : filteredCustomers.slice(0, 12);
  const selectedCustomer =
    visibleCustomers.find((row) => row.customer.id === selectedCustomerId) ?? visibleCustomers[0] ?? null;
  const selectedCustomerJobs = useMemo(() => {
    if (!selectedCustomer) return [];
    return jobs
      .filter((job) => job.customer_id === selectedCustomer.customer.id)
      .sort((left, right) => {
        const leftDate = left.install_date || left.completion_date || "";
        const rightDate = right.install_date || right.completion_date || "";
        return rightDate.localeCompare(leftDate);
      })
      .slice(0, 3);
  }, [jobs, selectedCustomer]);

  useEffect(() => {
    if (visibleCustomers.length === 0) {
      setSelectedCustomerId(null);
      return;
    }

    if (!selectedCustomerId || !visibleCustomers.some((row) => row.customer.id === selectedCustomerId)) {
      setSelectedCustomerId(visibleCustomers[0].customer.id);
    }
  }, [selectedCustomerId, visibleCustomers]);

  if (portalIdentity.loading) return <AuthStateScreen state="checking" />;

  if (!portalIdentity.authenticated) return <AuthStateScreen state="redirecting" />;

  return (
    <AppShell title="Customers" userEmail={portalIdentity.userEmail}>
      <div className="space-y-4">
        {!canViewCustomers ? (
          <RestrictedAccessPanel
            role={portalIdentity.role}
            title="Customers are not available for your role"
            detail="Customer search and active-work history stay inside read-only and office portal access."
          />
        ) : (
          <>
            <CustomerDirectoryWorkspace
              canWork={canWork}
              message={message}
              loading={loading}
              directoryFilter={directoryFilter}
              onDirectoryFilterChange={setDirectoryFilter}
              search={search}
              onSearchChange={setSearch}
              searchSuggestions={customerSearchSuggestions}
              onSelectSuggestion={(suggestion) => {
                const customerId = suggestion.key?.replace(/^customer:/, "");
                if (customerId) setSelectedCustomerId(customerId);
              }}
              hasCustomerSearch={hasCustomerSearch}
              visibleCustomers={visibleCustomers}
              filteredCustomerCount={filteredCustomers.length}
              selectedCustomer={selectedCustomer}
              selectedCustomerJobs={selectedCustomerJobs}
              onSelectCustomer={setSelectedCustomerId}
            />
          </>
        )}
      </div>
    </AppShell>
  );
}
