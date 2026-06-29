"use client";

import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import AppShell from "@/components/app-shell";
import AuthStateScreen from "@/components/auth-state-screen";
import ConfirmationModal from "@/components/confirmation-modal";
import {
  CustomerAccountPulse,
  CustomerDocumentEmailModal,
  CustomerInvoiceSection,
  CustomerJobSection,
  CustomerProfileEditModal,
  CustomerProfilePanel,
  MiniMetric,
} from "@/components/customer-detail-ui";
import { EmptyPanel, FeedbackMessage, LoadingPanel } from "@/components/feedback-state";
import QueueFilterStrip, { type QueueFilterStripItem } from "@/components/queue-filter-strip";
import RestrictedAccessPanel from "@/components/restricted-access-panel";
import {
  aggregateCustomerBalances,
  formatCurrency,
  getFinancialSetupMessage,
  isMissingRelationError,
  mergeInvoicesWithFinancialFallback,
  summarizeInvoiceCollection,
  type FinancialSnapshotRow,
  type InvoiceRow,
} from "@/lib/customer-financials";
import {
  buildCustomerProfileSaveModel,
} from "@/lib/customer-profile-model";
import { JOB_INVOICE_SELECT } from "@/lib/job-financial-invoices";
import {
  enrichOperationalJobs,
  type JobLineItemRow,
} from "@/lib/operational-workspace";
import {
  countCustomerAwaitingMaterialJobs,
  countCustomerCloseoutJobs,
  countCustomerPaidInvoices,
  filterCustomerInvoicesByFocus,
  filterCustomerJobsByFocus,
  getCustomerAccountSignalSummary,
  getCustomerJobFocusHelper,
  getCustomerJobFocusTitle,
  getCustomerJobsWithDerived,
  isCustomerProfileFocus,
  type CustomerAccountActionTarget,
  type CustomerAccountSignal,
  type CustomerInvoiceFocus,
  type CustomerJobFocus,
  type CustomerJobWithDerived,
  type CustomerProfileFocus,
  type CustomerDetailJobPo as CustomerJobPo,
} from "@/lib/customer-detail-page-helpers";
import {
  getDisplayPhone,
  getCustomerNoteContactName,
  getMisfiledContactName,
  removeCustomerNoteContactLine,
} from "@/lib/contact-fields";
import { getPortalAsyncErrorMessage, withPortalDataTimeout } from "@/lib/portal-async";
import { portalCanDelete, portalCanViewOperations, portalCanWork, usePortalIdentity } from "@/lib/portal-role";
import { supabase } from "@/lib/supabase";
import { cleanDisplayValue } from "@/lib/job-workflow";
import { normalizePaymentTermsDays } from "@/lib/invoice-terms";

type Customer = {
  id: string;
  name: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  city?: string | null;
  state?: string | null;
  notes: string | null;
  payment_terms_days?: number | null;
};

type CustomerContact = {
  id: string;
  customer_id: string;
  full_name: string | null;
  email: string | null;
  phone: string | null;
  role_label: string | null;
  is_primary: boolean | null;
  notes: string | null;
};

type CustomerAddress = {
  id: string;
  customer_id: string;
  address_type: string | null;
  address_line_1: string | null;
  address_line_2: string | null;
  city: string | null;
  state: string | null;
  postal_code: string | null;
  is_primary: boolean | null;
};

type CustomerJob = {
  id: string;
  job_number: number | null;
  status: string | null;
  closeout_state: string | null;
  closed_out_at: string | null;
  customer_not_ready_until: string | null;
  job_phase: string | null;
  material_received: boolean | null;
  installer_id: string | null;
  packet_printed_at: string | null;
  dispatched_at: string | null;
  install_date: string | null;
  completion_date: string | null;
  material_type: string | null;
  quantity: number | null;
  unit: string | null;
  job_pos?: CustomerJobPo[] | null;
  line_items?: JobLineItemRow[] | null;
  installers?:
    | {
        name: string | null;
      }
    | {
        name: string | null;
      }[]
    | null;
};

export default function CustomerDetailPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const params = useParams();
  const customerId = params.id as string;
  const requestedProfileFocus = searchParams.get("focus");
  const requestedCustomerProfileFocus = isCustomerProfileFocus(requestedProfileFocus)
    ? requestedProfileFocus
    : undefined;

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteCustomerModalOpen, setDeleteCustomerModalOpen] = useState(false);
  const [deleteCustomerConfirmText, setDeleteCustomerConfirmText] = useState("");
  const [emailingJobId, setEmailingJobId] = useState<string | null>(null);
  const [customerDocumentsJob, setCustomerDocumentsJob] = useState<CustomerJobWithDerived | null>(null);
  const [message, setMessage] = useState("");
  const [financialSetupMissing, setFinancialSetupMissing] = useState(false);
  const [jobFocus, setJobFocus] = useState<CustomerJobFocus>("all");
  const [invoiceFocus, setInvoiceFocus] = useState<CustomerInvoiceFocus>("all");
  const [profileEditing, setProfileEditing] = useState(false);

  const [customer, setCustomer] = useState<Customer | null>(null);
  const [jobs, setJobs] = useState<CustomerJob[]>([]);
  const [invoices, setInvoices] = useState<InvoiceRow[]>([]);
  const [financialSnapshots, setFinancialSnapshots] = useState<FinancialSnapshotRow[]>([]);

  const [name, setName] = useState("");
  const [contactName, setContactName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("");
  const [state, setState] = useState("");
  const [customerNotes, setCustomerNotes] = useState("");
  const [paymentTermsDays, setPaymentTermsDays] = useState("0");
  const [primaryContact, setPrimaryContact] = useState<CustomerContact | null>(null);
  const [primaryAddress, setPrimaryAddress] = useState<CustomerAddress | null>(null);
  const customerNameInputRef = useRef<HTMLInputElement | null>(null);
  const customerContactInputRef = useRef<HTMLInputElement | null>(null);
  const customerPhoneInputRef = useRef<HTMLInputElement | null>(null);
  const customerEmailInputRef = useRef<HTMLInputElement | null>(null);
  const customerAddressInputRef = useRef<HTMLTextAreaElement | null>(null);
  const customerNotesInputRef = useRef<HTMLTextAreaElement | null>(null);
  const handledProfileFocusRef = useRef("");
  const portalIdentity = usePortalIdentity();
  const canViewCustomer = portalCanViewOperations(portalIdentity.role, portalIdentity.roleSource);
  const canWork = portalCanWork(portalIdentity.role, portalIdentity.roleSource);
  const canDelete = portalCanDelete(portalIdentity.role, portalIdentity.roleSource);

  const focusCustomerProfileField = useCallback(
    (preferred?: CustomerProfileFocus) => {
      setProfileEditing(true);
      document.getElementById("customer-profile")?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });

      const target =
        preferred ??
        (!cleanDisplayValue(name)
          ? "name"
          : !getDisplayPhone(phone)
            ? "phone"
            : !cleanDisplayValue(address)
              ? "address"
              : !cleanDisplayValue(email)
                ? "email"
                : undefined);

      if (!target) return;

      const fieldRefs = {
        name: customerNameInputRef,
        contact: customerContactInputRef,
        phone: customerPhoneInputRef,
        email: customerEmailInputRef,
        address: customerAddressInputRef,
        notes: customerNotesInputRef,
      };

      window.setTimeout(() => {
        fieldRefs[target].current?.focus();
      }, 250);
    },
    [address, email, name, phone]
  );

  const loadCustomer = useCallback(async () => {
    setLoading(true);
    setMessage("");
    setFinancialSetupMissing(false);

    try {
      const [
        { data: customerData, error: customerError },
        { data: jobsData, error: jobsError },
        { data: invoicesData, error: invoicesError },
        { data: snapshotsData, error: snapshotsError },
      ] = await withPortalDataTimeout(
        Promise.all([
          supabase.from("customers").select("*").eq("id", customerId).single(),
          supabase
            .from("jobs")
            .select(
              "id, job_number, status, closeout_state, closed_out_at, customer_not_ready_until, job_phase, material_received, installer_id, packet_printed_at, dispatched_at, install_date, completion_date, material_type, quantity, unit, installers(name)"
            )
            .eq("customer_id", customerId)
            .order("job_number", { ascending: false }),
          supabase
            .from("invoices")
            .select(JOB_INVOICE_SELECT)
            .eq("customer_id", customerId)
            .order("invoice_date", { ascending: false }),
          supabase
            .from("customer_financials")
            .select(
              "id, customer_id, xero_contact_id, xero_invoice_id, invoice_total, amount_paid, balance_due, invoice_status, last_synced_at, created_at"
            )
            .eq("customer_id", customerId),
        ]),
        "Customer workspace"
      );

      if (customerError) {
        setCustomer(null);
        setMessage(customerError.message);
        return;
      }

      const typedCustomer = customerData as Customer;
      let loadedPrimaryContact: CustomerContact | null = null;
      let loadedPrimaryAddress: CustomerAddress | null = null;

      try {
        const { data: contactsData, error: contactsError } = await withPortalDataTimeout(
          supabase
            .from("customer_contacts")
            .select("id, customer_id, full_name, email, phone, role_label, is_primary, notes")
            .eq("customer_id", customerId)
            .order("is_primary", { ascending: false })
            .order("created_at", { ascending: false })
            .limit(1),
          "Customer contact"
        );

        if (contactsError) {
          if (!isMissingRelationError(contactsError, "customer_contacts")) {
            setMessage((current) => current || contactsError.message);
          }
        } else {
          loadedPrimaryContact = ((contactsData as CustomerContact[] | null) ?? [])[0] ?? null;
        }
      } catch (error) {
        console.warn("Customer contact load failure:", error);
      }

      try {
        const { data: addressesData, error: addressesError } = await withPortalDataTimeout(
          supabase
            .from("customer_addresses")
            .select("id, customer_id, address_type, address_line_1, address_line_2, city, state, postal_code, is_primary")
            .eq("customer_id", customerId)
            .order("is_primary", { ascending: false })
            .order("created_at", { ascending: false })
            .limit(1),
          "Customer address"
        );

        if (addressesError) {
          if (!isMissingRelationError(addressesError, "customer_addresses")) {
            setMessage((current) => current || addressesError.message);
          }
        } else {
          loadedPrimaryAddress = ((addressesData as CustomerAddress[] | null) ?? [])[0] ?? null;
        }
      } catch (error) {
        console.warn("Customer address load failure:", error);
      }

      const noteContactName = getCustomerNoteContactName(typedCustomer.notes);
      const resolvedContactName = cleanDisplayValue(loadedPrimaryContact?.full_name) || noteContactName;
      setCustomer(typedCustomer);
      setPrimaryContact(loadedPrimaryContact);
      setPrimaryAddress(loadedPrimaryAddress);
      setName(cleanDisplayValue(typedCustomer.name));
      setContactName(resolvedContactName);
      setPhone(cleanDisplayValue(typedCustomer.phone) || cleanDisplayValue(loadedPrimaryContact?.phone));
      setEmail(cleanDisplayValue(typedCustomer.email) || cleanDisplayValue(loadedPrimaryContact?.email));
      setAddress(cleanDisplayValue(typedCustomer.address) || cleanDisplayValue(loadedPrimaryAddress?.address_line_1));
      setCity(cleanDisplayValue(typedCustomer.city) || cleanDisplayValue(loadedPrimaryAddress?.city));
      setState(cleanDisplayValue(typedCustomer.state) || cleanDisplayValue(loadedPrimaryAddress?.state));
      setPaymentTermsDays(String(normalizePaymentTermsDays(typedCustomer.payment_terms_days)));
      setCustomerNotes(
        resolvedContactName ? removeCustomerNoteContactLine(typedCustomer.notes) : cleanDisplayValue(typedCustomer.notes)
      );

      if (jobsError) {
        setJobs([]);
        setMessage((current) => current || jobsError.message);
      } else {
        const rawJobs = (jobsData as CustomerJob[]) ?? [];

        if (rawJobs.length === 0) {
          setJobs([]);
        } else {
          const jobIds = rawJobs.map((job) => job.id);
          const [
            { data: lineItemsData, error: lineItemsError },
            { data: jobPoData, error: jobPoError },
          ] = await withPortalDataTimeout(
            Promise.all([
              supabase
                .from("job_line_items")
                .select(
                  "id, job_id, job_po_id, line_order, material_type, material_label, quantity, unit, line_scope, line_details, include_in_packet, is_primary"
                )
                .in("job_id", jobIds)
                .order("line_order", { ascending: true }),
              supabase
                .from("job_pos")
                .select(
                  "id, job_id, po_number, po_type, material_type, material_label, status, installer_id, schedule_date, arrival_window, route_order, include_in_packet, packet_printed_at, dispatched_at, closed_out_at"
                )
                .in("job_id", jobIds)
                .order("route_order", { ascending: true, nullsFirst: false })
                .order("po_number", { ascending: true }),
            ]),
            "Customer job work orders"
          );

          if (lineItemsError && !isMissingRelationError(lineItemsError, "job_line_items")) {
            setMessage((current) => current || lineItemsError.message);
            setJobs(rawJobs);
          } else {
            if (jobPoError && !isMissingRelationError(jobPoError, "job_pos")) {
              setMessage((current) => current || jobPoError.message);
            }

            const jobPosByJob = new Map<string, CustomerJobPo[]>();
            ((jobPoData as CustomerJobPo[]) ?? []).forEach((po) => {
              const current = jobPosByJob.get(po.job_id) ?? [];
              current.push(po);
              jobPosByJob.set(po.job_id, current);
            });

            setJobs(
              enrichOperationalJobs(rawJobs, [], (lineItemsData as JobLineItemRow[]) ?? []).map((job) => ({
                ...job,
                job_pos: jobPosByJob.get(job.id) ?? [],
              })) as CustomerJob[]
            );
          }
        }
      }

      const invoicesMissing = isMissingRelationError(invoicesError, "invoices");
      const snapshotsMissing = isMissingRelationError(snapshotsError, "customer_financials");
      setFinancialSetupMissing(invoicesMissing && snapshotsMissing);

      if (invoicesError) {
        if (invoicesMissing) {
          setInvoices([]);
        } else {
          setInvoices([]);
          setMessage((current) => current || invoicesError.message);
        }
      } else {
        setInvoices((invoicesData as InvoiceRow[]) ?? []);
      }

      if (snapshotsError) {
        if (snapshotsMissing) {
          setFinancialSnapshots([]);
        } else {
          setFinancialSnapshots([]);
          setMessage((current) => current || snapshotsError.message);
        }
      } else {
        setFinancialSnapshots((snapshotsData as FinancialSnapshotRow[]) ?? []);
      }
    } catch (error) {
      console.error("Customer workspace load failure:", error);
      setCustomer(null);
      setJobs([]);
      setInvoices([]);
      setFinancialSnapshots([]);
      setFinancialSetupMissing(false);
      setMessage(getPortalAsyncErrorMessage(error, "Customer could not be loaded."));
    } finally {
      setLoading(false);
    }
  }, [customerId]);

  useEffect(() => {
    if (!portalIdentity.loading && !portalIdentity.authenticated) {
      router.push("/login");
    }
  }, [portalIdentity.authenticated, portalIdentity.loading, router]);

  useEffect(() => {
    if (portalIdentity.loading || !portalIdentity.authenticated || !canViewCustomer) {
      return;
    }

    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled) {
        void loadCustomer();
      }
    });

    return () => {
      cancelled = true;
    };
  }, [
    canViewCustomer,
    loadCustomer,
    portalIdentity.authenticated,
    portalIdentity.loading,
  ]);

  useEffect(() => {
    if (loading || !customer || !requestedCustomerProfileFocus) return;

    const requestKey = `${customer.id}:${requestedCustomerProfileFocus}`;
    if (handledProfileFocusRef.current === requestKey) return;
    handledProfileFocusRef.current = requestKey;

    window.setTimeout(() => {
      focusCustomerProfileField(requestedCustomerProfileFocus);
    }, 0);
  }, [customer, focusCustomerProfileField, loading, requestedCustomerProfileFocus]);

  async function handleSave(e?: FormEvent) {
    e?.preventDefault();
    if (!canWork) {
      setMessage("Read-only access cannot change customers.");
      return;
    }

    const profileSaveModel = buildCustomerProfileSaveModel({
      address,
      addressType: primaryAddress?.address_type,
      city,
      contactName,
      customerNotes,
      email,
      name,
      paymentTermsDays,
      phone,
      roleLabel: primaryContact?.role_label,
      state,
    });
    if (!profileSaveModel.ok) {
      setMessage(profileSaveModel.error);
      return;
    }
    const { addressPayload, contactPayload, customerPayload } = profileSaveModel;

    setSaving(true);
    setMessage("");

    try {
      const profileSaveMessages: string[] = [];
      const customerPayloadWithoutPaymentTerms = {
        name: customerPayload.name,
        phone: customerPayload.phone,
        email: customerPayload.email,
        address: customerPayload.address,
        city: customerPayload.city,
        state: customerPayload.state,
        notes: customerPayload.notes,
      };
      let { error } = await withPortalDataTimeout(
        supabase
          .from("customers")
          .update(customerPayload)
          .eq("id", customerId),
        "Customer save"
      );

      if (error) {
        if (isMissingRelationError(error, "payment_terms_days")) {
          profileSaveMessages.push("Add the payment_terms_days customer column to save default invoice terms.");
          const retryResult = await withPortalDataTimeout(
            supabase
              .from("customers")
              .update(customerPayloadWithoutPaymentTerms)
              .eq("id", customerId),
            "Customer save without payment terms"
          );
          error = retryResult.error;
        }

        if (error) {
          setMessage(error.message);
          return;
        }
      }

      const { error: contactError } = await withPortalDataTimeout(
        primaryContact?.id
          ? supabase.from("customer_contacts").update(contactPayload).eq("id", primaryContact.id)
          : supabase.from("customer_contacts").insert({
              customer_id: customerId,
              ...contactPayload,
            }),
        "Customer primary contact save"
      );

      if (contactError) {
        if (!isMissingRelationError(contactError, "customer_contacts")) {
          setMessage(contactError.message);
          return;
        }

        profileSaveMessages.push("Add the customer_contacts table to save primary contacts separately.");
      }

      const { error: addressError } = await withPortalDataTimeout(
        primaryAddress?.id
          ? supabase.from("customer_addresses").update(addressPayload).eq("id", primaryAddress.id)
          : supabase.from("customer_addresses").insert({
              customer_id: customerId,
              ...addressPayload,
            }),
        "Customer primary address save"
      );

      if (addressError) {
        if (!isMissingRelationError(addressError, "customer_addresses")) {
          setMessage(addressError.message);
          return;
        }

        profileSaveMessages.push("Add the customer_addresses table to save structured addresses separately.");
      }

      await loadCustomer();
      setProfileEditing(false);
      setMessage(
        profileSaveMessages.length > 0
          ? `Customer saved. ${profileSaveMessages.join(" ")}`
          : "Customer updated successfully."
      );
    } catch (error) {
      setMessage(getPortalAsyncErrorMessage(error, "Customer could not be saved."));
    } finally {
      setSaving(false);
    }
  }

  function handleCancelProfileEdit() {
    if (!customer) return;
    const resolvedContactName =
      cleanDisplayValue(primaryContact?.full_name) || getCustomerNoteContactName(customer.notes);
    setName(cleanDisplayValue(customer.name));
    setContactName(resolvedContactName);
    setPhone(cleanDisplayValue(customer.phone) || cleanDisplayValue(primaryContact?.phone));
    setEmail(cleanDisplayValue(customer.email) || cleanDisplayValue(primaryContact?.email));
    setAddress(cleanDisplayValue(customer.address) || cleanDisplayValue(primaryAddress?.address_line_1));
    setCity(cleanDisplayValue(customer.city) || cleanDisplayValue(primaryAddress?.city));
    setState(cleanDisplayValue(customer.state) || cleanDisplayValue(primaryAddress?.state));
    setPaymentTermsDays(String(normalizePaymentTermsDays(customer.payment_terms_days)));
    setCustomerNotes(
      resolvedContactName ? removeCustomerNoteContactLine(customer.notes) : cleanDisplayValue(customer.notes)
    );
    setProfileEditing(false);
    setMessage("");
  }

  async function handleDelete() {
    if (!customer) return;
    if (!canDelete) {
      setMessage("Only admins can delete customers.");
      return;
    }

    if (jobs.length > 0) {
      setMessage(`This customer still has ${jobs.length} job(s) attached. Delete or reassign those jobs first.`);
      return;
    }

    setDeleting(true);
    setMessage("");

    try {
      const { error } = await withPortalDataTimeout(
        supabase.from("customers").delete().eq("id", customerId),
        "Customer delete"
      );

      if (error) {
        setMessage(error.message);
        return;
      }

      setDeleteCustomerModalOpen(false);
      setDeleteCustomerConfirmText("");
      router.push("/customers");
    } catch (error) {
      setMessage(getPortalAsyncErrorMessage(error, "Customer could not be deleted."));
    } finally {
      setDeleting(false);
    }
  }

  function openCustomerDocumentsConfirm(job: CustomerJobWithDerived) {
    if (!canWork) {
      setMessage("Read-only access cannot email customer documents.");
      return;
    }

    const targetEmail = cleanDisplayValue(email);
    if (!targetEmail) {
      setMessage("Add a customer email before emailing documents.");
      focusCustomerProfileField("email");
      return;
    }

    setMessage("");
    setCustomerDocumentsJob(job);
  }

  async function handleEmailCustomerDocuments(jobId: string) {
    if (!canWork) {
      setMessage("Read-only access cannot email customer documents.");
      return;
    }

    const targetEmail = cleanDisplayValue(email);
    if (!targetEmail) {
      setMessage("Add a customer email before emailing documents.");
      focusCustomerProfileField("email");
      return;
    }

    setEmailingJobId(jobId);
    setMessage("");

    try {
      const {
        data: { session },
      } = await withPortalDataTimeout(
        supabase.auth.getSession(),
        "Customer document email session"
      );

      const response = await withPortalDataTimeout(
        fetch(`/api/jobs/${jobId}/customer-documents-email`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(session?.access_token
              ? {
                  Authorization: `Bearer ${session.access_token}`,
                }
              : {}),
          },
          body: JSON.stringify({
            email: targetEmail,
          }),
        }),
        "Customer document email"
      );

      const payload = (await withPortalDataTimeout(
        response.json().catch(() => ({})),
        "Customer document email response"
      )) as { error?: string };

      if (!response.ok) {
        setMessage(payload.error || "Customer documents could not be emailed.");
        return;
      }

      setCustomerDocumentsJob(null);
      setMessage(`Customer documents emailed to ${targetEmail}.`);
    } catch (error) {
      setMessage(getPortalAsyncErrorMessage(error, "Customer documents could not be emailed."));
    } finally {
      setEmailingJobId(null);
    }
  }

  const jobsWithDerived = useMemo(
    () =>
      getCustomerJobsWithDerived(jobs),
    [jobs]
  );
  const openJobs = useMemo(
    () => filterCustomerJobsByFocus(jobsWithDerived, "open"),
    [jobsWithDerived]
  );
  const awaitingMaterialCount = useMemo(
    () => countCustomerAwaitingMaterialJobs(jobsWithDerived),
    [jobsWithDerived]
  );
  const closeoutCount = useMemo(
    () => countCustomerCloseoutJobs(jobsWithDerived),
    [jobsWithDerived]
  );
  const mergedInvoices = useMemo(
    () => mergeInvoicesWithFinancialFallback(invoices, financialSnapshots),
    [financialSnapshots, invoices]
  );
  const financialSummary = useMemo(() => {
    if (!customer) return null;
    return aggregateCustomerBalances([customer], mergedInvoices)[0] ?? null;
  }, [customer, mergedInvoices]);
  const invoiceSummary = useMemo(
    () => summarizeInvoiceCollection(mergedInvoices),
    [mergedInvoices]
  );
  const paidInvoiceCount = useMemo(
    () => countCustomerPaidInvoices(mergedInvoices),
    [mergedInvoices]
  );
  const visibleJobs = useMemo(() => {
    return filterCustomerJobsByFocus(jobsWithDerived, jobFocus);
  }, [jobFocus, jobsWithDerived]);
  const visibleInvoices = useMemo(() => {
    return filterCustomerInvoicesByFocus(mergedInvoices, invoiceFocus);
  }, [invoiceFocus, mergedInvoices]);
  const deleteConfirmationPhrase = customer
    ? `DELETE ${cleanDisplayValue(customer.name) || "CUSTOMER"}`
    : "DELETE CUSTOMER";
  const misfiledContactName = customer ? getMisfiledContactName(customer.phone) : "";
  const customerDisplayName =
    customer &&
    misfiledContactName &&
    cleanDisplayValue(customer.name) &&
    !cleanDisplayValue(customer.name).toLowerCase().includes(misfiledContactName.toLowerCase())
      ? `${cleanDisplayValue(customer.name)} ${misfiledContactName}`
      : cleanDisplayValue(customer?.name);
  const accountSignals: CustomerAccountSignal[] = [
    {
      label: "Open Work",
      value: String(openJobs.length),
      status: openJobs.length > 0 ? "warning" : "ready",
      target: "open_jobs",
    },
    {
      label: "Closeout",
      value: String(closeoutCount),
      status: closeoutCount > 0 ? "blocked" : "ready",
      target: "closeout",
    },
    {
      label: "Awaiting Material",
      value: String(awaitingMaterialCount),
      status: awaitingMaterialCount > 0 ? "warning" : "ready",
      target: "awaiting_material",
    },
    {
      label: "Balance Due",
      value: formatCurrency(financialSummary?.openBalanceDue ?? 0),
      status:
        invoiceSummary.overdueInvoiceCount > 0
          ? "blocked"
          : (financialSummary?.openBalanceDue ?? 0) > 0
            ? "warning"
            : "ready",
      target: "open_invoices",
    },
  ];
  const accountSignalSummary = getCustomerAccountSignalSummary(accountSignals);
  function selectJobFocus(nextFocus: CustomerJobFocus) {
    setJobFocus(nextFocus);
    document.getElementById("customer-jobs")?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  }

  function selectInvoiceFocus(nextFocus: CustomerInvoiceFocus) {
    setInvoiceFocus(nextFocus);
    document.getElementById("customer-invoices")?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  }

  function handleAccountAction(target: CustomerAccountActionTarget, profileFocus?: CustomerProfileFocus) {
    if (target === "profile") {
      focusCustomerProfileField(profileFocus);
      return;
    }

    if (target === "open_jobs") {
      selectJobFocus("open");
      return;
    }

    if (target === "open_invoices") {
      selectInvoiceFocus("open");
      return;
    }

    if (target === "overdue") {
      selectInvoiceFocus("overdue");
      return;
    }

    selectJobFocus(target);
  }

  function handleAccountSignal(signal: CustomerAccountSignal) {
    handleAccountAction(signal.target, signal.profileFocus);
  }
  const customerJobFilterItems: QueueFilterStripItem[] = [
    {
      id: "all",
      label: "All",
      value: jobs.length,
      active: jobFocus === "all",
      onClick: () => selectJobFocus("all"),
    },
    {
      id: "open",
      label: "Open",
      value: openJobs.length,
      active: jobFocus === "open",
      onClick: () => selectJobFocus("open"),
    },
    {
      id: "closeout",
      label: "Closeout",
      value: closeoutCount,
      active: jobFocus === "closeout",
      onClick: () => selectJobFocus("closeout"),
    },
  ].filter((item) => item.id === "all" || Number(item.value) > 0 || item.active);

  if (portalIdentity.loading) {
    return <AuthStateScreen state="checking" />;
  }

  if (!portalIdentity.authenticated) return <AuthStateScreen state="redirecting" />;

  return (
    <AppShell title="Customer Workspace" userEmail={portalIdentity.userEmail}>
      {!canViewCustomer ? (
        <RestrictedAccessPanel
          role={portalIdentity.role}
          title="Customer records are not available for your role"
          detail="Customer profile, job history, and financial context stay inside read-only and office portal access."
        />
      ) : loading ? (
        <LoadingPanel label="Loading customer..." />
      ) : !customer ? (
        <EmptyPanel label="Customer not found." />
      ) : (
        <div className="space-y-6">
          <CustomerProfilePanel
            customerId={customer.id}
            customerName={cleanDisplayValue(customer.name)}
            displayName={customerDisplayName}
            contactName={contactName}
            address={[address, city, state].map(cleanDisplayValue).filter(Boolean).join(", ")}
            phone={phone}
            email={email}
            paymentTermsDays={paymentTermsDays}
            canDelete={canDelete}
            deleting={deleting}
            onEditProfile={() => focusCustomerProfileField()}
            onEditPhone={() => focusCustomerProfileField("phone")}
            onEditEmail={() => focusCustomerProfileField("email")}
            onDelete={() => {
              setDeleteCustomerConfirmText("");
              setDeleteCustomerModalOpen(true);
            }}
          >
            <CustomerAccountPulse
              summary={accountSignalSummary}
              signals={accountSignals}
              onSelect={handleAccountSignal}
            />
          </CustomerProfilePanel>

          {message && (
            <FeedbackMessage>{message}</FeedbackMessage>
          )}

          {profileEditing && (
            <CustomerProfileEditModal
              name={name}
              contactName={contactName}
              phone={phone}
              email={email}
              address={address}
              city={city}
              state={state}
              notes={customerNotes}
              paymentTermsDays={paymentTermsDays}
              saving={saving}
              nameRef={customerNameInputRef}
              contactNameRef={customerContactInputRef}
              phoneRef={customerPhoneInputRef}
              emailRef={customerEmailInputRef}
              addressRef={customerAddressInputRef}
              notesRef={customerNotesInputRef}
              onNameChange={setName}
              onContactNameChange={setContactName}
              onPhoneChange={setPhone}
              onEmailChange={setEmail}
              onAddressChange={setAddress}
              onCityChange={setCity}
              onStateChange={setState}
              onNotesChange={setCustomerNotes}
              onPaymentTermsDaysChange={setPaymentTermsDays}
              onCancel={handleCancelProfileEdit}
              onSave={() => void handleSave()}
            />
          )}

          <div className="grid gap-6 xl:grid-cols-[minmax(0,0.98fr)_minmax(0,1.02fr)] xl:items-stretch">
            <CustomerJobSection
              title={getCustomerJobFocusTitle(jobFocus)}
              helper={getCustomerJobFocusHelper(jobFocus)}
              jobs={visibleJobs}
              emptyLabel="No matching jobs for this customer."
              canEmailDocuments={canWork}
              hasCustomerEmail={Boolean(cleanDisplayValue(email))}
              emailingJobId={emailingJobId}
              onEmailDocuments={openCustomerDocumentsConfirm}
              action={
                <QueueFilterStrip items={customerJobFilterItems} ariaLabel="Customer job filters" />
              }
            />

            {!financialSetupMissing ? (
              <CustomerInvoiceSection
                invoices={visibleInvoices}
                summary={invoiceSummary}
                activeFilter={invoiceFocus}
                paidInvoiceCount={paidInvoiceCount}
                onChangeFilter={setInvoiceFocus}
                billingContext={
                  <div className="border border-[var(--line-soft)] bg-[var(--panel-alt)] p-4">
                    <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
                      Billing Context
                    </div>
                    <div className="mt-3 grid grid-cols-4 gap-2">
                      <MiniMetric label="Total" value={formatCurrency(financialSummary?.totalInvoiceAmount ?? 0)} />
                      <MiniMetric label="Paid" value={formatCurrency(financialSummary?.totalPaidAmount ?? 0)} />
                      <MiniMetric label="Due" value={formatCurrency(financialSummary?.openBalanceDue ?? 0)} />
                      <MiniMetric label="Credits" value={formatCurrency(financialSummary?.creditBalance ?? 0)} />
                    </div>
                  </div>
                }
              />
            ) : (
              <section id="customer-invoices" className="panel-section scroll-mt-28 p-6">
                <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)]">
                  Invoice Activity
                </div>
                <FeedbackMessage tone="warning" className="mt-3">
                  {getFinancialSetupMessage()}
                </FeedbackMessage>
              </section>
            )}
          </div>

          {deleteCustomerModalOpen && (
            <ConfirmationModal
              title="Delete Customer"
              body={`This permanently removes ${cleanDisplayValue(
                customer.name
              ) || "this customer"} from the customer directory. Customers with attached jobs cannot be deleted from the portal.`}
              confirmLabel="Delete Customer"
              busyLabel="Deleting..."
              confirmPhrase={deleteConfirmationPhrase}
              confirmText={deleteCustomerConfirmText}
              busy={deleting}
              onConfirmTextChange={setDeleteCustomerConfirmText}
              onCancel={() => {
                if (deleting) return;
                setDeleteCustomerConfirmText("");
                setDeleteCustomerModalOpen(false);
              }}
              onConfirm={() => void handleDelete()}
            />
          )}

          {customerDocumentsJob && (
            <CustomerDocumentEmailModal
              job={customerDocumentsJob}
              customerName={name}
              customerEmail={email}
              message={message}
              busy={emailingJobId === customerDocumentsJob.id}
              onCancel={() => {
                if (emailingJobId) return;
                setCustomerDocumentsJob(null);
              }}
              onConfirm={() => void handleEmailCustomerDocuments(customerDocumentsJob.id)}
            />
          )}
        </div>
      )}
    </AppShell>
  );
}
