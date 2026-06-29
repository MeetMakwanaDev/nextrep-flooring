"use client";

import {
  FormEvent,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useRouter, useSearchParams } from "next/navigation";
import AppShell from "@/components/app-shell";
import AuthStateScreen from "@/components/auth-state-screen";
import LineItemPickerModal, { type PickedLineItem } from "@/components/line-item-picker-modal";
import {
  ExistingCustomerJobsPanel,
  ExistingSalesLeadJobPanel,
  NewJobCoreFormSection,
  NewJobIntakeHeader,
  NewJobStatusSidebar,
  SalesLeadHandoffPanel,
  SelectedCustomerPanel,
} from "@/components/new-job-page-ui";
import RestrictedAccessPanel from "@/components/restricted-access-panel";
import { isMissingOptionalRelation } from "@/lib/optional-data";
import { getPortalAsyncErrorMessage, withPortalDataTimeout } from "@/lib/portal-async";
import { portalCanWork, usePortalIdentity } from "@/lib/portal-role";
import { getQuoteLineCatalogItem } from "@/lib/quote-line-catalog";
import {
  buildJobPoCandidates,
  getLaborPoMaterialForLine,
} from "@/lib/job-po";
import {
  ADD_NEW_CUSTOMER_VALUE,
  buildQuoteLineDetails,
  buildSalesLeadHandoffChecks,
  buildSalesHandoffNotes,
  buildSalesLeadJobDocumentPath,
  formatCustomerAddress,
  formatLeadAddress,
  formatQuantityInput,
  getInvoiceNumberFromQuoteNumber,
  getPrimaryQuoteLine,
  isExistingJobOpen,
  isLaborQuoteLineLike,
  isSalesLeadFloorPlanDocument,
  normalizeJobHeaderUnit,
  normalizeJobLineUnit,
  normalizeJobMaterialType,
  type CustomerOption,
  type ExistingCustomerJob,
  type SalesHandoffCheck,
  type SalesLeadDocument,
  type SalesLeadHandoff,
  type SalesLeadQuoteLine,
} from "@/lib/new-job-page-helpers";
import { supabase } from "@/lib/supabase";
import { JOB_STATUS, cleanDisplayValue } from "@/lib/job-workflow";

export default function NewJobPage() {
  return (
    <Suspense fallback={<AuthStateScreen state="loading" />}>
      <NewJobPageContent />
    </Suspense>
  );
}

function NewJobPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const lockedCustomerIdFromUrl = searchParams.get("customerId") || "";
  const salesLeadIdFromUrl = searchParams.get("salesLeadId") || "";
  const quoteNumberFromUrl = cleanDisplayValue(searchParams.get("quoteNumber"));
  const invoiceNumberFromUrl = cleanDisplayValue(searchParams.get("invoiceNumber"));

  const [loadingCustomers, setLoadingCustomers] = useState(true);
  const [loadingSalesLead, setLoadingSalesLead] = useState(Boolean(salesLeadIdFromUrl));
  const [saving, setSaving] = useState(false);
  const [customers, setCustomers] = useState<CustomerOption[]>([]);
  const [salesLeadHandoff, setSalesLeadHandoff] = useState<SalesLeadHandoff | null>(null);
  const [salesLeadQuoteLines, setSalesLeadQuoteLines] = useState<SalesLeadQuoteLine[]>([]);
  const [salesLeadDocuments, setSalesLeadDocuments] = useState<SalesLeadDocument[]>([]);
  const [salesLeadPrefillApplied, setSalesLeadPrefillApplied] = useState(false);
  const [existingCustomerJobs, setExistingCustomerJobs] = useState<ExistingCustomerJob[]>([]);
  const [existingJobReviewedFor, setExistingJobReviewedFor] = useState("");
  const [message, setMessage] = useState("");

  const [customerId, setCustomerId] = useState("");
  const [jobType, setJobType] = useState("Install");
  const [materialType, setMaterialType] = useState("Carpet");
  const [quantity, setQuantity] = useState("");
  const [unit, setUnit] = useState("SYD");
  const [installAddress, setInstallAddress] = useState("");
  const [materialReceived, setMaterialReceived] = useState(false);
  const [notes, setNotes] = useState("");
  const [lineItemPickerOpen, setLineItemPickerOpen] = useState(false);
  const [selectedCatalogLineItems, setSelectedCatalogLineItems] = useState<PickedLineItem[]>([]);
  const portalIdentity = usePortalIdentity();
  const canWork = portalCanWork(portalIdentity.role, portalIdentity.roleSource);

  const loadCustomers = useCallback(async () => {
    setLoadingCustomers(true);

    try {
      const { data, error } = await withPortalDataTimeout(
        supabase
          .from("customers")
          .select("id, name, phone, address, city, state, zip")
          .order("name", { ascending: true }),
        "New job customers"
      );

      if (error) {
        console.error("Customers load error:", error);
        setCustomers([]);
      } else {
        const rows = (data as CustomerOption[]) ?? [];
        setCustomers(rows);

        if (lockedCustomerIdFromUrl) {
          const found = rows.find((customer) => customer.id === lockedCustomerIdFromUrl);
          if (found) {
            setCustomerId(found.id);
            if (!cleanDisplayValue(installAddress)) {
              setInstallAddress(formatCustomerAddress(found));
            }
          } else {
            setMessage("The customer passed from the profile page could not be found.");
          }
        }
      }
    } catch (error) {
      console.error("Customers load failure:", error);
      setCustomers([]);
      setMessage(getPortalAsyncErrorMessage(error, "Customers could not be loaded."));
    } finally {
      setLoadingCustomers(false);
    }
  }, [installAddress, lockedCustomerIdFromUrl]);

  const loadSalesLeadHandoff = useCallback(async () => {
    if (!salesLeadIdFromUrl) {
      setLoadingSalesLead(false);
      setSalesLeadHandoff(null);
      setSalesLeadQuoteLines([]);
      setSalesLeadDocuments([]);
      return;
    }

    setLoadingSalesLead(true);

    try {
      const [leadResult, quoteLinesResult, documentsResult] = await withPortalDataTimeout(
        Promise.all([
          supabase
            .from("sales_leads")
            .select(
              "id, customer_id, job_id, lead_name, phone, email, address_line1, city, state, desired_material_type, status, quoted_amount, commission_amount, sold_amount, salesperson_name, salesperson_email, notes"
            )
            .eq("id", salesLeadIdFromUrl)
            .single(),
          supabase
            .from("sales_quote_lines")
            .select(
              "id, material_type, product_name, scope, quantity, unit, minimum_sell, sell_price, commission_amount, needs_review, notes, created_at"
            )
            .eq("lead_id", salesLeadIdFromUrl)
            .order("created_at", { ascending: true }),
          supabase
            .from("sales_lead_documents")
            .select("id, file_name, file_path, document_type, include_on_work_order")
            .eq("lead_id", salesLeadIdFromUrl)
            .order("created_at", { ascending: true }),
        ]),
        "Sales lead handoff"
      );

      if (leadResult.error) {
        setSalesLeadHandoff(null);
        setMessage(leadResult.error.message);
      } else {
        setSalesLeadHandoff((leadResult.data as SalesLeadHandoff | null) ?? null);
      }

      if (quoteLinesResult.error) {
        if (!isMissingOptionalRelation(quoteLinesResult.error)) {
          setMessage(quoteLinesResult.error.message);
        }
        setSalesLeadQuoteLines([]);
      } else {
        setSalesLeadQuoteLines((quoteLinesResult.data as SalesLeadQuoteLine[] | null) ?? []);
      }

      if (documentsResult.error) {
        if (!isMissingOptionalRelation(documentsResult.error)) {
          setMessage(documentsResult.error.message);
        }
        setSalesLeadDocuments([]);
      } else {
        setSalesLeadDocuments((documentsResult.data as SalesLeadDocument[] | null) ?? []);
      }
    } catch (error) {
      console.error("Sales lead handoff load failure:", error);
      setSalesLeadHandoff(null);
      setSalesLeadQuoteLines([]);
      setSalesLeadDocuments([]);
      setMessage(getPortalAsyncErrorMessage(error, "Sales lead handoff could not be loaded."));
    } finally {
      setLoadingSalesLead(false);
    }
  }, [salesLeadIdFromUrl]);

  useEffect(() => {
    if (!portalIdentity.loading && !portalIdentity.authenticated) {
      router.push("/login");
    }
  }, [portalIdentity.authenticated, portalIdentity.loading, router]);

  useEffect(() => {
    if (portalIdentity.loading || !portalIdentity.authenticated || !canWork) {
      return;
    }

    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled) {
        void loadCustomers();
      }
    });

    return () => {
      cancelled = true;
    };
  }, [
    canWork,
    loadCustomers,
    portalIdentity.authenticated,
    portalIdentity.loading,
  ]);

  useEffect(() => {
    if (portalIdentity.loading || !portalIdentity.authenticated || !canWork) {
      return;
    }

    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled) {
        void loadSalesLeadHandoff();
      }
    });

    return () => {
      cancelled = true;
    };
  }, [
    canWork,
    loadSalesLeadHandoff,
    portalIdentity.authenticated,
    portalIdentity.loading,
  ]);

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled) {
        setSalesLeadPrefillApplied(false);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [salesLeadIdFromUrl]);

  const lockedCustomer = useMemo(() => {
    if (!customerId) return null;
    return customers.find((customer) => customer.id === customerId) || null;
  }, [customers, customerId]);

  const isCustomerLocked = Boolean(lockedCustomerIdFromUrl && customerId);
  const effectiveCustomerId = isCustomerLocked ? lockedCustomerIdFromUrl : customerId;
  const primarySalesQuoteLine = useMemo(() => getPrimaryQuoteLine(salesLeadQuoteLines), [salesLeadQuoteLines]);
  const salesLeadQuoteNumber = quoteNumberFromUrl;
  const salesLeadInvoiceNumber = invoiceNumberFromUrl || getInvoiceNumberFromQuoteNumber(salesLeadQuoteNumber);
  const salesLeadPacketDocuments = useMemo(
    () => salesLeadDocuments.filter((document) => document.include_on_work_order),
    [salesLeadDocuments]
  );
  const salesLeadPacketFloorPlanDocuments = useMemo(
    () => salesLeadPacketDocuments.filter(isSalesLeadFloorPlanDocument),
    [salesLeadPacketDocuments]
  );
  const salesLeadQuoteTotal = useMemo(
    () => salesLeadQuoteLines.reduce((total, line) => total + Number(line.sell_price || 0), 0),
    [salesLeadQuoteLines]
  );
  const salesLeadReviewCount = useMemo(
    () => salesLeadQuoteLines.filter((line) => line.needs_review).length,
    [salesLeadQuoteLines]
  );
  const salesLeadHandoffChecks = useMemo<SalesHandoffCheck[]>(
    () =>
      buildSalesLeadHandoffChecks({
        effectiveCustomerId,
        installAddress,
        lockedCustomer,
        salesLeadHandoff,
        salesLeadPacketDocuments,
        salesLeadPacketFloorPlanDocuments,
        salesLeadQuoteLines,
        salesLeadQuoteTotal,
        salesLeadReviewCount,
      }),
    [
      effectiveCustomerId,
      installAddress,
      lockedCustomer,
      salesLeadHandoff,
      salesLeadPacketDocuments,
      salesLeadPacketFloorPlanDocuments,
      salesLeadQuoteLines,
      salesLeadQuoteTotal,
      salesLeadReviewCount,
    ]
  );
  const salesLeadHandoffReadyCount = salesLeadHandoffChecks.filter((check) => check.tone === "ready").length;
  const salesLeadHandoffBlockedCount = salesLeadHandoffChecks.filter((check) => check.tone === "blocked").length;
  const salesLeadHandoffWarningCount = salesLeadHandoffChecks.filter((check) => check.tone === "warning").length;
  const openExistingCustomerJobs = useMemo(
    () => existingCustomerJobs.filter(isExistingJobOpen),
    [existingCustomerJobs]
  );
  const existingJobReviewKey = useMemo(
    () => [effectiveCustomerId, openExistingCustomerJobs.map((job) => job.id).join(",")].join("|"),
    [effectiveCustomerId, openExistingCustomerJobs]
  );
  const existingJobsReviewed = existingJobReviewedFor === existingJobReviewKey;
  const laborPoPreview = useMemo(() => {
    return buildJobPoCandidates(
      "Job #",
      materialType,
      selectedCatalogLineItems.map((item) => ({
        material_type: item.jobMaterialType,
        material_label: item.materialLabel,
        line_scope: item.group,
        line_details: item.notes,
      }))
    );
  }, [materialType, selectedCatalogLineItems]);

  useEffect(() => {
    if (portalIdentity.loading || !portalIdentity.authenticated || !canWork || !effectiveCustomerId) {
      setExistingCustomerJobs([]);
      return;
    }

    async function loadExistingCustomerJobs() {
      try {
        const { data, error } = await withPortalDataTimeout(
          supabase
            .from("jobs")
            .select("id, job_number, status, install_date, install_address, closeout_state, closed_out_at, created_at")
            .eq("customer_id", effectiveCustomerId)
            .order("created_at", { ascending: false })
            .limit(20),
          "Existing customer jobs"
        );

        if (error) {
          console.warn("Existing customer jobs load error:", error);
          setExistingCustomerJobs([]);
          return;
        }

        setExistingCustomerJobs((data as ExistingCustomerJob[] | null) ?? []);
      } catch (error) {
        console.warn("Existing customer jobs load failure:", error);
        setExistingCustomerJobs([]);
      }
    }

    void loadExistingCustomerJobs();
  }, [canWork, effectiveCustomerId, portalIdentity.authenticated, portalIdentity.loading]);

  useEffect(() => {
    if (!salesLeadHandoff || salesLeadPrefillApplied) return;

    const primaryMaterial = primarySalesQuoteLine?.material_type || salesLeadHandoff.desired_material_type;
    const nextMaterialType = normalizeJobMaterialType(primaryMaterial) || materialType;
    const nextUnit = normalizeJobHeaderUnit(primarySalesQuoteLine?.unit, nextMaterialType);
    const leadAddress = formatLeadAddress(salesLeadHandoff);
    const handoffNotes = buildSalesHandoffNotes(
      salesLeadHandoff,
      salesLeadQuoteLines,
      salesLeadDocuments,
      salesLeadQuoteNumber,
      salesLeadInvoiceNumber
    );

    const nextQuantity = formatQuantityInput(primarySalesQuoteLine?.quantity);
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;

      setMaterialType(nextMaterialType);
      setUnit(nextUnit);
      if (nextQuantity) setQuantity(nextQuantity);
      if (leadAddress) setInstallAddress(leadAddress);
      if (handoffNotes) setNotes(handoffNotes);
      setSalesLeadPrefillApplied(true);
    });

    return () => {
      cancelled = true;
    };
  }, [
    materialType,
    primarySalesQuoteLine,
    salesLeadDocuments,
    salesLeadHandoff,
    salesLeadInvoiceNumber,
    salesLeadPrefillApplied,
    salesLeadQuoteNumber,
    salesLeadQuoteLines,
  ]);

  const derivedStatus = materialReceived
    ? JOB_STATUS.CUSTOMER_TO_CALL
    : JOB_STATUS.AWAITING_MATERIAL;

  function handleMaterialTypeChange(value: string) {
    setMaterialType(value);
    const normalized = value.toLowerCase();
    setUnit(normalized === "carpet" || normalized === "sheet vinyl" ? "SYD" : "SF");
  }

  function addCatalogLineItems(items: PickedLineItem[]) {
    if (items.length === 0) {
      setMessage("Choose at least one line item to add.");
      return;
    }

    if (items.some((item) => !Number.isFinite(Number(item.pickerQuantity || "")) || Number(item.pickerQuantity || "") <= 0)) {
      setMessage("Line item quantities must be valid numbers.");
      return;
    }

    setSelectedCatalogLineItems((current) => {
      const existingKeys = new Set(current.map((item) => item.materialKey));
      const nextItems = items.filter((item) => !existingKeys.has(item.materialKey));
      return [...current, ...nextItems];
    });
    setLineItemPickerOpen(false);
  }

  function removeCatalogLineItem(materialKey: string) {
    setSelectedCatalogLineItems((current) => current.filter((item) => item.materialKey !== materialKey));
  }

  async function copyCatalogLineItemsToJob(jobId: string, startOrder: number, includePrimaryHeader: boolean) {
    if (selectedCatalogLineItems.length === 0) return 0;

    const parsedQuantity = quantity.trim() === "" ? null : Number.parseFloat(quantity);
    const rows = [
      ...(includePrimaryHeader
        ? [
            {
              job_id: jobId,
              line_order: startOrder + 1,
              material_type: cleanDisplayValue(materialType) || null,
              material_label: cleanDisplayValue(materialType) || null,
              quantity: Number.isNaN(parsedQuantity as number) ? null : parsedQuantity,
              unit: cleanDisplayValue(unit) || null,
              line_scope: null,
              line_details: null,
              include_in_packet: true,
              is_primary: true,
            },
          ]
        : []),
      ...selectedCatalogLineItems.map((item, index) => {
        const lineScope = item.group;
        const lineDetails = item.notes;

        return {
          job_id: jobId,
          line_order: startOrder + (includePrimaryHeader ? 2 : 1) + index,
          material_type: getLaborPoMaterialForLine(
            {
              material_type: item.jobMaterialType,
              material_label: item.materialLabel,
              line_scope: lineScope,
              line_details: lineDetails,
            },
            materialType
          ),
          material_label: item.materialLabel,
          quantity: item.pickerQuantity ? Number(item.pickerQuantity) : null,
          unit: item.unit,
          line_scope: lineScope,
          line_details: lineDetails,
          include_in_packet: true,
          is_primary: false,
        };
      }),
    ].filter(
      (row) =>
        row.material_type ||
        row.material_label ||
        row.quantity ||
        row.line_scope ||
        row.line_details
    );

    if (rows.length === 0) return 0;

    try {
      const { error } = await withPortalDataTimeout(
        supabase.from("job_line_items").insert(rows),
        "Job line item picker copy"
      );

      if (error) {
        console.warn("Job line item picker copy error:", error);
        return 0;
      }
    } catch (error) {
      console.warn("Job line item picker copy error:", error);
      return 0;
    }

    return selectedCatalogLineItems.length;
  }

  async function copySalesQuoteLinesToJob(jobId: string) {
    if (!salesLeadIdFromUrl || salesLeadQuoteLines.length === 0) return 0;

    const fallbackJobMaterial =
      normalizeJobMaterialType(primarySalesQuoteLine?.material_type || salesLeadHandoff?.desired_material_type) ||
      materialType;
    const primaryMaterialIndex = Math.max(
      salesLeadQuoteLines.findIndex((line) => !isLaborQuoteLineLike(line)),
      0
    );
    const rows = salesLeadQuoteLines
      .map((line, index) => {
        const catalogItem = getQuoteLineCatalogItem(line);
        const rawMaterialType = normalizeJobMaterialType(
          catalogItem?.jobMaterialType || line.material_type || salesLeadHandoff?.desired_material_type
        );
        const materialLabel =
          cleanDisplayValue(catalogItem?.materialLabel) ||
          cleanDisplayValue(line.product_name) ||
          cleanDisplayValue(line.material_type) ||
          cleanDisplayValue(rawMaterialType) ||
          null;
        const lineScope = cleanDisplayValue(catalogItem?.group) || cleanDisplayValue(line.scope) || null;
        const lineDetails = buildQuoteLineDetails(line) || null;
        const nextMaterialType = isLaborQuoteLineLike(line)
          ? getLaborPoMaterialForLine(
              {
                material_type: rawMaterialType,
                material_label: materialLabel,
                line_scope: lineScope,
                line_details: lineDetails,
              },
              fallbackJobMaterial
            )
          : rawMaterialType;
        const quantityValue = Number(line.quantity || 0);

        return {
          job_id: jobId,
          line_order: index + 1,
          material_type: cleanDisplayValue(nextMaterialType) || null,
          material_label: materialLabel,
          quantity: quantityValue > 0 ? Number(quantityValue.toFixed(2)) : null,
          unit: normalizeJobLineUnit(catalogItem?.quoteUnit || line.unit, nextMaterialType),
          line_scope: lineScope,
          line_details: lineDetails,
          include_in_packet: true,
          is_primary: index === primaryMaterialIndex,
        };
      })
      .filter(
        (row) =>
          row.material_type ||
          row.material_label ||
          row.quantity ||
          row.line_scope ||
          row.line_details
      );

    if (rows.length === 0) return 0;

    try {
      const { error } = await withPortalDataTimeout(
        supabase.from("job_line_items").insert(rows),
        "Sales quote line copy"
      );

      if (error) {
        console.warn("Sales quote line copy error:", error);
        return 0;
      }
    } catch (error) {
      console.warn("Sales quote line copy error:", error);
      return 0;
    }

    return rows.length;
  }

  async function getSalesLeadDocumentsForCopy() {
    if (!salesLeadIdFromUrl) return [];
    if (salesLeadDocuments.length > 0) return salesLeadDocuments;

    try {
      const { data, error } = await withPortalDataTimeout(
        supabase
          .from("sales_lead_documents")
          .select("id, file_name, file_path, document_type, include_on_work_order")
          .eq("lead_id", salesLeadIdFromUrl),
        "Sales lead document copy load"
      );

      if (error) {
        console.warn("Sales lead document load error:", error);
        return [];
      }

      return (data as SalesLeadDocument[] | null) ?? [];
    } catch (error) {
      console.warn("Sales lead document load error:", error);
      return [];
    }
  }

  async function copySalesLeadDocumentsToJob(jobId: string) {
    const documentsForCopy = (await getSalesLeadDocumentsForCopy()).filter(
      (document) => document.include_on_work_order
    );

    if (documentsForCopy.length === 0) return { copied: 0, failed: 0 };

    const documentsToInsert: Array<{
      job_id: string;
      file_name: string;
      file_path: string;
      document_type: string;
      include_on_work_order: boolean;
    }> = [];
    let failed = 0;

    for (const document of documentsForCopy) {
      const targetPath = buildSalesLeadJobDocumentPath(jobId, document);

      try {
        const { error } = await withPortalDataTimeout(
          supabase.storage
            .from("job-documents")
            .copy(document.file_path, targetPath),
          "Sales lead document copy"
        );

        if (error) {
          console.warn("Sales lead document copy error:", error);
          failed += 1;
          continue;
        }
      } catch (error) {
        console.warn("Sales lead document copy error:", error);
        failed += 1;
        continue;
      }

      documentsToInsert.push({
        job_id: jobId,
        file_name: document.file_name,
        file_path: targetPath,
        document_type: document.document_type || "Floor Plan",
        include_on_work_order: true,
      });
    }

    if (documentsToInsert.length > 0) {
      try {
        const jobDocumentInsert = await withPortalDataTimeout(
          supabase.from("job_documents").insert(documentsToInsert),
          "Copied sales lead document link"
        );
        if (jobDocumentInsert.error) {
          console.warn("Sales lead document link error:", jobDocumentInsert.error);
          return { copied: 0, failed: documentsForCopy.length };
        }
      } catch (error) {
        console.warn("Sales lead document link error:", error);
        return { copied: 0, failed: documentsForCopy.length };
      }
    }

    return { copied: documentsToInsert.length, failed };
  }

  async function handleCreateJob(e: FormEvent) {
    e.preventDefault();
    if (!canWork) {
      setMessage("Read-only access cannot create jobs.");
      return;
    }

    if (!effectiveCustomerId) {
      setMessage("Customer is required.");
      return;
    }

    if (salesLeadHandoff?.job_id) {
      setMessage("This sales lead already has a job. Open the linked job instead of creating a duplicate.");
      return;
    }

    if (salesLeadHandoffBlockedCount > 0) {
      setMessage("Finish the required sales handoff items before creating this job.");
      return;
    }

    if (openExistingCustomerJobs.length > 0 && !existingJobsReviewed) {
      setMessage("Review the customer's existing open jobs before creating another job.");
      return;
    }

    if (!cleanDisplayValue(installAddress)) {
      setMessage("Install address is required.");
      return;
    }

    const parsedQuantity = quantity.trim() === "" ? null : Number.parseFloat(quantity);

    setSaving(true);
    setMessage("");

    try {
      const { data, error } = await withPortalDataTimeout(
        supabase
          .from("jobs")
          .insert({
            customer_id: effectiveCustomerId,
            job_type: cleanDisplayValue(jobType) || null,
            material_type: cleanDisplayValue(materialType) || null,
            quantity: Number.isNaN(parsedQuantity as number) ? null : parsedQuantity,
            unit: cleanDisplayValue(unit) || null,
            install_address: cleanDisplayValue(installAddress) || null,
            status: derivedStatus,
            material_received: materialReceived,
            install_date: null,
            final_install_date: null,
            arrival_window: null,
            time_block: null,
            material_details: null,
            material_location: null,
            installer_instructions: null,
            notes: cleanDisplayValue(notes) || null,
            dispatch_state: null,
            closeout_state: null,
            closed_out_at: null,
            route_order: null,
            packet_printed_at: null,
            dispatched_at: null,
            is_multi_day: false,
            multi_day_count: null,
            rip_haul_required: false,
            rip_haul_quantity: null,
            furniture_required: false,
            furniture_details: null,
            floor_prep_required: false,
            floor_prep_details: null,
            completion_date: null,
            completion_waiver_signed: null,
            completion_spoke_to_customer: null,
            completion_no_waiver_reason: null,
            customer_not_ready_until: null,
            customer_not_ready_note: null,
          })
          .select("id")
          .single(),
        "Job create"
      );

      if (error) {
        console.error("Create job error:", error);
        setMessage(error.message);
        return;
      }

      if (salesLeadIdFromUrl) {
        const approvedAt = new Date().toISOString();
        const copiedQuoteLineCount = await copySalesQuoteLinesToJob(data.id);
        const addedCatalogLineCount = await copyCatalogLineItemsToJob(
          data.id,
          copiedQuoteLineCount,
          copiedQuoteLineCount === 0
        );
        const copiedDocuments = await copySalesLeadDocumentsToJob(data.id);
        try {
          const leadUpdate = await withPortalDataTimeout(
            supabase
              .from("sales_leads")
              .update({
                customer_id: effectiveCustomerId,
                job_id: data.id,
                status: "Approved",
                office_approved_at: approvedAt,
              })
              .eq("id", salesLeadIdFromUrl),
            "Sales lead job link"
          );

          if (leadUpdate.error) {
            console.warn("Sales lead job link error:", leadUpdate.error);
          }
        } catch (error) {
          console.warn("Sales lead job link error:", error);
        }

        try {
          const activityInsert = await withPortalDataTimeout(
            supabase.from("sales_lead_activity").insert({
              lead_id: salesLeadIdFromUrl,
              activity_type: "Job Created",
              summary: "Job created from sales lead",
              notes:
                [
                  cleanDisplayValue(installAddress),
                  salesLeadQuoteNumber ? `Quote #: ${salesLeadQuoteNumber}` : "",
                  salesLeadInvoiceNumber ? `Invoice on conversion: ${salesLeadInvoiceNumber}` : "",
                  copiedQuoteLineCount > 0 ? `${copiedQuoteLineCount} quote line(s) copied to job materials.` : "",
                  addedCatalogLineCount > 0 ? `${addedCatalogLineCount} picked line item(s) added to job materials.` : "",
                  copiedDocuments.copied > 0 ? `${copiedDocuments.copied} packet document(s) copied.` : "",
                  copiedDocuments.failed > 0 ? `${copiedDocuments.failed} packet document(s) failed to copy.` : "",
                ]
                  .filter(Boolean)
                  .join("\n") || null,
              created_by_email: cleanDisplayValue(portalIdentity.userEmail) || null,
            }),
            "Sales lead job activity"
          );

          if (activityInsert.error) {
            console.warn("Sales lead activity create error:", activityInsert.error);
          }
        } catch (error) {
          console.warn("Sales lead activity create error:", error);
        }
      } else {
        await copyCatalogLineItemsToJob(data.id, 0, true);
      }

      router.push(`/jobs/${data.id}`);
    } catch (error) {
      setMessage(getPortalAsyncErrorMessage(error, "Job could not be created."));
    } finally {
      setSaving(false);
    }
  }

  if (portalIdentity.loading) {
    return <AuthStateScreen state="checking" />;
  }

  if (!portalIdentity.authenticated) return <AuthStateScreen state="redirecting" />;

  return (
    <AppShell title="New Job" userEmail={portalIdentity.userEmail}>
      <div className="space-y-5">
        {!canWork ? (
          <RestrictedAccessPanel
            role={portalIdentity.role}
            title="Job creation is not available for your role"
            detail="New operational jobs are created by office staff and admins."
          />
        ) : (
          <>
        <NewJobIntakeHeader
          derivedStatus={derivedStatus}
          customerTitle={
            cleanDisplayValue(lockedCustomer?.name) ||
            (customerId ? cleanDisplayValue(lockedCustomer?.name) || "Selected" : "Select customer")
          }
        />

        {isCustomerLocked && lockedCustomer ? <SelectedCustomerPanel customer={lockedCustomer} /> : null}

        {salesLeadIdFromUrl ? (
          <SalesLeadHandoffPanel
            loadingSalesLead={loadingSalesLead}
            salesLeadHandoff={salesLeadHandoff}
            salesLeadQuoteNumber={salesLeadQuoteNumber}
            salesLeadInvoiceNumber={salesLeadInvoiceNumber}
            salesLeadQuoteTotal={salesLeadQuoteTotal}
            salesLeadQuoteLines={salesLeadQuoteLines}
            primarySalesQuoteLine={primarySalesQuoteLine}
            salesLeadPacketDocuments={salesLeadPacketDocuments}
            salesLeadHandoffChecks={salesLeadHandoffChecks}
            readyCount={salesLeadHandoffReadyCount}
            blockedCount={salesLeadHandoffBlockedCount}
            warningCount={salesLeadHandoffWarningCount}
          />
        ) : null}

        {salesLeadHandoff?.job_id ? <ExistingSalesLeadJobPanel jobId={salesLeadHandoff.job_id} /> : null}

        <ExistingCustomerJobsPanel
          jobs={openExistingCustomerJobs}
          reviewed={existingJobsReviewed}
          onReviewedChange={(reviewed) => setExistingJobReviewedFor(reviewed ? existingJobReviewKey : "")}
        />

        <form onSubmit={handleCreateJob} className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
          <fieldset disabled={!canWork} className="contents disabled:opacity-70">
            <NewJobCoreFormSection
              loadingCustomers={loadingCustomers}
              isCustomerLocked={isCustomerLocked}
              customers={customers}
              customerId={customerId}
              jobType={jobType}
              materialType={materialType}
              laborPoPreview={laborPoPreview}
              quantity={quantity}
              unit={unit}
              selectedCatalogLineItems={selectedCatalogLineItems}
              installAddress={installAddress}
              notes={notes}
              onCustomerChange={(value) => {
                if (isCustomerLocked) return;
                if (value === ADD_NEW_CUSTOMER_VALUE) {
                  router.push("/customers/new");
                  return;
                }
                setCustomerId(value);
              }}
              onJobTypeChange={setJobType}
              onMaterialTypeChange={handleMaterialTypeChange}
              onQuantityChange={setQuantity}
              onUnitChange={setUnit}
              onRemoveCatalogLineItem={removeCatalogLineItem}
              onOpenLineItemPicker={() => setLineItemPickerOpen(true)}
              onInstallAddressChange={setInstallAddress}
              onNotesChange={setNotes}
            />

            <NewJobStatusSidebar
              materialReceived={materialReceived}
              derivedStatus={derivedStatus}
              message={message}
              saving={saving}
              createDisabled={
                Boolean(salesLeadHandoff?.job_id) ||
                salesLeadHandoffBlockedCount > 0 ||
                (openExistingCustomerJobs.length > 0 && !existingJobsReviewed)
              }
              submitLabel={salesLeadIdFromUrl ? "Create Job From Sales Handoff" : "Create Job"}
              onMaterialReceivedChange={setMaterialReceived}
            />
          </fieldset>
        </form>
        {lineItemPickerOpen && (
          <LineItemPickerModal
            title="New job line items"
            subtitle="Choose the work lines that should start on this job. Quantities can be finished after the job opens."
            addLabel="Add to New Job"
            busy={saving}
            onClose={() => {
              if (!saving) setLineItemPickerOpen(false);
            }}
            onAdd={addCatalogLineItems}
          />
        )}
          </>
        )}
      </div>
    </AppShell>
  );
}
