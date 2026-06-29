"use client";

import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import AppShell from "@/components/app-shell";
import AuthStateScreen from "@/components/auth-state-screen";
import ConfirmationModal from "@/components/confirmation-modal";
import { CustomerInvoicePreviewModal } from "@/components/customer-invoice-preview-modal";
import { EmptyPanel, FeedbackMessage, LoadingPanel } from "@/components/feedback-state";
import { JobInvoiceAdjustmentModal } from "@/components/job-financial-modals";
import {
  JobAddPoModal,
  JobEditPoModal,
  JobPoManageModal,
  JobServicePoModal,
  type JobPoManageTarget,
} from "@/components/job-po-modals";
import {
  JobCloseoutConfirmModal,
  JobCloseoutWorkflowModal,
  JobDeleteDocumentModal,
  JobDispatchStatusResetModal,
  JobInstallerNotesModal,
  JobMaterialEditorModal,
  JobMaterialLibraryModal,
  JobPoScheduleModal,
  JobQuickEditModal,
  JobWorkOrderLineEditorModal,
} from "@/components/job-workspace-modals";
import {
  getHistoryPayloadText,
  type JobEventRecord,
} from "@/components/job-history-panel";
import {
  JobCloseoutPanel,
  JobDispatchTabPanel,
  JobDocumentsPanel,
  JobFinancialsPanel,
  JobMaterialsTabPanel,
  JobOverviewTabPanel,
  JobScheduleTabPanel,
  JobWorkOrdersPanel,
  JobWorkspaceHeader,
} from "@/components/job-workspace-ui";
import LineItemPickerModal, { type PickedLineItem } from "@/components/line-item-picker-modal";
import RestrictedAccessPanel from "@/components/restricted-access-panel";
import {
  type InvoiceRow,
  isMissingRelationError,
} from "@/lib/customer-financials";
import {
  buildCustomerInvoicePrintHtml,
  type CustomerInvoiceDocumentJob,
} from "@/lib/customer-invoice-document";
import {
  DOCUMENT_FILE_INPUT_ACCEPT,
  validateDocumentUpload,
} from "@/lib/document-upload-policy";
import {
  getDefaultUnitForMaterial,
  normalizeMaterialUnit,
  summarizeJobMaterialLines,
} from "@/lib/job-material-lines";
import {
  buildEditableMaterialLine,
  getVisibleInstallerInstructions,
  hasEditableMaterialContent,
  isLaborEditableLine,
  parseManualLaborLines,
  type EditableMaterialLine,
} from "@/lib/job-material-editor";
import {
  JOB_INVOICE_SELECT,
  buildCustomerFinancialRollupPayload,
  buildJobInvoiceDraft,
  buildJobInvoiceSaveModel,
  isExtraChargeJobInvoice,
  mergeSavedJobInvoice,
  type JobInvoiceMode,
} from "@/lib/job-financial-invoices";
import { getInvoiceDueDateFromTerms, normalizePaymentTermsDays } from "@/lib/invoice-terms";
import { getJobFinancialDisplayModel } from "@/lib/job-financial-display";
import {
  GENERAL_PO_MATERIAL,
  SERVICE_PO_MATERIAL,
  buildJobPoCandidates,
  formatLaborPoNumber,
  getLaborPoMaterialLabel,
  normalizeLaborPoMaterial,
} from "@/lib/job-po";
import { createJobEvent, createJobEvents } from "@/lib/job-events";
import { openAuthenticatedDocument } from "@/lib/open-authenticated-document";
import { getPortalAsyncErrorMessage, withPortalDataTimeout } from "@/lib/portal-async";
import { printHtmlDocument } from "@/lib/print-html-document";
import { formatMoney } from "@/lib/optional-data";
import { portalCanDelete, portalCanViewOperations, portalCanWork, usePortalIdentity } from "@/lib/portal-role";
import {
  MATERIAL_CATALOG_LIMIT,
  JOB_ACTIVITY_LINE_SCOPE,
  PO_SCHEDULE_NOTE_PREFIX,
  TABS,
  WORK_ORDER_LABOR_TYPE,
  buildJobDocumentDeleteModel,
  buildJobDocumentPacketStatusModel,
  buildJobLaborPoSections,
  buildJobLaborWorkOrderLines,
  buildJobDocumentUploadModel,
  buildJobLineItemSaveRows,
  buildJobMaterialPoSections,
  buildJobPoCreateRow,
  buildJobScheduleSummaryUpdate,
  normalizeEditableJobLineItems,
  splitJobLineItemsByLabor,
  buildJobWorkspacePacketItems,
  buildJobWorkspaceDocumentGroups,
  buildJobWorkspaceDocumentPreviewModel,
  buildJobWorkspaceDocumentRowModel,
  buildJobWorkspaceDocumentTileModel,
  buildJobWorkspaceCloseoutChecklistRows,
  buildJobWorkspaceSignatureFacts,
  buildJobWorkspaceDispatchChecklistRows,
  buildJobWorkspaceDispatchFacts,
  buildJobWorkspaceFinancialWorkOrderRow,
  buildJobWorkspaceLaborLineDisplayRow,
  buildJobWorkspaceMaterialLineDisplayRow,
  buildJobWorkspaceMaterialsSummary,
  buildJobWorkspaceOverviewNextActions,
  buildJobWorkspaceOverviewSnapshotRow,
  buildJobWorkspaceOverviewSummaryRows,
  buildJobWorkspaceScheduleDayHeader,
  buildJobWorkspaceScheduleDayItem,
  buildJobWorkspaceScheduleDetailRow,
  buildJobWorkspaceScheduleSummaryFacts,
  buildJobWorkspaceSummaryTiles,
  buildJobWorkspaceWorkOrderRow,
  buildJobWorkspacePoManageTarget,
  buildJobWorkspacePoScheduleEditor,
  buildJobWorkspacePoSectionContext,
  buildJobDispatchStatusResetEvent,
  buildJobDispatchStatusResetPatch,
  buildJobDispatchStatusResetSuccessMessage,
  buildWorkspacePoStatusLegend,
  buildAddJobPoModalDraft,
  buildJobServicePoSelection,
  buildNewJobMaterialLineDraft,
  buildPoScheduleEditorDraft,
  buildPickedJobLineItems,
  getJobWorkspaceScheduledVisitsForSection,
  buildMaterialCatalogEntryApplyPatch,
  buildMaterialCatalogSaveModel,
  buildMaterialReceivedDateChangeModel,
  getPickedJobLineItemValidationError,
  getPickedJobLineItemsAddedMessage,
  type InstallerOption,
  type Job,
  type JobDispatchStatusReset,
  type JobDocument,
  type JobLineItem,
  type JobPo,
  type JobPoVisit,
  type JobQuickEditTarget,
  type JobScheduleEntry,
  type MaterialCatalogEntry,
  type PoScheduleEditor,
  type SalesLeadJobSource,
  type TabId,
  formatDateLabel,
  formatDateTimeLabel,
  getJobWorkspacePrimaryJobType,
  getJobWorkspaceActivePoSection,
  getJobWorkspacePropertyLabel,
  getJobWorkspaceScheduleDays,
  getJobScheduleEntrySyncModel,
  getNextJobPoRouteOrder,
  getInstallerOptionLabel,
  mergePickedJobLineItems,
  getPacketFloorPlanActionState,
  getPoScheduleEntrySyncModel,
  getCloseoutBlockerMessage,
  getJobDispatchStatusResetRequestLabel,
  getHandoffNoteValue,
  getJobValidationErrors,
  getDefaultJobMaterialQuantityValue,
  getNextJobPoNumberForMaterial,
  getTabForJobFocusTarget,
  isJobFieldFocus,
  isTabId,
  isWaiverDocumentType,
} from "@/lib/job-detail-page-helpers";
import {
  buildJobEventMeta,
  buildJobWorkspaceSnapshot,
  buildJobWorkspaceSaveEvents,
  buildJobWorkspaceSaveState,
  buildJobWorkspaceUpdatePayload,
  getJobWorkspaceChangedFields,
} from "@/lib/job-workspace-audit";
import { supabase } from "@/lib/supabase";
import {
  cleanDisplayValue,
  computeFinalInstallDate,
  deriveJobPhase,
  deriveJobStatus,
  formatJobNumber,
  getVisibleWorkspaceNote,
  hasReadyMaterialDate,
  getCloseoutReadiness,
  getJobPhaseBadgeClass,
  getJobPhaseLabel,
  getStatusBadgeClass,
  isJobClosedOut,
} from "@/lib/job-workflow";

export default function JobDetailPage() {
  const router = useRouter();
  const params = useParams();
  const searchParams = useSearchParams();
  const jobId = params.id as string;

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [documentPendingDelete, setDocumentPendingDelete] = useState<JobDocument | null>(null);
  const [pendingDispatchStatusReset, setPendingDispatchStatusReset] = useState<JobDispatchStatusReset | null>(null);
  const [deletingDocumentId, setDeletingDocumentId] = useState("");
  const [updatingDocumentId, setUpdatingDocumentId] = useState("");
  const [resettingDispatchStatus, setResettingDispatchStatus] = useState(false);
  const [job, setJob] = useState<Job | null>(null);
  const [salesLeadSource, setSalesLeadSource] = useState<SalesLeadJobSource | null>(null);
  const [financialInvoices, setFinancialInvoices] = useState<InvoiceRow[]>([]);
  const [financialsAvailable, setFinancialsAvailable] = useState(true);
  const [jobInvoiceModalOpen, setJobInvoiceModalOpen] = useState(false);
  const [editingJobInvoiceId, setEditingJobInvoiceId] = useState("");
  const [jobInvoiceNumber, setJobInvoiceNumber] = useState("");
  const [jobInvoiceTotal, setJobInvoiceTotal] = useState("");
  const [jobInvoicePaid, setJobInvoicePaid] = useState("");
  const [jobInvoiceStatus, setJobInvoiceStatus] = useState("Awaiting Payment");
  const [jobInvoiceDate, setJobInvoiceDate] = useState("");
  const [jobInvoiceDueDate, setJobInvoiceDueDate] = useState("");
  const [jobInvoiceMode, setJobInvoiceMode] = useState<JobInvoiceMode>("primary");
  const [jobInvoiceDescription, setJobInvoiceDescription] = useState("");
  const [jobInvoiceAdjustmentConfirmed, setJobInvoiceAdjustmentConfirmed] = useState(false);
  const [customerPaymentTermsDays, setCustomerPaymentTermsDays] = useState(0);
  const [previewInvoiceId, setPreviewInvoiceId] = useState("");
  const [sendingInvoiceId, setSendingInvoiceId] = useState("");
  const [message, setMessage] = useState("");
  const requestedTab = searchParams.get("tab");
  const requestedTabId = isTabId(requestedTab) ? requestedTab : null;
  const requestedFocus = searchParams.get("focus");
  const requestedFocusTarget = isJobFieldFocus(requestedFocus) ? requestedFocus : undefined;
  const requestedPoToken = cleanDisplayValue(searchParams.get("po")).toUpperCase();
  const [activeTab, setActiveTab] = useState<TabId>(requestedTabId ?? "overview");
  const [installers, setInstallers] = useState<InstallerOption[]>([]);
  const [documents, setDocuments] = useState<JobDocument[]>([]);
  const [jobEvents, setJobEvents] = useState<JobEventRecord[]>([]);
  const [scheduleEntries, setScheduleEntries] = useState<JobScheduleEntry[]>([]);
  const [jobPos, setJobPos] = useState<JobPo[]>([]);
  const [jobPoVisits, setJobPoVisits] = useState<JobPoVisit[]>([]);
  const [supportsJobPos, setSupportsJobPos] = useState(true);
  const [supportsJobPoVisits, setSupportsJobPoVisits] = useState(true);
  const [supportsLineItemMaterialMeta, setSupportsLineItemMaterialMeta] = useState(true);
  const [supportsMaterialCatalog, setSupportsMaterialCatalog] = useState(true);
  const [materialCatalogEntries, setMaterialCatalogEntries] = useState<MaterialCatalogEntry[]>([]);
  const [materialLineItems, setMaterialLineItems] = useState<EditableMaterialLine[]>([
    buildEditableMaterialLine({ unit: "SF", isPrimary: true }),
  ]);
  const [activeMaterialLineId, setActiveMaterialLineId] = useState<string | null>(null);
  const [editingMaterialLineId, setEditingMaterialLineId] = useState<string | null>(null);
  const [editingMaterialLineFocus, setEditingMaterialLineFocus] = useState<"quantity" | null>(null);
  const [pendingDeleteMaterialLine, setPendingDeleteMaterialLine] = useState<EditableMaterialLine | null>(null);
  const [materialEditorCreatedLineId, setMaterialEditorCreatedLineId] = useState<string | null>(null);
  const [materialEditorLocked, setMaterialEditorLocked] = useState(false);
  const [quickEditTarget, setQuickEditTarget] = useState<JobQuickEditTarget | null>(null);
  const [installerNotesModalOpen, setInstallerNotesModalOpen] = useState(false);
  const [addPoModalOpen, setAddPoModalOpen] = useState(false);
  const [serviceModalOpen, setServiceModalOpen] = useState(false);
  const [materialEditorOpen, setMaterialEditorOpen] = useState(false);
  const [materialLibraryOpen, setMaterialLibraryOpen] = useState(false);
  const [saveActiveMaterialToCatalog, setSaveActiveMaterialToCatalog] = useState(false);
  const [poScheduleEditor, setPoScheduleEditor] = useState<PoScheduleEditor | null>(null);
  const [poScheduleDate, setPoScheduleDate] = useState("");
  const [poScheduleInstallerId, setPoScheduleInstallerId] = useState("");
  const [poScheduleArrivalWindow, setPoScheduleArrivalWindow] = useState("");
  const [poManageTarget, setPoManageTarget] = useState<JobPoManageTarget | null>(null);
  const [poEditTarget, setPoEditTarget] = useState<JobPoManageTarget | null>(null);
  const [editPoLabel, setEditPoLabel] = useState("");
  const [editPoScheduleDate, setEditPoScheduleDate] = useState("");
  const [editPoInstallerId, setEditPoInstallerId] = useState("");
  const [editPoArrivalWindow, setEditPoArrivalWindow] = useState("");
  const [editPoNotes, setEditPoNotes] = useState("");
  const [poDeleteConfirmText, setPoDeleteConfirmText] = useState("");
  const [deletingPoId, setDeletingPoId] = useState("");
  const [deletingPoVisitId, setDeletingPoVisitId] = useState("");
  const [newPoMaterial, setNewPoMaterial] = useState("Carpet");
  const [newPoLabel, setNewPoLabel] = useState("");
  const [newPoScheduleDate, setNewPoScheduleDate] = useState("");
  const [newPoInstallerId, setNewPoInstallerId] = useState("");
  const [newPoNotes, setNewPoNotes] = useState("");
  const [lineItemPickerTarget, setLineItemPickerTarget] = useState<{
    id?: string | null;
    poNumber: string;
    material: string;
  } | null>(null);
  const [supportsJobEvents, setSupportsJobEvents] = useState(true);
  const [supportsNormalizedSchedule, setSupportsNormalizedSchedule] = useState(true);

  const [jobType, setJobType] = useState("Install");

  const [materialReceived, setMaterialReceived] = useState(false);
  const [installDate, setInstallDate] = useState("");
  const [arrivalWindow, setArrivalWindow] = useState("");
  const [installerId, setInstallerId] = useState("");
  const [routeOrder, setRouteOrder] = useState("");
  const [materialLocation, setMaterialLocation] = useState("");
  const [installerInstructions, setInstallerInstructions] = useState("");
  const [pendingInstallerInstruction, setPendingInstallerInstruction] = useState("");
  const [serviceType, setServiceType] = useState("Delivery - Office");
  const [serviceQuantity, setServiceQuantity] = useState("1");
  const [serviceUnit, setServiceUnit] = useState("EA");
  const [serviceDetails, setServiceDetails] = useState("");
  const [serviceSourcePoNumber, setServiceSourcePoNumber] = useState("");
  const [serviceScheduleDate, setServiceScheduleDate] = useState("");
  const [serviceInstallerId, setServiceInstallerId] = useState("");
  const [serviceArrivalWindow, setServiceArrivalWindow] = useState("");
  const [notes, setNotes] = useState("");
  const [installAddress, setInstallAddress] = useState("");
  const [lineItemPickerOpen, setLineItemPickerOpen] = useState(false);
  const [workLinesPendingSave, setWorkLinesPendingSave] = useState(false);
  const [selectedPrintPoNumber, setSelectedPrintPoNumber] = useState("");
  const [customerNameEdit, setCustomerNameEdit] = useState("");
  const [customerPhoneEdit, setCustomerPhoneEdit] = useState("");

  const [ripHaulRequired, setRipHaulRequired] = useState(false);
  const [ripHaulQuantity, setRipHaulQuantity] = useState("");
  const [furnitureRequired, setFurnitureRequired] = useState(false);
  const [furnitureDetails, setFurnitureDetails] = useState("");
  const [floorPrepRequired, setFloorPrepRequired] = useState(false);
  const [floorPrepDetails, setFloorPrepDetails] = useState("");

  const [isMultiDay, setIsMultiDay] = useState(false);
  const [multiDayCount, setMultiDayCount] = useState("");

  const [customerNotReadyUntil, setCustomerNotReadyUntil] = useState("");
  const [customerNotReadyNote, setCustomerNotReadyNote] = useState("");

  const [completionWaiverSigned, setCompletionWaiverSigned] = useState("");
  const [completionSpokeToCustomer, setCompletionSpokeToCustomer] = useState("");
  const [completionNoWaiverReason, setCompletionNoWaiverReason] = useState("");
  const [closeoutRequested, setCloseoutRequested] = useState(false);
  const [closeoutWorkflowOpen, setCloseoutWorkflowOpen] = useState(false);
  const [closeoutConfirmOpen, setCloseoutConfirmOpen] = useState(false);
  const [closeoutWaiverFile, setCloseoutWaiverFile] = useState<File | null>(null);
  const [closeoutSaving, setCloseoutSaving] = useState(false);
  const floorPlanQuickInputRef = useRef<HTMLInputElement | null>(null);
  const waiverQuickInputRef = useRef<HTMLInputElement | null>(null);
  const installAddressInputRef = useRef<HTMLInputElement | null>(null);
  const materialReceivedInputRef = useRef<HTMLInputElement | null>(null);
  const installDateInputRef = useRef<HTMLInputElement | null>(null);
  const arrivalWindowSelectRef = useRef<HTMLSelectElement | null>(null);
  const installerSelectRef = useRef<HTMLSelectElement | null>(null);
  const routeOrderInputRef = useRef<HTMLInputElement | null>(null);
  const addMaterialLineButtonRef = useRef<HTMLButtonElement | null>(null);
  const handledFocusRequestRef = useRef("");
  const portalIdentity = usePortalIdentity();
  const canViewJob = portalCanViewOperations(portalIdentity.role, portalIdentity.roleSource);
  const canWork = portalCanWork(portalIdentity.role, portalIdentity.roleSource);
  const canDelete = portalCanDelete(portalIdentity.role, portalIdentity.roleSource);

  const fetchWithAccessToken = useCallback(async (url: string, init?: RequestInit, label = "Job request") => {
    const {
      data: { session },
    } = await withPortalDataTimeout(supabase.auth.getSession(), `${label} session`);

    const headers = new Headers(init?.headers);
    if (session?.access_token) {
      headers.set("Authorization", `Bearer ${session.access_token}`);
    }

    return withPortalDataTimeout(
      fetch(url, {
        ...init,
        headers,
      }),
      label
    );
  }, []);

  useEffect(() => {
    if (loading || !job) return;
    if (!requestedTabId && !requestedFocusTarget) return;

    const requestKey = `${job.id}:${requestedTabId || ""}:${requestedFocusTarget || ""}:${requestedPoToken}`;
    if (handledFocusRequestRef.current === requestKey) return;
    handledFocusRequestRef.current = requestKey;

    const focusTimer = window.setTimeout(() => {
      const tab = requestedTabId ?? getTabForJobFocusTarget(requestedFocusTarget) ?? "overview";
      const scrollWorkspace = () => {
        document
          .getElementById("job-detail-workspace")
          ?.scrollIntoView({ behavior: "smooth", block: "start" });
      };

      if (requestedFocusTarget === "floor_plan_upload") {
        setActiveTab("documents");
        scrollWorkspace();
        window.setTimeout(() => floorPlanQuickInputRef.current?.focus(), 250);
        return;
      }

      if (requestedFocusTarget === "waiver_upload") {
        setActiveTab("closeout");
        setCloseoutRequested(true);
        setCompletionWaiverSigned("yes");
        setCloseoutWorkflowOpen(true);
        scrollWorkspace();
        return;
      }

      if (requestedFocusTarget === "floor_plan_attach") {
        setActiveTab("documents");
        scrollWorkspace();
        window.setTimeout(() => {
          floorPlanQuickInputRef.current?.focus();
        }, 250);
        return;
      }

      setActiveTab(tab);
      scrollWorkspace();

      if (!requestedFocusTarget) return;

      window.setTimeout(() => {
        if (requestedFocusTarget === "install_address") {
          installAddressInputRef.current?.focus();
          return;
        }
        if (requestedFocusTarget === "material_received") {
          materialReceivedInputRef.current?.focus();
          return;
        }
        if (requestedFocusTarget === "install_date") {
          installDateInputRef.current?.focus();
          return;
        }
        if (requestedFocusTarget === "arrival_window") {
          arrivalWindowSelectRef.current?.focus();
          return;
        }
        if (requestedFocusTarget === "installer") {
          installerSelectRef.current?.focus();
          return;
        }
        if (requestedFocusTarget === "route_order") {
          routeOrderInputRef.current?.focus();
          return;
        }
        if (requestedFocusTarget === "scope_lines") {
          addMaterialLineButtonRef.current?.focus();
          return;
        }
        if (requestedFocusTarget === "closeout") {
          setActiveTab("closeout");
          setCloseoutRequested(true);
          setCloseoutWorkflowOpen(true);
        }
      }, 250);
    }, 0);

    return () => window.clearTimeout(focusTimer);
  }, [job, loading, requestedFocusTarget, requestedPoToken, requestedTabId]);

  const loadPageData = useCallback(async () => {
    setLoading(true);
    setMessage("");

    try {
      const [
        { data: jobData, error: jobError },
        { data: installerData, error: installerError },
        { data: documentData, error: documentError },
        { data: eventData, error: eventError },
        { data: scheduleData, error: scheduleError },
        { data: lineItemData, error: lineItemError },
        { data: jobPoData, error: jobPoError },
        { data: jobPoVisitData, error: jobPoVisitError },
        { data: salesLeadSourceData, error: salesLeadSourceError },
        { data: materialCatalogData, error: materialCatalogError },
      ] = await withPortalDataTimeout(
        Promise.all([
          supabase
            .from("jobs")
            .select("*, customers(id, name, phone, email, address)")
            .eq("id", jobId)
            .single(),
          supabase.from("installers").select("id, name, company").order("name", { ascending: true }),
          supabase
            .from("job_documents")
            .select("*")
            .eq("job_id", jobId)
            .order("created_at", { ascending: false }),
          supabase
            .from("job_events")
            .select("*")
            .eq("job_id", jobId)
            .order("event_date", { ascending: false })
            .limit(60),
          supabase
            .from("job_schedule_entries")
            .select("*")
            .eq("job_id", jobId)
            .order("schedule_date", { ascending: false }),
          supabase
            .from("job_line_items")
            .select("*")
            .eq("job_id", jobId)
            .order("line_order", { ascending: true }),
          supabase
            .from("job_pos")
            .select("*")
            .eq("job_id", jobId)
            .order("route_order", { ascending: true, nullsFirst: false })
            .order("created_at", { ascending: true }),
          supabase
            .from("job_po_visits")
            .select("*")
            .eq("job_id", jobId)
            .order("schedule_date", { ascending: true })
            .order("visit_number", { ascending: true }),
          supabase
            .from("sales_leads")
            .select("id, lead_name, quoted_amount, sold_amount, created_at")
            .eq("job_id", jobId)
            .maybeSingle(),
          supabase
            .from("material_catalog")
            .select("*")
            .eq("is_active", true)
            .order("last_used_at", { ascending: false, nullsFirst: false })
            .order("usage_count", { ascending: false })
            .limit(MATERIAL_CATALOG_LIMIT),
        ]),
        "Job workspace"
      );

      if (jobError) {
        console.error("Job load error:", jobError);
        setJob(null);
        setSalesLeadSource(null);
        setMessage(jobError.message ?? "Job could not be loaded.");
      } else if (jobData) {
        const typedJob = jobData as Job;
        const loadedLineItems = !lineItemError ? ((lineItemData as JobLineItem[]) ?? []) : [];
        const customerIdForContact = cleanDisplayValue(typedJob.customer_id || typedJob.customers?.id);
        let customerPrimaryContactName = "";
        let loadedPaymentTermsDays = 0;

        if (customerIdForContact) {
          try {
            const { data: termsData, error: termsError } = await withPortalDataTimeout(
              supabase
                .from("customers")
                .select("payment_terms_days")
                .eq("id", customerIdForContact)
                .maybeSingle(),
              "Customer invoice terms"
            );

            if (termsError) {
              if (!isMissingRelationError(termsError, "payment_terms_days")) {
                console.warn("Customer payment terms load error:", termsError);
              }
            } else {
              loadedPaymentTermsDays = normalizePaymentTermsDays(
                (termsData as { payment_terms_days?: number | string | null } | null)?.payment_terms_days
              );
            }
          } catch (error) {
            console.warn("Customer payment terms load failure:", error);
          }

          const { data: contactData, error: contactError } = await withPortalDataTimeout(
            supabase
              .from("customer_contacts")
              .select("full_name, is_primary, created_at")
              .eq("customer_id", customerIdForContact)
              .order("is_primary", { ascending: false })
              .order("created_at", { ascending: true })
              .limit(1),
            "Job customer primary contact"
          );

          if (contactError) {
            if (!isMissingRelationError(contactError, "customer_contacts")) {
              console.warn("Job customer contact load error:", contactError);
            }
          } else {
            customerPrimaryContactName = cleanDisplayValue(
              ((contactData as Array<{ full_name: string | null }> | null) ?? [])[0]?.full_name
            );
          }
        }
        setCustomerPaymentTermsDays(loadedPaymentTermsDays);
        if (jobPoError) {
          if (!isMissingRelationError(jobPoError, "job_pos")) {
            console.warn("Job PO load error:", jobPoError);
          }
          setSupportsJobPos(false);
          setJobPos([]);
        } else {
          setSupportsJobPos(true);
          setJobPos((jobPoData as JobPo[]) ?? []);
        }
        if (jobPoVisitError) {
          if (!isMissingRelationError(jobPoVisitError, "job_po_visits")) {
            console.warn("Job PO visit load error:", jobPoVisitError);
          }
          setSupportsJobPoVisits(false);
          setJobPoVisits([]);
        } else {
          setSupportsJobPoVisits(true);
          setJobPoVisits((jobPoVisitData as JobPoVisit[]) ?? []);
        }
        if (materialCatalogError) {
          if (!isMissingRelationError(materialCatalogError, "material_catalog")) {
            console.warn("Material catalog load error:", materialCatalogError);
          }
          setSupportsMaterialCatalog(false);
          setMaterialCatalogEntries([]);
        } else {
          setSupportsMaterialCatalog(true);
          setMaterialCatalogEntries((materialCatalogData as MaterialCatalogEntry[]) ?? []);
        }
        const hydratedJob: Job = {
          ...typedJob,
          customers: typedJob.customers
            ? {
                ...typedJob.customers,
                primary_contact_name: customerPrimaryContactName || null,
              }
            : typedJob.customers,
          line_items: loadedLineItems,
        };
        setJob(hydratedJob);

        setJobType(typedJob.job_type ?? "Install");
        setMaterialReceived(
          Boolean(typedJob.material_received) || hasReadyMaterialDate(loadedLineItems)
        );
        setInstallDate(typedJob.install_date ?? "");
        setArrivalWindow(typedJob.arrival_window ?? "");
        setInstallerId(typedJob.installer_id ?? "");
        setRouteOrder(
          typedJob.route_order !== null && typedJob.route_order !== undefined
            ? String(typedJob.route_order)
            : ""
        );
        setMaterialLocation(typedJob.material_location ?? "");
        setInstallerInstructions(typedJob.installer_instructions ?? "");
        setNotes(getVisibleWorkspaceNote(typedJob.notes));
        setInstallAddress(typedJob.install_address ?? "");
        setCustomerNameEdit(cleanDisplayValue(typedJob.customers?.name));
        setCustomerPhoneEdit(cleanDisplayValue(typedJob.customers?.phone));

        setRipHaulRequired(Boolean(typedJob.rip_haul_required));
        setRipHaulQuantity(
          typedJob.rip_haul_quantity !== null && typedJob.rip_haul_quantity !== undefined
            ? String(typedJob.rip_haul_quantity)
            : ""
        );
        setFurnitureRequired(Boolean(typedJob.furniture_required));
        setFurnitureDetails(typedJob.furniture_details ?? "");
        setFloorPrepRequired(Boolean(typedJob.floor_prep_required));
        setFloorPrepDetails(typedJob.floor_prep_details ?? "");

        setIsMultiDay(Boolean(typedJob.is_multi_day));
        setMultiDayCount(
          typedJob.multi_day_count !== null && typedJob.multi_day_count !== undefined
            ? String(typedJob.multi_day_count)
            : ""
        );

        setCustomerNotReadyUntil(typedJob.customer_not_ready_until ?? "");
        setCustomerNotReadyNote(typedJob.customer_not_ready_note ?? "");

        setCompletionWaiverSigned(
          typedJob.completion_waiver_signed === null || typedJob.completion_waiver_signed === undefined
            ? ""
            : typedJob.completion_waiver_signed
              ? "yes"
              : "no"
        );
        setCompletionSpokeToCustomer(
          typedJob.completion_spoke_to_customer === null ||
            typedJob.completion_spoke_to_customer === undefined
            ? ""
            : typedJob.completion_spoke_to_customer
              ? "yes"
              : "no"
        );
        setCompletionNoWaiverReason(typedJob.completion_no_waiver_reason ?? "");
        setCloseoutRequested(false);
        setCloseoutConfirmOpen(false);
        setCloseoutWaiverFile(null);

        if (salesLeadSourceError) {
          if (!isMissingRelationError(salesLeadSourceError, "sales_leads")) {
            console.warn("Sales lead source load error:", salesLeadSourceError);
          }
          setSalesLeadSource(null);
        } else {
          setSalesLeadSource((salesLeadSourceData as SalesLeadJobSource | null) ?? null);
        }

        if (typedJob.customer_id) {
          const { data: invoiceData, error: invoiceError } = await withPortalDataTimeout(
            supabase
            .from("invoices")
            .select(
              JOB_INVOICE_SELECT
            )
              .eq("customer_id", typedJob.customer_id)
              .order("invoice_date", { ascending: false, nullsFirst: false }),
            "Job financial invoices"
          );

          if (invoiceError) {
            if (!isMissingRelationError(invoiceError, "invoices")) {
              console.warn("Job financial invoice load error:", invoiceError);
            }
            setFinancialsAvailable(false);
            setFinancialInvoices([]);
          } else {
            setFinancialsAvailable(true);
            setFinancialInvoices((invoiceData as InvoiceRow[]) ?? []);
          }
        } else {
          setFinancialsAvailable(true);
          setFinancialInvoices([]);
        }

        if (!lineItemError) {
          if (loadedLineItems.length > 0) {
            const hasExplicitPrimary = loadedLineItems.some((item) => item.is_primary);
            const blankLine = buildEditableMaterialLine({ unit: "SF" });
            setMaterialLineItems([
              ...loadedLineItems.map((item, index) =>
                buildEditableMaterialLine({
                  id: item.id,
                  jobPoId: item.job_po_id ?? null,
                  materialCatalogId: item.material_catalog_id ?? null,
                  materialType: item.material_type ?? "",
                  materialLabel: item.material_label ?? "",
                  colorName: item.color_name ?? "",
                  materialLocation: item.material_location ?? "",
                  receivedDate: item.received_date ?? "",
                  quantity:
                    item.quantity !== null && item.quantity !== undefined ? String(item.quantity) : "",
                  unit: item.unit || getDefaultUnitForMaterial(item.material_type),
                  lineScope: item.line_scope ?? "",
                  lineDetails: item.line_details ?? "",
                  includeInPacket: item.include_in_packet ?? true,
                  isPrimary: hasExplicitPrimary ? Boolean(item.is_primary) : index === 0,
                })
              ),
              blankLine,
            ]);
            setActiveMaterialLineId(blankLine.id);
          } else {
            const fallbackLine = buildEditableMaterialLine({
              materialType: typedJob.material_type ?? "",
              quantity:
                typedJob.quantity !== null && typedJob.quantity !== undefined
                  ? String(typedJob.quantity)
                  : "",
              unit: typedJob.unit ?? getDefaultUnitForMaterial(typedJob.material_type),
              lineDetails: typedJob.material_details ?? "",
              isPrimary: true,
            });
            const blankLine = buildEditableMaterialLine({ unit: "SF" });
            setMaterialLineItems(
              hasEditableMaterialContent(fallbackLine) ? [fallbackLine, blankLine] : [blankLine]
            );
            setActiveMaterialLineId(blankLine.id);
          }
        } else if (!isMissingRelationError(lineItemError, "job_line_items")) {
          console.error("Job line item load error:", lineItemError);
          setMessage((current) => current || lineItemError.message);
        }
        setWorkLinesPendingSave(false);
      }

      if (installerError) {
        console.error("Installers load error:", installerError);
        setInstallers([]);
      } else {
        setInstallers((installerData as InstallerOption[]) ?? []);
      }

      if (documentError) {
        console.error("Job documents load error:", documentError);
        setDocuments([]);
      } else {
        setDocuments((documentData as JobDocument[]) ?? []);
      }

      if (eventError) {
        if (!isMissingRelationError(eventError, "job_events")) {
          console.error("Job events load error:", eventError);
        }
        setSupportsJobEvents(false);
        setJobEvents([]);
      } else {
        setSupportsJobEvents(true);
        setJobEvents((eventData as JobEventRecord[]) ?? []);
      }

      if (scheduleError) {
        if (!isMissingRelationError(scheduleError, "job_schedule_entries")) {
          console.error("Job schedule entries load error:", scheduleError);
        }
        setSupportsNormalizedSchedule(false);
        setScheduleEntries([]);
      } else {
        setSupportsNormalizedSchedule(true);
        setScheduleEntries((scheduleData as JobScheduleEntry[]) ?? []);
      }
    } catch (error) {
      console.error("Job workspace load failure:", error);
      setMessage(getPortalAsyncErrorMessage(error, "Job could not be loaded."));
    } finally {
      setLoading(false);
    }
  }, [jobId]);

  useEffect(() => {
    if (!portalIdentity.loading && !portalIdentity.authenticated) {
      router.push("/login");
    }
  }, [portalIdentity.authenticated, portalIdentity.loading, router]);

  useEffect(() => {
    if (portalIdentity.loading || !portalIdentity.authenticated || !canViewJob) {
      return;
    }

    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled) {
        void loadPageData();
      }
    });

    return () => {
      cancelled = true;
    };
  }, [
    canViewJob,
    loadPageData,
    portalIdentity.authenticated,
    portalIdentity.loading,
  ]);

  const normalizedWorkOrderLineItems = useMemo(
    () => normalizeEditableJobLineItems(materialLineItems),
    [materialLineItems]
  );
  const { materialLineItems: normalizedMaterialLineItems, laborLineItems: savedLaborLineItems } = useMemo(
    () => splitJobLineItemsByLabor(normalizedWorkOrderLineItems),
    [normalizedWorkOrderLineItems]
  );
  const materialLineSummary = useMemo(
    () =>
      summarizeJobMaterialLines(normalizedMaterialLineItems, {
        material_type: job?.material_type,
        quantity: job?.quantity,
        unit: job?.unit,
        material_details: job?.material_details,
      }),
    [job, normalizedMaterialLineItems]
  );
  const displayMaterialLineItems = useMemo(
    () => materialLineItems.filter((item) => hasEditableMaterialContent(item) && !isLaborEditableLine(item)),
    [materialLineItems]
  );
  const materialEntryLineItems = useMemo(
    () => materialLineItems.filter((item) => !isLaborEditableLine(item)),
    [materialLineItems]
  );
  const activeMaterialLine =
    materialEntryLineItems.find((item) => item.id === activeMaterialLineId) ??
    (displayMaterialLineItems.length === 0 ? materialEntryLineItems[0] ?? null : null);
  const editingMaterialLine = materialLineItems.find((item) => item.id === editingMaterialLineId) ?? null;
  const manualLaborLines = useMemo(
    () => parseManualLaborLines(installerInstructions),
    [installerInstructions]
  );
  const visibleInstallerInstructions = useMemo(
    () => getVisibleInstallerInstructions(installerInstructions),
    [installerInstructions]
  );
  const laborWorkOrderLines = useMemo(
    () =>
      buildJobLaborWorkOrderLines({
        floorPrepDetails,
        floorPrepRequired,
        furnitureDetails,
        furnitureRequired,
        jobMaterialType: job?.material_type,
        manualLaborLines,
        ripHaulQuantity,
        ripHaulRequired,
        savedLaborLineItems,
      }),
    [
      floorPrepDetails,
      floorPrepRequired,
      furnitureDetails,
      furnitureRequired,
      job?.material_type,
      manualLaborLines,
      ripHaulQuantity,
      ripHaulRequired,
      savedLaborLineItems,
    ]
  );
  const laborPoSections = useMemo(
    () =>
      buildJobLaborPoSections({
        jobMaterialType: job?.material_type,
        jobNumber: job?.job_number,
        jobPoVisits,
        jobPos,
        laborWorkOrderLines,
      }),
    [job?.job_number, job?.material_type, jobPoVisits, jobPos, laborWorkOrderLines]
  );

  const materialPoSections = useMemo(
    () =>
      buildJobMaterialPoSections({
        displayMaterialLineItems,
        jobPos,
        jobNumber: job?.job_number,
        laborPoSections,
      }),
    [displayMaterialLineItems, job?.job_number, jobPos, laborPoSections]
  );
  const laborPoNumber = formatJobNumber(job?.job_number);
  const primaryWorkOrderNumber =
    laborPoSections[0]?.poNumber ||
    formatLaborPoNumber(job?.job_number, cleanDisplayValue(job?.material_type) || GENERAL_PO_MATERIAL);
  const servicePoSelection = useMemo(
    () =>
      buildJobServicePoSelection({
        laborPoNumber,
        laborPoSections,
        serviceSourcePoNumber,
      }),
    [laborPoNumber, laborPoSections, serviceSourcePoNumber]
  );
  const serviceSourcePoSections = servicePoSelection.sourcePoSections;
  const selectedServiceSourcePo = servicePoSelection.selectedSourcePo;
  const selectedServicePoNumber = servicePoSelection.servicePoNumber;
  const newPoPreviewNumber = getNextJobPoNumberForMaterial({
    jobNumber: job?.job_number,
    jobPos,
    laborPoSections,
    material: newPoMaterial,
  });

  function openAddPoModal(defaultMaterial?: string | null) {
    const draft = buildAddJobPoModalDraft({
      defaultMaterial,
      jobMaterialType: job?.material_type,
    });
    setNewPoMaterial(draft.material);
    setNewPoLabel(draft.label);
    setNewPoScheduleDate(draft.scheduleDate);
    setNewPoInstallerId(draft.installerId);
    setNewPoNotes(draft.notes);
    setAddPoModalOpen(true);
  }

  function openLineItemPicker(section?: {
    id?: string | null;
    poNumber: string;
    material: string;
  }) {
    setLineItemPickerTarget(section ?? null);
    setLineItemPickerOpen(true);
  }

  function getDefaultMaterialQuantityValue(jobPoId?: string | null) {
    return getDefaultJobMaterialQuantityValue({
      jobPoId,
      jobQuantity: job?.quantity,
      savedLaborLineItems,
    });
  }

  function updateMaterialLine(lineId: string, patch: Partial<EditableMaterialLine>) {
    setMaterialLineItems((current) =>
      current.map((item) => (item.id === lineId ? { ...item, ...patch } : item))
    );
    setWorkLinesPendingSave(true);
  }

  function addCatalogLineItems(items: PickedLineItem[]) {
    const validationError = getPickedJobLineItemValidationError(items);

    if (validationError) {
      setMessage(validationError);
      return;
    }

    const nextLines = buildPickedJobLineItems({
      items,
      jobPoId: lineItemPickerTarget?.id,
      targetMaterialType: lineItemPickerTarget?.material || job?.material_type,
    });

    setMaterialLineItems((current) => mergePickedJobLineItems({ current, nextLines }));
    setWorkLinesPendingSave(true);
    setActiveMaterialLineId(nextLines[0]?.id ?? null);
    setLineItemPickerTarget(null);
    setLineItemPickerOpen(false);
    setMessage(
      getPickedJobLineItemsAddedMessage({
        count: nextLines.length,
        poNumber: lineItemPickerTarget?.poNumber,
      })
    );
  }

  function removeMaterialLine(lineId: string, options?: { markPending?: boolean }) {
    setMaterialLineItems((current) => {
      const next = current.filter((item) => item.id !== lineId);
      if (next.length === 0) {
        return [buildEditableMaterialLine({ unit: "SF", isPrimary: true })];
      }

      if (!next.some((item) => item.isPrimary)) {
        next[0] = { ...next[0], isPrimary: true };
      }

      return next;
    });
    if (options?.markPending !== false) {
      setWorkLinesPendingSave(true);
    }
    setActiveMaterialLineId((current) => (current === lineId ? null : current));
  }

  const computedFinalInstallDate = computeFinalInstallDate(installDate, isMultiDay, multiDayCount);
  const closedOut = isJobClosedOut(job ?? {});
  const waiverDocuments = useMemo(
    () => documents.filter((doc) => isWaiverDocumentType(doc.document_type)),
    [documents]
  );
  const waiverDocumentCount = waiverDocuments.length;
  const customerSurveyed = completionSpokeToCustomer === "yes";
  const materialEditorReadOnly =
    Boolean(activeMaterialLine) && materialEditorLocked && !materialEditorCreatedLineId;

  const effectiveStatus = deriveJobStatus({
    currentStatus: job?.status,
    closeoutState: job?.closeout_state,
    closedOutAt: job?.closed_out_at,
    materialReceived,
    installDate,
    customerNotReadyUntil,
    completionWaiverSigned: completionWaiverSigned === "" ? null : completionWaiverSigned === "yes",
    completionSpokeToCustomer:
      completionSpokeToCustomer === "" ? null : completionSpokeToCustomer === "yes",
    finalInstallDate: computedFinalInstallDate,
  });
  const effectivePhase = deriveJobPhase({
    jobPhase: job?.job_phase,
    currentStatus: job?.status,
    closeoutState: job?.closeout_state,
    closedOutAt: job?.closed_out_at,
    materialReceived,
    installDate,
    finalInstallDate: computedFinalInstallDate,
    installerId,
    packetPrintedAt: job?.packet_printed_at,
    dispatchedAt: job?.dispatched_at,
    dispatchState: job?.dispatch_state,
    customerNotReadyUntil,
    completionWaiverSigned: completionWaiverSigned === "" ? null : completionWaiverSigned === "yes",
    completionSpokeToCustomer:
      completionSpokeToCustomer === "" ? null : completionSpokeToCustomer === "yes",
    waiverDocumentCount,
  });

  const closeoutReadiness = getCloseoutReadiness({
    finalInstallDate: computedFinalInstallDate,
    installDate,
    completionWaiverSigned: completionWaiverSigned === "" ? null : completionWaiverSigned === "yes",
    completionSpokeToCustomer:
      completionSpokeToCustomer === "" ? null : completionSpokeToCustomer === "yes",
    completionNoWaiverReason,
    waiverDocumentCount,
  });
  const closeoutEvent = useMemo(
    () => jobEvents.find((event) => event.event_type === "job.closed_out") ?? null,
    [jobEvents]
  );
  const closedOutBy = closeoutEvent ? getHistoryPayloadText(closeoutEvent, "closed_out_by") : "";

  const closeoutBlockerMessage = getCloseoutBlockerMessage({
    closeoutRequested,
    computedFinalInstallDate,
    installDate,
    installDatePassed: closeoutReadiness.installDatePassed,
    completionWaiverSigned,
    customerSurveyed,
    completionNoWaiverReason,
    hasCloseoutWaiverFile: Boolean(closeoutWaiverFile),
    waiverDocumentCount,
  });

  const validationErrors = getJobValidationErrors({
    isMultiDay,
    multiDayCount,
    completionWaiverSigned,
    completionNoWaiverReason,
  });
  const floorPlanDocuments = documents.filter(
    (doc) => cleanDisplayValue(doc.document_type).toLowerCase() === "floor plan"
  );
  const customerEmail = cleanDisplayValue(job?.customers?.email);
  const customerName = cleanDisplayValue(job?.customers?.name) || "Customer";
  const customerContactName = cleanDisplayValue(job?.customers?.primary_contact_name);
  const salesSourceInvoiceNumber = getHandoffNoteValue(job?.notes, "Invoice on conversion");
  const jobFinancialDisplay = useMemo(
    () =>
      getJobFinancialDisplayModel({
        financialInvoices,
        financialsAvailable,
        job,
        laborPoNumber,
        salesLeadSource,
        salesSourceInvoiceNumber,
      }),
    [financialInvoices, financialsAvailable, job, laborPoNumber, salesLeadSource, salesSourceInvoiceNumber]
  );
  const {
    financialDetailItems,
    jobInvoiceRows,
    jobFinancialInvoices,
    jobTotalAmount,
    manualJobInvoice,
    openBalanceAmount,
    paidAmount,
  } = jobFinancialDisplay;
  const openBalanceDisplayLabel =
    jobTotalAmount > 0 || jobInvoiceRows.length > 0
      ? openBalanceAmount > 0
        ? `${formatMoney(openBalanceAmount)} open`
        : "Balance clear"
      : "No linked invoice";
  const invoiceDocumentJob: CustomerInvoiceDocumentJob = {
    id: job?.id,
    jobNumber: job?.job_number,
    customerName,
    customerPhone: cleanDisplayValue(job?.customers?.phone),
    customerEmail,
    customerAddress: cleanDisplayValue(job?.customers?.address),
    installAddress: cleanDisplayValue(job?.install_address),
    materialType: job?.material_type,
    quantity: job?.quantity,
    unit: job?.unit,
  };
  const invoiceById = new Map(jobFinancialInvoices.map((invoice) => [invoice.id, invoice]));
  const previewInvoice = previewInvoiceId ? invoiceById.get(previewInvoiceId) ?? null : null;
  const primaryJobInvoice =
    manualJobInvoice ?? jobFinancialInvoices.find((invoice) => !isExtraChargeJobInvoice(invoice)) ?? null;
  const hasPrimaryJobInvoice = Boolean(primaryJobInvoice);
  const jobInvoiceRowsWithActions = jobInvoiceRows.map((row) => {
    const invoice = invoiceById.get(row.id) ?? null;
    const sendDisabled = !Boolean(canWork && invoice && customerEmail);
    const canEditInvoice = Boolean(invoice && !cleanDisplayValue(invoice.xero_invoice_id));

    return {
      ...row,
      sending: sendingInvoiceId === row.id,
      sendDisabled,
      sendTitle: customerEmail ? "Send invoice to customer email" : "Add customer email before sending",
      onEdit: canEditInvoice ? () => openJobInvoiceEditModal(invoice) : undefined,
      onPreview: invoice ? () => setPreviewInvoiceId(invoice.id) : undefined,
      onPrint: invoice ? () => printCustomerInvoice(invoice) : undefined,
      onSend: invoice ? () => void sendCustomerInvoice(invoice) : undefined,
    };
  });

  function prepareJobInvoiceDraft({
    invoiceMode = "primary",
    invoiceToEdit,
  }: {
    invoiceMode?: JobInvoiceMode;
    invoiceToEdit?: InvoiceRow | null;
  } = {}) {
    const draft = buildJobInvoiceDraft({
      invoiceMode,
      invoiceToEdit: invoiceToEdit !== undefined ? invoiceToEdit : manualJobInvoice,
      jobNumber: job?.job_number,
      jobTotalAmount,
      linkedInvoices: jobFinancialInvoices,
      paidAmount,
      paymentTermsDays: customerPaymentTermsDays,
      primaryInvoice: primaryJobInvoice,
      salesSourceInvoiceNumber,
    });

    setJobInvoiceMode(draft.invoiceMode);
    setJobInvoiceDescription(draft.description);
    setEditingJobInvoiceId(draft.editingInvoiceId);
    setJobInvoiceNumber(draft.invoiceNumber);
    setJobInvoiceTotal(draft.total);
    setJobInvoicePaid(draft.paid);
    setJobInvoiceStatus(draft.status);
    setJobInvoiceDate(draft.date);
    setJobInvoiceDueDate(draft.dueDate);
    setJobInvoiceAdjustmentConfirmed(false);
  }

  function handleJobInvoiceDateChange(nextDate: string) {
    const currentDefaultDueDate =
      getInvoiceDueDateFromTerms({
        invoiceDate: jobInvoiceDate,
        paymentTermsDays: customerPaymentTermsDays,
      }) || "";
    const nextDefaultDueDate =
      getInvoiceDueDateFromTerms({
        invoiceDate: nextDate,
        paymentTermsDays: customerPaymentTermsDays,
      }) || "";

    setJobInvoiceDate(nextDate);
    setJobInvoiceDueDate((currentDueDate) =>
      !currentDueDate || currentDueDate === currentDefaultDueDate ? nextDefaultDueDate : currentDueDate
    );
  }

  function openJobInvoiceModal() {
    prepareJobInvoiceDraft({ invoiceMode: "primary", invoiceToEdit: manualJobInvoice });
    setJobInvoiceModalOpen(true);
  }

  function openJobInvoiceEditModal(invoiceToEdit: InvoiceRow | null) {
    const invoiceMode = isExtraChargeJobInvoice(invoiceToEdit) ? "extra_charge" : "primary";

    prepareJobInvoiceDraft({ invoiceMode, invoiceToEdit });
    setJobInvoiceModalOpen(true);
  }

  function openExtraChargeModal() {
    prepareJobInvoiceDraft({ invoiceMode: "extra_charge", invoiceToEdit: null });
    setJobInvoiceModalOpen(true);
  }

  function openFullJobEditModal() {
    prepareJobInvoiceDraft();
    setQuickEditTarget("job");
  }

  function printCustomerInvoice(invoice: InvoiceRow) {
    const html = buildCustomerInvoicePrintHtml({
      invoice,
      job: invoiceDocumentJob,
      lineItems: normalizedWorkOrderLineItems,
    });

    printHtmlDocument(html, () => {
      setMessage("Invoice print could not start from this browser.");
    });
  }

  async function sendCustomerInvoice(invoice: InvoiceRow) {
    if (!job) return;
    if (!canWork) {
      setMessage("Read-only access cannot send invoices.");
      return;
    }
    if (!customerEmail) {
      setMessage("Add a customer email before sending the invoice.");
      return;
    }

    setSendingInvoiceId(invoice.id);
    setMessage("");

    try {
      const response = await fetchWithAccessToken(
        `/api/jobs/${job.id}/customer-invoice-email`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ invoiceId: invoice.id }),
        },
        "Customer invoice email"
      );

      const payload = (await withPortalDataTimeout(
        response.json().catch(() => ({})),
        "Customer invoice email response"
      )) as { error?: string; ok?: boolean };

      if (!response.ok || !payload.ok) {
        setMessage(payload.error || "Invoice email could not be sent.");
        return;
      }

      await createJobEvent({
        jobId: job.id,
        eventType: "financial.invoice_sent",
        eventLabel: "Invoice sent to customer",
        eventPayload: {
          ...buildEventMeta(),
          invoice_number: cleanDisplayValue(invoice.invoice_number) || cleanDisplayValue(invoice.xero_invoice_id) || invoice.id,
          customer_email: customerEmail,
        },
      });

      setMessage("Invoice sent to customer.");
    } catch (error) {
      setMessage(getPortalAsyncErrorMessage(error, "Invoice email could not be sent."));
    } finally {
      setSendingInvoiceId("");
    }
  }

  async function refreshCustomerFinancialRollup(nextInvoices: InvoiceRow[]) {
    if (!job?.customer_id) return;

    const { error } = await withPortalDataTimeout(
      supabase.from("customer_financials").upsert(
        buildCustomerFinancialRollupPayload({
          customerEmail,
          customerId: job.customer_id,
          invoices: nextInvoices,
        }),
        { onConflict: "customer_id" }
      ),
      "Customer financial rollup"
    );

    if (error && !isMissingRelationError(error, "customer_financials")) {
      throw error;
    }
  }

  async function handleSaveJobInvoice() {
    if (!canWork || !job) return;
    const invoiceSaveModel = buildJobInvoiceSaveModel({
      customerEmail,
      customerId: job.customer_id,
      customerName,
      description: jobInvoiceDescription,
      editingInvoiceId: editingJobInvoiceId,
      invoiceMode: jobInvoiceMode,
      invoiceDate: jobInvoiceDate,
      invoiceDueDate: jobInvoiceDueDate,
      invoiceNumber: jobInvoiceNumber,
      jobId: job.id,
      jobNumber: job.job_number,
      paid: jobInvoicePaid,
      status: jobInvoiceStatus,
      total: jobInvoiceTotal,
    });

    if (!invoiceSaveModel.ok) {
      setMessage(invoiceSaveModel.error);
      return;
    }

    const {
      amountPaid,
      balanceDue,
      description,
      invoiceNumber,
      invoiceMode,
      invoicePayload,
      invoiceTotal,
      selectedInvoiceId,
    } = invoiceSaveModel;
    const isExtraCharge = invoiceMode === "extra_charge";

    setSaving(true);
    setMessage("");

    try {
      const invoiceRequest = selectedInvoiceId
        ? supabase
            .from("invoices")
            .update(invoicePayload)
            .eq("id", selectedInvoiceId)
            .select(JOB_INVOICE_SELECT)
            .single()
        : supabase
            .from("invoices")
            .insert(invoicePayload)
            .select(JOB_INVOICE_SELECT)
            .single();

      const { data, error } = await withPortalDataTimeout(
        invoiceRequest,
        selectedInvoiceId ? "Adjust job invoice" : "Add job invoice"
      );

      if (error) {
        if (isMissingRelationError(error, "invoices")) {
          setFinancialsAvailable(false);
          throw new Error("Invoice records are not ready yet. Ask an owner or admin to finish financial tracking setup.");
        }
        throw error;
      }

      const savedInvoice = data as InvoiceRow;
      const nextInvoices = mergeSavedJobInvoice({
        invoices: financialInvoices,
        savedInvoice,
        selectedInvoiceId,
      });
      await refreshCustomerFinancialRollup(nextInvoices);
      setFinancialInvoices(nextInvoices);
      setJobInvoiceModalOpen(false);
      setEditingJobInvoiceId("");
      setJobInvoiceDescription("");
      setJobInvoiceMode("primary");
      setJobInvoiceAdjustmentConfirmed(false);
      await createJobEvent({
        jobId: job.id,
        eventType: isExtraCharge
          ? selectedInvoiceId
            ? "financial.extra_charge_updated"
            : "financial.extra_charge_created"
          : selectedInvoiceId
            ? "financial.invoice_adjusted"
            : "financial.invoice_created",
        eventLabel: isExtraCharge
          ? selectedInvoiceId
            ? "Extra charge updated"
            : "Extra charge added"
          : selectedInvoiceId
            ? "Invoice updated"
            : "Invoice added",
        eventPayload: {
          description,
          invoice_number: invoiceNumber,
          invoice_mode: invoiceMode,
          invoice_total: invoiceTotal,
          amount_paid: amountPaid,
          balance_due: balanceDue,
        },
      });
      setMessage(
        isExtraCharge
          ? selectedInvoiceId
            ? "Extra charge updated and customer balance refreshed."
            : "Extra charge added and customer balance refreshed."
          : selectedInvoiceId
            ? "Invoice updated and customer balance refreshed."
            : "Invoice added to this job and customer financials."
      );
    } catch (error) {
      setMessage(getPortalAsyncErrorMessage(error, "Invoice could not be added."));
    } finally {
      setSaving(false);
    }
  }

  const hasPacketPrintMark = Boolean(job?.packet_printed_at || job?.dispatch_state === "packet_printed");
  const hasDispatchMark = Boolean(job?.dispatched_at || job?.dispatch_state === "dispatched");
  const packetPrintStateLabel = hasPacketPrintMark
    ? job?.packet_printed_at
      ? `Printed ${formatDateTimeLabel(job.packet_printed_at)}`
      : "Printed"
    : "Not marked printed";
  const dispatchStateLabel = hasDispatchMark
    ? job?.dispatched_at
      ? `Dispatched ${formatDateTimeLabel(job.dispatched_at)}`
      : "Dispatched"
    : "Not marked dispatched";

  function scrollToJobWorkspace() {
    window.setTimeout(() => {
      document
        .getElementById("job-detail-workspace")
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 0);
  }

  function focusPacketDocumentUpload() {
    setActiveTab("documents");
    scrollToJobWorkspace();
    window.setTimeout(() => floorPlanQuickInputRef.current?.focus(), 250);
  }

  function getInstallerLabel(value: string | null | undefined) {
    return getInstallerOptionLabel({ installers, value });
  }

  function openPoScheduleEditor(target: PoScheduleEditor) {
    const draft = buildPoScheduleEditorDraft({
      arrivalWindow,
      installDate,
      installerId,
      laborPoSections,
      target,
    });
    setPoScheduleEditor(target);
    setPoScheduleDate(draft.scheduleDate);
    setPoScheduleInstallerId(draft.installerId);
    setPoScheduleArrivalWindow(draft.arrivalWindow);
  }

  async function saveJobLevelScheduleFromPoEditor(target: PoScheduleEditor) {
    if (!job) return false;

    const parsedRouteOrder = routeOrder.trim() === "" ? null : Number.parseInt(routeOrder, 10);
    const nextRouteOrder = Number.isNaN(parsedRouteOrder as number) ? null : parsedRouteOrder;
    const nextInstallDate = poScheduleDate || null;
    const nextInstallerId = poScheduleInstallerId || null;
    const nextArrivalWindow = poScheduleArrivalWindow || null;

    const { error } = await withPortalDataTimeout(
      supabase
        .from("jobs")
        .update({
          install_date: nextInstallDate,
          installer_id: nextInstallerId,
          arrival_window: nextArrivalWindow,
        })
        .eq("id", job.id),
      "Job schedule fallback save"
    );

    if (error) {
      console.error("Job schedule fallback save error:", error);
      setMessage(error.message || "Schedule could not be saved.");
      return false;
    }

    setInstallDate(poScheduleDate);
    setInstallerId(poScheduleInstallerId);
    setArrivalWindow(poScheduleArrivalWindow);

    const scheduleSynced = await syncJobScheduleEntry({
      installDate: nextInstallDate,
      installerId: nextInstallerId,
      arrivalWindow: nextArrivalWindow,
      routeOrder: nextRouteOrder,
    });

    if (!scheduleSynced) return false;

    if (supportsJobEvents) {
      try {
        await createJobEvent({
          jobId: job.id,
          eventType: "job.schedule_updated",
          eventLabel: "Schedule updated",
          eventPayload: {
            ...buildEventMeta(),
            po_number: target.poNumber,
            install_date: nextInstallDate || "Not set",
            installer: getInstallerLabel(nextInstallerId),
            arrival_window: nextArrivalWindow || "No window",
          },
        });
      } catch (error) {
        console.warn("Job schedule history error:", error);
      }
    }

    await loadPageData();
    return true;
  }

  async function syncJobScheduleSummaryFromPoRows(
    changedPoNumber: string,
    nextScheduleDate: string | null,
    nextInstallerId: string | null,
    nextArrivalWindow: string | null
  ) {
    if (!job) return;

    const nextSections = laborPoSections
      .map((section) =>
        section.poNumber === changedPoNumber
          ? {
              ...section,
              scheduleDate: nextScheduleDate,
              installerId: nextInstallerId,
              arrivalWindow: nextArrivalWindow,
            }
          : section
      )
      .filter((section) => section.material !== SERVICE_PO_MATERIAL);
    const scheduledSections = nextSections
      .filter((section) => cleanDisplayValue(section.scheduleDate))
      .sort((left, right) => (left.scheduleDate || "").localeCompare(right.scheduleDate || ""));
    const scheduledVisits = jobPoVisits
      .filter((visit) => cleanDisplayValue(visit.schedule_date))
      .filter((visit) => nextSections.some((section) => section.id === visit.job_po_id))
      .sort((left, right) => left.schedule_date.localeCompare(right.schedule_date));
    const firstScheduledPo = scheduledSections[0] ?? null;
    const lastScheduledPo = scheduledSections[scheduledSections.length - 1] ?? null;
    const allScheduledDates = [
      ...scheduledSections.map((section) => section.scheduleDate).filter((date): date is string => Boolean(date)),
      ...scheduledVisits.map((visit) => visit.schedule_date),
    ].sort();
    const uniqueScheduledDates = Array.from(new Set(allScheduledDates));
    const summaryInstallDate = uniqueScheduledDates[0] ?? firstScheduledPo?.scheduleDate ?? null;
    const summaryFinalDate =
      uniqueScheduledDates[uniqueScheduledDates.length - 1] ?? lastScheduledPo?.scheduleDate ?? null;
    const summaryInstallerId = cleanDisplayValue(firstScheduledPo?.installerId) || null;
    const summaryArrivalWindow = cleanDisplayValue(firstScheduledPo?.arrivalWindow) || null;

    const { error } = await withPortalDataTimeout(
      supabase
        .from("jobs")
        .update({
          install_date: summaryInstallDate,
          final_install_date: summaryFinalDate,
          installer_id: summaryInstallerId,
          arrival_window: summaryArrivalWindow,
          is_multi_day: uniqueScheduledDates.length > 1,
          multi_day_count: uniqueScheduledDates.length > 1 ? uniqueScheduledDates.length : null,
        })
        .eq("id", job.id),
      "Job schedule summary save"
    );

    if (error) {
      throw error;
    }
  }

  async function handlePoScheduleSave() {
    if (!poScheduleEditor || !job) return;

    if (!canWork) {
      setMessage("Read-only access cannot change schedules.");
      return;
    }

    setSaving(true);
    setMessage("");

    try {
      if (supportsJobPos && poScheduleEditor.poId) {
        const nextScheduleDate = poScheduleDate || null;
        const nextInstallerId = poScheduleInstallerId || null;
        const nextArrivalWindow = poScheduleArrivalWindow || null;
        const { error } = await withPortalDataTimeout(
          supabase
            .from("job_pos")
            .update({
              schedule_date: nextScheduleDate,
              installer_id: nextInstallerId,
              arrival_window: nextArrivalWindow,
            })
            .eq("id", poScheduleEditor.poId),
          "PO schedule save"
        );

        if (error) {
          if (isMissingRelationError(error, "job_pos")) {
            setSupportsJobPos(false);
            const savedFallback = await saveJobLevelScheduleFromPoEditor(poScheduleEditor);
            if (savedFallback) {
              setPoScheduleEditor(null);
              setMessage("Schedule saved.");
            }
            return;
          }

          console.error("PO schedule save error:", error);
          setMessage(error.message || "PO schedule could not be saved.");
          return;
        }

        const scheduleSynced = await syncPoScheduleEntry({
          poNumber: poScheduleEditor.poNumber,
          scheduleDate: nextScheduleDate,
          installerId: nextInstallerId,
          arrivalWindow: nextArrivalWindow,
        });

        if (!scheduleSynced) return;
        await syncJobScheduleSummaryFromPoRows(
          poScheduleEditor.poNumber,
          nextScheduleDate,
          nextInstallerId,
          nextArrivalWindow
        );

        if (supportsJobEvents) {
          try {
            await createJobEvent({
              jobId: job.id,
              eventType: "job.po_schedule_updated",
              eventLabel: "PO schedule updated",
              eventPayload: {
                ...buildEventMeta(),
                po_number: poScheduleEditor.poNumber,
                schedule_date: nextScheduleDate || "Not set",
                installer: getInstallerLabel(nextInstallerId),
                arrival_window: nextArrivalWindow || "No window",
              },
            });
          } catch (error) {
            console.warn("PO schedule history error:", error);
          }
        }

        await loadPageData();
        setPoScheduleEditor(null);
        setMessage(`${poScheduleEditor.poNumber} schedule saved.`);
        return;
      }

      const savedFallback = await saveJobLevelScheduleFromPoEditor(poScheduleEditor);
      if (savedFallback) {
        setPoScheduleEditor(null);
        setMessage("Schedule saved.");
      }
    } catch (error) {
      setMessage(getPortalAsyncErrorMessage(error, "PO schedule could not be saved."));
    } finally {
      setSaving(false);
    }
  }

  async function handleCreateJobPo() {
    if (!job) return;

    if (!canWork) {
      setMessage("Read-only access cannot add PO rows.");
      return;
    }

    if (!supportsJobPos) {
      setMessage("PO creation is not ready yet. Ask an owner or admin to finish work-order setup.");
      return;
    }

    const material = normalizeLaborPoMaterial(newPoMaterial || GENERAL_PO_MATERIAL);
    const poNumber = getNextJobPoNumberForMaterial({
      jobNumber: job?.job_number,
      jobPos,
      laborPoSections,
      material,
    });
    const label = cleanDisplayValue(newPoLabel) || getLaborPoMaterialLabel(material);
    const scheduleDate = cleanDisplayValue(newPoScheduleDate) || null;
    const selectedInstallerId = cleanDisplayValue(newPoInstallerId) || null;
    const nextRouteOrder = getNextJobPoRouteOrder(jobPos);

    setSaving(true);
    setMessage("");

    try {
      const { data, error } = await withPortalDataTimeout(
        supabase
          .from("job_pos")
          .insert({
            ...buildJobPoCreateRow({
              installerId: selectedInstallerId,
              jobId: job.id,
              label,
              material,
              notes: newPoNotes,
              poNumber,
              routeOrder: nextRouteOrder,
              scheduleDate,
            }),
          })
          .select("id")
          .single(),
        "Job PO create"
      );

      if (error) {
        if (isMissingRelationError(error, "job_pos")) {
          setSupportsJobPos(false);
          setMessage("PO creation is not ready yet. Ask an owner or admin to finish work-order setup.");
          return;
        }

        setMessage(error.message || "PO row could not be created.");
        return;
      }

      if (scheduleDate) {
        const scheduleSynced = await syncPoScheduleEntry({
          poNumber,
          scheduleDate,
          installerId: selectedInstallerId,
          arrivalWindow: null,
        });
        if (!scheduleSynced) return;

        const knownDates = [
          ...laborPoSections
            .filter((section) => section.material !== SERVICE_PO_MATERIAL)
            .map((section) => section.scheduleDate)
            .filter((date): date is string => Boolean(cleanDisplayValue(date))),
          ...jobPoVisits.map((visit) => visit.schedule_date).filter(Boolean),
          scheduleDate,
        ];
        const { error: jobSummaryError } = await withPortalDataTimeout(
          supabase
            .from("jobs")
            .update(
              buildJobScheduleSummaryUpdate({
                currentInstallerId: job.installer_id,
                dates: knownDates,
                primaryInstallerId: selectedInstallerId,
                primaryScheduleDate: scheduleDate,
              })
            )
            .eq("id", job.id),
          "Job schedule summary save"
        );

        if (jobSummaryError) throw jobSummaryError;
      }

      if (supportsJobEvents) {
        try {
          await createJobEvent({
            jobId: job.id,
            eventType: "job.po_created",
            eventLabel: "PO created",
            eventPayload: {
              ...buildEventMeta(),
              po_number: poNumber,
              material: label,
              schedule_date: scheduleDate || null,
              installer: selectedInstallerId ? getInstallerLabel(selectedInstallerId) : null,
              job_po_id: data?.id ?? null,
            },
          });
        } catch (eventError) {
          console.warn("PO create history error:", eventError);
        }
      }

      setAddPoModalOpen(false);
      setNewPoLabel("");
      setNewPoScheduleDate("");
      setNewPoInstallerId("");
      setNewPoNotes("");
      await loadPageData();
      setMessage(`${poNumber} added. Add work lines or material when ready.`);
    } catch (error) {
      setMessage(getPortalAsyncErrorMessage(error, "PO row could not be created."));
    } finally {
      setSaving(false);
    }
  }

  async function handleEditJobPo() {
    if (!poEditTarget || !job) return;

    if (!canWork) {
      setMessage("Read-only access cannot edit PO rows.");
      return;
    }

    if (!poEditTarget.id) {
      setMessage("This PO is derived from job-level settings. Create a saved PO row before editing PO details.");
      return;
    }

    const nextLabel = cleanDisplayValue(editPoLabel) || getLaborPoMaterialLabel(poEditTarget.material);
    const nextScheduleDate = cleanDisplayValue(editPoScheduleDate) || null;
    const nextInstallerId = cleanDisplayValue(editPoInstallerId) || null;
    const nextArrivalWindow = cleanDisplayValue(editPoArrivalWindow) || null;
    const nextNotes = cleanDisplayValue(editPoNotes) || null;

    setSaving(true);
    setMessage("");

    try {
      const { error } = await withPortalDataTimeout(
        supabase
          .from("job_pos")
          .update({
            material_label: nextLabel,
            schedule_date: nextScheduleDate,
            installer_id: nextInstallerId,
            arrival_window: nextArrivalWindow,
            notes: nextNotes,
          })
          .eq("id", poEditTarget.id),
        "Job PO edit"
      );

      if (error) {
        if (isMissingRelationError(error, "job_pos")) {
          setSupportsJobPos(false);
          setMessage("PO editing is not ready yet. Ask an owner or admin to finish work-order setup.");
          return;
        }

        setMessage(error.message || "PO row could not be updated.");
        return;
      }

      const scheduleSynced = await syncPoScheduleEntry({
        poNumber: poEditTarget.poNumber,
        scheduleDate: nextScheduleDate,
        installerId: nextInstallerId,
        arrivalWindow: nextArrivalWindow,
      });
      if (!scheduleSynced) return;

      await syncJobScheduleSummaryFromPoRows(
        poEditTarget.poNumber,
        nextScheduleDate,
        nextInstallerId,
        nextArrivalWindow
      );

      if (supportsJobEvents) {
        try {
          await createJobEvent({
            jobId: job.id,
            eventType: "job.po_updated",
            eventLabel: "PO updated",
            eventPayload: {
              ...buildEventMeta(),
              po_number: poEditTarget.poNumber,
              label: nextLabel,
              schedule_date: nextScheduleDate || "Not set",
              installer: getInstallerLabel(nextInstallerId),
              arrival_window: nextArrivalWindow || "No window",
            },
          });
        } catch (eventError) {
          console.warn("PO edit history error:", eventError);
        }
      }

      setPoEditTarget(null);
      await loadPageData();
      setMessage(`${poEditTarget.poNumber} updated.`);
    } catch (error) {
      setMessage(getPortalAsyncErrorMessage(error, "PO row could not be updated."));
    } finally {
      setSaving(false);
    }
  }

  async function handleDeletePoAndRows() {
    if (!poManageTarget || !job) return;

    if (!canDelete) {
      setMessage("Only admins can delete PO rows.");
      return;
    }

    if (
      !poManageTarget.id &&
      poManageTarget.sourceLineItemIds.length === 0
    ) {
      setMessage("This PO is derived from job-level settings. Remove or relink its work lines before deleting it here.");
      return;
    }

    const deletingKey = poManageTarget.id || poManageTarget.poNumber;
    setDeletingPoId(deletingKey);
    setMessage("");

    try {
      const scheduleResults = await withPortalDataTimeout(
        Promise.all([
          supabase
            .from("job_schedule_entries")
            .delete()
            .eq("job_id", job.id)
            .eq("stop_label", poManageTarget.poNumber),
          supabase
            .from("job_schedule_entries")
            .delete()
            .eq("job_id", job.id)
            .eq("notes", `PO schedule: ${poManageTarget.poNumber}`),
          supabase
            .from("job_schedule_entries")
            .delete()
            .eq("job_id", job.id)
            .like("notes", `PO visit: ${poManageTarget.poNumber}%`),
        ]),
        "Delete job PO schedule rows"
      );

      const scheduleError = scheduleResults.find((result) => result.error)?.error;
      if (scheduleError && !isMissingRelationError(scheduleError, "job_schedule_entries")) {
        setMessage(scheduleError.message || "PO schedule rows could not be removed.");
        return;
      }

      if (poManageTarget.id) {
        const { error: visitError } = await withPortalDataTimeout(
          supabase.from("job_po_visits").delete().eq("job_po_id", poManageTarget.id),
          "Delete job PO visits"
        );

        if (visitError && !isMissingRelationError(visitError, "job_po_visits")) {
          setMessage(visitError.message || "PO visit rows could not be removed.");
          return;
        }
      }

      if (poManageTarget.id) {
        const { error: linkedLineError } = await withPortalDataTimeout(
          supabase.from("job_line_items").delete().eq("job_po_id", poManageTarget.id),
          "Delete linked PO line rows"
        );

        if (linkedLineError) {
          if (isMissingRelationError(linkedLineError, "job_line_items")) {
            setSupportsLineItemMaterialMeta(false);
          } else {
            setMessage(linkedLineError.message || "Linked PO rows could not be removed.");
            return;
          }
        }
      }

      if (poManageTarget.sourceLineItemIds.length > 0) {
        const { error: sourceLineError } = await withPortalDataTimeout(
          supabase
            .from("job_line_items")
            .delete()
            .eq("job_id", job.id)
            .in("id", poManageTarget.sourceLineItemIds),
          "Delete PO source line rows"
        );

        if (sourceLineError) {
          if (isMissingRelationError(sourceLineError, "job_line_items")) {
            setSupportsLineItemMaterialMeta(false);
          } else {
            setMessage(sourceLineError.message || "PO source rows could not be removed.");
            return;
          }
        }
      }

      if (poManageTarget.id) {
        const { error: poError } = await withPortalDataTimeout(
          supabase.from("job_pos").delete().eq("id", poManageTarget.id),
          "Delete job PO row"
        );

        if (poError) {
          if (isMissingRelationError(poError, "job_pos")) {
            setSupportsJobPos(false);
            setPoManageTarget(null);
            return;
          }

          setMessage(poError.message || "PO row could not be removed.");
          return;
        }
      }

      await syncJobScheduleSummaryFromPoRows(poManageTarget.poNumber, null, null, null);

      if (supportsJobEvents) {
        try {
          await createJobEvent({
            jobId: job.id,
            eventType: "job.po_deleted",
            eventLabel: "PO deleted",
            eventPayload: {
              ...buildEventMeta(),
              po_number: poManageTarget.poNumber,
              work_lines: poManageTarget.lineCount,
              material_lines: poManageTarget.materialLineCount,
              source_line_items: poManageTarget.sourceLineItemIds.length,
              source: poManageTarget.id
                ? "job_pos"
                : "derived_line_items",
            },
          });
        } catch (error) {
          console.warn("PO deletion history error:", error);
        }
      }

      setPoManageTarget(null);
      setPoDeleteConfirmText("");
      setMessage(`${poManageTarget.poNumber} and its linked rows were removed.`);
      await loadPageData();
    } catch (error) {
      setMessage(getPortalAsyncErrorMessage(error, "PO row could not be removed."));
    } finally {
      setDeletingPoId("");
    }
  }

  async function handleDeletePoVisit(visit: JobPoVisit) {
    if (!poManageTarget?.id || !job) return;

    if (!canWork) {
      setMessage("Read-only access cannot remove scheduled visits.");
      return;
    }

    const visitDate = cleanDisplayValue(visit.schedule_date);
    const primaryScheduleDate = cleanDisplayValue(poManageTarget.scheduleDate);
    const visitNumber = Number(visit.visit_number);
    if (visitNumber <= 1 && visitDate === primaryScheduleDate) {
      setMessage("Use Schedule to change the main PO date. Continuation days can be removed here.");
      return;
    }

    setDeletingPoVisitId(visit.id);
    setMessage("");

    try {
      const scheduleEntryId = cleanDisplayValue(visit.job_schedule_entry_id);

      if (supportsJobPoVisits) {
        const { error: visitDeleteError } = await withPortalDataTimeout(
          supabase.from("job_po_visits").delete().eq("id", visit.id),
          "PO continuation visit delete"
        );

        if (visitDeleteError) {
          if (isMissingRelationError(visitDeleteError, "job_po_visits")) {
            setSupportsJobPoVisits(false);
          } else {
            setMessage(visitDeleteError.message || "Continuation visit could not be removed.");
            return;
          }
        }
      }

      const scheduleDeleteQuery = scheduleEntryId
        ? supabase.from("job_schedule_entries").delete().eq("id", scheduleEntryId)
        : supabase
            .from("job_schedule_entries")
            .delete()
            .eq("job_id", job.id)
            .eq("schedule_date", visitDate)
            .like("notes", `PO visit: ${poManageTarget.poNumber}%`);

      const { error: scheduleDeleteError } = await withPortalDataTimeout(
        scheduleDeleteQuery,
        "PO continuation schedule delete"
      );

      if (scheduleDeleteError && !isMissingRelationError(scheduleDeleteError, "job_schedule_entries")) {
        setMessage(scheduleDeleteError.message || "Continuation schedule row could not be removed.");
        return;
      }

      const remainingDates = [
        ...laborPoSections
          .map((section) => section.scheduleDate)
          .filter((date): date is string => Boolean(date)),
        ...jobPoVisits
          .filter((row) => row.id !== visit.id)
          .map((row) => row.schedule_date)
          .filter((date): date is string => Boolean(date)),
      ];

      const { error: jobSummaryError } = await withPortalDataTimeout(
        supabase
          .from("jobs")
          .update(
            buildJobScheduleSummaryUpdate({
              dates: remainingDates,
            })
          )
          .eq("id", job.id),
        "PO continuation job summary refresh"
      );

      if (jobSummaryError) {
        throw jobSummaryError;
      }

      if (supportsJobEvents) {
        try {
          await createJobEvent({
            jobId: job.id,
            eventType: "job.po_visit_removed",
            eventLabel: "Continuation visit removed",
            eventPayload: {
              ...buildEventMeta(),
              po_number: poManageTarget.poNumber,
              visit: visit.visit_label || `Day ${visit.visit_number || ""}`,
              schedule_date: visitDate,
            },
          });
        } catch (error) {
          console.warn("PO continuation removal history error:", error);
        }
      }

      setPoManageTarget(null);
      setMessage(`${poManageTarget.poNumber} ${visit.visit_label || `Day ${visit.visit_number || ""}`} was removed.`);
      await loadPageData();
    } catch (error) {
      setMessage(getPortalAsyncErrorMessage(error, "Continuation visit could not be removed."));
    } finally {
      setDeletingPoVisitId("");
    }
  }

  async function openJobPdf(
    mode: "packet" | "work-order" | "service-packet",
    targetPo?: { poId?: string | null; poNumber?: string | null }
  ) {
    if (!job) return;

    try {
      const params = new URLSearchParams();
      if (installDate) params.set("dispatchDate", installDate);
      if (mode === "work-order") params.set("mode", "work-order");
      if (mode === "service-packet") params.set("scope", "service");
      if (targetPo?.poId) params.set("poId", targetPo.poId);
      if (targetPo?.poNumber) params.set("poNumber", targetPo.poNumber);

      const query = params.toString();
      await openAuthenticatedDocument(`/api/work-orders/${job.id}/packet${query ? `?${query}` : ""}`);
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : mode === "work-order"
            ? "Could not open work order."
            : mode === "service-packet"
              ? "Could not open service packet."
              : "Could not open packet."
      );
    }
  }

  async function openJobDocument(doc: JobDocument) {
    setMessage("");

    try {
      await openAuthenticatedDocument(`/api/documents/job/${doc.id}`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Job document could not be opened.");
    }
  }

  async function ensureJobPoMap(
    lines: Array<{
      material_type?: string | null;
      material_label?: string | null;
      line_scope?: string | null;
      line_details?: string | null;
    }>,
    fallbackMaterial: string | null | undefined
  ) {
    const poMap = new Map<string, string>();
    if (!job || !supportsJobPos) return poMap;

    const poCandidates = buildJobPoCandidates(job.job_number, fallbackMaterial || job.material_type, lines);
    if (poCandidates.length === 0) return poMap;

    const rows = poCandidates.map((candidate) => ({
      job_id: job.id,
      po_number: candidate.poNumber,
      po_type: candidate.poType,
      material_type: candidate.material,
      material_label: candidate.label,
      status: "draft",
      include_in_packet: true,
    }));

    try {
      const { error } = await withPortalDataTimeout(
        supabase
          .from("job_pos")
          .upsert(rows, { onConflict: "job_id,po_number", ignoreDuplicates: true }),
        "Job PO generated"
      );

      if (error) {
        if (isMissingRelationError(error, "job_pos")) {
          setSupportsJobPos(false);
          return poMap;
        }
        console.warn("Job PO generation error:", error);
        return poMap;
      }

      const { data, error: loadError } = await withPortalDataTimeout(
        supabase
          .from("job_pos")
          .select("*")
          .eq("job_id", job.id)
          .order("route_order", { ascending: true, nullsFirst: false })
          .order("created_at", { ascending: true }),
        "Job PO reload"
      );

      if (loadError) {
        if (isMissingRelationError(loadError, "job_pos")) setSupportsJobPos(false);
        return poMap;
      }

      const loadedPos = (data as JobPo[]) ?? [];
      setSupportsJobPos(true);
      setJobPos(loadedPos);
      loadedPos.forEach((po) => {
        poMap.set(po.po_number, po.id);
      });
      return poMap;
    } catch (error) {
      console.warn("Job PO generation failure:", error);
      return poMap;
    }
  }

  async function handleQuickFloorPlanUpload(file: File | null) {
    if (!file || !job) return;
    if (!canWork) {
      setMessage("Read-only access cannot change job documents.");
      return;
    }    setMessage("");

    try {
      const uploaded = await uploadJobDocument(file, "Floor Plan", true);

      if (!uploaded) return;

      await createJobEvent({
        jobId: job.id,
        eventType: "document.uploaded",
        eventLabel: "Floor plan uploaded",
        eventPayload: {
          ...buildEventMeta(),
          file_name: file.name,
          document_type: "Floor Plan",
          include_on_work_order: true,
        },
      });

      await loadPageData();
      setMessage("Floor plan uploaded.");
    } catch (error) {
      setMessage(getPortalAsyncErrorMessage(error, "Floor plan could not be uploaded."));
    } finally {
      if (floorPlanQuickInputRef.current) {
        floorPlanQuickInputRef.current.value = "";
      }
    }
  }

  async function handleQuickWaiverUpload(file: File | null) {
    if (!file || !job) return;
    if (!canWork) {
      setMessage("Read-only access cannot change job documents.");
      return;
    }    setMessage("");

    try {
      const uploaded = await uploadJobDocument(file, "Waiver", false);

      if (!uploaded) return;

      setCompletionWaiverSigned("yes");
      setCompletionNoWaiverReason("");

      await createJobEvent({
        jobId: job.id,
        eventType: "document.uploaded",
        eventLabel: "Waiver uploaded",
        eventPayload: {
          ...buildEventMeta(),
          file_name: file.name,
          document_type: "Waiver",
          include_on_work_order: false,
        },
      });

      await loadPageData();
      setMessage("Waiver uploaded.");
    } catch (error) {
      setMessage(getPortalAsyncErrorMessage(error, "Waiver could not be uploaded."));
    } finally {
      if (waiverQuickInputRef.current) {
        waiverQuickInputRef.current.value = "";
      }
    }
  }

  function openCloseoutWorkflow() {
    setActiveTab("closeout");
    setCloseoutRequested(true);
    setCloseoutWorkflowOpen(true);
    scrollToJobWorkspace();
  }

  function buildEventMeta() {
    return buildJobEventMeta({
      actorEmail: portalIdentity.userEmail,
      customerName: job?.customers?.name,
      fallbackJobType: job?.job_type,
      jobMaterialDetails: job?.material_details,
      jobMaterialType: job?.material_type,
      jobNumber: job?.job_number,
      jobType,
      materialDetails: materialLineSummary.materialDetails,
      materialSummary: materialLineSummary.materialSummary,
    });
  }

  async function handleResetDispatchStatusMarker() {
    if (!job || !pendingDispatchStatusReset) return;

    if (!canWork) {
      setMessage("Read-only access cannot change dispatch status.");
      return;
    }

    const resetType = pendingDispatchStatusReset;
    const patch = buildJobDispatchStatusResetPatch({ job, resetType });

    setResettingDispatchStatus(true);
    setMessage("");

    try {
      const { error } = await withPortalDataTimeout(
        supabase.from("jobs").update(patch).eq("id", job.id),
        getJobDispatchStatusResetRequestLabel(resetType)
      );

      if (error) {
        setMessage(error.message || "Dispatch status could not be reset.");
        return;
      }

      if (resetType === "dispatch") {
        const { error: visitError } = await withPortalDataTimeout(
          supabase
            .from("job_po_visits")
            .update({ status: "ready_for_dispatch" })
            .eq("job_id", job.id)
            .eq("status", "dispatched"),
          "Job PO visit dispatch status reset"
        );

        if (visitError && !isMissingRelationError(visitError, "job_po_visits")) {
          setMessage(visitError.message || "PO visit dispatch status could not be reset.");
          return;
        }

        const { error: poError } = await withPortalDataTimeout(
          supabase
            .from("job_pos")
            .update({ status: "ready_for_dispatch", dispatched_at: null })
            .eq("job_id", job.id)
            .eq("status", "dispatched"),
          "Job PO dispatch status reset"
        );

        if (poError && !isMissingRelationError(poError, "job_pos")) {
          setMessage(poError.message || "PO dispatch status could not be reset.");
          return;
        }
      }

      await createJobEvent(
        buildJobDispatchStatusResetEvent({
          eventMeta: buildEventMeta(),
          installDate,
          job,
          resetType,
        })
      );

      await loadPageData();
      setPendingDispatchStatusReset(null);
      setMessage(buildJobDispatchStatusResetSuccessMessage(resetType));
    } catch (error) {
      setMessage(getPortalAsyncErrorMessage(error, "Dispatch status could not be reset."));
    } finally {
      setResettingDispatchStatus(false);
    }
  }

  async function syncJobScheduleEntry(args: {
    installDate: string | null;
    installerId: string | null;
    arrivalWindow: string | null;
    routeOrder: number | null;
  }) {
    if (!supportsNormalizedSchedule || !job) return true;

    const scheduleSyncModel = getJobScheduleEntrySyncModel({
      entries: scheduleEntries,
      installDate: args.installDate,
    });

    if (!args.installDate) {
      if (scheduleSyncModel.activeEntries.length === 0) return true;

      const { error } = await withPortalDataTimeout(
        supabase
          .from("job_schedule_entries")
          .update({ is_active: false })
          .eq("job_id", job.id)
          .eq("is_active", true),
        "Job schedule deactivation"
      );

      if (error) {
        console.error("Job schedule deactivation error:", error);
        setMessage(error.message);
        return false;
      }

      return true;
    }

    if (scheduleSyncModel.matchingEntry) {
      const { error } = await withPortalDataTimeout(
        supabase
          .from("job_schedule_entries")
          .update({
            installer_id: args.installerId,
            schedule_date: args.installDate,
            arrival_window: args.arrivalWindow,
            route_order: args.routeOrder,
            stop_label: scheduleSyncModel.matchingEntry.stop_label,
            is_active: true,
          })
          .eq("id", scheduleSyncModel.matchingEntry.id),
        "Job schedule sync"
      );

      if (error) {
        console.error("Job schedule sync error:", error);
        setMessage(error.message);
        return false;
      }
    } else {
      const { error } = await withPortalDataTimeout(
        supabase.from("job_schedule_entries").insert({
          job_id: job.id,
          installer_id: args.installerId,
          schedule_date: args.installDate,
          arrival_window: args.arrivalWindow,
          route_order: args.routeOrder,
          stop_label: null,
          is_active: true,
        }),
        "Job schedule insert"
      );

      if (error) {
        console.error("Job schedule insert error:", error);
        setMessage(error.message);
        return false;
      }
    }

    if (scheduleSyncModel.staleEntryIds.length > 0) {
      const { error } = await withPortalDataTimeout(
        supabase
          .from("job_schedule_entries")
          .update({ is_active: false })
          .in("id", scheduleSyncModel.staleEntryIds),
        "Job stale schedule cleanup"
      );

      if (error) {
        console.error("Job schedule stale-entry sync error:", error);
        setMessage(error.message);
        return false;
      }
    }

    return true;
  }

  async function syncPoScheduleEntry(args: {
    poNumber: string;
    scheduleDate: string | null;
    installerId: string | null;
    arrivalWindow: string | null;
  }) {
    if (!supportsNormalizedSchedule || !job) return true;

    const scheduleSyncModel = getPoScheduleEntrySyncModel({
      entries: scheduleEntries,
      knownPoNumbers: laborPoSections.map((section) => section.poNumber),
      poNumber: args.poNumber,
      scheduleDate: args.scheduleDate,
      scheduleNotePrefix: PO_SCHEDULE_NOTE_PREFIX,
    });
    const poNumber = scheduleSyncModel.cleanPoNumber;
    if (!poNumber) return true;

    if (!args.scheduleDate) {
      if (scheduleSyncModel.activeEntries.length === 0) return true;

      const { error } = await withPortalDataTimeout(
        supabase
          .from("job_schedule_entries")
          .update({ is_active: false })
          .in("id", scheduleSyncModel.activeEntries.map((entry) => entry.id)),
        "PO schedule deactivation"
      );

      if (error) {
        if (isMissingRelationError(error, "job_schedule_entries")) {
          setSupportsNormalizedSchedule(false);
          return true;
        }
        console.error("PO schedule deactivation error:", error);
        setMessage(error.message || "PO schedule could not sync to the calendar.");
        return false;
      }

      return true;
    }

    if (scheduleSyncModel.matchingDateEntry) {
      const { error } = await withPortalDataTimeout(
        supabase
          .from("job_schedule_entries")
          .update({
            installer_id: args.installerId,
            schedule_date: args.scheduleDate,
            arrival_window: args.arrivalWindow,
            route_order: null,
            stop_label: poNumber,
            notes: `${PO_SCHEDULE_NOTE_PREFIX} ${poNumber}`,
            is_active: true,
          })
          .eq("id", scheduleSyncModel.matchingDateEntry.id),
        "PO schedule sync"
      );

      if (error) {
        if (isMissingRelationError(error, "job_schedule_entries")) {
          setSupportsNormalizedSchedule(false);
          return true;
        }
        console.error("PO schedule sync error:", error);
        setMessage(error.message || "PO schedule could not sync to the calendar.");
        return false;
      }
    } else {
      const { error } = await withPortalDataTimeout(
        supabase.from("job_schedule_entries").insert({
          job_id: job.id,
          installer_id: args.installerId,
          schedule_date: args.scheduleDate,
          arrival_window: args.arrivalWindow,
          route_order: null,
          stop_label: poNumber,
          notes: `${PO_SCHEDULE_NOTE_PREFIX} ${poNumber}`,
          is_active: true,
        }),
        "PO schedule insert"
      );

      if (error) {
        if (isMissingRelationError(error, "job_schedule_entries")) {
          setSupportsNormalizedSchedule(false);
          return true;
        }
        console.error("PO schedule insert error:", error);
        setMessage(error.message || "PO schedule could not sync to the calendar.");
        return false;
      }
    }

    if (scheduleSyncModel.staleEntryIds.length > 0) {
      const { error } = await withPortalDataTimeout(
        supabase
          .from("job_schedule_entries")
          .update({ is_active: false })
          .in("id", scheduleSyncModel.staleEntryIds),
        "PO stale schedule cleanup"
      );

      if (error) {
        if (isMissingRelationError(error, "job_schedule_entries")) {
          setSupportsNormalizedSchedule(false);
          return true;
        }
        console.error("PO stale schedule cleanup error:", error);
        setMessage(error.message || "Old PO schedule entries could not be cleaned up.");
        return false;
      }
    }

    if (scheduleSyncModel.genericEntryIds.length > 0) {
      const { error } = await withPortalDataTimeout(
        supabase
          .from("job_schedule_entries")
          .update({ is_active: false })
          .in("id", scheduleSyncModel.genericEntryIds),
        "Stale schedule cleanup"
      );

      if (error) {
        if (isMissingRelationError(error, "job_schedule_entries")) {
          setSupportsNormalizedSchedule(false);
          return true;
        }
        console.error("Stale schedule cleanup error:", error);
        setMessage(error.message || "Old schedule entries could not be cleaned up.");
        return false;
      }
    }

    return true;
  }

  async function updateJobRecord(options?: {
    closeOut?: boolean;
    waiverDocumentCountOverride?: number;
  }) {
    if (!job) return false;

    const closeOut = Boolean(options?.closeOut);
    const currentJob = job;
    const waiverDocumentTotal = options?.waiverDocumentCountOverride ?? waiverDocumentCount;
    const errors = validationErrors;

    if (errors.length > 0) {
      setMessage(errors.join(", "));
      return false;
    }

    const nextMaterialSummary = materialLineSummary;
    const nextCustomerName = cleanDisplayValue(customerNameEdit);
    const nextCustomerPhone = cleanDisplayValue(customerPhoneEdit);
    const previousCustomerName = cleanDisplayValue(job?.customers?.name);
    const previousCustomerPhone = cleanDisplayValue(job?.customers?.phone);
    const customerChanged =
      Boolean(job?.customer_id) &&
      (nextCustomerName !== previousCustomerName || nextCustomerPhone !== previousCustomerPhone);

    if (job?.customer_id && !nextCustomerName) {
      setMessage("Customer name is required.");
      return false;
    }

    const saveState = buildJobWorkspaceSaveState({
      closeOut,
      completionNoWaiverReason,
      completionSpokeToCustomer,
      completionWaiverSigned,
      computedFinalInstallDate,
      currentWaiverDocumentCount: waiverDocumentCount,
      materialReceived,
      installDate,
      customerNotReadyUntil,
      installerId,
      job: currentJob,
      routeOrder,
      waiverDocumentCount: waiverDocumentTotal,
    });
    const {
      completionDateValue,
      completionSpokeBoolean,
      completionWaiverBoolean,
      dispatchState,
      nextClosedOutAt,
      nextCloseoutState,
      nextPhase,
      nextPhaseUpdatedAt,
      nextStatus,
      parsedRouteOrder,
      previousComputedFinalInstallDate,
      previousMaterialSummary,
      previousPhase,
      previousStatus,
    } = saveState;
    const previousSnapshot = buildJobWorkspaceSnapshot({
      status: previousStatus,
      phase: previousPhase,
      closeoutState: job?.closeout_state || null,
      closedOutAt: job?.closed_out_at || null,
      waiverDocumentCount,
      jobTypeValue: job?.job_type ?? "",
      materialSummaryValue: previousMaterialSummary.materialSummary,
      quantitySummaryValue: previousMaterialSummary.quantitySummary,
      materialReceivedValue: Boolean(job?.material_received),
      ripHaulRequiredValue: Boolean(job?.rip_haul_required),
      ripHaulQuantityValue:
        job?.rip_haul_quantity !== null && job?.rip_haul_quantity !== undefined
          ? String(job.rip_haul_quantity)
          : "",
      furnitureRequiredValue: Boolean(job?.furniture_required),
      furnitureDetailsValue: job?.furniture_details ?? "",
      floorPrepRequiredValue: Boolean(job?.floor_prep_required),
      floorPrepDetailsValue: job?.floor_prep_details ?? "",
      installerInstructionsValue: job?.installer_instructions ?? "",
      installAddressValue: job?.install_address ?? "",
      installDateValue: job?.install_date ?? "",
      finalInstallDateValue: previousComputedFinalInstallDate,
      arrivalWindowValue: job?.arrival_window ?? "",
      installerLabelValue: getInstallerLabel(job?.installer_id),
      routeOrderValue:
        job?.route_order !== null && job?.route_order !== undefined ? String(job.route_order) : "",
      materialLocationValue: job?.material_location ?? "",
      customerNotReadyUntilValue: job?.customer_not_ready_until ?? "",
      customerNotReadyNoteValue: job?.customer_not_ready_note ?? "",
      completionWaiverSignedValue:
        job?.completion_waiver_signed === null || job?.completion_waiver_signed === undefined
          ? ""
          : job.completion_waiver_signed
            ? "yes"
            : "no",
      completionSpokeToCustomerValue:
        job?.completion_spoke_to_customer === null ||
        job?.completion_spoke_to_customer === undefined
          ? ""
          : job.completion_spoke_to_customer
            ? "yes"
            : "no",
      completionNoWaiverReasonValue: job?.completion_no_waiver_reason ?? "",
    });
    const nextSnapshot = buildJobWorkspaceSnapshot({
      status: nextStatus,
      phase: nextPhase,
      closeoutState: nextCloseoutState,
      closedOutAt: nextClosedOutAt,
      waiverDocumentCount: waiverDocumentTotal,
      jobTypeValue: jobType,
      materialSummaryValue: nextMaterialSummary.materialSummary,
      quantitySummaryValue: nextMaterialSummary.quantitySummary,
      materialReceivedValue: materialReceived,
      ripHaulRequiredValue: ripHaulRequired,
      ripHaulQuantityValue: ripHaulQuantity,
      furnitureRequiredValue: furnitureRequired,
      furnitureDetailsValue: furnitureDetails,
      floorPrepRequiredValue: floorPrepRequired,
      floorPrepDetailsValue: floorPrepDetails,
      installerInstructionsValue: installerInstructions,
      installAddressValue: installAddress,
      installDateValue: installDate,
      finalInstallDateValue: computedFinalInstallDate,
      arrivalWindowValue: arrivalWindow,
      installerLabelValue: getInstallerLabel(installerId),
      routeOrderValue: routeOrder,
      materialLocationValue: materialLocation,
      customerNotReadyUntilValue: customerNotReadyUntil,
      customerNotReadyNoteValue: customerNotReadyNote,
      completionWaiverSignedValue: completionWaiverSigned,
      completionSpokeToCustomerValue: completionSpokeToCustomer,
      completionNoWaiverReasonValue: completionNoWaiverReason,
    });
    const changedFields = getJobWorkspaceChangedFields(previousSnapshot, nextSnapshot);
    const eventMeta = buildEventMeta();

    const { error } = await withPortalDataTimeout(
      supabase
        .from("jobs")
        .update(
          buildJobWorkspaceUpdatePayload({
            arrivalWindow,
            cleanNotes: notes,
            completionDateValue,
            completionNoWaiverReason,
            completionSpokeBoolean,
            completionWaiverBoolean,
            completionWaiverSigned,
            computedFinalInstallDate,
            customerNotReadyNote,
            customerNotReadyUntil,
            dispatchState,
            floorPrepDetails,
            floorPrepRequired,
            furnitureDetails,
            furnitureRequired,
            installAddress,
            installDate,
            installerId,
            installerInstructions,
            isMultiDay,
            jobType,
            materialLocation,
            materialReceived,
            multiDayCount,
            nextCloseoutState,
            nextClosedOutAt,
            nextMaterialSummary,
            nextPhase,
            nextPhaseUpdatedAt,
            nextStatus,
            parsedRouteOrder,
            ripHaulQuantity,
            ripHaulRequired,
          })
        )
        .eq("id", jobId),
      "Job save"
    );

    if (error) {
      console.error("Job save error:", error);
      setMessage(error.message);
      return false;
    }

    if (customerChanged && job?.customer_id) {
      const { error: customerError } = await withPortalDataTimeout(
        supabase
          .from("customers")
          .update({
            name: nextCustomerName,
            phone: nextCustomerPhone || null,
          })
          .eq("id", job.customer_id),
        "Customer save"
      );

      if (customerError) {
        console.error("Customer save error:", customerError);
        setMessage(customerError.message || "Customer could not be saved.");
        return false;
      }
    }

    if (closeOut) {
      const { error: visitCloseoutError } = await withPortalDataTimeout(
        supabase
          .from("job_po_visits")
          .update({ status: "closed_out" })
          .eq("job_id", jobId)
          .neq("status", "cancelled"),
        "Job PO visit closeout save"
      );

      if (visitCloseoutError && !isMissingRelationError(visitCloseoutError, "job_po_visits")) {
        console.error("Job PO visit closeout error:", visitCloseoutError);
        setMessage(visitCloseoutError.message || "PO visits could not be closed out.");
        return false;
      }

      const { error: poCloseoutError } = await withPortalDataTimeout(
        supabase
          .from("job_pos")
          .update({ status: "closed_out", closed_out_at: nextClosedOutAt })
          .eq("job_id", jobId)
          .neq("status", "cancelled"),
        "Job PO closeout save"
      );

      if (poCloseoutError && !isMissingRelationError(poCloseoutError, "job_pos")) {
        console.error("Job PO closeout error:", poCloseoutError);
        setMessage(poCloseoutError.message || "POs could not be closed out.");
        return false;
      }
    }

    const { error: deleteLineItemsError } = await withPortalDataTimeout(
      supabase
        .from("job_line_items")
        .delete()
        .eq("job_id", jobId),
      "Job material line refresh"
    );

    if (deleteLineItemsError && !isMissingRelationError(deleteLineItemsError, "job_line_items")) {
      console.error("Job line item delete error:", deleteLineItemsError);
      setMessage(deleteLineItemsError.message);
      return false;
    }

    if (
      !deleteLineItemsError &&
      normalizedWorkOrderLineItems.length > 0
    ) {
      const jobPoMap = await ensureJobPoMap(
        normalizedWorkOrderLineItems,
        nextMaterialSummary.materialType || job?.material_type
      );
      const buildLineItemRows = (includeMaterialMeta: boolean) =>
        buildJobLineItemSaveRows({
          fallbackMaterialType: nextMaterialSummary.materialType || job?.material_type,
          includeMaterialMeta,
          items: normalizedWorkOrderLineItems,
          jobId,
          jobNumber: job?.job_number,
          jobPoMap,
        });

      let { error: insertLineItemsError } = await withPortalDataTimeout(
        supabase.from("job_line_items").insert(buildLineItemRows(supportsLineItemMaterialMeta)),
        "Job material line save"
      );

      if (
        insertLineItemsError &&
        supportsLineItemMaterialMeta &&
        (isMissingRelationError(insertLineItemsError, "material_catalog_id") ||
          isMissingRelationError(insertLineItemsError, "color_name") ||
          isMissingRelationError(insertLineItemsError, "material_location") ||
          isMissingRelationError(insertLineItemsError, "received_date"))
      ) {
        setSupportsLineItemMaterialMeta(false);
        const retryResult = await withPortalDataTimeout(
          supabase.from("job_line_items").insert(buildLineItemRows(false)),
          "Job material line save"
        );
        insertLineItemsError = retryResult.error;
      }

      if (insertLineItemsError && !isMissingRelationError(insertLineItemsError, "job_line_items")) {
        console.error("Job line item insert error:", insertLineItemsError);
        setMessage(insertLineItemsError.message);
        return false;
      }
    }

    const scheduleSynced = await syncJobScheduleEntry({
      installDate: installDate || null,
      installerId: installerId || null,
      arrivalWindow: arrivalWindow || null,
      routeOrder: Number.isNaN(parsedRouteOrder as number) ? null : parsedRouteOrder,
    });

    if (!scheduleSynced) {
      return false;
    }

    const eventsToCreate = buildJobWorkspaceSaveEvents({
      arrivalWindow,
      changedFields,
      closeOut,
      computedFinalInstallDate,
      completionSpokeToCustomer: completionSpokeBoolean,
      eventMeta,
      installDate,
      installerLabel: getInstallerLabel(installerId),
      jobId: currentJob.id,
      nextCloseoutState,
      nextClosedOutAt,
      nextPhase,
      nextStatus,
      previousCloseoutState: job?.closeout_state || null,
      previousPhase,
      previousStatus,
      routeOrder,
      waiverDocumentCount: waiverDocumentTotal,
    });

    if (eventsToCreate.length > 0) {
      await createJobEvents(eventsToCreate);
    }

    if (customerChanged) {
      await createJobEvent({
        jobId: currentJob.id,
        eventType: "job.customer_updated",
        eventLabel: "Customer details updated",
        eventPayload: {
          ...eventMeta,
          previous_customer_name: previousCustomerName || null,
          customer_name: nextCustomerName || null,
          previous_customer_phone: previousCustomerPhone || null,
          customer_phone: nextCustomerPhone || null,
        },
      });
    }

    await loadPageData();
    return true;
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    await saveJobSection("Job updated successfully.");
  }

  async function saveJobSection(successMessage: string, afterSave?: () => void) {
    if (!canWork) {
      setMessage("Read-only access cannot change jobs.");
      return;
    }
    setSaving(true);
    setMessage("");

    try {
      const saved = await updateJobRecord();

      if (saved) {
        setWorkLinesPendingSave(false);
        setMessage(successMessage);
        afterSave?.();
      }
    } catch (error) {
      setMessage(getPortalAsyncErrorMessage(error, "Job could not be saved."));
    } finally {
      setSaving(false);
    }
  }

  async function handleQuickEditSave() {
    await saveJobSection("Job updated successfully.", () => setQuickEditTarget(null));
  }

  async function handleAddInstallerInstructionNote() {
    if (!job) return;

    if (!canWork) {
      setMessage("Read-only access cannot add work-order notes.");
      return;
    }

    const note = cleanDisplayValue(pendingInstallerInstruction);
    if (!note) {
      setMessage("Enter a line item or note before adding it to the work order.");
      return;
    }

    const previousInstructions = cleanDisplayValue(installerInstructions);
    const nextInstructions = [previousInstructions, note].filter(Boolean).join("\n");

    setSaving(true);
    setMessage("");

    try {
      const { error } = await withPortalDataTimeout(
        supabase
          .from("jobs")
          .update({ installer_instructions: nextInstructions || null })
          .eq("id", job.id),
        "Installer note save"
      );

      if (error) {
        setMessage(error.message || "Installer note could not be saved.");
        return;
      }

      const eventMeta = buildEventMeta();
      await createJobEvent({
        jobId: job.id,
        eventType: "job.installer_note_added",
        eventLabel: "Installer note added",
        eventPayload: {
          ...eventMeta,
          added_note: note,
          previous_installer_instructions: previousInstructions || null,
          installer_instructions: nextInstructions || null,
        },
      });

      setInstallerInstructions(nextInstructions);
      setPendingInstallerInstruction("");
      setJob((current) =>
        current ? { ...current, installer_instructions: nextInstructions || null } : current
      );
      setMessage("Line item / note added to the work order.");
    } catch (error) {
      setMessage(getPortalAsyncErrorMessage(error, "Installer note could not be saved."));
    } finally {
      setSaving(false);
    }
  }

  async function handleCreateServiceLine() {
    if (!job) return;

    if (!canWork) {
      setMessage("Read-only access cannot create job activities.");
      return;
    }

    const cleanServiceType = cleanDisplayValue(serviceType) || "Activity";
    const cleanServiceDetails = cleanDisplayValue(serviceDetails);
    const cleanQuantity = cleanDisplayValue(serviceQuantity);
    const cleanUnit = cleanDisplayValue(serviceUnit) || "EA";
    const parsedQuantity = cleanQuantity ? Number.parseFloat(cleanQuantity) : null;
    const normalizedUnit = normalizeMaterialUnit(cleanUnit) || "EA";
    const serviceDescription = [cleanServiceType, cleanServiceDetails].filter(Boolean).join(" / ");
    const sourcePo = selectedServiceSourcePo;
    const servicePoForLine = selectedServicePoNumber;
    const serviceMaterialLabel = cleanServiceType;
    const scheduleDate = cleanDisplayValue(serviceScheduleDate) || null;
    const selectedInstallerId = cleanDisplayValue(serviceInstallerId) || null;
    const nextArrivalWindow = cleanDisplayValue(serviceArrivalWindow) || null;

    if (!serviceDescription) {
      setMessage("Choose an activity type or enter activity details.");
      return;
    }

    setSaving(true);
    setMessage("");

    try {
      let serviceJobPoId: string | null = null;

      if (supportsJobPos) {
        const { data: existingServicePo, error: existingServicePoError } = await withPortalDataTimeout(
          supabase
            .from("job_pos")
            .select("id")
            .eq("job_id", job.id)
            .eq("po_number", servicePoForLine)
            .maybeSingle(),
          "Activity PO lookup"
        );

        if (existingServicePoError) {
          if (isMissingRelationError(existingServicePoError, "job_pos")) {
            setSupportsJobPos(false);
          } else {
            setMessage(existingServicePoError.message || "Activity could not be prepared.");
            return;
          }
        } else if (existingServicePo?.id) {
          serviceJobPoId = existingServicePo.id;
        } else {
          const { data: insertedServicePo, error: servicePoInsertError } = await withPortalDataTimeout(
            supabase
              .from("job_pos")
              .insert({
                job_id: job.id,
                po_number: servicePoForLine,
                po_type: "activity",
                material_type: SERVICE_PO_MATERIAL,
                material_label: serviceMaterialLabel,
                status: scheduleDate ? "ready_for_dispatch" : "draft",
                schedule_date: scheduleDate,
                installer_id: selectedInstallerId,
                arrival_window: nextArrivalWindow,
                route_order: getNextJobPoRouteOrder(jobPos),
                include_in_packet: true,
                notes: [
                  sourcePo ? `Activity for ${sourcePo.poNumber}` : "",
                  `Activity type: ${cleanServiceType}`,
                  cleanServiceDetails ? `Activity intent: ${cleanServiceDetails}` : "",
                  cleanServiceType === "Delivery - Installer" ? "Payable installer delivery" : "",
                ]
                  .filter(Boolean)
                  .join("\n") || null,
              })
              .select("id")
              .single(),
            "Activity PO create"
          );

          if (servicePoInsertError) {
            if (isMissingRelationError(servicePoInsertError, "job_pos")) {
              setSupportsJobPos(false);
            } else {
              setMessage(servicePoInsertError.message || "Activity could not be created.");
              return;
            }
          } else {
            serviceJobPoId = insertedServicePo.id;
          }
        }
      }

      const { error } = await withPortalDataTimeout(
        supabase.from("job_line_items").insert({
          ...(serviceJobPoId ? { job_po_id: serviceJobPoId } : {}),
          job_id: job.id,
          line_order: normalizedWorkOrderLineItems.length + 1,
          material_type: WORK_ORDER_LABOR_TYPE,
          material_label: serviceMaterialLabel,
          quantity:
            parsedQuantity !== null && Number.isFinite(parsedQuantity) && parsedQuantity > 0
              ? Number(parsedQuantity.toFixed(2))
              : null,
          unit: normalizedUnit,
          line_scope: JOB_ACTIVITY_LINE_SCOPE,
          line_details: serviceDescription,
          include_in_packet: true,
          is_primary: false,
        }),
        "Activity line save"
      );

      if (error) {
        setMessage(error.message || "Activity could not be saved.");
        return;
      }

      if (scheduleDate) {
        const scheduleSynced = await syncPoScheduleEntry({
          poNumber: servicePoForLine,
          scheduleDate,
          installerId: selectedInstallerId,
          arrivalWindow: nextArrivalWindow,
        });
        if (!scheduleSynced) return;
      }

      const eventMeta = buildEventMeta();
      await createJobEvent({
        jobId: job.id,
        eventType: "job.activity_created",
        eventLabel: "Job activity created",
        eventPayload: {
          ...eventMeta,
          activity_po: servicePoForLine,
          source_po: sourcePo?.poNumber ?? null,
          activity_type: cleanServiceType,
          activity_details: cleanServiceDetails || null,
          quantity: cleanQuantity ? `${cleanQuantity} ${normalizedUnit}` : "Quantity not set",
          schedule_date: scheduleDate || "Not set",
          installer: getInstallerLabel(selectedInstallerId),
          arrival_window: nextArrivalWindow || "No window",
        },
      });

      setServiceType("Delivery - Office");
      setServiceQuantity("1");
      setServiceUnit("EA");
      setServiceDetails("");
      setServiceScheduleDate("");
      setServiceInstallerId("");
      setServiceArrivalWindow("");
      setServiceModalOpen(false);
      await loadPageData();
      setMessage(`Activity ${servicePoForLine} added.`);
    } catch (error) {
      setMessage(getPortalAsyncErrorMessage(error, "Activity could not be saved."));
    } finally {
      setSaving(false);
    }
  }

  function openMaterialEditorForNewLine(section?: {
    id?: string;
    material?: string;
    label?: string;
  }) {
    const targetSection = section ?? laborPoSections[0];
    const nextLine = buildNewJobMaterialLineDraft({
      defaultQuantity: getDefaultMaterialQuantityValue(targetSection?.id),
      displayMaterialLineItems,
      laborPoSections,
      materialLocation,
      section: targetSection,
    });
    setMaterialLineItems((current) => [...current.filter(hasEditableMaterialContent), nextLine]);
    setActiveMaterialLineId(nextLine.id);
    setMaterialEditorCreatedLineId(nextLine.id);
    setMaterialEditorLocked(false);
    setSaveActiveMaterialToCatalog(false);
    setMaterialEditorOpen(true);
  }

  function openMaterialEditorForLine(lineId: string) {
    setActiveMaterialLineId(lineId);
    setMaterialEditorCreatedLineId(null);
    setMaterialEditorLocked(true);
    setSaveActiveMaterialToCatalog(false);
    setMaterialEditorOpen(true);
  }

  function openWorkOrderLineEditor(lineId: string, focus: "quantity" | null = null) {
    setEditingMaterialLineFocus(focus);
    setEditingMaterialLineId(lineId);
  }

  function openLaborWorkOrderLineEditor(
    line: { id?: string | null; editLineId?: string | null; editTarget?: string | null },
    focus: "quantity" | null = null
  ) {
    if (line.editLineId) {
      openWorkOrderLineEditor(line.editLineId, focus);
    } else if (line.id === "rip-haul") {
      setQuickEditTarget("rip_haul");
    } else if (line.id === "furniture") {
      setQuickEditTarget("furniture");
    } else if (line.id === "floor-prep") {
      setQuickEditTarget("floor_prep");
    } else if (line.editTarget === "instructions") {
      setQuickEditTarget("installer_notes");
    } else {
      setQuickEditTarget("labor");
    }
  }

  function applyMaterialCatalogEntry(entry: MaterialCatalogEntry) {
    if (!activeMaterialLine) return;

    updateMaterialLine(
      activeMaterialLine.id,
      buildMaterialCatalogEntryApplyPatch({ entry, line: activeMaterialLine })
    );
    setMaterialLibraryOpen(false);
    setMaterialEditorLocked(false);
  }

  async function saveMaterialCatalogEntry(line: EditableMaterialLine) {
    if (!supportsMaterialCatalog) return;

    const catalogSaveModel = buildMaterialCatalogSaveModel({
      line,
      materialCatalogEntries,
    });
    if (!catalogSaveModel.shouldSave || !catalogSaveModel.payload || !catalogSaveModel.queryLabel) return;

    try {
      const { data, error } = catalogSaveModel.existingEntryId
        ? await withPortalDataTimeout(
            supabase
              .from("material_catalog")
              .update(catalogSaveModel.payload)
              .eq("id", catalogSaveModel.existingEntryId)
              .select("*")
              .single(),
            catalogSaveModel.queryLabel
          )
        : await withPortalDataTimeout(
            supabase
              .from("material_catalog")
              .insert(catalogSaveModel.payload)
              .select("*")
              .single(),
            catalogSaveModel.queryLabel
          );

      if (error) {
        if (isMissingRelationError(error, "material_catalog")) {
          setSupportsMaterialCatalog(false);
          return;
        }

        console.warn("Material catalog save error:", error);
        return;
      }

      const savedEntry = data as MaterialCatalogEntry | null;
      if (!savedEntry) return;

      updateMaterialLine(line.id, { materialCatalogId: savedEntry.id });
      setMaterialCatalogEntries((current) => {
        const withoutSaved = current.filter((entry) => entry.id !== savedEntry.id);
        return [savedEntry, ...withoutSaved].slice(0, MATERIAL_CATALOG_LIMIT);
      });
    } catch (error) {
      console.warn("Material catalog save failure:", error);
    }
  }

  async function handleMaterialEditorSave() {
    if (!activeMaterialLine) return;

    if (saveActiveMaterialToCatalog) {
      await saveMaterialCatalogEntry(activeMaterialLine);
    }

    await saveJobSection("Material saved.", () => {
      setMaterialEditorOpen(false);
      setMaterialEditorCreatedLineId(null);
      setMaterialEditorLocked(false);
      setSaveActiveMaterialToCatalog(false);
    });
  }

  function closeMaterialEditor() {
    if (saving) return;
    const createdLineId = materialEditorCreatedLineId;
    if (createdLineId) {
      removeMaterialLine(createdLineId, { markPending: false });
    }
    setMaterialEditorOpen(false);
    setMaterialEditorCreatedLineId(null);
    setMaterialEditorLocked(false);
    setSaveActiveMaterialToCatalog(false);
  }

  async function handleMaterialLineEditorSave() {
    await saveJobSection("Work order line saved.", () => {
      setEditingMaterialLineId(null);
      setEditingMaterialLineFocus(null);
    });
  }

  function requestMaterialLineEditorRemove() {
    if (!editingMaterialLine) return;

    if (!canWork) {
      setMessage("Read-only access cannot delete work order lines.");
      return;
    }

    setPendingDeleteMaterialLine(editingMaterialLine);
  }

  async function handleMaterialLineEditorRemove() {
    const lineToDelete = pendingDeleteMaterialLine;
    if (!lineToDelete || !job) return;

    if (!canWork) {
      setMessage("Read-only access cannot delete work order lines.");
      return;
    }

    const lineLabel =
      cleanDisplayValue(lineToDelete.materialLabel) ||
      cleanDisplayValue(lineToDelete.materialType) ||
      "this work order line";

    if (lineToDelete.id.startsWith("line-")) {
      removeMaterialLine(lineToDelete.id);
      if (editingMaterialLineId === lineToDelete.id) {
        setEditingMaterialLineId(null);
        setEditingMaterialLineFocus(null);
      }
      setPendingDeleteMaterialLine(null);
      setMessage("Unsaved work order line removed.");
      return;
    }

    setSaving(true);
    setMessage("");

    try {
      const { error } = await withPortalDataTimeout(
        supabase
          .from("job_line_items")
          .delete()
          .eq("id", lineToDelete.id)
          .eq("job_id", job.id),
        "Work order line delete"
      );

      if (error) {
        if (isMissingRelationError(error, "job_line_items")) {
          setSupportsLineItemMaterialMeta(false);
        } else {
          setMessage(error.message || "Work order line could not be deleted.");
          return;
        }
      }

      if (supportsJobEvents) {
        try {
          await createJobEvent({
            jobId: job.id,
            eventType: "job.work_line_deleted",
            eventLabel: "Work line deleted",
            eventPayload: {
              ...buildEventMeta(),
              line: lineLabel,
              quantity: [lineToDelete.quantity, lineToDelete.unit].filter(Boolean).join(" ") || null,
            },
          });
        } catch (eventError) {
          console.warn("Work line deletion history error:", eventError);
        }
      }

      setEditingMaterialLineId(null);
      setEditingMaterialLineFocus(null);
      setPendingDeleteMaterialLine(null);
      await loadPageData();
      setMessage(`${lineLabel} deleted.`);
    } catch (error) {
      setMessage(getPortalAsyncErrorMessage(error, "Work order line could not be deleted."));
    } finally {
      setSaving(false);
    }
  }

  async function uploadJobDocument(file: File, type: string, includeInPacket: boolean) {
    if (!job) return false;

    const validation = validateDocumentUpload(file);
    if (!validation.ok) {
      setMessage(validation.message);
      return false;
    }

    const uploadModel = buildJobDocumentUploadModel({
      file,
      includeInPacket,
      jobId: job.id,
      type,
    });

    try {
      const { error: uploadError } = await withPortalDataTimeout(
        supabase.storage
          .from("job-documents")
          .upload(uploadModel.filePath, file, { upsert: false }),
        "Job document upload"
      );

      if (uploadError) {
        console.error("Storage upload error:", uploadError);
        setMessage(uploadError.message);
        return false;
      }

      const { error: insertError } = await withPortalDataTimeout(
        supabase.from("job_documents").insert(uploadModel.insertRow),
        "Job document record"
      );

      if (insertError) {
        console.error("Document insert error:", insertError);
        await withPortalDataTimeout(
          supabase.storage.from("job-documents").remove([uploadModel.filePath]),
          "Job document upload cleanup"
        ).catch((cleanupError) => {
          console.error("Document upload cleanup error:", cleanupError);
        });
        setMessage(insertError.message);
        return false;
      }
    } catch (error) {
      setMessage(getPortalAsyncErrorMessage(error, "Job document could not be uploaded."));
      return false;
    }

    return true;
  }

  async function handleSetDocumentPacketStatus(doc: JobDocument, includeInPacket: boolean) {
    if (!job) return;
    if (!canWork) {
      setMessage("Read-only access cannot change job documents.");
      return;
    }

    setUpdatingDocumentId(doc.id);
    setMessage("");
    const packetStatusModel = buildJobDocumentPacketStatusModel({
      doc,
      eventMeta: buildEventMeta(),
      includeInPacket,
    });

    try {
      const { error } = await withPortalDataTimeout(
        supabase
          .from("job_documents")
          .update(packetStatusModel.updateRow)
          .eq("id", doc.id),
        "Job document packet update"
      );

      if (error) {
        setMessage(error.message || "Could not update packet document status.");
        return;
      }

      await createJobEvent({
        jobId: job.id,
        eventType: packetStatusModel.eventType,
        eventLabel: packetStatusModel.eventLabel,
        eventPayload: packetStatusModel.eventPayload,
      });

      await loadPageData();
      setMessage(packetStatusModel.successMessage);
    } catch (error) {
      setMessage(getPortalAsyncErrorMessage(error, "Packet document status could not be updated."));
    } finally {
      setUpdatingDocumentId("");
    }
  }

  async function handleCompleteCloseout() {
    if (!job) return;
    if (!canWork) {
      setMessage("Read-only access cannot change closeout.");
      return;
    }

    const waiverSigned = completionWaiverSigned === "yes";
    const blockerMessage = closeoutBlockerMessage;

    if (blockerMessage) {
      setMessage(blockerMessage);
      return;
    }

    setCloseoutSaving(true);
    setMessage("");

    let nextWaiverDocumentCount = waiverDocumentCount;

    try {
      if (waiverSigned && closeoutWaiverFile) {
        const uploaded = await uploadJobDocument(closeoutWaiverFile, "Waiver", false);
        if (!uploaded) {
          return;
        }
        nextWaiverDocumentCount += 1;
      }

      if (waiverSigned && nextWaiverDocumentCount === 0) {
        setMessage("Upload the signed waiver before closing out this job.");
        return;
      }

      const updated = await updateJobRecord({
        closeOut: true,
        waiverDocumentCountOverride: nextWaiverDocumentCount,
      });

      if (updated) {
        setCloseoutRequested(false);
        setCloseoutWorkflowOpen(false);
        setCloseoutConfirmOpen(false);
        setCloseoutWaiverFile(null);
        setMessage("Job closed out.");
      }
    } catch (error) {
      setMessage(getPortalAsyncErrorMessage(error, "Job could not be closed out."));
    } finally {
      setCloseoutSaving(false);
    }
  }

  function requestCloseoutConfirmation() {
    if (!canWork) {
      setMessage("Read-only access cannot change closeout.");
      return;
    }

    if (closeoutBlockerMessage) {
      setMessage(closeoutBlockerMessage);
      return;
    }

    setMessage("");
    setCloseoutConfirmOpen(true);
  }

  async function handleDeleteDocument(doc: JobDocument) {
    if (!canDelete) {
      setMessage("Only admins can delete job documents.");
      return;
    }

    setDeletingDocumentId(doc.id);
    setMessage("");

    const deleteModel = buildJobDocumentDeleteModel({ doc, eventMeta: buildEventMeta() });
    if (!deleteModel.ok) {
      setMessage(deleteModel.error);
      setDeletingDocumentId("");
      return;
    }

    try {
      await withPortalDataTimeout(
        supabase.storage.from("job-documents").remove([deleteModel.storagePath]),
        "Job document file delete"
      ).catch((error) => {
        console.warn("Document storage delete warning:", error);
      });

      const { error } = await withPortalDataTimeout(
        supabase.from("job_documents").delete().eq("id", doc.id),
        "Job document delete"
      );

      if (error) {
        console.error("Document delete error:", error);
        setMessage(error.message);
        return;
      }

      if (job) {
        await createJobEvent({
          jobId: job.id,
          eventType: deleteModel.eventType,
          eventLabel: deleteModel.eventLabel,
          eventPayload: deleteModel.eventPayload,
        });
      }

      await loadPageData();
      setDocumentPendingDelete(null);
      setMessage(deleteModel.successMessage);
    } catch (error) {
      setMessage(getPortalAsyncErrorMessage(error, "Document could not be deleted."));
    } finally {
      setDeletingDocumentId("");
    }
  }

  function renderJobWorkspace() {
    const currentJob = job;
    if (!currentJob) return null;
    const currentJobId = currentJob.id;

    type WorkspacePoSection = (typeof laborPoSections)[number];

    const firstFloorPlan = floorPlanDocuments[0] ?? null;
    const firstWaiver = waiverDocuments[0] ?? null;
    const jobPropertyLabel = getJobWorkspacePropertyLabel({
      installAddress,
      customerAddress: currentJob.customers?.address,
    });
    const primaryJobType = getJobWorkspacePrimaryJobType({
      laborLabel: laborPoSections[0]?.label,
      materialType: currentJob.material_type,
    });
    const primaryInstallerLabel = getInstallerLabel(installerId);
    const firstIncludedFloorPlan = floorPlanDocuments.find((doc) => doc.include_on_work_order) ?? null;
    const packetFloorPlanAction = getPacketFloorPlanActionState({
      includedFloorPlanName: firstIncludedFloorPlan?.file_name,
      firstFloorPlanName: firstFloorPlan?.file_name,
    });
    const materialLineCount = materialPoSections.reduce(
      (total, section) => total + (section.materialLines?.length ?? 0),
      0
    );
    const laborLineCount = laborPoSections.reduce((total, section) => total + section.lines.length, 0);
    const poSectionContext = {
      closedOut,
      fallbackStatus: currentJob.status,
      hasDispatchMark,
      hasPacketPrintMark,
      jobPos,
      materialPoSections,
    };
    const activePoSection = getJobWorkspaceActivePoSection({ laborPoSections, requestedPoToken });
    const activeWorkOrderLabel = activePoSection?.poNumber || "Needs PO setup";
    const scheduleStartDate = installDate || activePoSection?.scheduleDate || new Date().toISOString().slice(0, 10);
    const scheduleDays = getJobWorkspaceScheduleDays(scheduleStartDate);
    const packetItems = buildJobWorkspacePacketItems({
      completionWaiverSigned,
      floorPlanAction: packetFloorPlanAction,
      firstWaiverName: firstWaiver?.file_name,
      installerInstructions,
      laborPoCount: laborPoSections.length,
      materialLineCount,
      visibleInstallerInstructions,
    });

    const documentGroups = buildJobWorkspaceDocumentGroups({
      documentCount: documents.length,
      packetDocumentCount: documents.filter((doc) => doc.include_on_work_order).length,
      floorPlanCount: floorPlanDocuments.length,
      waiverCount: waiverDocuments.length,
    });
    const workspaceSummaryTiles = buildJobWorkspaceSummaryTiles({
      arrivalWindow,
      customerId: currentJob.customers?.id,
      customerContactName,
      customerName,
      customerPhone: currentJob.customers?.phone,
      installAddress: currentJob.install_address,
      installDateLabel: formatDateLabel(installDate),
      installerLabel: primaryInstallerLabel,
      jobPropertyLabel,
      jobTotalLabel: jobTotalAmount > 0 ? formatMoney(jobTotalAmount) : "No price",
      laborPoCount: laborPoSections.length,
      materialLocation,
      openBalanceLabel: openBalanceDisplayLabel,
      primaryJobType,
    });

    function openPoActions(section: WorkspacePoSection) {
      const { materialSection } = buildJobWorkspacePoSectionContext({
        section,
        ...poSectionContext,
      });
      setPoDeleteConfirmText("");
      setPoManageTarget(buildJobWorkspacePoManageTarget({ materialSection, section }));
    }

    function openPoEditor(section: WorkspacePoSection) {
      const { materialSection } = buildJobWorkspacePoSectionContext({
        section,
        ...poSectionContext,
      });
      const target = buildJobWorkspacePoManageTarget({ materialSection, section });
      if (!target.id) {
        setMessage("This PO is derived from job-level settings. Create a saved PO row before editing PO details.");
        return;
      }

      setEditPoLabel(target.label);
      setEditPoScheduleDate(target.scheduleDate ?? "");
      setEditPoInstallerId(target.installerId ?? "");
      setEditPoArrivalWindow(target.arrivalWindow ?? "");
      setEditPoNotes(target.notes ?? "");
      setPoEditTarget(target);
    }

    function openPoMaterials(section: WorkspacePoSection) {
      setActiveTab("materials");
      router.push(`/jobs/${currentJobId}?tab=materials&po=${encodeURIComponent(section.poNumber)}`);
      scrollToJobWorkspace();
    }

    function openScheduleEditor(section: WorkspacePoSection) {
      openPoScheduleEditor(buildJobWorkspacePoScheduleEditor(section));
    }

    const printWorkOrderOptions = laborPoSections.map((section) => ({
      label: section.poNumber,
      value: section.poNumber,
    }));
    const selectedPrintSection =
      laborPoSections.find((section) => section.poNumber === selectedPrintPoNumber) ??
      activePoSection ??
      laborPoSections[0] ??
      null;
    const selectedHeaderPrintPoNumber = selectedPrintSection?.poNumber ?? "";

    function printSelectedWorkOrder() {
      if (!selectedPrintSection) return;
      void openJobPdf("work-order", {
        poId: selectedPrintSection.id ?? null,
        poNumber: selectedPrintSection.poNumber,
      });
    }

    const overviewSnapshotRows = laborPoSections.map((section) => {
      const { status } = buildJobWorkspacePoSectionContext({ section, ...poSectionContext });
      return {
        ...buildJobWorkspaceOverviewSnapshotRow({
          fallbackDate: installDate,
          section,
          status,
        }),
        onOpen: () => {
          openPoMaterials(section);
        },
      };
    });

    const renderOverviewTab = () => (
      <JobOverviewTabPanel
        addressLabel={jobPropertyLabel}
        canEditJobValue={canWork && !saving && financialsAvailable && Boolean(job?.customer_id)}
        financialDetailItems={financialDetailItems}
        jobSummaryRows={buildJobWorkspaceOverviewSummaryRows({
          customerName,
          finalInstallDate: computedFinalInstallDate,
          installDate,
          jobCreatedAt: currentJob.created_at,
          jobNumberLabel: formatJobNumber(currentJob.job_number),
          primaryJobType,
        })}
        nextActionItems={buildJobWorkspaceOverviewNextActions({
          closeoutLabel: closeoutReadiness.label,
          closedOut,
          installerLabel: primaryInstallerLabel,
          installerSelected: Boolean(installerId),
          installDate,
          packetFloorPlanAction,
        })}
        onEditAddress={() => setQuickEditTarget("install_address")}
        onEditJobValue={openJobInvoiceModal}
        snapshotRows={overviewSnapshotRows}
      />
    );

    const renderWorkOrdersTab = () => (
      <JobWorkOrdersPanel
        title={`PO / Work Orders for Job ${formatJobNumber(currentJob.job_number)}`}
        showBatchPreviewActions={laborPoSections.length > 1}
        showServicePoAction={serviceSourcePoSections.length > 0}
        statusLegend={buildWorkspacePoStatusLegend()}
        rows={laborPoSections.map((section) => {
          const { materialSection, status } = buildJobWorkspacePoSectionContext({
            section,
            ...poSectionContext,
          });
          return {
            ...buildJobWorkspaceWorkOrderRow({
              activePoNumber: activePoSection?.poNumber,
              fallbackDate: installDate,
              installerLabel: getInstallerLabel(section.installerId || installerId),
              materialSection,
              section,
              status,
            }),
            canDelete,
            onAddLine: () => openLineItemPicker(section),
            onDelete: () => openPoActions(section),
            onOpen: () => openPoMaterials(section),
            onPreviewWorkOrder: () =>
              void openJobPdf("work-order", {
                poId: section.id ?? null,
                poNumber: section.poNumber,
              }),
            onSchedule: () => openScheduleEditor(section),
          };
        })}
        onCreateServicePo={() => {
          setServiceSourcePoNumber(activePoSection?.poNumber || serviceSourcePoSections[0]?.poNumber || "");
          setServiceScheduleDate("");
          setServiceInstallerId("");
          setServiceArrivalWindow("");
          setServiceModalOpen(true);
        }}
        onPreviewAllWorkOrders={() => void openJobPdf("work-order")}
      />
    );

    const renderMaterialsTab = () => (
      <JobMaterialsTabPanel
        hasPendingSave={workLinesPendingSave}
        laborRows={laborPoSections.flatMap((section) =>
          section.lines.map((line, index) => ({
            ...buildJobWorkspaceLaborLineDisplayRow({ index, line, section }),
            onEditLine: () => openLaborWorkOrderLineEditor(line),
            onEditQuantity: () => openLaborWorkOrderLineEditor(line, "quantity"),
          }))
        )}
        materialGroups={materialPoSections.map((section) => ({
          onAddMaterial: () => openMaterialEditorForNewLine(section),
          poNumber: section.poNumber,
          materialLines: section.materialLines.map((line) => ({
            ...buildJobWorkspaceMaterialLineDisplayRow(line),
            onEdit: () => openMaterialEditorForLine(line.id),
          })),
        }))}
        onAddLaborLine={activePoSection ? () => openLineItemPicker(activePoSection) : null}
        onAddMaterial={activePoSection ? () => openMaterialEditorForNewLine(activePoSection) : null}
        onDeleteActivePo={activePoSection ? () => openPoActions(activePoSection) : null}
        onEditActivePo={activePoSection?.id ? () => openPoEditor(activePoSection) : null}
        onSaveChanges={() => void saveJobSection("Work-order changes saved.")}
        saving={saving}
        summary={buildJobWorkspaceMaterialsSummary({
          jobValueLabel: jobTotalAmount > 0 ? formatMoney(jobTotalAmount) : "No price",
          laborLineCount,
          materialLineCount,
          quantitySummary: materialLineSummary.quantitySummary,
        })}
      />
    );

    const renderScheduleTab = () => (
      <JobScheduleTabPanel
        dayColumns={scheduleDays.map((day) => ({
          ...buildJobWorkspaceScheduleDayHeader(day),
          items: laborPoSections.flatMap((section) =>
            getJobWorkspaceScheduledVisitsForSection({
              fallbackInstallerId: installerId,
              installDate,
              section,
            })
              .filter((visit) => visit.scheduleDate === day)
              .map((visit) => ({
                ...buildJobWorkspaceScheduleDayItem({
                  arrivalWindow,
                  fallbackInstallerId: installerId,
                  installers,
                  section,
                  visit,
                }),
                onEdit: () => openScheduleEditor(section),
              }))
          ),
        }))}
        detailRows={laborPoSections.flatMap((section) =>
          getJobWorkspaceScheduledVisitsForSection({
            fallbackInstallerId: installerId,
            installDate,
            section,
          }).map((visit) => ({
            ...buildJobWorkspaceScheduleDetailRow({
              arrivalWindow,
              fallbackInstallerId: installerId,
              installers,
              section,
              visit,
            }),
            onEdit: () => openScheduleEditor(section),
          }))
        )}
        onScheduleActivePo={() => {
          if (activePoSection) openScheduleEditor(activePoSection);
        }}
        scheduleTitle={`${formatDateLabel(scheduleStartDate)} Schedule`}
        showScheduleAction={Boolean(activePoSection)}
        summaryFacts={buildJobWorkspaceScheduleSummaryFacts({
          activeSection: activePoSection,
          arrivalWindow,
          fallbackDate: installDate,
          installDate,
          installerLabel: primaryInstallerLabel,
        })}
      />
    );

    const renderDispatchTab = () => (
      <JobDispatchTabPanel
        checklistRows={buildJobWorkspaceDispatchChecklistRows({
          dispatchStateLabel,
          hasDispatchMark,
          hasPacketPrintMark,
          installDate,
          installerLabel: primaryInstallerLabel,
          installerSelected: Boolean(installerId),
          materialLocation,
          materialReceived,
          packetPrintStateLabel,
        })}
        dispatchFacts={buildJobWorkspaceDispatchFacts({
          activeSection: activePoSection,
          activeWorkOrderLabel,
          arrivalWindow,
          dispatchStateLabel,
          fallbackDate: installDate,
          fallbackInstallerId: installerId,
          installDate,
          installers,
        })}
        hasDispatchMark={hasDispatchMark}
        packetItems={packetItems}
        visibleInstallerInstructions={visibleInstallerInstructions}
        onClearDispatch={() => setPendingDispatchStatusReset("dispatch")}
        onOpenInstallerNotes={() => setInstallerNotesModalOpen(true)}
        onPreviewPacket={() => void openJobPdf("packet")}
        onPreviewWorkOrder={() => void openJobPdf("work-order")}
      />
    );

    const renderDocumentsTab = () => {
      const previewDoc = firstFloorPlan ?? documents[0] ?? null;
      const previewDocumentModel = buildJobWorkspaceDocumentPreviewModel(previewDoc);

      return (
        <JobDocumentsPanel
          canUpload={canWork}
          documentGroups={documentGroups}
          documents={documents.map((doc) => ({
            ...buildJobWorkspaceDocumentRowModel({ doc, updatingDocumentId }),
            onOpen: () => void openJobDocument(doc),
            onTogglePacket: () => void handleSetDocumentPacketStatus(doc, !doc.include_on_work_order),
          }))}
          onUpload={focusPacketDocumentUpload}
          previewDocument={
            previewDoc && previewDocumentModel
              ? {
                  ...previewDocumentModel,
                  onOpen: () => void openJobDocument(previewDoc),
                }
              : null
          }
        />
      );
    };

    const renderFinancialsTab = () => (
      <JobFinancialsPanel
        canAddCharge={Boolean(canWork && financialsAvailable && currentJob.customer_id && hasPrimaryJobInvoice)}
        canCreateInvoice={Boolean(canWork && financialsAvailable && currentJob.customer_id)}
        financialTiles={financialDetailItems}
        invoiceActionLabel={manualJobInvoice ? "Edit Invoice" : "Create Invoice"}
        invoiceRows={jobInvoiceRowsWithActions}
        workOrderRows={laborPoSections.map((section) => {
          const { status } = buildJobWorkspacePoSectionContext({ section, ...poSectionContext });
          return buildJobWorkspaceFinancialWorkOrderRow({
            amountLabel: laborPoSections.length === 1 && jobTotalAmount > 0 ? formatMoney(jobTotalAmount) : "--",
            fallbackDate: installDate,
            section,
            status,
          });
        })}
        onAddCharge={hasPrimaryJobInvoice ? openExtraChargeModal : undefined}
        onCreateInvoice={openJobInvoiceModal}
      />
    );

    const renderCloseoutTab = () => (
      <JobCloseoutPanel
        canCloseout={!closedOut}
        checklistRows={buildJobWorkspaceCloseoutChecklistRows({
          closedOut,
          completionWaiverSigned,
          computedFinalInstallDate,
          customerSurveyed,
          documentCount: documents.length,
          installDate,
          installDatePassed: closeoutReadiness.installDatePassed,
        })}
        closeoutBlockerMessage={closeoutBlockerMessage || null}
        closeoutLabel={closedOut ? "Closed" : "Closeout"}
        documentTiles={documents.slice(0, 6).map((doc) => ({
          ...buildJobWorkspaceDocumentTileModel(doc),
          onOpen: () => void openJobDocument(doc),
        }))}
        onCloseout={openCloseoutWorkflow}
        signatureFacts={buildJobWorkspaceSignatureFacts({
          closedOutAt: currentJob.closed_out_at,
          closedOutBy,
          completionWaiverSigned,
          customerSurveyed,
          firstWaiverName: firstWaiver?.file_name,
        })}
      />
    );

    return (
      <>
        <input
          ref={floorPlanQuickInputRef}
          type="file"
          accept={DOCUMENT_FILE_INPUT_ACCEPT}
          onChange={(event) => void handleQuickFloorPlanUpload(event.target.files?.[0] ?? null)}
          className="sr-only"
        />
        <input
          ref={waiverQuickInputRef}
          type="file"
          accept={DOCUMENT_FILE_INPUT_ACCEPT}
          onChange={(event) => void handleQuickWaiverUpload(event.target.files?.[0] ?? null)}
          className="sr-only"
        />

        <JobWorkspaceHeader
          activePoLabel={activeWorkOrderLabel}
          activeTab={activeTab}
          customerContactName={customerContactName}
          customerName={customerName}
          jobNumber={formatJobNumber(currentJob.job_number)}
          jobPropertyLabel={jobPropertyLabel}
          onCreatePo={() => openAddPoModal()}
          onEditJob={openFullJobEditModal}
          onPrintWorkOrder={printSelectedWorkOrder}
          onSelectTab={(tabId) => setActiveTab(tabId as TabId)}
          onSelectedPrintPoChange={setSelectedPrintPoNumber}
          phaseClassName={getJobPhaseBadgeClass(effectivePhase)}
          phaseLabel={getJobPhaseLabel(effectivePhase)}
          printWorkOrderOptions={printWorkOrderOptions}
          selectedPrintPoNumber={selectedHeaderPrintPoNumber}
          statusClassName={getStatusBadgeClass(effectiveStatus)}
          statusLabel={effectiveStatus}
          summaryTiles={workspaceSummaryTiles}
          tabs={TABS}
        />

        {validationErrors.length > 0 ? (
          <FeedbackMessage tone="danger">{validationErrors.join(", ")}</FeedbackMessage>
        ) : null}

        {message ? <FeedbackMessage>{message}</FeedbackMessage> : null}

        {activeTab === "overview" ? renderOverviewTab() : null}
        {activeTab === "workorders" ? renderWorkOrdersTab() : null}
        {activeTab === "materials" ? renderMaterialsTab() : null}
        {activeTab === "schedule" ? renderScheduleTab() : null}
        {activeTab === "dispatch" ? renderDispatchTab() : null}
        {activeTab === "documents" ? renderDocumentsTab() : null}
        {activeTab === "financials" ? renderFinancialsTab() : null}
        {activeTab === "closeout" || activeTab === "history" ? renderCloseoutTab() : null}
      </>
    );
  }

  if (portalIdentity.loading) {
    return <AuthStateScreen state="checking" />;
  }

  if (!portalIdentity.authenticated) return <AuthStateScreen state="redirecting" />;

  return (
    <AppShell title="Job Workspace" userEmail={portalIdentity.userEmail}>
      {!canViewJob ? (
        <RestrictedAccessPanel
          role={portalIdentity.role}
          title="Job records are not available for your role"
          detail="Job details, schedule, documents, and closeout actions stay inside read-only and office portal access."
        />
      ) : loading ? (
        <LoadingPanel label="Loading job..." />
      ) : !job ? (
        <EmptyPanel label="Job not found." />
      ) : (
        <form onSubmit={handleSave} className="space-y-4">
          {renderJobWorkspace()}

          {jobInvoiceModalOpen && (
            <JobInvoiceAdjustmentModal
              canWork={canWork}
              confirmed={jobInvoiceAdjustmentConfirmed}
              date={jobInvoiceDate}
              description={jobInvoiceDescription}
              dueDate={jobInvoiceDueDate}
              editingInvoiceId={editingJobInvoiceId}
              hasCustomer={Boolean(job?.customer_id)}
              invoiceNumber={jobInvoiceNumber}
              invoiceMode={jobInvoiceMode}
              paid={jobInvoicePaid}
              saving={saving}
              status={jobInvoiceStatus}
              total={jobInvoiceTotal}
              onClose={() => {
                if (!saving) {
                  setJobInvoiceModalOpen(false);
                  setEditingJobInvoiceId("");
                  setJobInvoiceDescription("");
                  setJobInvoiceMode("primary");
                  setJobInvoiceAdjustmentConfirmed(false);
                }
              }}
              onConfirm={() => void handleSaveJobInvoice()}
              onConfirmedChange={setJobInvoiceAdjustmentConfirmed}
              onDateChange={handleJobInvoiceDateChange}
              onDescriptionChange={setJobInvoiceDescription}
              onDueDateChange={setJobInvoiceDueDate}
              onInvoiceNumberChange={setJobInvoiceNumber}
              onPaidChange={setJobInvoicePaid}
              onStatusChange={setJobInvoiceStatus}
              onTotalChange={setJobInvoiceTotal}
            />
          )}

          {previewInvoice && (
            <CustomerInvoicePreviewModal
              invoice={previewInvoice}
              job={invoiceDocumentJob}
              lineItems={normalizedWorkOrderLineItems}
              sending={sendingInvoiceId === previewInvoice.id}
              onClose={() => setPreviewInvoiceId("")}
              onPrint={() => printCustomerInvoice(previewInvoice)}
              onSend={() => void sendCustomerInvoice(previewInvoice)}
            />
          )}

          {installerNotesModalOpen && (
            <JobInstallerNotesModal
              pendingNote={pendingInstallerInstruction}
              visibleNotes={visibleInstallerInstructions}
              saving={saving}
              onPendingNoteChange={setPendingInstallerInstruction}
              onClose={() => {
                if (!saving) setInstallerNotesModalOpen(false);
              }}
              onConfirm={() => void handleAddInstallerInstructionNote()}
            />
          )}

          {addPoModalOpen && (
            <JobAddPoModal
              canWork={canWork}
              installers={installers}
              label={newPoLabel}
              material={newPoMaterial}
              notes={newPoNotes}
              previewNumber={newPoPreviewNumber}
              saving={saving}
              scheduleDate={newPoScheduleDate}
              selectedInstallerId={newPoInstallerId}
              supportsJobPos={supportsJobPos}
              onClose={() => {
                if (!saving) setAddPoModalOpen(false);
              }}
              onConfirm={() => void handleCreateJobPo()}
              onInstallerChange={setNewPoInstallerId}
              onLabelChange={setNewPoLabel}
              onMaterialChange={setNewPoMaterial}
              onNotesChange={setNewPoNotes}
              onScheduleDateChange={setNewPoScheduleDate}
            />
          )}

          {poEditTarget && (
            <JobEditPoModal
              arrivalWindow={editPoArrivalWindow}
              canWork={canWork}
              installers={installers}
              label={editPoLabel}
              material={poEditTarget.material}
              notes={editPoNotes}
              poNumber={poEditTarget.poNumber}
              saving={saving}
              scheduleDate={editPoScheduleDate}
              selectedInstallerId={editPoInstallerId}
              supportsJobPos={supportsJobPos}
              onArrivalWindowChange={setEditPoArrivalWindow}
              onClose={() => {
                if (!saving) setPoEditTarget(null);
              }}
              onConfirm={() => void handleEditJobPo()}
              onInstallerChange={setEditPoInstallerId}
              onLabelChange={setEditPoLabel}
              onNotesChange={setEditPoNotes}
              onScheduleDateChange={setEditPoScheduleDate}
            />
          )}

          {serviceModalOpen && (
            <JobServicePoModal
              arrivalWindow={serviceArrivalWindow}
              details={serviceDetails}
              installers={installers}
              quantity={serviceQuantity}
              scheduleDate={serviceScheduleDate}
              saving={saving}
              selectedInstallerId={serviceInstallerId}
              selectedSourcePoNumber={selectedServiceSourcePo?.poNumber ?? ""}
              servicePoNumber={selectedServicePoNumber}
              serviceType={serviceType}
              sourcePoSections={serviceSourcePoSections}
              unit={serviceUnit}
              onClose={() => {
                if (!saving) setServiceModalOpen(false);
              }}
              onConfirm={() => void handleCreateServiceLine()}
              onArrivalWindowChange={setServiceArrivalWindow}
              onDetailsChange={setServiceDetails}
              onInstallerChange={setServiceInstallerId}
              onQuantityChange={setServiceQuantity}
              onScheduleDateChange={setServiceScheduleDate}
              onServiceTypeChange={setServiceType}
              onSourcePoChange={setServiceSourcePoNumber}
              onUnitChange={setServiceUnit}
            />
          )}

          {poScheduleEditor && (
            <JobPoScheduleModal
              poNumber={poScheduleEditor.poNumber}
              scheduleDate={poScheduleDate}
              installerId={poScheduleInstallerId}
              arrivalWindow={poScheduleArrivalWindow}
              installers={installers}
              saving={saving}
              onScheduleDateChange={setPoScheduleDate}
              onInstallerChange={setPoScheduleInstallerId}
              onArrivalWindowChange={setPoScheduleArrivalWindow}
              onClose={() => {
                if (!saving) setPoScheduleEditor(null);
              }}
              onConfirm={() => void handlePoScheduleSave()}
            />
          )}

          {poManageTarget && (
            <JobPoManageModal
              canDelete={canDelete}
              canWork={canWork}
              deletingPoId={deletingPoId}
              deletingVisitId={deletingPoVisitId}
              poDeleteConfirmText={poDeleteConfirmText}
              saving={saving}
              target={poManageTarget}
              getInstallerLabel={getInstallerLabel}
              onClose={() => {
                if (deletingPoVisitId) return;
                setPoManageTarget(null);
                setPoDeleteConfirmText("");
              }}
              onConfirmDelete={() => void handleDeletePoAndRows()}
              onDeleteVisit={(visit) => void handleDeletePoVisit(visit)}
              onDeleteConfirmTextChange={setPoDeleteConfirmText}
            />
          )}

          {materialEditorOpen && activeMaterialLine && (
            <JobMaterialEditorModal
              activeLine={activeMaterialLine}
              jobNumber={job?.job_number}
              laborPoSections={materialPoSections}
              materialLocation={materialLocation}
              readOnly={materialEditorReadOnly}
              receivedInputRef={materialReceivedInputRef}
              saveToCatalog={saveActiveMaterialToCatalog}
              saving={saving}
              supportsMaterialCatalog={supportsMaterialCatalog}
              getDefaultMaterialQuantityValue={getDefaultMaterialQuantityValue}
              onClose={closeMaterialEditor}
              onDoneReadOnly={() => {
                setMaterialEditorOpen(false);
                setMaterialEditorLocked(false);
              }}
              onMaterialLocationChange={setMaterialLocation}
              onOpenLibrary={() => setMaterialLibraryOpen(true)}
              onReceivedDateChange={(value) => {
                const changeModel = buildMaterialReceivedDateChangeModel({
                  lineId: activeMaterialLine.id,
                  lines: materialLineItems,
                  receivedDate: value,
                });
                setMaterialLineItems(changeModel.materialLines);
                setWorkLinesPendingSave(true);
                setMaterialReceived(changeModel.materialReceived);
              }}
              onRemove={(lineId) => {
                removeMaterialLine(lineId);
                setMaterialEditorOpen(false);
                setMaterialEditorCreatedLineId(null);
                setMaterialEditorLocked(false);
              }}
              onSave={() => void handleMaterialEditorSave()}
              onSaveToCatalogChange={setSaveActiveMaterialToCatalog}
              onUnlock={() => setMaterialEditorLocked(false)}
              onUpdateLine={updateMaterialLine}
            />
          )}

          {materialLibraryOpen && (
            <JobMaterialLibraryModal
              entries={materialCatalogEntries}
              supportsMaterialCatalog={supportsMaterialCatalog}
              onApply={applyMaterialCatalogEntry}
              onClose={() => setMaterialLibraryOpen(false)}
            />
          )}

          {lineItemPickerOpen && (
            <LineItemPickerModal
              title={
                lineItemPickerTarget
                  ? `${lineItemPickerTarget.poNumber} work lines`
                  : `Job #${formatJobNumber(job.job_number)} work lines`
              }
              subtitle={
                lineItemPickerTarget
                  ? "Chosen lines will stay linked to this PO."
                  : "Add labor and prep lines. Materials stay in Material Lines."
              }
              addLabel="Add Work Line"
              busy={saving}
              onClose={() => {
                if (!saving) {
                  setLineItemPickerOpen(false);
                  setLineItemPickerTarget(null);
                }
              }}
              onAdd={addCatalogLineItems}
            />
          )}

          {quickEditTarget && (
            <JobQuickEditModal
              target={quickEditTarget}
              customerName={customerNameEdit}
              customerPhone={customerPhoneEdit}
              installAddress={installAddress}
              installDate={installDate}
              arrivalWindow={arrivalWindow}
              installerId={installerId}
              installerInstructions={installerInstructions}
              installers={installers}
              jobType={jobType}
              jobValueLabel={jobTotalAmount > 0 ? formatMoney(jobTotalAmount) : "No price"}
              materialLocation={materialLocation}
              materialReceived={materialReceived}
              notes={notes}
              openBalanceLabel={openBalanceDisplayLabel}
              ripHaulRequired={ripHaulRequired}
              ripHaulQuantity={ripHaulQuantity}
              furnitureRequired={furnitureRequired}
              furnitureDetails={furnitureDetails}
              floorPrepRequired={floorPrepRequired}
              floorPrepDetails={floorPrepDetails}
              visibleInstallerInstructions={visibleInstallerInstructions}
              saving={saving}
              onCustomerNameChange={setCustomerNameEdit}
              onCustomerPhoneChange={setCustomerPhoneEdit}
              onEditFinancials={() => {
                if (saving) return;
                setQuickEditTarget(null);
                openJobInvoiceModal();
              }}
              onInstallAddressChange={setInstallAddress}
              onInstallDateChange={setInstallDate}
              onArrivalWindowChange={setArrivalWindow}
              onInstallerChange={setInstallerId}
              onJobTypeChange={setJobType}
              onMaterialLocationChange={setMaterialLocation}
              onMaterialReceivedChange={setMaterialReceived}
              onNotesChange={setNotes}
              onRipHaulRequiredChange={setRipHaulRequired}
              onRipHaulQuantityChange={setRipHaulQuantity}
              onFurnitureRequiredChange={setFurnitureRequired}
              onFurnitureDetailsChange={setFurnitureDetails}
              onFloorPrepRequiredChange={setFloorPrepRequired}
              onFloorPrepDetailsChange={setFloorPrepDetails}
              onInstallerInstructionsChange={setInstallerInstructions}
              onCancel={() => {
                if (!saving) setQuickEditTarget(null);
              }}
              onConfirm={() => {
                void handleQuickEditSave();
              }}
            />
          )}

          {editingMaterialLine && (
            <JobWorkOrderLineEditorModal
              canRemove={canWork}
              line={editingMaterialLine}
              focus={editingMaterialLineFocus}
              saving={saving}
              onCancel={() => {
                if (!saving) {
                  setEditingMaterialLineId(null);
                  setEditingMaterialLineFocus(null);
                }
              }}
              onRemove={() => {
                requestMaterialLineEditorRemove();
              }}
              onSave={() => {
                void handleMaterialLineEditorSave();
              }}
              onUpdateLine={updateMaterialLine}
            />
          )}

          {pendingDeleteMaterialLine && (
            <ConfirmationModal
              title="Delete work order line"
              body={
                <div className="space-y-2">
                  <p>
                    Delete{" "}
                    <span className="font-semibold text-[var(--ink-strong)]">
                      {cleanDisplayValue(pendingDeleteMaterialLine.materialLabel) ||
                        cleanDisplayValue(pendingDeleteMaterialLine.materialType) ||
                        "this work order line"}
                    </span>{" "}
                    from this PO/work order?
                  </p>
                  <p>
                    Quantity:{" "}
                    {[pendingDeleteMaterialLine.quantity, pendingDeleteMaterialLine.unit]
                      .map((value) => cleanDisplayValue(value))
                      .filter(Boolean)
                      .join(" ") || "Not set"}
                  </p>
                </div>
              }
              confirmLabel="Delete Line"
              busyLabel="Deleting..."
              busy={saving}
              tone="danger"
              onCancel={() => {
                if (!saving) setPendingDeleteMaterialLine(null);
              }}
              onConfirm={() => {
                void handleMaterialLineEditorRemove();
              }}
            />
          )}

          {closeoutWorkflowOpen && (
            <JobCloseoutWorkflowModal
              blockerMessage={closeoutBlockerMessage || null}
              closeoutSaving={closeoutSaving}
              closedOut={closedOut}
              completionNoWaiverReason={completionNoWaiverReason}
              completionWaiverSigned={completionWaiverSigned}
              customerName={customerName}
              customerSurveyed={customerSurveyed}
              finalInstallDate={computedFinalInstallDate}
              installDate={installDate}
              primaryWorkOrderNumber={primaryWorkOrderNumber}
              waiverDocumentCount={waiverDocumentCount}
              onCompletionNoWaiverReasonChange={setCompletionNoWaiverReason}
              onCompletionSpokeToCustomerChange={setCompletionSpokeToCustomer}
              onCompletionWaiverSignedChange={setCompletionWaiverSigned}
              onWaiverFileChange={setCloseoutWaiverFile}
              onCancel={() => {
                if (!closeoutSaving) setCloseoutWorkflowOpen(false);
              }}
              onConfirm={
                closedOut
                  ? () => setCloseoutWorkflowOpen(false)
                  : () => {
                      requestCloseoutConfirmation();
                      if (!closeoutBlockerMessage) setCloseoutWorkflowOpen(false);
                    }
              }
            />
          )}

          {closeoutConfirmOpen && (
            <JobCloseoutConfirmModal
              closeoutSaving={closeoutSaving}
              closeoutWaiverFile={closeoutWaiverFile}
              completionNoWaiverReason={completionNoWaiverReason}
              completionWaiverSigned={completionWaiverSigned}
              customerName={customerName}
              customerSurveyed={customerSurveyed}
              finalInstallDate={computedFinalInstallDate}
              installDate={installDate}
              message={message}
              primaryWorkOrderNumber={primaryWorkOrderNumber}
              waiverDocumentCount={waiverDocumentCount}
              onCancel={() => {
                if (!closeoutSaving) setCloseoutConfirmOpen(false);
              }}
              onConfirm={() => void handleCompleteCloseout()}
            />
          )}

          {documentPendingDelete && (
            <JobDeleteDocumentModal
              document={documentPendingDelete}
              deletingDocumentId={deletingDocumentId}
              onCancel={() => {
                if (deletingDocumentId) return;
                setDocumentPendingDelete(null);
              }}
              onConfirm={() => void handleDeleteDocument(documentPendingDelete)}
            />
          )}

          {pendingDispatchStatusReset && (
            <JobDispatchStatusResetModal
              customerName={customerName}
              dispatchStateLabel={dispatchStateLabel}
              hasPacketPrintMark={hasPacketPrintMark}
              jobNumber={job.job_number}
              packetPrintStateLabel={packetPrintStateLabel}
              pendingType={pendingDispatchStatusReset}
              resetting={resettingDispatchStatus}
              onCancel={() => {
                if (!resettingDispatchStatus) setPendingDispatchStatusReset(null);
              }}
              onConfirm={() => void handleResetDispatchStatusMarker()}
            />
          )}

        </form>
      )}
    </AppShell>
  );
}
