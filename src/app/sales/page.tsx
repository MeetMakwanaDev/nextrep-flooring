"use client";

import { FormEvent, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import AppShell from "@/components/app-shell";
import AuthStateScreen from "@/components/auth-state-screen";
import {
  SalesAppointmentCancelModal,
  SalesPriceRuleDeactivateModal,
  SalesQuoteLineDeleteModal,
} from "@/components/sales-confirmation-modals";
import {
  PriceRuleReviewModal,
  QuoteApprovalTabPanel,
  QuoteCustomerTabPanel,
  QuoteDocumentsTabPanel,
  QuoteHandoffWorkspacePanel,
  QuoteHistoryTabPanel,
  QuoteLineReviewModal,
  QuoteMaterialsTabPanel,
  QuoteOverviewTabPanel,
  QuotePricingTabPanel,
  QuoteScopeTabPanel,
  QuoteWorkspaceSidebar,
  SalesPipelineHeader,
  SalesPipelinePanel,
  SalesLeadReviewRepairActions,
  SalesRecoveryPanel,
  SalesWorkspaceUnavailablePanel,
  SalesQuoteWorkspacePanel,
  UnifiedQuoteLinesPanel,
  UnifiedWorkOrderPreviewPanel,
} from "@/components/sales-page-ui";
import ConfirmationModal from "@/components/confirmation-modal";
import { CustomerQuotePreviewModal } from "@/components/customer-quote-preview-modal";
import LineItemPickerModal, { type PickedLineItem } from "@/components/line-item-picker-modal";
import type { QueueFilterStripItem } from "@/components/queue-filter-strip";
import SalesLeadDetailsModal from "@/components/sales-lead-details-modal";
import SalesLeadDocumentsModal from "@/components/sales-lead-documents-modal";
import SalesLeadHandoffModal from "@/components/sales-lead-handoff-modal";
import SalesLeadIntakeModal from "@/components/sales-lead-intake-modal";
import SalesLeadPipelineModal from "@/components/sales-lead-pipeline-modal";
import {
  SalesLeadConversionReviewModal,
  SalesLeadStatusReviewModal,
} from "@/components/sales-lead-review-modals";
import SalesLeadTouchpointsModal from "@/components/sales-lead-touchpoints-modal";
import SalesQuoteLineEditorModal from "@/components/sales-quote-line-editor-modal";
import type { MaterialQuoteWorkGroupOption } from "@/components/sales-quote-line-editor-sections";
import SalesPriceBookModal from "@/components/sales-price-book-modal";
import {
  SalesQuoteAmountModal,
  SalesQuoteApprovalModal,
  SalesQuoteNotesModal,
  SalesQuoteTotalModal,
} from "@/components/sales-quote-modals";
import {
  hasHighConfidenceCustomerDuplicate,
  type CustomerDuplicateCandidate,
} from "@/lib/customer-duplicates";
import { isMissingRelationError, type InvoiceRow } from "@/lib/customer-financials";
import {
  getDisplayPhone,
} from "@/lib/contact-fields";
import { formatMoney, isMissingOptionalRelation } from "@/lib/optional-data";
import { getPortalAsyncErrorMessage, withPortalDataTimeout } from "@/lib/portal-async";
import { printHtmlDocument } from "@/lib/print-html-document";
import { type RateBookLineCatalogItem } from "@/lib/rate-book-line-catalog";
import { QUOTE_LABOR_LINE_CATALOG } from "@/lib/quote-line-catalog";
import { omitQuoteWorkGroupId } from "@/lib/sales-quote-work-groups";
import {
  portalCanManageSales,
  portalCanUseSales,
  usePortalIdentity,
} from "@/lib/portal-role";
import {
  type SalesActivityType,
  type SalesAppointment,
  type SalesAppointmentType,
  type SalesLead,
  type SalesLeadActivity,
  type SalesLeadDocument,
  type SalesLeadStatus,
  type SalesPriceRule,
  type SalespersonProfile,
  type SalesQuoteLine,
  type SalesQuoteTaxMode,
  type SalesQuoteUnit,
} from "@/lib/sales-workspace";
import { supabase } from "@/lib/supabase";
import { buildCustomerQuotePrintDocumentModel } from "@/lib/customer-quote-print-html";
import {
  JOB_INVOICE_SELECT,
  buildCustomerFinancialRollupPayload,
} from "@/lib/job-financial-invoices";
import { getInvoiceDueDateFromTerms, normalizePaymentTermsDays } from "@/lib/invoice-terms";
import {
  buildQuoteDraftSnapshot,
  getQuoteDraftHasContent,
  getQuoteDraftHasUnsavedChanges,
  getQuoteLineDraftSnapshot,
} from "@/lib/sales-quote-draft";
import {
  QUOTE_WORKSPACE_TABS, type CustomerJobSummary, type LeadIntakeMode,
  MATERIAL_ONLY_QUOTE_WORK_GROUP_KEY,
  type QuoteLineFilter, type SalesLeadWorkspace, type SalesPipelineFilter, type SalesWorkspaceRouteState,
  type QuoteAmountField, type QuoteWorkspaceTab, type VisibleQuoteWorkspaceTab, type QuoteProductSource, type QuoteLineKind, type QuotePaddingMode,
  type PipelineRepairAction, type QuoteDraftDiscardIntent,
  type RecentLeadStatusChange, type QuoteLineEditOptions, SALES_LEAD_DOCUMENT_TYPES,
  SALES_PIPELINE_FILTER_OPTIONS, type SalesLeadDocumentType, type LeadDocumentUploadOptions, type LeadDocumentRepairItem,
  cleanDisplayValue,
  hasLeadContact,
  buildLeadNotesPrefillModel,
  getQuoteLineTotals, toLocalDateTimeInput, getTodayAppointmentDefault,
  formatSimpleDateLabel,
  formatSimpleDateTimeLabel, getLeadStatusConfirmLabel,
  getLeadStatusConfirmTone, shouldAutoAdvanceLeadToSoldReview, isLeadApprovedForCustomerHandoff, getPipelineRepairAction, getPipelineSignalNextAction, getPipelinePrioritySignal,
  getSalesActivityTypeLabel, formatJobLabel,
  type ClaimedQuoteIdentity, getLeadQuoteSequence, getLeadQuoteNumber, getLeadInvoiceNumber,
  isQuoteIdentitySchemaError,
  buildLeadApprovedJobPatch, buildLeadCustomerLinkPatch,
  buildLeadCustomerProfileInsert,
  getQuoteLineLabel,
  getVisibleQuoteWorkspaceNotes,
  buildMaterialQuoteWorkGroupApplyDraft,
  buildMaterialQuoteWorkGroupOptions,
  buildMaterialQuoteWorkGroupIdentityModel,
  buildAppointmentEditDraft,
  buildAppointmentResetDraft,
  buildQuoteFollowUpAppointmentDraft,
  buildMeasureFloorPlanUploadModel,
  buildSalesAppointmentSaveModel,
  buildSalesAppointmentStatusResultModel,
  buildSalesLeadDocumentPacketToggleModel,
  buildSalesLeadDocumentUploadModel,
  buildSalesLeadActivitySaveModel,
  buildSalesLeadCreateActivityModel,
  buildSalesLeadCustomerAddressInsertRow,
  buildSalesLeadCustomerContactInsertRow,
  buildSalesLeadCustomerCreatedActivity,
  buildSalesLeadExistingCustomerLinkedActivity,
  buildSalesLeadDetailsSaveModel,
  buildSalesLeadActivityInsertRow,
  buildSalesLeadIntakeCreateModel,
  buildSalesLeadStatusChangeActivity,
  buildSalesLeadStatusUndoModel,
  buildSalesLeadStatusUpdateModel,
  buildCommissionRateSaveModel,
  buildPriceRuleAmountsClearDraft,
  buildPriceRuleEditDraft,
  buildPriceRuleDeactivateResultModel,
  buildPriceRuleMinimumCopyModel,
  buildPriceRuleResetDraft,
  buildPriceRuleSaveModel,
  buildPriceRuleSavePersistenceModel,
  buildLeadQuoteTotalsPatch,
  buildSalesQuoteApprovalSaveModel,
  buildSalesQuoteApprovalEditorDraft,
  buildSalesQuoteApprovalValidationModel,
  buildSalesQuoteNotesEditorDraft,
  buildSalesQuoteNotesPrefillModel,
  buildSalesQuoteNotesSaveModel,
  buildSalesQuoteTotalEditorDraft,
  buildSalesQuoteTotalsSaveModel,
  buildSalesQuoteCatalogLineInsertModel,
  buildInitialLeadAppointmentPayload, buildSalesLeadJobCreateModel,
  buildSalesLeadJobCreatedActivity, buildSalesLeadJobDocumentCopyModel,
  buildSalesLeadJobLineCopyModel, buildSalesLeadJobLineFallbackRows,
  buildSalesLeadJobLineInsertRows, buildSalesLeadJobPoUpsertRows,
  type SalesLeadJobDocumentInsertRow,
  buildSalesQuoteLineRestorePayload, buildSalesQuoteLineRestoreUpdatePayload,
  buildSalesQuoteLineDeleteResultModel,
  buildSalesQuoteLinesAddedResultModel,
  buildSalesQuoteLineRestoreResultModel,
  buildSalesQuoteLineUpdateRestoreResultModel,
  buildSalesQuoteLineReviewResolveResultModel,
  buildSalesQuoteLineSaveModel,
  buildSalesQuoteLineSaveResultModel,
  getSalesQuoteLineMaterialSaveBlocker,
  resolveSalesQuoteLineWorkGroupId,
  buildQuoteAmountsClearDraft, buildQuoteCatalogItemDraft, buildQuoteLineAmountToggleDraft, buildQuoteLineEditDraft, buildQuoteLineEditorOpenDraft, buildQuoteLineResetDraft, buildQuoteMaterialChangeDraft, buildQuotePaddingModeChangeDraft, buildQuoteProductNameChangeDraft, getQuoteLineKind,
  getQuoteMaterialOnlyWorkGroupBlocker, getQuoteMaterialOnlyWorkGroupCount, isCustomerApprovalActivity, getCustomerApprovalDetails, getSalesConversionReadiness, getPendingLeadStatusReview, getPendingLeadConversionReview,
  shouldCreateJobFromQuoteTotals,
  getSelectedQuoteWorkspaceModel, type SelectedQuoteNextActionKey, buildSalesLeadPipelineHealth, getLeadsMatchingPipelineFilter, getSalesPipelineSummary, buildSalesBoardColumns, getSalesSearchSuggestions, getFilteredSalesLeads, getCustomerIntakeSuggestions,
  getIntakeCustomerDropdownCustomers, getLeadConversionDuplicateMatches, getSelectedSalesLeadCollections,
  getQuoteAddressLine, getQuoteDisplayTotals, getQuoteMaterialSummary, getQuotePrimaryQuantity,
  getQuoteDateLabels, getQuoteExpirationStatusLabel, getSelectedOpenQuoteFollowUp, getSelectedScheduledAppointments,
  applyAutoExpiredQuoteAppointmentCleanup,
  applyAutoExpiredQuoteLeadStatuses,
  buildAutoExpiredQuotePersistenceModel,
  buildAutoExpiredQuoteSuccessMessage,
  getAutoExpiredQuoteLeads,
  buildSalesIntakeClearedPath, buildSalesPipelineFilterPath, buildSalesWorkspacePath,
  getLeadCreateSuccessMessage, getLeadCustomerConversionSuccessMessage, getLeadStatusSuccessMessage,
  getLeadCustomerLinkSoldAt,
  getPriceRuleAmountCheck, getSelectedLeadSalesperson,
  getSalesWorkspaceDeepLinkTarget,
  mergeSavedSalesQuoteLine,
  mergeQuoteWorkGroupIdIntoLines,
} from "@/lib/sales-page-helpers";

export default function SalesPage() {
  return (
    <Suspense fallback={<AuthStateScreen state="checking" />}>
      <SalesPageContent />
    </Suspense>
  );
}

function SalesPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const salesSearchParamString = searchParams.toString();
  const identity = usePortalIdentity();

  const canViewSales = useMemo(
    () => portalCanUseSales(identity.role, identity.roleSource),
    [identity.role, identity.roleSource]
  );
  const canManageSales = useMemo(
    () => portalCanManageSales(identity.role, identity.roleSource),
    [identity.role, identity.roleSource]
  );

  const [featureReady, setFeatureReady] = useState(true);
  const [loading, setLoading] = useState(true);
  const [savingLead, setSavingLead] = useState(false);
  const [savingLeadDetails, setSavingLeadDetails] = useState(false);
  const [savingQuote, setSavingQuote] = useState(false);
  const [savingActivity, setSavingActivity] = useState(false);
  const [savingAppointment, setSavingAppointment] = useState(false);
  const [savingStatus, setSavingStatus] = useState(false);
  const [uploadingFloorPlanFor, setUploadingFloorPlanFor] = useState<string | null>(null);
  const [uploadingLeadDocument, setUploadingLeadDocument] = useState(false);
  const [savingLeadDocumentId, setSavingLeadDocumentId] = useState<string | null>(null);
  const [savingConversion, setSavingConversion] = useState(false);
  const [savingJobFromQuote, setSavingJobFromQuote] = useState(false);
  const [savingPriceRule, setSavingPriceRule] = useState(false);
  const [savingCommission, setSavingCommission] = useState(false);
  const [leadModalOpen, setLeadModalOpen] = useState(false);
  const [leadIntakeMode, setLeadIntakeMode] = useState<LeadIntakeMode>("lead");
  const [priceBookOpen, setPriceBookOpen] = useState(false);
  const [priceBookMessage, setPriceBookMessage] = useState("");
  const [editingQuoteLineId, setEditingQuoteLineId] = useState<string | null>(null);
  const [quoteLineReviewState, setQuoteLineReviewState] = useState<{
    lineId: string;
  } | null>(null);
  const [quoteLinePendingDelete, setQuoteLinePendingDelete] = useState<SalesQuoteLine | null>(null);
  const [recentlyRemovedQuoteLine, setRecentlyRemovedQuoteLine] = useState<SalesQuoteLine | null>(null);
  const [recentlyUpdatedQuoteLine, setRecentlyUpdatedQuoteLine] = useState<SalesQuoteLine | null>(null);
  const [quoteDraftDiscardIntent, setQuoteDraftDiscardIntent] = useState<QuoteDraftDiscardIntent | null>(null);
  const [editingPriceRuleId, setEditingPriceRuleId] = useState<string | null>(null);
  const [priceRuleReviewId, setPriceRuleReviewId] = useState<string | null>(null);
  const [priceRulePendingDeactivate, setPriceRulePendingDeactivate] = useState<SalesPriceRule | null>(null);
  const [leadStatusPending, setLeadStatusPending] = useState<SalesLeadStatus | null>(null);
  const [recentLeadStatusChange, setRecentLeadStatusChange] = useState<RecentLeadStatusChange | null>(null);
  const [leadConversionPending, setLeadConversionPending] = useState(false);
  const [editingAppointmentId, setEditingAppointmentId] = useState<string | null>(null);
  const [appointmentPendingCancel, setAppointmentPendingCancel] = useState<SalesAppointment | null>(null);
  const [nowSnapshot] = useState(() => new Date().getTime());
  const [message, setMessage] = useState("");
  const [leadIntakeMessage, setLeadIntakeMessage] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<SalesPipelineFilter>("open");
  const [quoteLineFilter, setQuoteLineFilter] = useState<QuoteLineFilter>("all");
  const [selectedLeadId, setSelectedLeadId] = useState<string | null>(null);
  const [leadWorkspace, setLeadWorkspace] = useState<SalesLeadWorkspace | null>(null);
  const [quoteWorkspaceTab, setQuoteWorkspaceTab] = useState<QuoteWorkspaceTab>("overview");

  const [leads, setLeads] = useState<SalesLead[]>([]);
  const [leadActivities, setLeadActivities] = useState<SalesLeadActivity[]>([]);
  const [leadDocuments, setLeadDocuments] = useState<SalesLeadDocument[]>([]);
  const [appointments, setAppointments] = useState<SalesAppointment[]>([]);
  const [quoteLines, setQuoteLines] = useState<SalesQuoteLine[]>([]);
  const [priceRules, setPriceRules] = useState<SalesPriceRule[]>([]);
  const [customerJobs, setCustomerJobs] = useState<CustomerJobSummary[]>([]);
  const [customerDirectory, setCustomerDirectory] = useState<CustomerDuplicateCandidate[]>([]);
  const [salespeople, setSalespeople] = useState<SalespersonProfile[]>([]);
  const [leadConversionDuplicateOverride, setLeadConversionDuplicateOverride] = useState(false);

  const [leadName, setLeadName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("");
  const [state, setState] = useState("");
  const [materialType, setMaterialType] = useState("");
  const [appointmentType, setAppointmentType] = useState<SalesAppointmentType>("Measure");
  const [appointmentStartsAt, setAppointmentStartsAt] = useState(getTodayAppointmentDefault);
  const [leadNotes, setLeadNotes] = useState("");
  const [selectedSalespersonId, setSelectedSalespersonId] = useState("");
  const [selectedExistingCustomerId, setSelectedExistingCustomerId] = useState("");

  const [activityType, setActivityType] = useState<SalesActivityType>("Call");
  const [activityDate, setActivityDate] = useState(() => toLocalDateTimeInput(new Date()));
  const [activitySummary, setActivitySummary] = useState("");
  const [activityNotes, setActivityNotes] = useState("");
  const [newAppointmentType, setNewAppointmentType] = useState<SalesAppointmentType>("Measure");
  const [newAppointmentStartsAt, setNewAppointmentStartsAt] = useState(getTodayAppointmentDefault);
  const [newAppointmentNotes, setNewAppointmentNotes] = useState("");
  const [leadDocumentType, setLeadDocumentType] = useState<SalesLeadDocumentType>("Customer Approval/Doc");
  const [leadDocumentIncludeInPacket, setLeadDocumentIncludeInPacket] = useState(true);

  const [quoteLineKind, setQuoteLineKind] = useState<QuoteLineKind>("material");
  const [quoteCatalogKey, setQuoteCatalogKey] = useState("");
  const [quoteLineHasAmount, setQuoteLineHasAmount] = useState(false);
  const [quoteMaterialWorkGroupKey, setQuoteMaterialWorkGroupKey] = useState("");
  const [quoteMaterialType, setQuoteMaterialType] = useState("");
  const [quoteProductName, setQuoteProductName] = useState("");
  const [quoteProductSource, setQuoteProductSource] = useState<QuoteProductSource>("unknown");
  const [quotePaddingMode, setQuotePaddingMode] = useState<QuotePaddingMode>("not_applicable");
  const [quotePaddingDetails, setQuotePaddingDetails] = useState("");
  const [quoteScope, setQuoteScope] = useState("");
  const [quoteQuantity, setQuoteQuantity] = useState("");
  const [quoteUnit, setQuoteUnit] = useState<SalesQuoteUnit>("SF");
  const [quoteMinimumSell, setQuoteMinimumSell] = useState("");
  const [quoteSellPrice, setQuoteSellPrice] = useState("");
  const [quoteCommission, setQuoteCommission] = useState("");
  const [quoteNeedsReview, setQuoteNeedsReview] = useState(false);
  const [quoteNotes, setQuoteNotes] = useState("");

  const [ruleMaterialType, setRuleMaterialType] = useState("");
  const [ruleProductName, setRuleProductName] = useState("");
  const [ruleUnit, setRuleUnit] = useState<SalesQuoteUnit>("SF");
  const [ruleMinimumRate, setRuleMinimumRate] = useState("");
  const [ruleSuggestedRate, setRuleSuggestedRate] = useState("");
  const [ruleCommissionRate, setRuleCommissionRate] = useState("");
  const [ruleNotes, setRuleNotes] = useState("");
  const [commissionPersonId, setCommissionPersonId] = useState("");
  const [commissionRateValue, setCommissionRateValue] = useState("");
  const [commissionNotes, setCommissionNotes] = useState("");
  const [quoteAmountModalField, setQuoteAmountModalField] = useState<QuoteAmountField | null>(null);
  const [quoteLineEditorOpen, setQuoteLineEditorOpen] = useState<QuoteLineKind | null>(null);
  const [quoteLinePickerOpen, setQuoteLinePickerOpen] = useState(false);
  const [quoteTotalModalOpen, setQuoteTotalModalOpen] = useState(false);
  const [quoteTotalSell, setQuoteTotalSell] = useState("");
  const [quoteTotalCommission, setQuoteTotalCommission] = useState("");
  const [quoteTaxMode, setQuoteTaxMode] = useState<SalesQuoteTaxMode>("none");
  const [quoteTaxRate, setQuoteTaxRate] = useState("");
  const [quoteTaxAmount, setQuoteTaxAmount] = useState("");
  const [quoteTaxLabel, setQuoteTaxLabel] = useState("");
  const [quotePreviewModalOpen, setQuotePreviewModalOpen] = useState(false);
  const [quoteNotesModalOpen, setQuoteNotesModalOpen] = useState(false);
  const [quoteLeadNotesDraft, setQuoteLeadNotesDraft] = useState("");
  const [quoteApprovalModalOpen, setQuoteApprovalModalOpen] = useState(false);
  const [quoteApprovalName, setQuoteApprovalName] = useState("");
  const [quoteApprovalMethod, setQuoteApprovalMethod] = useState("Customer signed quote");
  const [quoteApprovalNotes, setQuoteApprovalNotes] = useState("");
  const leadPhoneInputRef = useRef<HTMLInputElement | null>(null);
  const leadEmailInputRef = useRef<HTMLInputElement | null>(null);
  const leadAddressInputRef = useRef<HTMLInputElement | null>(null);
  const quoteMaterialSelectRef = useRef<HTMLSelectElement | null>(null);
  const quoteProductInputRef = useRef<HTMLInputElement | null>(null);
  const quoteMinimumInputRef = useRef<HTMLInputElement | null>(null);
  const quoteSellInputRef = useRef<HTMLInputElement | null>(null);
  const quoteCommissionInputRef = useRef<HTMLInputElement | null>(null);
  const leadDocumentTypeSelectRef = useRef<HTMLSelectElement | null>(null);
  const leadDocumentUploadActionRef = useRef<HTMLButtonElement | null>(null);
  const leadDocumentUploadInputRef = useRef<HTMLInputElement | null>(null);
  const leadDocumentUploadOverrideRef = useRef<LeadDocumentUploadOptions | null>(null);
  const firstLeadFloorPlanPacketButtonRef = useRef<HTMLButtonElement | null>(null);
  const salesDeepLinkAppliedRef = useRef<string | null>(null);

  const fetchWithAccessToken = useCallback(async (url: string, init?: RequestInit, label = "Sales request") => {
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

  const loadSales = useCallback(async () => {
    if (!canViewSales) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setMessage("");

    try {
      const [leadsResult, appointmentsResult, quoteLinesResult, priceRulesResult] =
        await withPortalDataTimeout(
          Promise.all([
            supabase
              .from("sales_leads")
              .select("*")
              .order("updated_at", { ascending: false })
              .limit(150),
            supabase
              .from("sales_appointments")
              .select("*")
              .order("starts_at", { ascending: true })
              .limit(150),
            supabase
              .from("sales_quote_lines")
              .select("*")
              .order("created_at", { ascending: true })
              .limit(300),
            supabase
              .from("sales_price_rules")
              .select("*")
              .eq("is_active", true)
              .order("material_type", { ascending: true })
              .limit(150),
          ]),
          "Sales workspace"
        );

      const firstError =
        leadsResult.error || appointmentsResult.error || quoteLinesResult.error || priceRulesResult.error;

      if (firstError) {
        if (isMissingOptionalRelation(firstError)) {
          setFeatureReady(false);
          setLeads([]);
          setLeadActivities([]);
          setLeadDocuments([]);
          setAppointments([]);
          setQuoteLines([]);
          setPriceRules([]);
          setCustomerJobs([]);
          setCustomerDirectory([]);
        } else {
          setMessage(firstError.message);
        }
        return;
      }

      let nextLeads = (leadsResult.data as SalesLead[] | null) ?? [];
      let nextAppointments = (appointmentsResult.data as SalesAppointment[] | null) ?? [];
      const nextQuoteLines = (quoteLinesResult.data as SalesQuoteLine[] | null) ?? [];
      const nextPriceRules = (priceRulesResult.data as SalesPriceRule[] | null) ?? [];
      let autoExpiredQuoteCount = 0;
      const autoExpiredLeads = getAutoExpiredQuoteLeads({
        leads: nextLeads,
        quoteLines: nextQuoteLines,
        nowSnapshot,
      });

      if (autoExpiredLeads.length > 0) {
        const expirationModel = buildAutoExpiredQuotePersistenceModel({
          leads: autoExpiredLeads,
          nowSnapshot,
          createdByEmail: cleanDisplayValue(identity.userEmail) || null,
        });
        const { error: expirationError } = await withPortalDataTimeout(
          supabase
            .from("sales_leads")
            .update({ status: "Lost" })
            .in("id", expirationModel.expiredLeadIds)
            .eq("status", "Quote Given"),
          "Sales quote expiration"
        );

        if (expirationError) {
          setMessage(`Expired quotes need review, but could not be moved to Lost: ${expirationError.message}`);
        } else {
          autoExpiredQuoteCount = autoExpiredLeads.length;
          nextLeads = applyAutoExpiredQuoteLeadStatuses({
            expiredLeadIds: expirationModel.expiredLeadIds,
            leads: nextLeads,
          });

          const { error: appointmentCancelError } = await withPortalDataTimeout(
            supabase
              .from("sales_appointments")
              .update({ status: "Canceled" })
              .in("lead_id", expirationModel.expiredLeadIds)
              .eq("status", "Scheduled"),
            "Expired quote appointment cleanup"
          );

          if (!appointmentCancelError) {
            nextAppointments = applyAutoExpiredQuoteAppointmentCleanup({
              appointments: nextAppointments,
              expiredLeadIds: expirationModel.expiredLeadIds,
            });
          }

          const { error: activityInsertError } = await withPortalDataTimeout(
            supabase.from("sales_lead_activity").insert(expirationModel.activityRows),
            "Expired quote activity"
          );

          if (activityInsertError && !isMissingOptionalRelation(activityInsertError)) {
            console.warn("Expired quote activity save error:", activityInsertError);
          }
        }
      }

      setFeatureReady(true);
      setLeads(nextLeads);
      setAppointments(nextAppointments);
      setQuoteLines(nextQuoteLines);
      setPriceRules(nextPriceRules);

      const activityResult = await withPortalDataTimeout(
        supabase
          .from("sales_lead_activity")
          .select("*")
          .order("activity_date", { ascending: false })
          .limit(500),
        "Sales activity"
      );

      if (activityResult.error) {
        if (isMissingOptionalRelation(activityResult.error)) {
          setLeadActivities([]);
        } else {
          setMessage(activityResult.error.message);
        }
      } else {
        setLeadActivities((activityResult.data as SalesLeadActivity[] | null) ?? []);
      }

      if (autoExpiredQuoteCount > 0) {
        setMessage(buildAutoExpiredQuoteSuccessMessage(autoExpiredQuoteCount));
      }

      const documentsResult = await withPortalDataTimeout(
        supabase
          .from("sales_lead_documents")
          .select("*")
          .order("created_at", { ascending: false })
          .limit(500),
        "Sales documents"
      );

      if (documentsResult.error) {
        if (isMissingOptionalRelation(documentsResult.error)) {
          setLeadDocuments([]);
        } else {
          setMessage(documentsResult.error.message);
        }
      } else {
        setLeadDocuments((documentsResult.data as SalesLeadDocument[] | null) ?? []);
      }

      const customerDirectoryResult = await withPortalDataTimeout(
        supabase
          .from("customers")
          .select("id, name, phone, email, address, city, state, created_at")
          .order("created_at", { ascending: false })
          .limit(5000),
        "Customer duplicate directory"
      );

      if (customerDirectoryResult.error) {
        console.warn("Customer duplicate directory load error:", customerDirectoryResult.error);
        setCustomerDirectory([]);
      } else {
        setCustomerDirectory((customerDirectoryResult.data as CustomerDuplicateCandidate[] | null) ?? []);
      }

      const customerIds = Array.from(
        new Set(nextLeads.map((lead) => lead.customer_id).filter((id): id is string => Boolean(id)))
      );

      if (customerIds.length > 0) {
        const jobsResult = await withPortalDataTimeout(
          supabase
            .from("jobs")
            .select("id, customer_id, job_number, status, created_at")
            .in("customer_id", customerIds)
            .order("created_at", { ascending: false })
            .limit(250),
          "Sales customer jobs"
        );

        if (jobsResult.error) {
          setMessage(jobsResult.error.message);
          setCustomerJobs([]);
        } else {
          setCustomerJobs((jobsResult.data as CustomerJobSummary[] | null) ?? []);
        }
      } else {
        setCustomerJobs([]);
      }

      setSelectedLeadId((current) =>
        current && nextLeads.some((lead) => lead.id === current) ? current : null
      );
    } catch (error) {
      console.error("Sales workspace load error:", error);
      setMessage(getPortalAsyncErrorMessage(error, "Sales workspace could not be loaded."));
      setLeads([]);
      setLeadActivities([]);
      setLeadDocuments([]);
      setAppointments([]);
      setQuoteLines([]);
      setPriceRules([]);
      setCustomerJobs([]);
      setCustomerDirectory([]);
    } finally {
      setLoading(false);
    }
  }, [canViewSales, identity.userEmail, nowSnapshot]);

  const loadSalespeople = useCallback(async () => {
    if (!canViewSales) return;

    try {
      const response = await fetchWithAccessToken("/api/sales/people", undefined, "Salespeople");
      const payload = (await withPortalDataTimeout(
        response.json().catch(() => ({})),
        "Salespeople response"
      )) as {
        people?: SalespersonProfile[];
        error?: string;
      };

      if (!response.ok) {
        setMessage(payload.error || "Salespeople could not be loaded.");
        return;
      }

      const nextPeople = payload.people ?? [];
      setSalespeople(nextPeople);
      setSelectedSalespersonId((current) => {
        if (current && nextPeople.some((person) => person.userId === current)) return current;
        return (
          nextPeople.find((person) => person.userId === identity.userId)?.userId ??
          nextPeople.find((person) => person.email.toLowerCase() === identity.userEmail.toLowerCase())?.userId ??
          nextPeople[0]?.userId ??
          ""
        );
      });
      setCommissionPersonId((current) => {
        if (current && nextPeople.some((person) => person.userId === current)) return current;
        return nextPeople[0]?.userId ?? "";
      });
    } catch (error) {
      setMessage(getPortalAsyncErrorMessage(error, "Salespeople could not be loaded."));
    }
  }, [canViewSales, fetchWithAccessToken, identity.userEmail, identity.userId]);

  const selectedSalesperson = useMemo(
    () => salespeople.find((person) => person.userId === selectedSalespersonId) ?? null,
    [salespeople, selectedSalespersonId]
  );

  const selectedExistingCustomer = useMemo(
    () => customerDirectory.find((customer) => customer.id === selectedExistingCustomerId) ?? null,
    [customerDirectory, selectedExistingCustomerId]
  );

  const intakeCustomerSuggestions = useMemo(
    () => getCustomerIntakeSuggestions({
      address,
      city,
      customerDirectory,
      email,
      leadName,
      phone,
      selectedExistingCustomerId,
      state,
    }),
    [address, city, customerDirectory, email, leadName, phone, selectedExistingCustomerId, state]
  );

  const intakeCustomerDropdownCustomers = useMemo(
    () => getIntakeCustomerDropdownCustomers({ customerDirectory, selectedExistingCustomer }),
    [customerDirectory, selectedExistingCustomer]
  );

  const commissionPerson = useMemo(
    () => salespeople.find((person) => person.userId === commissionPersonId) ?? null,
    [commissionPersonId, salespeople]
  );

  useEffect(() => {
    if (!identity.loading && !identity.authenticated) {
      router.push("/login");
    }
  }, [identity.authenticated, identity.loading, router]);

  useEffect(() => {
    if (!identity.loading && identity.authenticated && canViewSales) {
      void (async () => {
        await loadSales();
        await loadSalespeople();
      })();
    }
  }, [canViewSales, identity.authenticated, identity.loading, loadSales, loadSalespeople]);

  useEffect(() => {
    if (identity.loading || !identity.authenticated || !canViewSales) return;
    const quoteIntakeRequested = searchParams.get("newQuote") === "1";
    if (searchParams.get("newLead") === "1" || quoteIntakeRequested) {
      setLeadIntakeMode(quoteIntakeRequested ? "quote" : "lead");
      setLeadModalOpen(true);
      setMessage("");
      setLeadIntakeMessage("");
    }

    const requestedFilter = searchParams.get("filter");
    if (
      requestedFilter &&
      SALES_PIPELINE_FILTER_OPTIONS.some((option) => option.value === requestedFilter)
    ) {
      setStatusFilter(requestedFilter as SalesPipelineFilter);
    }
  }, [canViewSales, identity.authenticated, identity.loading, searchParams]);

  useEffect(() => {
    if (commissionPerson) {
      const nextValue =
        commissionPerson.defaultCommissionRate === null || commissionPerson.defaultCommissionRate === undefined
          ? ""
          : String(commissionPerson.defaultCommissionRate);
      const timer = window.setTimeout(() => setCommissionRateValue(nextValue), 0);
      return () => window.clearTimeout(timer);
    }
  }, [commissionPerson]);

  useEffect(() => {
    if (loading || leads.length === 0) return;

    const params = new URLSearchParams(salesSearchParamString);
    const leadId = params.get("leadId");
    if (!leadId || !leads.some((lead) => lead.id === leadId)) return;

    const focus = params.get("focus");
    const workspace = params.get("workspace");
    const deepLinkKey = `${leadId}|${workspace ?? ""}|${focus ?? ""}`;
    if (salesDeepLinkAppliedRef.current === deepLinkKey) return;

    const deepLinkTarget = getSalesWorkspaceDeepLinkTarget({ focus, workspace });

    salesDeepLinkAppliedRef.current = deepLinkKey;
    if (selectedLeadId !== leadId) setSelectedLeadId(leadId);
    setLeadWorkspace(deepLinkTarget.workspace === "quote" ? null : deepLinkTarget.workspace);
    setQuoteLineFilter(deepLinkTarget.quoteLineFilter);

    const timer = window.setTimeout(() => {
      document.getElementById(deepLinkTarget.targetId)?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 250);

    return () => window.clearTimeout(timer);
  }, [leads, loading, salesSearchParamString, selectedLeadId]);

  const leadPipelineHealth = useMemo(
    () => buildSalesLeadPipelineHealth({ appointments, leadDocuments, leads, nowSnapshot, quoteLines }),
    [appointments, leadDocuments, leads, nowSnapshot, quoteLines]
  );

  const leadsMatchingPipelineFilter = useMemo(
    () => getLeadsMatchingPipelineFilter({ leadPipelineHealth, leads, statusFilter }),
    [leadPipelineHealth, leads, statusFilter]
  );

  const salesSearchSuggestions = useMemo(
    () => getSalesSearchSuggestions({ leads: leadsMatchingPipelineFilter, search }),
    [leadsMatchingPipelineFilter, search]
  );

  const filteredLeads = useMemo(
    () => getFilteredSalesLeads({ leads: leadsMatchingPipelineFilter, search }),
    [leadsMatchingPipelineFilter, search]
  );

  const selectedLead = useMemo(
    () => leads.find((lead) => lead.id === selectedLeadId) ?? null,
    [leads, selectedLeadId]
  );
  const leadConversionDuplicateMatches = useMemo(
    () => getLeadConversionDuplicateMatches({ customerDirectory, selectedLead }),
    [customerDirectory, selectedLead]
  );
  const leadConversionHasHighDuplicate = hasHighConfidenceCustomerDuplicate(leadConversionDuplicateMatches);
  const selectedLeadPipelineHealth = useMemo(
    () => (selectedLeadId ? leadPipelineHealth.get(selectedLeadId) : undefined),
    [leadPipelineHealth, selectedLeadId]
  );
  const selectedLeadPrioritySignal = useMemo(
    () => getPipelinePrioritySignal(selectedLeadPipelineHealth),
    [selectedLeadPipelineHealth]
  );
  const selectedLeadPriorityNextAction = useMemo(
    () => (selectedLeadPrioritySignal ? getPipelineSignalNextAction(selectedLeadPrioritySignal) : null),
    [selectedLeadPrioritySignal]
  );

  const {
    selectedQuoteLines,
    selectedMaterialQuoteLines,
    selectedLaborQuoteLines,
    selectedQuoteWorkGroups,
    sharedInstallQuoteQuantity,
    selectedLeadAppointments,
    selectedLeadActivities,
    selectedLeadDocuments,
    selectedLeadDocumentGroups,
  } = useMemo(
    () =>
      getSelectedSalesLeadCollections({
        appointments,
        leadActivities,
        leadDocuments,
        quoteLines,
        selectedLead,
        selectedLeadId,
      }),
    [appointments, leadActivities, leadDocuments, quoteLines, selectedLead, selectedLeadId]
  );
  const selectedMaterialOnlyQuoteWorkGroupCount = useMemo(
    () => getQuoteMaterialOnlyWorkGroupCount(selectedQuoteWorkGroups),
    [selectedQuoteWorkGroups]
  );
  const selectedLaborQuoteWorkGroupCount = useMemo(
    () => selectedQuoteWorkGroups.filter((group) => group.laborLines.length > 0).length,
    [selectedQuoteWorkGroups]
  );


  useEffect(() => {
    setQuoteWorkspaceTab("overview");
    setQuoteNotesModalOpen(false);
  }, [selectedLeadId]);

  const {
    packetDocuments: selectedLeadPacketDocuments,
    approvalDocuments: selectedLeadApprovalDocuments,
    floorPlanDocuments: selectedLeadFloorPlanDocuments,
    packetFloorPlanDocuments: selectedLeadPacketFloorPlanDocuments,
    floorPlanPacketCandidate: selectedLeadFloorPlanPacketCandidate,
    packetDocumentCandidate: selectedLeadPacketDocumentCandidate,
  } = selectedLeadDocumentGroups;
  const selectedLeadDocumentRepairItems: LeadDocumentRepairItem[] = selectedLead
    ? [
        ...(selectedLeadFloorPlanDocuments.length > 0 &&
        selectedLeadPacketFloorPlanDocuments.length === 0 &&
        selectedLeadFloorPlanPacketCandidate
          ? [
              {
                label: "Attach floor plan if needed",
                detail: `${selectedLeadFloorPlanPacketCandidate.file_name} is uploaded. Attach it only if this packet needs the floor plan.`,
                tone: "warning" as const,
                actionLabel:
                  savingLeadDocumentId === selectedLeadFloorPlanPacketCandidate.id
                    ? "Including..."
                    : "Attach Floor Plan",
                disabled: savingLeadDocumentId === selectedLeadFloorPlanPacketCandidate.id,
                onAction: () => void handleToggleLeadDocumentPacket(selectedLeadFloorPlanPacketCandidate, true),
              },
            ]
          : []),
        ...(selectedLeadDocuments.length > 0 &&
        selectedLeadPacketDocuments.length === 0 &&
        selectedLeadPacketDocumentCandidate
          ? [
              {
                label: "Include packet document",
                detail: `${selectedLeadPacketDocumentCandidate.file_name} can be included so the packet is not empty.`,
                tone: "warning" as const,
                actionLabel:
                  savingLeadDocumentId === selectedLeadPacketDocumentCandidate.id
                    ? "Including..."
                    : "Include First Doc",
                disabled: savingLeadDocumentId === selectedLeadPacketDocumentCandidate.id,
                onAction: () => void handleToggleLeadDocumentPacket(selectedLeadPacketDocumentCandidate, true),
              },
            ]
          : []),
      ].slice(0, 3)
    : [];

  const getLeadLinkedJob = useCallback(
    (lead: SalesLead | null | undefined) => {
      if (!lead) return null;
      return lead.job_id ? customerJobs.find((job) => job.id === lead.job_id) ?? null : null;
    },
    [customerJobs]
  );

  async function ensureLeadQuoteIdentity(lead: SalesLead | null | undefined) {
    if (!lead) return null;

    const quoteSequence = getLeadQuoteSequence(lead, leads);
    const invoiceNumber = getLeadInvoiceNumber(lead, leads);
    const hasSavedQuoteSequence = Number(lead.quote_number || 0) === quoteSequence;
    const hasSavedInvoiceNumber = cleanDisplayValue(lead.converted_invoice_number) === invoiceNumber;

    if (hasSavedQuoteSequence && hasSavedInvoiceNumber) return lead;

    try {
      const { data, error } = await withPortalDataTimeout(
        supabase.rpc("claim_sales_lead_quote_identity", {
          target_lead_id: lead.id,
        }),
        "Lead quote identity"
      );

      if (error) {
        if (isQuoteIdentitySchemaError(error)) {
          throw new Error("Sales numbering is not ready yet. Ask an owner or admin to finish sales setup.");
        }
        throw error;
      }

      const claimed = (Array.isArray(data) ? data[0] : data) as ClaimedQuoteIdentity | null;
      const claimedQuoteNumber = Number(claimed?.quote_number || 0);
      const claimedInvoiceNumber = cleanDisplayValue(claimed?.converted_invoice_number);

      if (!Number.isFinite(claimedQuoteNumber) || claimedQuoteNumber <= 0 || !claimedInvoiceNumber) {
        throw new Error("Quote identity could not be assigned. Refresh Sales and try again.");
      }

      const updatedLead: SalesLead = {
        ...lead,
        quote_number: claimedQuoteNumber,
        converted_invoice_number: claimedInvoiceNumber,
      };

      setLeads((current) => current.map((item) => (item.id === lead.id ? updatedLead : item)));
      return updatedLead;
    } catch (error) {
      console.error("Lead quote identity save failure:", error);
      throw error;
    }
  }

  const selectedLeadLinkedJob = useMemo(() => {
    return getLeadLinkedJob(selectedLead);
  }, [getLeadLinkedJob, selectedLead]);

  const selectedLeadSalesperson = useMemo(() => {
    return getSelectedLeadSalesperson({ salespeople, selectedLead });
  }, [salespeople, selectedLead]);

  const selectedLeadCommissionRate = selectedLeadSalesperson?.defaultCommissionRate ?? null;
  const priceRuleAmountCheck = useMemo(() => {
    return getPriceRuleAmountCheck({ ruleCommissionRate, ruleMinimumRate, ruleSuggestedRate });
  }, [ruleCommissionRate, ruleMinimumRate, ruleSuggestedRate]);

  const selectedQuoteTotals = useMemo(() => {
    return getQuoteLineTotals(selectedQuoteLines);
  }, [selectedQuoteLines]);
  const selectedQuoteDisplayTotals = useMemo(
    () => getQuoteDisplayTotals({ quoteTotals: selectedQuoteTotals, selectedLead }),
    [selectedLead, selectedQuoteTotals]
  );
  const selectedQuoteMaterialSummary = useMemo(
    () => getQuoteMaterialSummary({ selectedLead, selectedMaterialQuoteLines }),
    [selectedLead, selectedMaterialQuoteLines]
  );
  const selectedQuotePrimaryQuantity = useMemo(
    () => getQuotePrimaryQuantity({ selectedLaborQuoteLines, selectedMaterialQuoteLines, selectedQuoteLines }),
    [selectedLaborQuoteLines, selectedMaterialQuoteLines, selectedQuoteLines]
  );
  const selectedQuoteAddressLine = useMemo(() => getQuoteAddressLine(selectedLead), [selectedLead]);
  const selectedQuoteNumber = useMemo(
    () => getLeadQuoteNumber(selectedLead, leads),
    [leads, selectedLead]
  );
  const quoteMaterialWorkGroupOptions = useMemo<MaterialQuoteWorkGroupOption[]>(() => {
    return buildMaterialQuoteWorkGroupOptions({
      desiredMaterialType: selectedLead?.desired_material_type,
      linkedJobNumber: selectedLeadLinkedJob?.job_number,
      quoteNumber: selectedQuoteNumber,
      quoteWorkGroups: selectedQuoteWorkGroups,
    });
  }, [
    selectedLead?.desired_material_type,
    selectedLeadLinkedJob?.job_number,
    selectedQuoteNumber,
    selectedQuoteWorkGroups,
  ]);
  const selectedQuoteReviewLines = useMemo(
    () => selectedQuoteLines.filter((line) => line.needs_review),
    [selectedQuoteLines]
  );
  const selectedQuoteApprovalActivity = useMemo(
    () => selectedLeadActivities.find(isCustomerApprovalActivity) ?? null,
    [selectedLeadActivities]
  );
  const selectedQuoteApproval = useMemo(
    () => getCustomerApprovalDetails(selectedQuoteApprovalActivity),
    [selectedQuoteApprovalActivity]
  );
  const selectedLeadCustomerApprovalReady = selectedLead
    ? isLeadApprovedForCustomerHandoff(selectedLead, selectedQuoteApprovalActivity) ||
      selectedLeadApprovalDocuments.length > 0
    : false;
  const { selectedQuoteDateLabel, selectedQuoteExpirationLabel } = useMemo(
    () =>
      getQuoteDateLabels({
        approvalActivityDate:
          selectedQuoteApproval?.activityDate ||
          selectedLead?.quote_ready_at ||
          selectedLead?.updated_at ||
          null,
        nowSnapshot,
      }),
    [nowSnapshot, selectedLead?.quote_ready_at, selectedLead?.updated_at, selectedQuoteApproval?.activityDate]
  );
  const selectedQuoteExpirationStatusLabel = useMemo(
    () =>
      selectedLead
        ? getQuoteExpirationStatusLabel({
            fallbackExpirationLabel: selectedQuoteExpirationLabel,
            health: selectedLeadPipelineHealth,
            leadStatus: selectedLead.status,
          })
        : selectedQuoteExpirationLabel,
    [selectedLead, selectedLeadPipelineHealth, selectedQuoteExpirationLabel]
  );
  const selectedScheduledAppointments = useMemo(
    () => getSelectedScheduledAppointments(selectedLeadAppointments),
    [selectedLeadAppointments]
  );
  const selectedOpenQuoteFollowUp = useMemo(
    () => getSelectedOpenQuoteFollowUp(selectedScheduledAppointments),
    [selectedScheduledAppointments]
  );
  const salesConversionReadiness = useMemo(
    () =>
      getSalesConversionReadiness({
        materialOnlyQuoteWorkGroupCount: selectedMaterialOnlyQuoteWorkGroupCount,
        selectedLead,
        selectedQuoteLines,
        selectedQuoteDisplaySell: selectedQuoteDisplayTotals.sell,
        selectedQuoteReviewCount: selectedQuoteReviewLines.length,
        selectedLeadCustomerApprovalReady,
        selectedQuoteApproval,
        selectedLeadApprovalDocumentCount: selectedLeadApprovalDocuments.length,
        selectedLeadDocumentCount: selectedLeadDocuments.length,
        selectedLeadPacketDocumentCount: selectedLeadPacketDocuments.length,
        selectedLeadLinkedJob,
      }),
    [
      selectedLead,
      selectedLeadDocuments.length,
      selectedLeadLinkedJob,
      selectedLeadPacketDocuments.length,
      selectedMaterialOnlyQuoteWorkGroupCount,
      selectedLeadApprovalDocuments.length,
      selectedLeadCustomerApprovalReady,
      selectedQuoteApproval,
      selectedQuoteReviewLines.length,
      selectedQuoteLines,
      selectedQuoteDisplayTotals.sell,
    ]
  );
  const pendingLeadStatusReview = useMemo(
    () =>
      getPendingLeadStatusReview({
        canManageSales,
        leadStatusPending,
        materialOnlyQuoteWorkGroupCount: selectedMaterialOnlyQuoteWorkGroupCount,
        selectedLead,
        selectedQuoteLineCount: selectedQuoteLines.length,
        selectedQuoteDisplaySell: selectedQuoteDisplayTotals.sell,
        selectedQuoteReviewCount: selectedQuoteReviewLines.length,
        selectedLeadCustomerApprovalReady,
        selectedLeadLinkedJob,
        selectedLeadPacketDocumentCount: selectedLeadPacketDocuments.length,
        hasSelectedOpenQuoteFollowUp: Boolean(selectedOpenQuoteFollowUp),
      }),
    [
      canManageSales,
      leadStatusPending,
      selectedLead,
      selectedLeadCustomerApprovalReady,
      selectedLeadLinkedJob,
      selectedLeadPacketDocuments.length,
      selectedMaterialOnlyQuoteWorkGroupCount,
      selectedOpenQuoteFollowUp,
      selectedQuoteReviewLines.length,
      selectedQuoteLines.length,
      selectedQuoteDisplayTotals.sell,
    ]
  );
  const pendingLeadConversionReview = useMemo(
    () =>
      getPendingLeadConversionReview({
        canManageSales,
        leadConversionPending,
        leadConversionDuplicateMatches,
        materialOnlyQuoteWorkGroupCount: selectedMaterialOnlyQuoteWorkGroupCount,
        selectedLead,
        selectedQuoteLineCount: selectedQuoteLines.length,
        selectedQuoteDisplaySell: selectedQuoteDisplayTotals.sell,
        selectedQuoteReviewCount: selectedQuoteReviewLines.length,
        selectedLeadCustomerApprovalReady,
        selectedLeadLinkedJob,
        selectedLeadPacketDocumentCount: selectedLeadPacketDocuments.length,
      }),
    [
      canManageSales,
      leadConversionPending,
      leadConversionDuplicateMatches,
      selectedLead,
      selectedMaterialOnlyQuoteWorkGroupCount,
      selectedLeadCustomerApprovalReady,
      selectedLeadLinkedJob,
      selectedLeadPacketDocuments.length,
      selectedQuoteReviewLines.length,
      selectedQuoteLines.length,
      selectedQuoteDisplayTotals.sell,
    ]
  );
  const editingQuoteLine = useMemo(
    () => selectedQuoteLines.find((line) => line.id === editingQuoteLineId) ?? null,
    [editingQuoteLineId, selectedQuoteLines]
  );
  const reviewingQuoteLine = useMemo(
    () => selectedQuoteLines.find((line) => line.id === quoteLineReviewState?.lineId) ?? null,
    [quoteLineReviewState?.lineId, selectedQuoteLines]
  );
  const reviewingPriceRule = useMemo(
    () => priceRules.find((rule) => rule.id === priceRuleReviewId) ?? null,
    [priceRuleReviewId, priceRules]
  );
  const selectedQuoteCatalogItem = useMemo(
    () => QUOTE_LABOR_LINE_CATALOG.find((item) => item.materialKey === quoteCatalogKey) ?? null,
    [quoteCatalogKey]
  );
  const quoteDraftSnapshot = useMemo(
    () =>
      buildQuoteDraftSnapshot({
        catalogKey: quoteCatalogKey,
        commission: quoteCommission,
        hasAmount: quoteLineHasAmount,
        lineKind: quoteLineKind,
        materialType: quoteMaterialType,
        minimumSell: quoteMinimumSell,
        needsReview: quoteNeedsReview,
        notes: quoteNotes,
        paddingDetails: quotePaddingDetails,
        paddingMode: quotePaddingMode,
        productName: quoteProductName,
        productSource: quoteProductSource,
        quantity: quoteQuantity,
        scope: quoteScope,
        sellPrice: quoteSellPrice,
        unit: quoteUnit,
      }),
    [
      quoteCommission,
      quoteCatalogKey,
      quoteLineHasAmount,
      quoteLineKind,
      quoteMaterialType,
      quoteMinimumSell,
      quoteNeedsReview,
      quoteNotes,
      quotePaddingDetails,
      quotePaddingMode,
      quoteProductName,
      quoteProductSource,
      quoteQuantity,
      quoteScope,
      quoteSellPrice,
      quoteUnit,
    ]
  );
  const savedQuoteDraftSnapshot = useMemo(
    () => (editingQuoteLine ? getQuoteLineDraftSnapshot(editingQuoteLine) : null),
    [editingQuoteLine]
  );
  const quoteDraftHasContent = useMemo(
    () => getQuoteDraftHasContent(quoteDraftSnapshot),
    [quoteDraftSnapshot]
  );
  const quoteDraftHasUnsavedChanges = useMemo(
    () => getQuoteDraftHasUnsavedChanges(savedQuoteDraftSnapshot, quoteDraftSnapshot),
    [quoteDraftSnapshot, savedQuoteDraftSnapshot]
  );
  const applySelectedLeadNotesToQuoteFields = useCallback(
    (showMessage = true) => {
      const prefillModel = buildSalesQuoteNotesPrefillModel({
        currentMaterialType: quoteMaterialType,
        currentProductName: quoteProductName,
        currentProductSource: quoteProductSource,
        currentQuantity: quoteQuantity,
        currentScope: quoteScope,
        currentSellPrice: quoteSellPrice,
        selectedLead,
      });
      const { draft } = prefillModel;

      if (draft.lineKind) setQuoteLineKind(draft.lineKind);
      if (draft.catalogKey !== undefined) setQuoteCatalogKey(draft.catalogKey);
      if (draft.materialType !== undefined) setQuoteMaterialType(draft.materialType);
      if (draft.productName !== undefined) setQuoteProductName(draft.productName);
      if (draft.productSource !== undefined) setQuoteProductSource(draft.productSource);
      if (draft.scope !== undefined) setQuoteScope(draft.scope);
      if (draft.quantity !== undefined) setQuoteQuantity(draft.quantity);
      if (draft.unit !== undefined) setQuoteUnit(draft.unit);
      if (draft.sellPrice !== undefined) setQuoteSellPrice(draft.sellPrice);

      if (showMessage) {
        setMessage(prefillModel.message);
      }
    },
    [quoteMaterialType, quoteProductName, quoteProductSource, quoteQuantity, quoteScope, quoteSellPrice, selectedLead]
  );

  useEffect(() => {
    if (!selectedLead || selectedQuoteLines.length > 0) return;
    if (quoteDraftHasContent) return;

    const timer = window.setTimeout(() => applySelectedLeadNotesToQuoteFields(false), 0);
    return () => window.clearTimeout(timer);
  }, [
    applySelectedLeadNotesToQuoteFields,
    quoteDraftHasContent,
    selectedLead,
    selectedQuoteLines.length,
  ]);

  const pipelineSummary = useMemo(
    () => getSalesPipelineSummary({ leadPipelineHealth, leads }),
    [leadPipelineHealth, leads]
  );

  function scrollToSalesSection(id: string, block: ScrollLogicalPosition = "start", delay = 0) {
    window.setTimeout(() => {
      document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block });
    }, delay);
  }

  function updateSalesWorkspaceUrl(
    workspace: SalesWorkspaceRouteState | null,
    leadId: string | null | undefined = selectedLeadId
  ) {
    window.history.pushState(
      null,
      "",
      buildSalesWorkspacePath({
        currentSearch: window.location.search,
        leadId,
        workspace,
      })
    );
  }

  function clearSalesIntakeUrlParams() {
    const { hadIntakeFlag, path } = buildSalesIntakeClearedPath(window.location.search);
    if (!hadIntakeFlag) return;
    window.history.pushState(null, "", path);
  }

  function closeLeadIntakeModal() {
    setLeadModalOpen(false);
    setLeadIntakeMessage("");
    clearSalesIntakeUrlParams();
  }

  function openLeadWorkspace(
    workspace: SalesLeadWorkspace,
    targetId?: string,
    block: ScrollLogicalPosition = "start",
    delay = 120
  ) {
    setLeadWorkspace(workspace);
    updateSalesWorkspaceUrl(workspace);
    if (targetId) scrollToSalesSection(targetId, block, delay);
  }

  function openQuoteWorkspace(
    targetId = "sales-quote-lines",
    block: ScrollLogicalPosition = "start",
    delay = 80
  ) {
    if (targetId === "sales-quote-lines" || targetId === "sales-quote-draft") {
      setQuoteWorkspaceTab("overview");
    }
    setLeadWorkspace(null);
    updateSalesWorkspaceUrl("quote");
    scrollToSalesSection(targetId, block, delay);
  }

  function openQuoteLinesWorkspace(filter: QuoteLineFilter = "all") {
    setQuoteLineFilter(filter);
    openQuoteWorkspace("sales-quote-lines", "center");
  }

  function openQuoteLineBuilder() {
    openQuoteLinesWorkspace("all");
    setQuoteLinePickerOpen(true);
  }


  function returnToSalesOverview() {
    setLeadWorkspace(null);
    updateSalesWorkspaceUrl(null);
    scrollToSalesSection("sales-quote-workspace", "start", 50);
  }

  function returnToSalesPipeline() {
    setSelectedLeadId(null);
    setLeadWorkspace(null);
    setQuoteWorkspaceTab("overview");
    updateSalesWorkspaceUrl(null, null);
    scrollToSalesSection("sales-pipeline", "start", 50);
  }

  function focusSalesLeadDetails() {
    openLeadWorkspace("details", "sales-lead-details", "center");
    window.setTimeout(() => {
      if (!getDisplayPhone(selectedLead?.phone) && !cleanDisplayValue(selectedLead?.email)) {
        leadPhoneInputRef.current?.focus();
        return;
      }

      if (!cleanDisplayValue(selectedLead?.address_line1)) {
        leadAddressInputRef.current?.focus();
        return;
      }

      leadPhoneInputRef.current?.focus();
    }, 250);
  }

  function focusSalesQuoteReadiness() {
    if (selectedQuoteReviewLines.length > 0) {
      setQuoteLineFilter("review");
      openQuoteWorkspace("sales-quote-lines", "center");
      return;
    }

    const materialOnlyQuoteWorkGroupBlocker = getQuoteMaterialOnlyWorkGroupBlocker(
      selectedMaterialOnlyQuoteWorkGroupCount
    );
    if (materialOnlyQuoteWorkGroupBlocker) {
      setQuoteLineFilter("all");
      setMessage(materialOnlyQuoteWorkGroupBlocker);
      openQuoteWorkspace("sales-quote-lines", "center");
      return;
    }

    openQuoteWorkspace(
      selectedQuoteLines.length > 0 ? "sales-quote-lines" : "sales-quote-draft",
      "center"
    );

    window.setTimeout(() => {
      if (selectedQuoteLines.length === 0) {
        quoteMaterialSelectRef.current?.focus();
        return;
      }

      quoteSellInputRef.current?.focus();
    }, 250);
  }

  function focusQuoteAmountInput(field: QuoteAmountField, delay = 300) {
    const fieldRef =
      field === "minimum"
        ? quoteMinimumInputRef
        : field === "sell"
          ? quoteSellInputRef
          : quoteCommissionInputRef;

    window.setTimeout(() => {
      fieldRef.current?.focus();
      fieldRef.current?.select();
    }, delay);
  }

  function openQuotePreviewModal() {
    if (!selectedLead) return;
    setQuotePreviewModalOpen(true);
    setMessage("");
  }

  function focusSalesLeadDocuments() {
    focusSalesLeadDocumentUpload("Customer Approval/Doc", true);
  }

  function focusSalesLeadDocumentUpload(
    documentType: SalesLeadDocumentType = "Customer Approval/Doc",
    includeInPacket = true
  ) {
    setLeadDocumentType(documentType);
    setLeadDocumentIncludeInPacket(includeInPacket);
    openLeadWorkspace("documents", "sales-lead-documents", "center");
    window.setTimeout(() => {
      if (selectedLeadFloorPlanDocuments.some((document) => !document.include_on_work_order)) {
        firstLeadFloorPlanPacketButtonRef.current?.focus();
        return;
      }

      leadDocumentUploadActionRef.current?.focus();
    }, 250);
  }

  function openLeadDocumentUpload(
    documentType: SalesLeadDocumentType = leadDocumentType,
    includeInPacket = leadDocumentIncludeInPacket
  ) {
    leadDocumentUploadOverrideRef.current = { documentType, includeInPacket };
    setLeadDocumentType(documentType);
    setLeadDocumentIncludeInPacket(includeInPacket);
    leadDocumentUploadInputRef.current?.click();
  }

  function selectPipelineFilter(nextFilter: SalesPipelineFilter) {
    setStatusFilter(nextFilter);
    window.history.pushState(
      null,
      "",
      buildSalesPipelineFilterPath({
        currentSearch: window.location.search,
        filter: nextFilter,
      })
    );
    scrollToSalesSection("sales-pipeline");
  }

  function selectLeadForWork(leadId: string) {
    setSelectedLeadId(leadId);
    setLeadWorkspace(null);
    setQuoteLineFilter("all");
    updateSalesWorkspaceUrl(null, leadId);
    scrollToSalesSection("sales-quote-workspace");
  }

  function runPipelineRepairAction(action: PipelineRepairAction | null, leadId?: string) {
    if (!action) return;

    const targetLeadId = leadId ?? selectedLeadId;
    const selectActionLead = () => {
      if (targetLeadId && targetLeadId !== selectedLeadId) {
        setSelectedLeadId(targetLeadId);
      }
    };
    const openLeadActionWorkspace = (
      workspace: SalesLeadWorkspace,
      targetId?: string,
      block: ScrollLogicalPosition = "start",
      delay = 120
    ) => {
      selectActionLead();
      setLeadWorkspace(workspace);
      updateSalesWorkspaceUrl(workspace, targetLeadId);
      if (targetId) scrollToSalesSection(targetId, block, delay);
    };
    const openQuoteActionWorkspace = (
      targetId = "sales-quote-lines",
      block: ScrollLogicalPosition = "start",
      delay = 80
    ) => {
      selectActionLead();
      setLeadWorkspace(null);
      updateSalesWorkspaceUrl("quote", targetLeadId);
      scrollToSalesSection(targetId, block, delay);
    };

    window.setTimeout(() => {
      if (action === "contact" || action === "address") {
        openLeadActionWorkspace("details", "sales-lead-details", "center");
        window.setTimeout(() => {
          if (action === "address") {
            leadAddressInputRef.current?.focus();
            return;
          }

          leadPhoneInputRef.current?.focus();
        }, 250);
        return;
      }

      if (action === "quote") {
        setQuoteLineFilter("review");
        openQuoteActionWorkspace("sales-quote-lines", "center");
        return;
      }

      if (action === "product") {
        if (leadId) {
          setQuoteLineFilter("all");
          openQuoteActionWorkspace("sales-quote-lines", "center");
          return;
        }

        focusProductQuoteDraft();
        return;
      }

      if (action === "documents") {
        if (!leadId) {
          focusSalesLeadDocuments();
          return;
        }

        setLeadDocumentType("Customer Approval/Doc");
        setLeadDocumentIncludeInPacket(true);
        openLeadActionWorkspace("documents", "sales-lead-documents", "center");
        window.setTimeout(() => {
          leadDocumentUploadActionRef.current?.focus();
        }, 250);
        return;
      }

      if (action === "appointment") {
        openLeadActionWorkspace("touchpoints", "sales-appointments", "center");
        return;
      }

      openLeadActionWorkspace("handoff", "sales-customer-handoff", "center");
    }, 0);
  }

  function selectQuoteLineFilter(nextFilter: QuoteLineFilter) {
    openQuoteLinesWorkspace(nextFilter);
  }

  function requestLeadStatusChange(status: SalesLeadStatus) {
    if (!selectedLead || status === selectedLead.status) return;
    setLeadStatusPending(status);
    setMessage("");
  }

  function requestLeadConversion() {
    if (!selectedLead) return;
    setLeadConversionDuplicateOverride(false);
    setLeadConversionPending(true);
    setMessage("");
  }

  function applyAppointmentDraft(draft: {
    appointmentType: SalesAppointmentType;
    editingAppointmentId?: string | null;
    notes: string;
    startsAt: string;
  }) {
    if ("editingAppointmentId" in draft) {
      setEditingAppointmentId(draft.editingAppointmentId ?? null);
    }
    setNewAppointmentType(draft.appointmentType);
    setNewAppointmentStartsAt(draft.startsAt);
    setNewAppointmentNotes(draft.notes);
  }

  function prepareQuoteFollowUpDraft() {
    applyAppointmentDraft(buildQuoteFollowUpAppointmentDraft({ quoteSell: selectedQuoteDisplayTotals.sell }));
    setLeadWorkspace("touchpoints");
    updateSalesWorkspaceUrl("touchpoints");
    scrollToSalesSection("sales-appointment-form", "center", 120);
  }

  function focusProductQuoteDraft() {
    setQuoteLineFilter("all");
    if (selectedMaterialQuoteLines.length === 1) {
      const started = startEditingQuoteLine(selectedMaterialQuoteLines[0], { force: true });
      if (!started) return;
    } else if (selectedMaterialQuoteLines.length > 1) {
      openQuoteLinesWorkspace("all");
      setMessage("Choose a material quote line to edit product.");
      return;
    } else {
      openQuoteWorkspace(undefined, "start");
    }

    if (quoteLineKind === "labor") {
      setQuoteLineKind("material");
      setQuoteCatalogKey("");
      setQuoteMaterialType("");
      setQuoteProductName("");
    }

    setQuoteAmountModalField(null);
    setQuoteApprovalModalOpen(false);
    openQuoteLineEditor("material");
  }

  function openQuoteLineEditor(kind: QuoteLineKind) {
    const draft = buildQuoteLineEditorOpenDraft({
      editingQuoteLineId,
      kind,
      quoteCatalogKey,
      quoteMaterialType,
      quoteMaterialWorkGroupKey,
      quoteQuantity,
      quoteScope,
      sharedInstallQuoteQuantity,
      workGroupOptions: quoteMaterialWorkGroupOptions,
    });

    setQuoteLineKind(draft.kind);
    if (draft.workGroupKey !== null) {
      setQuoteMaterialWorkGroupKey(draft.workGroupKey);
    }
    if (draft.catalogKey !== null) {
      setQuoteCatalogKey(draft.catalogKey);
    }
    if (draft.materialType !== null) {
      setQuoteMaterialType(draft.materialType);
    }
    if (draft.productName !== null) {
      setQuoteProductName(draft.productName);
    }
    if (draft.productSource !== null) {
      setQuoteProductSource(draft.productSource);
    }
    if (draft.paddingMode !== null) {
      setQuotePaddingMode(draft.paddingMode);
    }
    if (draft.paddingDetails !== null) {
      setQuotePaddingDetails(draft.paddingDetails);
    }
    if (draft.materialWorkGroupKeyToApply) {
      applyQuoteMaterialWorkGroup(draft.materialWorkGroupKeyToApply);
    }
    if (draft.quantity !== null) {
      setQuoteQuantity(draft.quantity);
    }
    if (draft.unit !== null) {
      setQuoteUnit(draft.unit);
    }

    setQuoteAmountModalField(null);
    setQuoteTotalModalOpen(false);
    setQuoteNotesModalOpen(false);
    setQuoteApprovalModalOpen(false);
    setQuoteLineEditorOpen(kind);
  }

  function openMaterialOnlyQuoteLineEditor() {
    setEditingQuoteLineId(null);
    setQuoteCatalogKey("");
    setQuoteLineKind("material");
    setQuoteMaterialWorkGroupKey(MATERIAL_ONLY_QUOTE_WORK_GROUP_KEY);
    setQuoteMaterialType(cleanDisplayValue(selectedLead?.desired_material_type) || "");
    setQuoteProductName("");
    setQuoteProductSource("selected_at_measure");
    setQuotePaddingMode("not_applicable");
    setQuotePaddingDetails("");
    setQuoteScope("Material-only sale");
    setQuoteNotes("");
    setQuoteLineHasAmount(true);
    setQuoteLineEditorOpen("material");
    setQuoteLinePickerOpen(false);
  }

  async function handlePrintQuotePreview() {
    if (!selectedLead) return;

    let quoteLead = selectedLead;

    try {
      quoteLead = (await ensureLeadQuoteIdentity(selectedLead)) ?? selectedLead;
    } catch (error) {
      setMessage(getPortalAsyncErrorMessage(error, "Quote number could not be assigned."));
      return;
    }

    const quotePrintModel = buildCustomerQuotePrintDocumentModel({
      quoteLead,
      leads,
      selectedMaterialQuoteLines,
      selectedLaborQuoteLines,
      selectedQuoteAddressLine,
      selectedQuoteDateLabel,
      selectedQuoteExpirationLabel,
      selectedQuoteDisplayTotals,
      selectedQuoteApproval,
    });

    printHtmlDocument(quotePrintModel.html, () => {
      setMessage("Quote print could not start from this browser.");
    });
  }

  function openQuoteLineEditModal(line: SalesQuoteLine) {
    startEditingQuoteLine(line, {
      openEditorModal: true,
    });
  }

  function editReviewedQuoteLine(line: SalesQuoteLine) {
    const started = startEditingQuoteLine(line, {
      openEditorModal: true,
    });

    if (!started) return;

    setQuoteLineReviewState(null);
  }

  function renderQuotePreviewModal() {
    return (
      <CustomerQuotePreviewModal
        quotePreviewModalOpen={quotePreviewModalOpen}
        selectedLead={selectedLead}
        selectedQuoteAddressLine={selectedQuoteAddressLine}
        selectedQuoteNumber={selectedQuoteNumber}
        selectedQuoteDateLabel={selectedQuoteDateLabel}
        selectedQuoteExpirationLabel={selectedQuoteExpirationLabel}
        selectedQuoteDisplayTotals={selectedQuoteDisplayTotals}
        selectedMaterialQuoteLines={selectedMaterialQuoteLines}
        selectedLaborQuoteLines={selectedLaborQuoteLines}
        selectedQuoteApproval={selectedQuoteApproval}
        savingQuote={savingQuote}
        onClose={() => setQuotePreviewModalOpen(false)}
        onPrint={() => void handlePrintQuotePreview()}
        onApproval={() => {
          setQuotePreviewModalOpen(false);
          openQuoteApprovalModal();
        }}
      />
    );
  }

  function applyQuoteMaterialWorkGroup(
    key: string,
    options: { replaceQuantity?: boolean; replaceScope?: boolean } = {}
  ) {
    const draft = buildMaterialQuoteWorkGroupApplyDraft({
      currentMaterialType: quoteMaterialType,
      currentProductName: quoteProductName,
      currentQuantity: quoteQuantity,
      currentScope: quoteScope,
      currentUnit: quoteUnit,
      key,
      options: quoteMaterialWorkGroupOptions,
      replaceQuantity: options.replaceQuantity,
      replaceScope: options.replaceScope,
    });

    setQuoteMaterialWorkGroupKey(draft.workGroupKey);
    if (draft.materialType !== null) {
      setQuoteMaterialType(draft.materialType);
    }
    if (draft.scope !== null) {
      setQuoteScope(draft.scope);
    }
    if (draft.quantity !== null) {
      setQuoteQuantity(draft.quantity);
    }
    if (draft.unit !== null) {
      setQuoteUnit(draft.unit);
    }
  }

  function applyQuoteCatalogItem(item: RateBookLineCatalogItem | null) {
    const draft = buildQuoteCatalogItemDraft(item);

    setQuoteLineKind(draft.kind);
    setQuoteMaterialWorkGroupKey(draft.workGroupKey);
    setQuoteCatalogKey(draft.catalogKey);
    setQuoteMaterialType(draft.materialType);
    setQuoteProductName(draft.productName);
    setQuoteScope(draft.scope);
    setQuoteNotes(draft.notes);
    if (draft.unit) {
      setQuoteUnit(draft.unit);
    }
    if (draft.shouldResetPadding) {
      setQuotePaddingMode("not_applicable");
      setQuotePaddingDetails("");
    }
  }

  function resetQuoteDraft() {
    const draft = buildQuoteLineResetDraft();

    setQuoteLineKind(draft.kind);
    setQuoteCatalogKey(draft.catalogKey);
    setQuoteLineHasAmount(draft.hasAmount);
    setQuoteMaterialWorkGroupKey(draft.workGroupKey);
    setQuoteMaterialType(draft.materialType);
    setQuoteProductName(draft.productName);
    setQuoteProductSource(draft.productSource);
    setQuotePaddingMode(draft.paddingMode);
    setQuotePaddingDetails(draft.paddingDetails);
    setQuoteScope(draft.scope);
    setQuoteQuantity(draft.quantity);
    setQuoteMinimumSell(draft.minimumSell);
    setQuoteSellPrice(draft.sellPrice);
    setQuoteCommission(draft.commission);
    setQuoteNeedsReview(draft.needsReview);
    setQuoteNotes(draft.notes);
    setEditingQuoteLineId(draft.editingQuoteLineId);
  }

  function startEditingQuoteLine(line: SalesQuoteLine, options: QuoteLineEditOptions = {}) {
    if (!options.force && editingQuoteLineId === line.id) {
      openQuoteWorkspace("sales-quote-draft", "center");
      if (options.focusAmount) focusQuoteAmountInput(options.focusAmount, 300);
      if (options.openEditorModal) {
        setQuoteLineReviewState(null);
        setQuoteAmountModalField(null);
        setQuoteTotalModalOpen(false);
        setQuoteNotesModalOpen(false);
        setQuoteApprovalModalOpen(false);
        setQuoteLineEditorOpen(getQuoteLineKind(line));
      }
      return true;
    }

    if (!options.force && quoteDraftHasUnsavedChanges) {
      const nextLabel = getQuoteLineLabel(line);
      const currentLabel = editingQuoteLine ? getQuoteLineLabel(editingQuoteLine) : "the current quote draft";

      setQuoteDraftDiscardIntent({
        title: "Switch Quote Line?",
        body: (
          <>
            You have unsaved changes in{" "}
            <span className="font-semibold text-[var(--ink-strong)]">{currentLabel}</span>. Discard them and edit{" "}
            <span className="font-semibold text-[var(--ink-strong)]">{nextLabel}</span> instead?
          </>
        ),
        confirmLabel: "Discard and Edit",
        onConfirm: () => {
          setQuoteDraftDiscardIntent(null);
          startEditingQuoteLine(line, { ...options, force: true });
        },
      });
      return false;
    }

    const draft = buildQuoteLineEditDraft({
      line,
      workGroupOptions: quoteMaterialWorkGroupOptions,
    });
    setEditingQuoteLineId(line.id);
    setQuoteLineKind(draft.kind);
    setQuoteCatalogKey(draft.catalogKey);
    setQuoteLineHasAmount(draft.hasAmount);
    setQuoteMaterialWorkGroupKey(draft.workGroupKey);
    setQuoteMaterialType(draft.materialType);
    setQuoteProductName(draft.productName);
    setQuoteProductSource(draft.productSource);
    setQuotePaddingMode(draft.paddingMode);
    setQuotePaddingDetails(draft.paddingDetails);
    setQuoteScope(draft.scope);
    setQuoteQuantity(draft.quantity);
    setQuoteUnit(draft.unit);
    setQuoteMinimumSell(draft.minimumSell);
    setQuoteSellPrice(draft.sellPrice);
    setQuoteCommission(draft.commission);
    setQuoteNeedsReview(draft.needsReview);
    setQuoteNotes(draft.notes);
    setMessage("");
    openQuoteWorkspace("sales-quote-draft", "center");
    if (options.focusAmount) focusQuoteAmountInput(options.focusAmount, 350);
    if (options.openEditorModal) {
      setQuoteLineReviewState(null);
      setQuoteAmountModalField(null);
      setQuoteTotalModalOpen(false);
      setQuoteNotesModalOpen(false);
      setQuoteApprovalModalOpen(false);
      setQuoteLineEditorOpen(draft.kind);
    }
    return true;
  }

  function clearQuoteAmounts() {
    const draft = buildQuoteAmountsClearDraft();

    setQuoteMinimumSell(draft.minimumSell);
    setQuoteSellPrice(draft.sellPrice);
    setQuoteCommission(draft.commission);
    setQuoteNeedsReview(draft.needsReview);
    setMessage(draft.message);
  }

  function resetPriceRuleDraft() {
    const draft = buildPriceRuleResetDraft();

    setRuleMaterialType(draft.materialType);
    setRuleProductName(draft.productName);
    setRuleUnit(draft.unit);
    setRuleMinimumRate(draft.minimumRate);
    setRuleSuggestedRate(draft.suggestedRate);
    setRuleCommissionRate(draft.commissionRate);
    setRuleNotes(draft.notes);
    setEditingPriceRuleId(draft.editingPriceRuleId);
  }

  function copyRuleMinimumToSuggested() {
    const copyModel = buildPriceRuleMinimumCopyModel(ruleMinimumRate);

    if (copyModel.error !== null) {
      setPriceBookMessage(copyModel.error);
      return;
    }

    setRuleSuggestedRate(copyModel.suggestedRate);
    setPriceBookMessage(copyModel.message);
  }

  function clearPriceRuleAmounts() {
    const draft = buildPriceRuleAmountsClearDraft();

    setRuleMinimumRate(draft.minimumRate);
    setRuleSuggestedRate(draft.suggestedRate);
    setRuleCommissionRate(draft.commissionRate);
    setPriceBookMessage(draft.message);
  }

  function startEditingPriceRule(rule: SalesPriceRule, scrollDelay = 0) {
    const draft = buildPriceRuleEditDraft(rule);

    setEditingPriceRuleId(rule.id);
    setRuleMaterialType(draft.materialType);
    setRuleProductName(draft.productName);
    setRuleUnit(draft.unit);
    setRuleMinimumRate(draft.minimumRate);
    setRuleSuggestedRate(draft.suggestedRate);
    setRuleCommissionRate(draft.commissionRate);
    setRuleNotes(draft.notes);
    setPriceBookMessage("");
    scrollToSalesSection("sales-price-rule-form", "center", scrollDelay);
  }

  function editReviewedPriceRule(rule: SalesPriceRule) {
    setPriceRuleReviewId(null);
    startEditingPriceRule(rule, 150);
  }

  function resetAppointmentDraft() {
    const draft = buildAppointmentResetDraft();

    applyAppointmentDraft(draft);
  }

  function startEditingAppointment(appointment: SalesAppointment) {
    const draft = buildAppointmentEditDraft(appointment);

    setEditingAppointmentId(appointment.id);
    applyAppointmentDraft(draft);
    setMessage("");
    scrollToSalesSection("sales-appointment-form", "center");
  }

  async function syncLeadQuoteTotals(nextLines: SalesQuoteLine[]) {
    if (!selectedLead) return true;

    const patch = buildLeadQuoteTotalsPatch({
      nextLines,
      selectedLead,
      selectedQuoteTotals,
    });

    try {
      const { error } = await withPortalDataTimeout(
        supabase.from("sales_leads").update(patch).eq("id", selectedLead.id),
        "Lead quote totals"
      );

      if (error) {
        setMessage(error.message);
        return false;
      }

      await ensureLeadQuoteIdentity(selectedLead);
    } catch (error) {
      setMessage(getPortalAsyncErrorMessage(error, "Lead quote totals could not be updated."));
      return false;
    }

    return true;
  }

  function openQuoteTotalEditor() {
    const draft = buildSalesQuoteTotalEditorDraft({ selectedLead, selectedQuoteTotals });

    setQuoteTotalSell(draft.sell);
    setQuoteTotalCommission(draft.commission);
    setQuoteTaxMode(draft.taxMode);
    setQuoteTaxRate(draft.taxRate);
    setQuoteTaxAmount(draft.taxAmount);
    setQuoteTaxLabel(draft.taxLabel);
    setQuoteAmountModalField(null);
    setQuoteLineEditorOpen(null);
    setQuoteNotesModalOpen(false);
    setQuoteApprovalModalOpen(false);
    setQuoteTotalModalOpen(true);
  }

  function openQuoteNotesEditor() {
    if (!selectedLead) return;
    const draft = buildSalesQuoteNotesEditorDraft({ selectedLead });

    setQuoteLeadNotesDraft(draft.notes);
    setQuoteAmountModalField(null);
    setQuoteLineEditorOpen(null);
    setQuoteTotalModalOpen(false);
    setQuoteApprovalModalOpen(false);
    setQuoteNotesModalOpen(true);
  }

  function openQuoteApprovalModal() {
    if (!selectedLead) return;
    const draft = buildSalesQuoteApprovalEditorDraft({ selectedLead, selectedQuoteApproval });

    setQuoteApprovalName(draft.approvalName);
    setQuoteApprovalMethod(draft.approvalMethod);
    setQuoteApprovalNotes(draft.approvalNotes);
    setQuoteAmountModalField(null);
    setQuoteLineEditorOpen(null);
    setQuoteTotalModalOpen(false);
    setQuoteNotesModalOpen(false);
    setQuoteApprovalModalOpen(true);
  }

  async function handleSaveQuoteApproval(e: FormEvent) {
    e.preventDefault();

    if (!selectedLead) return;

    const approvalValidationModel = buildSalesQuoteApprovalValidationModel({
      approvedByInput: quoteApprovalName,
      approvalMethodInput: quoteApprovalMethod,
      quoteReviewLineCount: selectedQuoteReviewLines.length,
      quoteSellTotal: selectedQuoteDisplayTotals.sell,
    });
    if (approvalValidationModel.error) {
      setMessage(approvalValidationModel.error);
      return;
    }
    const { approvalMethod, approvedBy } = approvalValidationModel;
    if (approvalMethod === null || !approvedBy) {
      setMessage("Quote approval could not be saved.");
      return;
    }

    const approvedAt = new Date().toISOString();
    setSavingQuote(true);
    setMessage("");

    try {
      const quoteLead = (await ensureLeadQuoteIdentity(selectedLead)) ?? selectedLead;
      const approvedQuoteNumber = getLeadQuoteNumber(quoteLead, leads);
      const shouldAdvance = shouldAutoAdvanceLeadToSoldReview(selectedLead.status);
      const approvalSaveModel = buildSalesQuoteApprovalSaveModel({
        approvalMethod,
        approvalNotes: quoteApprovalNotes,
        approvedAt,
        approvedBy,
        approvedQuoteNumber,
        lead: selectedLead,
        quoteDateLabel: selectedQuoteDateLabel,
        quoteExpirationLabel: selectedQuoteExpirationLabel,
        quoteTotals: selectedQuoteDisplayTotals,
        shouldAdvanceToSoldReview: shouldAdvance,
      });

      const saved = await recordLeadActivity({
        leadId: selectedLead.id,
        ...approvalSaveModel.activity,
      });

      if (!saved) return;

      const { error: leadApprovalError } = await withPortalDataTimeout(
        supabase.from("sales_leads").update(approvalSaveModel.leadPatch).eq("id", selectedLead.id),
        "Lead approval stage"
      );

      if (leadApprovalError) {
        setMessage(leadApprovalError.message);
        return;
      }

      await loadSales();
      setQuoteApprovalModalOpen(false);
      setMessage(approvalSaveModel.successMessage);
    } catch (error) {
      setMessage(getPortalAsyncErrorMessage(error, "Quote approval could not be saved."));
    } finally {
      setSavingQuote(false);
    }
  }

  async function handleSaveQuoteTotals(e: FormEvent) {
    e.preventDefault();

    if (!selectedLead) return;

    const totalsSaveModel = buildSalesQuoteTotalsSaveModel({
      quoteTaxAmount,
      quoteTaxLabel,
      quoteTaxMode,
      quoteTaxRate,
      quoteTotalCommission,
      quoteTotalSell,
      selectedLead,
      selectedQuoteLineCount: selectedQuoteLines.length,
      selectedQuoteReviewLineCount: selectedQuoteReviewLines.length,
    });
    if (totalsSaveModel.error || !totalsSaveModel.patch || !totalsSaveModel.activity) {
      setMessage(totalsSaveModel.error || "Quote total could not be saved.");
      return;
    }

    setSavingQuote(true);
    setMessage("");

    try {
      const { error } = await withPortalDataTimeout(
        supabase
          .from("sales_leads")
          .update(totalsSaveModel.patch)
          .eq("id", selectedLead.id),
        "Quote total save"
      );

      if (error) {
        setMessage(error.message);
        return;
      }

      await ensureLeadQuoteIdentity(selectedLead);

      await recordLeadActivity({
        leadId: selectedLead.id,
        ...totalsSaveModel.activity,
      });

      await loadSales();
      setQuoteTotalModalOpen(false);
      setMessage(totalsSaveModel.successMessage);
    } catch (error) {
      setMessage(getPortalAsyncErrorMessage(error, "Quote total could not be saved."));
    } finally {
      setSavingQuote(false);
    }
  }

  async function handleSaveQuoteNotes(e: FormEvent) {
    e.preventDefault();

    if (!selectedLead) return;

    const notesSaveModel = buildSalesQuoteNotesSaveModel({ quoteLeadNotesDraft });

    setSavingQuote(true);
    setMessage("");

    try {
      const { error } = await withPortalDataTimeout(
        supabase.from("sales_leads").update(notesSaveModel.patch).eq("id", selectedLead.id),
        "Quote notes save"
      );

      if (error) {
        setMessage(error.message);
        setLeadIntakeMessage(error.message);
        return;
      }

      await recordLeadActivity({
        leadId: selectedLead.id,
        ...notesSaveModel.activity,
      });

      await loadSales();
      setQuoteNotesModalOpen(false);
      setMessage(notesSaveModel.successMessage);
    } catch (error) {
      setMessage(getPortalAsyncErrorMessage(error, "Quote notes could not be saved."));
    } finally {
      setSavingQuote(false);
    }
  }

  async function recordLeadActivity({
    leadId,
    type,
    summary,
    notes,
    activityDate,
    quiet = true,
  }: {
    leadId: string;
    type: SalesActivityType;
    summary: string | null;
    notes?: string | null;
    activityDate?: string;
    quiet?: boolean;
  }) {
    try {
      const { error } = await withPortalDataTimeout(
        supabase.from("sales_lead_activity").insert(
          buildSalesLeadActivityInsertRow({
            activityDate,
            createdByEmail: identity.userEmail,
            leadId,
            notes,
            summary,
            type,
          })
        ),
        "Sales activity"
      );

      if (error) {
        if (!quiet) {
          setMessage(
            isMissingOptionalRelation(error)
              ? "Sales activity is not ready yet. Ask an owner or admin to finish sales setup."
              : error.message
          );
        }
        return false;
      }
    } catch (error) {
      if (!quiet) {
        setMessage(getPortalAsyncErrorMessage(error, "Sales activity could not be saved."));
      } else {
        console.error("Sales activity save failure:", error);
      }
      return false;
    }

    return true;
  }

  function applyLeadNotesToFields(nextNotes: string) {
    const { draft } = buildLeadNotesPrefillModel({
      currentAddress: address,
      currentCity: city,
      currentEmail: email,
      currentLeadName: leadName,
      currentMaterialType: materialType,
      currentPhone: phone,
      currentState: state,
      notes: nextNotes,
    });

    if (draft.leadName !== undefined) {
      setLeadName((current) => cleanDisplayValue(current) || draft.leadName || current);
    }
    if (draft.phone !== undefined) {
      setPhone((current) => cleanDisplayValue(current) || draft.phone || current);
    }
    if (draft.email !== undefined) {
      setEmail((current) => cleanDisplayValue(current) || draft.email || current);
    }
    if (draft.address !== undefined) {
      setAddress((current) => cleanDisplayValue(current) || draft.address || current);
    }
    if (draft.city !== undefined) {
      setCity((current) => cleanDisplayValue(current) || draft.city || current);
    }
    if (draft.state !== undefined) {
      setState((current) => cleanDisplayValue(current) || draft.state || current);
    }
    if (draft.materialType !== undefined) {
      setMaterialType((current) => cleanDisplayValue(current) || draft.materialType || current);
    }
    if (draft.appointmentType !== undefined) setAppointmentType(draft.appointmentType);
    if (draft.appointmentStartsAt !== undefined) setAppointmentStartsAt(draft.appointmentStartsAt);
  }

  function handleLeadNotesChange(nextNotes: string) {
    setLeadNotes(nextNotes);
    applyLeadNotesToFields(nextNotes);
  }

  async function handleSaveLeadDetails(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (!selectedLead) return;

    if (!canViewSales) {
      setMessage("Your account does not have sales access.");
      setLeadIntakeMessage("Your account does not have sales access.");
      return;
    }

    const formData = new FormData(e.currentTarget);
    const detailsSaveModel = buildSalesLeadDetailsSaveModel({
      addressLine1: String(formData.get("address_line1") || ""),
      city: String(formData.get("city") || ""),
      desiredMaterialType: String(formData.get("desired_material_type") || ""),
      email: String(formData.get("email") || ""),
      notes: String(formData.get("notes") || ""),
      phone: String(formData.get("phone") || ""),
      state: String(formData.get("state") || ""),
    });

    if (detailsSaveModel.errorMessage || !detailsSaveModel.patch || !detailsSaveModel.activity) {
      setMessage(detailsSaveModel.errorMessage || "Lead details could not be saved.");
      if (detailsSaveModel.focusField === "phone") {
        leadPhoneInputRef.current?.focus();
      }
      if (detailsSaveModel.focusField === "email") {
        leadEmailInputRef.current?.focus();
      }
      return;
    }

    setSavingLeadDetails(true);
    setMessage("");

    try {
      const { error } = await withPortalDataTimeout(
        supabase.from("sales_leads").update(detailsSaveModel.patch).eq("id", selectedLead.id),
        "Lead detail save"
      );

      if (error) {
        setMessage(error.message);
        return;
      }

      await recordLeadActivity({
        leadId: selectedLead.id,
        ...detailsSaveModel.activity,
      });

      await loadSales();
      setMessage(detailsSaveModel.successMessage);
    } catch (error) {
      setMessage(getPortalAsyncErrorMessage(error, "Lead details could not be saved."));
    } finally {
      setSavingLeadDetails(false);
    }
  }

  async function handleUploadMeasureFloorPlan(appointment: SalesAppointment, file: File | null | undefined) {
    if (!selectedLead || !file) return;

    if (!canViewSales) {
      setMessage("Your account does not have sales access.");
      return;
    }

    setUploadingFloorPlanFor(appointment.id);
    setMessage("");

    try {
      const uploadModel = buildMeasureFloorPlanUploadModel({
        appointment,
        file,
        leadId: selectedLead.id,
      });

      const { error: uploadError } = await withPortalDataTimeout(
        supabase.storage.from("job-documents").upload(uploadModel.filePath, file, { upsert: false }),
        "Measure floor plan upload"
      );

      if (uploadError) {
        setMessage(uploadError.message);
        return;
      }

      const { error: insertError } = await withPortalDataTimeout(
        supabase.from("sales_lead_documents").insert(uploadModel.insertRow),
        "Measure floor plan record"
      );

      if (insertError) {
        await withPortalDataTimeout(
          supabase.storage.from("job-documents").remove([uploadModel.filePath]),
          "Measure floor plan cleanup"
        ).catch((cleanupError) => {
          console.error("Measure floor plan cleanup failed:", cleanupError);
        });
        setMessage(insertError.message);
        return;
      }

      await recordLeadActivity({
        leadId: selectedLead.id,
        ...uploadModel.activity,
      });

      await loadSales();
      setMessage(uploadModel.successMessage);
    } catch (error) {
      setMessage(getPortalAsyncErrorMessage(error, "Floor plan could not be uploaded."));
    } finally {
      setUploadingFloorPlanFor(null);
    }
  }

  async function handleUploadLeadDocument(
    file: File | null | undefined,
    options: LeadDocumentUploadOptions = {}
  ) {
    if (!selectedLead || !file) return;

    if (!canViewSales) {
      setMessage("Your account does not have sales access.");
      return;
    }

    setUploadingLeadDocument(true);
    setMessage("");

    try {
      const documentType = options.documentType ?? leadDocumentType;
      const includeInPacket = options.includeInPacket ?? leadDocumentIncludeInPacket;
      const uploadModel = buildSalesLeadDocumentUploadModel({
        documentType,
        file,
        includeInPacket,
        leadId: selectedLead.id,
      });

      const { error: uploadError } = await withPortalDataTimeout(
        supabase.storage.from("job-documents").upload(uploadModel.filePath, file, { upsert: false }),
        "Lead document upload"
      );

      if (uploadError) {
        setMessage(uploadError.message);
        return;
      }

      const { error: insertError } = await withPortalDataTimeout(
        supabase.from("sales_lead_documents").insert(uploadModel.insertRow),
        "Lead document record"
      );

      if (insertError) {
        await withPortalDataTimeout(
          supabase.storage.from("job-documents").remove([uploadModel.filePath]),
          "Lead document cleanup"
        ).catch((cleanupError) => {
          console.error("Lead document cleanup failed:", cleanupError);
        });
        setMessage(insertError.message);
        return;
      }

      await recordLeadActivity({
        leadId: selectedLead.id,
        ...uploadModel.activity,
      });

      await loadSales();
      setMessage(uploadModel.successMessage);
    } catch (error) {
      setMessage(getPortalAsyncErrorMessage(error, "Lead document could not be uploaded."));
    } finally {
      setUploadingLeadDocument(false);
    }
  }

  async function handleToggleLeadDocumentPacket(document: SalesLeadDocument, includeInPacket: boolean) {
    if (!selectedLead) return;

    if (!canViewSales) {
      setMessage("Your account does not have sales access.");
      return;
    }

    setSavingLeadDocumentId(document.id);
    setMessage("");

    try {
      const toggleModel = buildSalesLeadDocumentPacketToggleModel({ document, includeInPacket });
      const { error } = await withPortalDataTimeout(
        supabase
          .from("sales_lead_documents")
          .update(toggleModel.patch)
          .eq("id", document.id)
          .eq("lead_id", selectedLead.id),
        "Lead document packet update"
      );

      if (error) {
        setMessage(error.message);
        return;
      }

      await recordLeadActivity({
        leadId: selectedLead.id,
        ...toggleModel.activity,
      });

      await loadSales();
      setMessage(toggleModel.successMessage);
    } catch (error) {
      setMessage(getPortalAsyncErrorMessage(error, "Lead document packet status could not be updated."));
    } finally {
      setSavingLeadDocumentId(null);
    }
  }

  async function openLeadDocument(document: SalesLeadDocument) {
    try {
      setMessage("");
      const response = await fetchWithAccessToken(
        `/api/documents/sales-lead/${document.id}`,
        undefined,
        "Lead document"
      );

      if (!response.ok) {
        const payload = (await withPortalDataTimeout(
          response.json().catch(() => ({})),
          "Lead document response"
        )) as { error?: string };
        setMessage(payload.error || "Lead document could not be opened.");
        return;
      }

      const blob = await withPortalDataTimeout(response.blob(), "Lead document download");
      const url = URL.createObjectURL(blob);
      window.open(url, "_blank", "noopener,noreferrer");
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (error) {
      setMessage(getPortalAsyncErrorMessage(error, "Lead document could not be opened."));
    }
  }

  function applyExistingCustomerToIntake(customer: CustomerDuplicateCandidate) {
    setSelectedExistingCustomerId(customer.id);
    setLeadName(cleanDisplayValue(customer.name));
    setPhone(cleanDisplayValue(customer.phone) || phone);
    setEmail(cleanDisplayValue(customer.email) || email);
    setAddress(cleanDisplayValue(customer.address) || address);
    setCity(cleanDisplayValue(customer.city) || city);
    setState(cleanDisplayValue(customer.state) || state);
  }

  async function handleCreateLead(e: FormEvent) {
    e.preventDefault();

    if (!canViewSales) {
      setMessage("Your account does not have sales access.");
      return;
    }

    const createModel = buildSalesLeadIntakeCreateModel({
      address,
      appointmentStartsAt,
      city,
      email,
      fallbackDisplayName: identity.displayName,
      fallbackEmail: identity.userEmail,
      fallbackUserId: identity.userId,
      leadIntakeMode,
      leadName,
      leadNotes,
      materialType,
      phone,
      selectedExistingCustomer,
      selectedSalesperson,
      state,
    });

    if (createModel.errorMessage || !createModel.payload) {
      const errorMessage = createModel.errorMessage || "Lead could not be saved.";
      setMessage(errorMessage);
      setLeadIntakeMessage(errorMessage);
      return;
    }

    setSavingLead(true);
    setMessage("");
    setLeadIntakeMessage("");

    try {
      const { data, error } = await withPortalDataTimeout(
        supabase
          .from("sales_leads")
          .insert(createModel.payload)
          .select("*")
          .single(),
        "Lead create"
      );

      if (error) {
        setMessage(error.message);
        return;
      }

      const createdLead = data as SalesLead;
      let appointmentSaveError: string | null = null;

      if (createModel.hasAppointment) {
        try {
          const { error: appointmentError } = await withPortalDataTimeout(
            supabase.from("sales_appointments").insert(
              buildInitialLeadAppointmentPayload({
                appointmentStartsAt: createModel.parsedInitialAppointmentDate,
                appointmentType,
                leadId: createdLead.id,
                leadNotes,
                salespersonEmail: createModel.salespersonEmail,
                salespersonName: createModel.salespersonName,
                salespersonUserId: createModel.salespersonUserId,
              })
            ),
            "Initial appointment save"
          );

          if (appointmentError) {
            appointmentSaveError = appointmentError.message;
          }
        } catch (error) {
          appointmentSaveError = getPortalAsyncErrorMessage(error, "Appointment could not be scheduled.");
        }
      }

      const appointmentSaved = createModel.hasAppointment && !appointmentSaveError;
      await recordLeadActivity({
        leadId: createdLead.id,
        ...buildSalesLeadCreateActivityModel({
          appointmentDate: createModel.parsedInitialAppointmentDate,
          appointmentSaved,
          appointmentType,
          existingCustomerId: createModel.existingCustomerId,
          leadNotes,
        }),
      });

      setLeadName("");
      setPhone("");
      setEmail("");
      setAddress("");
      setCity("");
      setState("");
      setSelectedExistingCustomerId("");
      setMaterialType("");
      setLeadNotes("");
      setAppointmentStartsAt(getTodayAppointmentDefault());
      setLeadModalOpen(false);
      setLeadIntakeMessage("");
      if (createModel.startQuoteAfterSave) {
        setSelectedLeadId(createdLead.id);
        setLeadWorkspace(null);
        setQuoteWorkspaceTab("scope");
        setQuoteLinePickerOpen(true);
        setQuoteLineFilter("all");
        updateSalesWorkspaceUrl("quote", createdLead.id);
      } else {
        selectLeadForWork(createdLead.id);
      }
      await loadSales();
      if (createModel.startQuoteAfterSave) {
        scrollToSalesSection("sales-quote-draft", "center", 150);
      }
      setMessage(
        getLeadCreateSuccessMessage({
          appointmentSaveError,
          existingCustomerId: createModel.existingCustomerId,
          startQuoteAfterSave: createModel.startQuoteAfterSave,
        })
      );
    } catch (error) {
      const errorMessage = getPortalAsyncErrorMessage(error, "Lead could not be saved.");
      setMessage(errorMessage);
      setLeadIntakeMessage(errorMessage);
    } finally {
      setSavingLead(false);
    }
  }

  async function updateLeadStatus(status: SalesLeadStatus) {
    if (!selectedLead) return;

    if (status === "Approved" && !canManageSales) {
      setMessage("Office staff must approve sold work.");
      return;
    }

    const statusUpdateModel = buildSalesLeadStatusUpdateModel({
      customerApprovalReady: selectedLeadCustomerApprovalReady,
      lead: selectedLead,
      materialOnlyQuoteWorkGroupCount: selectedMaterialOnlyQuoteWorkGroupCount,
      nowIso: new Date().toISOString(),
      quoteLineCount: selectedQuoteLines.length,
      quoteSellTotal: selectedQuoteDisplayTotals.sell,
      quoteTotals: selectedQuoteDisplayTotals,
      status,
    });
    const { previousStatus } = statusUpdateModel;
    const openAppointmentsToCancel = statusUpdateModel.shouldCancelOpenAppointments
      ? selectedScheduledAppointments.filter((appointment) => appointment.status === "Scheduled")
      : [];

    setSavingStatus(true);
    setMessage("");

    try {
      const { error } = await withPortalDataTimeout(
        supabase.from("sales_leads").update(statusUpdateModel.patch).eq("id", selectedLead.id),
        "Lead stage update"
      );

      if (error) {
        setMessage(error.message);
        return;
      }

      let canceledAppointmentCount = 0;
      if (status === "Lost" && openAppointmentsToCancel.length > 0) {
        const { error: appointmentCancelError } = await withPortalDataTimeout(
          supabase
            .from("sales_appointments")
            .update({ status: "Canceled" })
            .eq("lead_id", selectedLead.id)
            .eq("status", "Scheduled"),
          "Lost quote appointment cleanup"
        );

        if (appointmentCancelError) {
          await loadSales();
          setLeadStatusPending(null);
          setMessage(
            `Quote moved to Lost, but open visits/follow-ups could not be canceled: ${appointmentCancelError.message}`
          );
          return;
        }

        canceledAppointmentCount = openAppointmentsToCancel.length;
      }

      let createdJobId = "";
      let createdInvoiceWarning = "";
      if (statusUpdateModel.shouldCreateApprovedJob) {
        try {
          const jobResult = await createJobFromSelectedLeadQuote(selectedLead, selectedLead.customer_id ?? "");
          createdJobId = jobResult.jobId;
          createdInvoiceWarning = "invoiceWarning" in jobResult ? jobResult.invoiceWarning ?? "" : "";
        } catch (error) {
          await loadSales();
          setLeadStatusPending(null);
          setMessage(
            `Lead approved, but the job could not be created: ${getPortalAsyncErrorMessage(
              error,
              "Job creation failed."
            )}`
          );
          return;
        }
      }

      await recordLeadActivity({
        leadId: selectedLead.id,
        ...buildSalesLeadStatusChangeActivity({ canceledAppointmentCount, status }),
      });

      await loadSales();
      setLeadStatusPending(null);
      setRecentLeadStatusChange({
        leadId: selectedLead.id,
        leadName: selectedLead.lead_name,
        previousStatus,
        nextStatus: status,
      });

      if (status === "Lost") {
        setStatusFilter("open");
        setSelectedLeadId(null);
        setLeadWorkspace(null);
        window.history.pushState(null, "", "/sales");
        scrollToSalesSection("sales-pipeline", "start", 50);
        setMessage(
          appendConversionInvoiceWarning(
            getLeadStatusSuccessMessage({
              canceledAppointmentCount,
              createdJobId,
              leadName: selectedLead.lead_name,
              previousStatus,
              status,
            }),
            createdInvoiceWarning
          )
        );
        return;
      }

      if (previousStatus === "Lost") {
        setStatusFilter("open");
        window.history.pushState(
          null,
          "",
          buildSalesPipelineFilterPath({
            clearLeadSelection: false,
            currentSearch: window.location.search,
            filter: "open",
          })
        );
        setMessage(
          appendConversionInvoiceWarning(
            getLeadStatusSuccessMessage({
              canceledAppointmentCount,
              createdJobId,
              leadName: selectedLead.lead_name,
              previousStatus,
              status,
            }),
            createdInvoiceWarning
          )
        );
        return;
      }

      setMessage(
        appendConversionInvoiceWarning(
          getLeadStatusSuccessMessage({
            canceledAppointmentCount,
            createdJobId,
            leadName: selectedLead.lead_name,
            previousStatus,
            status,
          }),
          createdInvoiceWarning
        )
      );
    } catch (error) {
      setMessage(getPortalAsyncErrorMessage(error, "Lead stage could not be updated."));
    } finally {
      setSavingStatus(false);
    }
  }

  async function handleUndoLeadStatusChange() {
    if (!recentLeadStatusChange) return;

    const currentLead =
      leads.find((lead) => lead.id === recentLeadStatusChange.leadId) ??
      (selectedLead?.id === recentLeadStatusChange.leadId ? selectedLead : null);

    const undoStatusModel = buildSalesLeadStatusUndoModel({
      canManageSales,
      currentLead,
      recentChange: recentLeadStatusChange,
    });
    if (undoStatusModel.error !== null) {
      if (undoStatusModel.shouldClearRecentStatusChange) {
        setRecentLeadStatusChange(null);
      }
      setMessage(undoStatusModel.error);
      return;
    }

    setSavingStatus(true);
    setMessage("");

    try {
      const { error } = await withPortalDataTimeout(
        supabase
          .from("sales_leads")
          .update(undoStatusModel.patch)
          .eq("id", recentLeadStatusChange.leadId),
        "Lead stage undo"
      );

      if (error) {
        setMessage(error.message);
        return;
      }

      await recordLeadActivity({
        leadId: recentLeadStatusChange.leadId,
        ...undoStatusModel.activity,
      });

      await loadSales();
      setLeadStatusPending(null);
      setRecentLeadStatusChange(null);
      setMessage(undoStatusModel.successMessage);
    } catch (error) {
      setMessage(getPortalAsyncErrorMessage(error, "Lead stage could not be restored."));
    } finally {
      setSavingStatus(false);
    }
  }

  async function handleAddQuoteCatalogLines(items: PickedLineItem[]) {
    if (!selectedLead) {
      setMessage("Select a lead before adding quote line items.");
      return;
    }

    const quoteCatalogLineModel = buildSalesQuoteCatalogLineInsertModel({
      desiredMaterialType: selectedLead.desired_material_type,
      items,
      leadId: selectedLead.id,
    });
    if (quoteCatalogLineModel.error) {
      setMessage(quoteCatalogLineModel.error);
      return;
    }

    setSavingQuote(true);
    setMessage("");

    try {
      const quoteLineRows = quoteCatalogLineModel.rows;
      const { data, error } = await withPortalDataTimeout(
        supabase.from("sales_quote_lines").insert(quoteLineRows).select("*"),
        "Quote catalog line add"
      );

      if (error) {
        if (!isMissingRelationError(error, "quote_work_group_id")) {
          setMessage(error.message);
          return;
        }

        const fallbackResult = await withPortalDataTimeout(
          supabase
            .from("sales_quote_lines")
            .insert(quoteLineRows.map((row) => omitQuoteWorkGroupId(row)))
            .select("*"),
          "Quote catalog line add"
        );

        if (fallbackResult.error) {
          setMessage(fallbackResult.error.message);
          return;
        }

        const savedLines = (fallbackResult.data as SalesQuoteLine[] | null) ?? [];
        const totalsSaved = await syncLeadQuoteTotals([...selectedQuoteLines, ...savedLines]);
        if (!totalsSaved) return;

        const addedResultModel = buildSalesQuoteLinesAddedResultModel({
          savedLines,
          schemaFallbackUsed: true,
        });

        await recordLeadActivity({
          leadId: selectedLead.id,
          ...addedResultModel.activity,
        });

        resetQuoteDraft();
        setQuoteLinePickerOpen(false);
        setQuoteLineEditorOpen(null);
        await loadSales();
        setMessage(addedResultModel.successMessage);
        return;
      }

      const savedLines = (data as SalesQuoteLine[] | null) ?? [];
      const totalsSaved = await syncLeadQuoteTotals([...selectedQuoteLines, ...savedLines]);
      if (!totalsSaved) return;

      const addedResultModel = buildSalesQuoteLinesAddedResultModel({ savedLines });

      await recordLeadActivity({
        leadId: selectedLead.id,
        ...addedResultModel.activity,
      });

      resetQuoteDraft();
      setQuoteLinePickerOpen(false);
      setQuoteLineEditorOpen(null);
      await loadSales();
      setMessage(addedResultModel.successMessage);
    } catch (error) {
      setMessage(getPortalAsyncErrorMessage(error, "Quote line items could not be added."));
    } finally {
      setSavingQuote(false);
    }
  }

  async function ensureMaterialQuoteWorkGroupId(option: MaterialQuoteWorkGroupOption) {
    if (!selectedLead) return null;
    const identityModel = buildMaterialQuoteWorkGroupIdentityModel({
      option,
      quoteWorkGroups: selectedQuoteWorkGroups,
    });
    const { groupLineIds, needsPersistence, quoteWorkGroupId } = identityModel;
    if (!needsPersistence) return quoteWorkGroupId;

    const { error } = await withPortalDataTimeout(
      supabase
        .from("sales_quote_lines")
        .update({ quote_work_group_id: quoteWorkGroupId })
        .eq("lead_id", selectedLead.id)
        .in("id", groupLineIds),
      "Quote work group id"
    );

    if (error) {
      if (isMissingRelationError(error, "quote_work_group_id")) return null;
      throw error;
    }

    setQuoteLines((current) =>
      mergeQuoteWorkGroupIdIntoLines({ groupLineIds, quoteLines: current, quoteWorkGroupId })
    );

    return quoteWorkGroupId;
  }

  async function handleSaveQuoteLine(e: FormEvent) {
    e.preventDefault();

    if (!selectedLead) {
      setMessage("Select a lead before adding quote details.");
      return;
    }

    const effectiveQuoteMaterialWorkGroupKey =
      quoteLineKind === "material" && quoteMaterialWorkGroupOptions.length === 0 && !quoteMaterialWorkGroupKey
        ? MATERIAL_ONLY_QUOTE_WORK_GROUP_KEY
        : quoteMaterialWorkGroupKey;
    const selectedMaterialWorkGroup = quoteMaterialWorkGroupOptions.find(
      (option) => option.key === effectiveQuoteMaterialWorkGroupKey
    );

    const materialSaveBlocker = getSalesQuoteLineMaterialSaveBlocker({
      quoteLineKind,
      quoteMaterialType,
      quoteMaterialWorkGroupKey: effectiveQuoteMaterialWorkGroupKey,
      selectedMaterialWorkGroup,
      workGroupOptionCount: quoteMaterialWorkGroupOptions.length,
    });
    if (materialSaveBlocker) {
      setMessage(materialSaveBlocker);
      return;
    }

    const quoteLineIdToUpdate = editingQuoteLineId;
    const isEditingQuoteLine = Boolean(quoteLineIdToUpdate);
    const previousQuoteLine = isEditingQuoteLine
      ? selectedQuoteLines.find((line) => line.id === quoteLineIdToUpdate) ?? null
      : null;

    setSavingQuote(true);
    setMessage("");

    try {
      const ensuredMaterialWorkGroupId =
        quoteLineKind === "material" && selectedMaterialWorkGroup
          ? await ensureMaterialQuoteWorkGroupId(selectedMaterialWorkGroup)
          : null;
      const quoteWorkGroupId = resolveSalesQuoteLineWorkGroupId({
        editingQuoteLineWorkGroupId: editingQuoteLine?.quote_work_group_id,
        ensuredMaterialWorkGroupId,
        quoteLineKind,
        quoteMaterialWorkGroupKey: effectiveQuoteMaterialWorkGroupKey,
        selectedMaterialWorkGroup,
      });
      const quoteLineSaveModel = buildSalesQuoteLineSaveModel({
        catalogItem: quoteLineKind === "labor" ? selectedQuoteCatalogItem : null,
        leadId: selectedLead.id,
        quoteWorkGroupId,
        quoteCommission,
        quoteLineHasAmount,
        quoteLineKind,
        quoteMaterialType,
        quoteMaterialWorkGroupKey: effectiveQuoteMaterialWorkGroupKey,
        quoteNeedsReview,
        quoteNotes,
        quotePaddingDetails,
        quotePaddingMode,
        quoteProductName,
        quoteProductSource,
        quoteQuantity,
        quoteScope,
        quoteSellPrice,
        quoteUnit,
        selectedLeadCommissionRate,
      });
      const { cleanScope, payload, quoteLineNotes, savedMaterialType, savedProductName } = quoteLineSaveModel;
      let result = await withPortalDataTimeout(
        quoteLineIdToUpdate
          ? supabase
              .from("sales_quote_lines")
              .update(payload)
              .eq("id", quoteLineIdToUpdate)
              .eq("lead_id", selectedLead.id)
              .select("*")
              .single()
          : supabase.from("sales_quote_lines").insert(payload).select("*").single(),
        isEditingQuoteLine ? "Quote line update" : "Quote line save"
      );

      if (result.error && isMissingRelationError(result.error, "quote_work_group_id")) {
        const fallbackPayload = omitQuoteWorkGroupId(payload);
        result = await withPortalDataTimeout(
          quoteLineIdToUpdate
            ? supabase
                .from("sales_quote_lines")
                .update(fallbackPayload)
                .eq("id", quoteLineIdToUpdate)
                .eq("lead_id", selectedLead.id)
                .select("*")
                .single()
            : supabase.from("sales_quote_lines").insert(fallbackPayload).select("*").single(),
          isEditingQuoteLine ? "Quote line update" : "Quote line save"
        );
      }

      const { data, error } = result;

      if (error) {
        setMessage(error.message);
        return;
      }

      const savedQuoteLine = data as SalesQuoteLine;
      const saveResultModel = buildSalesQuoteLineSaveResultModel({
        cleanScope,
        isEditingQuoteLine,
        previousQuoteLine,
        quoteLineNotes,
        savedMaterialType,
        savedProductName,
        savedQuoteLine,
        selectedQuoteLines,
      });

      setQuoteLines((current) => mergeSavedSalesQuoteLine({ quoteLines: current, savedQuoteLine }));

      const totalsSaved = await syncLeadQuoteTotals(saveResultModel.nextQuoteLines);
      if (!totalsSaved) return;

      await recordLeadActivity({
        leadId: selectedLead.id,
        ...saveResultModel.activity,
      });

      resetQuoteDraft();
      setQuoteLineEditorOpen(null);
      setQuoteAmountModalField(null);
      setRecentlyUpdatedQuoteLine(saveResultModel.recentlyUpdatedQuoteLine);
      await loadSales();
      setMessage(isEditingQuoteLine ? "Quote line updated." : "Quote line saved.");
    } catch (error) {
      setMessage(getPortalAsyncErrorMessage(error, "Quote line could not be saved."));
    } finally {
      setSavingQuote(false);
    }
  }

  async function handleDeleteQuoteLine() {
    if (!selectedLead || !quoteLinePendingDelete) return;

    setSavingQuote(true);
    setMessage("");

    try {
      const { error } = await withPortalDataTimeout(
        supabase
          .from("sales_quote_lines")
          .delete()
          .eq("id", quoteLinePendingDelete.id)
          .eq("lead_id", selectedLead.id),
        "Quote line removal"
      );

      if (error) {
        setMessage(error.message);
        return;
      }

      const deleteResultModel = buildSalesQuoteLineDeleteResultModel({
        deletedQuoteLine: quoteLinePendingDelete,
        editingQuoteLineId,
        recentlyUpdatedQuoteLine,
        selectedQuoteLines,
      });
      const totalsSaved = await syncLeadQuoteTotals(deleteResultModel.nextQuoteLines);
      if (!totalsSaved) return;

      await recordLeadActivity({
        leadId: selectedLead.id,
        ...deleteResultModel.activity,
      });

      if (deleteResultModel.shouldResetQuoteDraft) {
        resetQuoteDraft();
      }

      setRecentlyRemovedQuoteLine(deleteResultModel.recentlyRemovedQuoteLine);
      setRecentlyUpdatedQuoteLine(deleteResultModel.recentlyUpdatedQuoteLine);
      setQuoteLinePendingDelete(null);
      await loadSales();
      setMessage("Quote line deleted.");
    } catch (error) {
      setMessage(getPortalAsyncErrorMessage(error, "Quote line could not be removed."));
    } finally {
      setSavingQuote(false);
    }
  }

  async function handleRestoreQuoteLine() {
    if (!selectedLead || !recentlyRemovedQuoteLine || recentlyRemovedQuoteLine.lead_id !== selectedLead.id) return;

    setSavingQuote(true);
    setMessage("");

    try {
      const restorePayload = buildSalesQuoteLineRestorePayload({ leadId: selectedLead.id, line: recentlyRemovedQuoteLine });
      let restoreResult = await withPortalDataTimeout(
        supabase.from("sales_quote_lines").insert(restorePayload).select("*").single(),
        "Quote line restore"
      );

      if (restoreResult.error && isMissingRelationError(restoreResult.error, "quote_work_group_id")) {
        restoreResult = await withPortalDataTimeout(
          supabase.from("sales_quote_lines").insert(omitQuoteWorkGroupId(restorePayload)).select("*").single(),
          "Quote line restore"
        );
      }

      const { data, error } = restoreResult;

      if (error) {
        setMessage(error.message);
        return;
      }

      const restoredQuoteLine = data as SalesQuoteLine;
      const restoreResultModel = buildSalesQuoteLineRestoreResultModel({
        restoredQuoteLine,
        selectedQuoteLines,
      });
      const totalsSaved = await syncLeadQuoteTotals(restoreResultModel.nextQuoteLines);
      if (!totalsSaved) return;

      await recordLeadActivity({
        leadId: selectedLead.id,
        ...restoreResultModel.activity,
      });

      setRecentlyRemovedQuoteLine(null);
      await loadSales();
      setMessage("Quote line restored.");
    } catch (error) {
      setMessage(getPortalAsyncErrorMessage(error, "Quote line could not be restored."));
    } finally {
      setSavingQuote(false);
    }
  }

  async function handleRestoreQuoteLineUpdate() {
    if (!selectedLead || !recentlyUpdatedQuoteLine || recentlyUpdatedQuoteLine.lead_id !== selectedLead.id) return;

    setSavingQuote(true);
    setMessage("");

    try {
      const restorePayload = buildSalesQuoteLineRestoreUpdatePayload(recentlyUpdatedQuoteLine);
      let restoreResult = await withPortalDataTimeout(
        supabase
          .from("sales_quote_lines")
          .update(restorePayload)
          .eq("id", recentlyUpdatedQuoteLine.id)
          .eq("lead_id", selectedLead.id)
          .select("*")
          .single(),
        "Quote line undo"
      );

      if (restoreResult.error && isMissingRelationError(restoreResult.error, "quote_work_group_id")) {
        restoreResult = await withPortalDataTimeout(
          supabase
            .from("sales_quote_lines")
            .update(omitQuoteWorkGroupId(restorePayload))
            .eq("id", recentlyUpdatedQuoteLine.id)
            .eq("lead_id", selectedLead.id)
            .select("*")
            .single(),
          "Quote line undo"
        );
      }

      const { data, error } = restoreResult;

      if (error) {
        setMessage(error.message);
        return;
      }

      const restoredQuoteLine = data as SalesQuoteLine;
      const restoreResultModel = buildSalesQuoteLineUpdateRestoreResultModel({
        editingQuoteLineId,
        restoredQuoteLine,
        selectedQuoteLines,
      });
      const totalsSaved = await syncLeadQuoteTotals(restoreResultModel.nextQuoteLines);
      if (!totalsSaved) return;

      await recordLeadActivity({
        leadId: selectedLead.id,
        ...restoreResultModel.activity,
      });

      setRecentlyUpdatedQuoteLine(null);
      if (restoreResultModel.shouldRestartEditing) {
        startEditingQuoteLine(restoredQuoteLine, { force: true });
      }
      await loadSales();
      setMessage("Quote line restored to previous values.");
    } catch (error) {
      setMessage(getPortalAsyncErrorMessage(error, "Quote line update could not be undone."));
    } finally {
      setSavingQuote(false);
    }
  }

  async function handleResolveQuoteLineReview(line: SalesQuoteLine) {
    if (!selectedLead) return;

    setSavingQuote(true);
    setMessage("");

    try {
      const { error } = await withPortalDataTimeout(
        supabase
          .from("sales_quote_lines")
          .update({ needs_review: false })
          .eq("id", line.id)
          .eq("lead_id", selectedLead.id),
        "Quote review update"
      );

      if (error) {
        setMessage(error.message);
        return;
      }

      const reviewResolveResultModel = buildSalesQuoteLineReviewResolveResultModel({
        editingQuoteLineId,
        reviewedQuoteLine: line,
      });

      await recordLeadActivity({
        leadId: selectedLead.id,
        ...reviewResolveResultModel.activity,
      });

      if (reviewResolveResultModel.shouldClearDraftReview) {
        setQuoteNeedsReview(false);
      }

      await loadSales();
      setMessage("Quote review cleared.");
    } catch (error) {
      setMessage(getPortalAsyncErrorMessage(error, "Quote review could not be cleared."));
    } finally {
      setSavingQuote(false);
    }
  }

  async function handleAddActivity(e: FormEvent) {
    e.preventDefault();

    if (!selectedLead) {
      setMessage("Select a lead before adding activity.");
      return;
    }

    const activitySaveModel = buildSalesLeadActivitySaveModel({
      activityDate,
      activityNotes,
      activitySummary,
      activityType,
      leadStatus: selectedLead.status,
    });
    if (activitySaveModel.errorMessage || !activitySaveModel.activity) {
      setMessage(activitySaveModel.errorMessage || "Activity could not be saved.");
      return;
    }

    setSavingActivity(true);
    setMessage("");

    try {
      const saved = await recordLeadActivity({
        leadId: selectedLead.id,
        ...activitySaveModel.activity,
        quiet: false,
      });

      if (!saved) return;

      if (activitySaveModel.shouldMarkLeadMeasured) {
        const { error } = await withPortalDataTimeout(
          supabase.from("sales_leads").update({ status: "Measured" }).eq("id", selectedLead.id),
          "Lead measured status update"
        );

        if (error) {
          setMessage(error.message);
          return;
        }
      }

      setActivitySummary("");
      setActivityNotes("");
      setActivityDate(toLocalDateTimeInput(new Date()));
      await loadSales();
      setMessage("Activity saved.");
    } catch (error) {
      setMessage(getPortalAsyncErrorMessage(error, "Activity could not be saved."));
    } finally {
      setSavingActivity(false);
    }
  }

  async function handleSaveAppointment(e: FormEvent) {
    e.preventDefault();

    if (!selectedLead) {
      setMessage("Select a lead before saving an appointment.");
      return;
    }

    const appointmentSaveModel = buildSalesAppointmentSaveModel({
      appointmentNotes: newAppointmentNotes,
      appointmentStartsAt: newAppointmentStartsAt,
      appointmentType: newAppointmentType,
      editingAppointmentId,
      fallbackDisplayName: identity.displayName,
      fallbackEmail: identity.userEmail,
      fallbackUserId: identity.userId,
      lead: selectedLead,
      selectedSalesperson: selectedLeadSalesperson,
    });

    if (appointmentSaveModel.errorMessage || !appointmentSaveModel.payload || !appointmentSaveModel.activity) {
      setMessage(appointmentSaveModel.errorMessage || "Appointment could not be saved.");
      return;
    }

    setSavingAppointment(true);
    setMessage("");

    try {
      const result = await withPortalDataTimeout(
        appointmentSaveModel.appointmentIdToUpdate
          ? supabase
              .from("sales_appointments")
              .update(appointmentSaveModel.payload)
              .eq("id", appointmentSaveModel.appointmentIdToUpdate)
              .eq("lead_id", selectedLead.id)
          : supabase.from("sales_appointments").insert(appointmentSaveModel.payload),
        appointmentSaveModel.queryLabel
      );

      const { error } = result;

      if (error) {
        setMessage(error.message);
        return;
      }

      if (appointmentSaveModel.shouldMarkLeadAppointmentSet) {
        const { error: statusError } = await withPortalDataTimeout(
          supabase.from("sales_leads").update({ status: "Appointment Set" }).eq("id", selectedLead.id),
          "Lead appointment status update"
        );

        if (statusError) {
          setMessage(statusError.message);
          return;
        }
      }

      await recordLeadActivity({
        leadId: selectedLead.id,
        ...appointmentSaveModel.activity,
      });

      resetAppointmentDraft();
      await loadSales();
      setMessage(appointmentSaveModel.successMessage);
    } catch (error) {
      setMessage(getPortalAsyncErrorMessage(error, "Appointment could not be saved."));
    } finally {
      setSavingAppointment(false);
    }
  }

  async function updateAppointmentStatus(appointment: SalesAppointment, status: SalesAppointment["status"]) {
    setSavingAppointment(true);
    setMessage("");

    try {
      const statusResultModel = buildSalesAppointmentStatusResultModel({
        appointment,
        selectedLeadStatus: selectedLead?.status,
        status,
      });

      const { error } = await withPortalDataTimeout(
        supabase
          .from("sales_appointments")
          .update({ status })
          .eq("id", appointment.id),
        "Appointment status update"
      );

      if (error) {
        setMessage(error.message);
        return;
      }

      if (selectedLead && statusResultModel.shouldMarkLeadMeasured) {
        const { error: leadStatusError } = await withPortalDataTimeout(
          supabase.from("sales_leads").update({ status: "Measured" }).eq("id", selectedLead.id),
          "Lead measured status update"
        );

        if (leadStatusError) {
          setMessage(leadStatusError.message);
          return;
        }
      }

      await recordLeadActivity({
        leadId: appointment.lead_id,
        ...statusResultModel.activity,
      });

      await loadSales();
      setAppointmentPendingCancel(null);
      setMessage(statusResultModel.successMessage);
    } catch (error) {
      setMessage(getPortalAsyncErrorMessage(error, "Appointment status could not be updated."));
    } finally {
      setSavingAppointment(false);
    }
  }

  async function copySelectedSalesQuoteLinesToJob(
    jobId: string,
    jobNumber: number | string | null | undefined
  ) {
    if (selectedQuoteLines.length === 0) return { copiedQuoteLineCount: 0, preparedPoCount: 0 };

    const lineCopyModel = buildSalesLeadJobLineCopyModel({
      jobId,
      jobNumber,
      quoteLines: selectedQuoteLines,
      selectedLead,
    });
    const { rows } = lineCopyModel;

    if (rows.length === 0) return { copiedQuoteLineCount: 0, preparedPoCount: 0 };

    const jobPoMap = new Map<string, string>();
    let preparedPoCount = 0;

    if (jobNumber) {
      const poCandidates = lineCopyModel.poCandidates;

      if (poCandidates.length > 0) {
        const poRows = buildSalesLeadJobPoUpsertRows({ jobId, poCandidates });

        try {
          const { error: poError } = await withPortalDataTimeout(
            supabase
              .from("job_pos")
              .upsert(poRows, { onConflict: "job_id,po_number", ignoreDuplicates: true }),
            "Sales quote PO generated"
          );

          if (poError) {
            if (!isMissingRelationError(poError, "job_pos")) {
              console.warn("Sales quote PO generation error:", poError);
            }
          } else {
            const { data: poData, error: poLoadError } = await withPortalDataTimeout(
              supabase
                .from("job_pos")
                .select("id, po_number")
                .eq("job_id", jobId)
                .in("po_number", poCandidates.map((candidate) => candidate.poNumber)),
              "Sales quote PO generation reload"
            );

            if (poLoadError) {
              if (!isMissingRelationError(poLoadError, "job_pos")) {
                console.warn("Sales quote PO generation reload error:", poLoadError);
              }
            } else {
              (poData ?? []).forEach((po) => {
                if (po.po_number) jobPoMap.set(po.po_number, po.id);
              });
              preparedPoCount = jobPoMap.size;
            }
          }
        } catch (error) {
          console.warn("Sales quote PO generation error:", error);
        }
      }
    }

    const insertRows = buildSalesLeadJobLineInsertRows({ jobPoMap, rows });

    try {
      let { error } = await withPortalDataTimeout(
        supabase.from("job_line_items").insert(insertRows),
        "Sales quote line copy"
      );

      if (error && insertRows.some((row) => row.job_po_id) && isMissingRelationError(error, "job_po_id")) {
        const fallbackRows = buildSalesLeadJobLineFallbackRows(rows);
        const retryResult = await withPortalDataTimeout(
          supabase.from("job_line_items").insert(fallbackRows),
          "Sales quote line copy"
        );
        error = retryResult.error;
      }

      if (error) {
        console.warn("Sales quote line copy error:", error);
        return { copiedQuoteLineCount: 0, preparedPoCount };
      }
    } catch (error) {
      console.warn("Sales quote line copy error:", error);
      return { copiedQuoteLineCount: 0, preparedPoCount };
    }

    return { copiedQuoteLineCount: rows.length, preparedPoCount };
  }

  async function copySelectedSalesLeadDocumentsToJob(jobId: string) {
    const documentsForCopy = selectedLeadPacketDocuments.filter((document) => document.include_on_work_order);

    if (documentsForCopy.length === 0) return { copied: 0, failed: 0 };

    const documentsToInsert: SalesLeadJobDocumentInsertRow[] = [];
    let failed = 0;

    for (const document of documentsForCopy) {
      const copyModel = buildSalesLeadJobDocumentCopyModel({ jobId, document });

      try {
        const { error } = await withPortalDataTimeout(
          supabase.storage.from("job-documents").copy(copyModel.sourcePath, copyModel.targetPath),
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

      documentsToInsert.push(copyModel.insertRow);
    }

    if (documentsToInsert.length > 0) {
      try {
        const { error } = await withPortalDataTimeout(
          supabase.from("job_documents").insert(documentsToInsert),
          "Copied sales lead document link"
        );

        if (error) {
          console.warn("Sales lead document link error:", error);
          return { copied: 0, failed: documentsForCopy.length };
        }
      } catch (error) {
        console.warn("Sales lead document link error:", error);
        return { copied: 0, failed: documentsForCopy.length };
      }
    }

    return { copied: documentsToInsert.length, failed };
  }

  async function createConvertedQuoteInvoice({
    approvedAt,
    customerId,
    invoiceNumber,
    jobId,
    jobNumber,
    quoteLead,
    quoteNumber,
    quoteTaxSummary,
    quoteTotal,
  }: {
    approvedAt: string;
    customerId: string;
    invoiceNumber: string;
    jobId: string;
    jobNumber: number | string | null;
    quoteLead: SalesLead;
    quoteNumber: string;
    quoteTaxSummary?: string;
    quoteTotal: number;
  }) {
    const cleanInvoiceNumber = cleanDisplayValue(invoiceNumber);
    const invoiceTotal = Number(quoteTotal || 0);
    if (!customerId || !cleanInvoiceNumber || !Number.isFinite(invoiceTotal) || invoiceTotal <= 0) {
      return { created: false, warning: "" };
    }

    const invoiceDate = approvedAt.slice(0, 10);
    let paymentTermsDays = 0;
    try {
      const { data: termsData, error: termsError } = await withPortalDataTimeout(
        supabase
          .from("customers")
          .select("payment_terms_days")
          .eq("id", customerId)
          .maybeSingle(),
        "Quote conversion invoice terms"
      );

      if (termsError) {
        if (!isMissingRelationError(termsError, "payment_terms_days")) {
          console.warn("Quote conversion invoice terms load error:", termsError);
        }
      } else {
        paymentTermsDays = normalizePaymentTermsDays(
          (termsData as { payment_terms_days?: number | string | null } | null)?.payment_terms_days
        );
      }
    } catch (error) {
      console.warn("Quote conversion invoice terms load failure:", error);
    }
    const jobNumberLabel = cleanDisplayValue(String(jobNumber ?? ""));
    const basePayload = {
      customer_id: customerId,
      invoice_number: cleanInvoiceNumber,
      xero_invoice_id: null,
      invoice_status: "Awaiting Payment",
      invoice_date: invoiceDate,
      due_date: getInvoiceDueDateFromTerms({ invoiceDate, paymentTermsDays }),
      invoice_total: Number(invoiceTotal.toFixed(2)),
      amount_paid: 0,
      balance_due: Number(invoiceTotal.toFixed(2)),
      xero_contact_name: cleanDisplayValue(quoteLead.lead_name) || "Customer",
      xero_contact_email: cleanDisplayValue(quoteLead.email) || null,
      reference_label: "Quote Conversion Invoice",
      notes: [
        `Invoice created from approved quote${quoteNumber ? ` ${quoteNumber}` : ""}.`,
        cleanDisplayValue(quoteTaxSummary),
        jobNumberLabel ? `Job #${jobNumberLabel}.` : "",
        `[Job:${jobId}]`,
      ]
        .filter(Boolean)
        .join(" "),
      last_synced_at: approvedAt,
    };

    const { data: existingInvoice, error: existingInvoiceError } = await withPortalDataTimeout(
      supabase
        .from("invoices")
        .select(JOB_INVOICE_SELECT)
        .eq("customer_id", customerId)
        .eq("invoice_number", cleanInvoiceNumber)
        .maybeSingle(),
      "Quote conversion invoice lookup"
    );

    if (existingInvoiceError) {
      if (isMissingRelationError(existingInvoiceError, "invoices")) {
        return {
          created: false,
          warning: "Invoice records are not available yet, so no invoice record was created.",
        };
      }
      throw existingInvoiceError;
    }

    const savedInvoice = existingInvoice
      ? (existingInvoice as InvoiceRow)
      : await (async () => {
          const { data: invoiceData, error: invoiceError } = await withPortalDataTimeout(
            supabase.from("invoices").insert(basePayload).select(JOB_INVOICE_SELECT).single(),
            "Quote conversion invoice create"
          );

          if (invoiceError) {
            if (isMissingRelationError(invoiceError, "invoices")) {
              return null;
            }
            throw invoiceError;
          }

          return invoiceData as InvoiceRow;
        })();

    if (!savedInvoice) {
      return {
        created: false,
        warning: "Invoice records are not available yet, so no invoice record was created.",
      };
    }

    const { data: invoiceData, error: invoiceLoadError } = await withPortalDataTimeout(
      supabase.from("invoices").select(JOB_INVOICE_SELECT).eq("customer_id", customerId),
      "Quote conversion customer invoices"
    );

    if (!invoiceLoadError) {
      const { error: rollupError } = await withPortalDataTimeout(
        supabase.from("customer_financials").upsert(
          buildCustomerFinancialRollupPayload({
            customerEmail: cleanDisplayValue(quoteLead.email),
            customerId,
            invoices: (invoiceData as InvoiceRow[]) ?? [savedInvoice],
          }),
          { onConflict: "customer_id" }
        ),
        "Quote conversion financial rollup"
      );

      if (rollupError && !isMissingRelationError(rollupError, "customer_financials")) {
        throw rollupError;
      }
    } else if (!isMissingRelationError(invoiceLoadError, "invoices")) {
      throw invoiceLoadError;
    }

    return { created: !existingInvoice, warning: "" };
  }

  function appendConversionInvoiceWarning(message: string, warning?: string) {
    const cleanWarning = cleanDisplayValue(warning);
    return cleanWarning ? `${message} ${cleanWarning}` : message;
  }

  async function createJobFromSelectedLeadQuote(lead: SalesLead, customerId: string) {
    if (!customerId) {
      throw new Error("Create or link the customer profile before creating the job.");
    }

    if (lead.job_id) {
      return {
        jobId: lead.job_id,
        existing: true,
        copiedQuoteLineCount: 0,
        preparedPoCount: 0,
        copiedDocuments: { copied: 0, failed: 0 },
      };
    }

    if (selectedQuoteLines.length === 0 || selectedQuoteDisplayTotals.sell <= 0) {
      throw new Error("Add at least one quote line and a quote total before creating the job.");
    }

    if (selectedQuoteReviewLines.length > 0) {
      throw new Error("Clear quote lines marked for review before creating the job.");
    }

    const materialOnlyQuoteWorkGroupBlocker = getQuoteMaterialOnlyWorkGroupBlocker(
      selectedMaterialOnlyQuoteWorkGroupCount
    );
    if (materialOnlyQuoteWorkGroupBlocker) {
      throw new Error(materialOnlyQuoteWorkGroupBlocker);
    }

    const quoteLead = (await ensureLeadQuoteIdentity(lead)) ?? lead;
    const quoteNumber = getLeadQuoteNumber(quoteLead, leads);
    const invoiceNumber = getLeadInvoiceNumber(quoteLead, leads);
    const jobCreateModel = buildSalesLeadJobCreateModel({
      customerId,
      invoiceNumber,
      lead,
      packetDocuments: selectedLeadPacketDocuments,
      quoteLead,
      quoteLines: selectedQuoteLines,
      quoteNumber,
      quoteTotals: selectedQuoteDisplayTotals,
    });
    const approvedAt = new Date().toISOString();
    const { data, error } = await withPortalDataTimeout(
      supabase
        .from("jobs")
        .insert(jobCreateModel.payload)
        .select("id, job_number")
        .single(),
      "Job create from quote"
    );

    if (error) {
      throw error;
    }

    const jobId = data.id as string;
    const jobNumber = (data as { job_number?: number | string | null }).job_number ?? null;
    const { copiedQuoteLineCount, preparedPoCount } = await copySelectedSalesQuoteLinesToJob(jobId, jobNumber);
    const copiedDocuments = await copySelectedSalesLeadDocumentsToJob(jobId);
    let invoiceCreated = false;
    let invoiceWarning = "";
    try {
      const invoiceResult = await createConvertedQuoteInvoice({
        approvedAt,
        customerId,
        invoiceNumber,
        jobId,
        jobNumber,
        quoteLead,
        quoteNumber,
        quoteTaxSummary: selectedQuoteDisplayTotals.taxApplies
          ? `${selectedQuoteDisplayTotals.taxIncluded ? "Included" : "Added"} ${selectedQuoteDisplayTotals.taxLineLabel}: ${formatMoney(selectedQuoteDisplayTotals.taxAmount)}`
          : "",
        quoteTotal: selectedQuoteDisplayTotals.sell,
      });
      invoiceCreated = invoiceResult.created;
      invoiceWarning = invoiceResult.warning;
    } catch (error) {
      console.warn("Quote conversion invoice create error:", error);
      invoiceWarning = getPortalAsyncErrorMessage(error, "Invoice record could not be created.");
    }
    const leadUpdate = await withPortalDataTimeout(
      supabase
        .from("sales_leads")
        .update(
          buildLeadApprovedJobPatch({
            approvedAt,
            customerId,
            jobId,
            lead,
            quoteTotals: selectedQuoteDisplayTotals,
          })
        )
        .eq("id", lead.id),
      "Sales lead job link"
    );

    if (leadUpdate.error) {
      throw leadUpdate.error;
    }

    await recordLeadActivity({
      leadId: lead.id,
      ...buildSalesLeadJobCreatedActivity({
        copiedDocuments,
        copiedQuoteLineCount,
        installAddress: jobCreateModel.installAddress,
        invoiceNumber,
        preparedPoCount,
        quoteNumber,
      }),
    });

    return { jobId, existing: false, copiedQuoteLineCount, preparedPoCount, copiedDocuments, invoiceCreated, invoiceWarning };
  }

  async function handleCreateJobFromSelectedQuote() {
    if (!selectedLead) return;

    if (!canManageSales) {
      setMessage("Office staff must create jobs from approved quotes.");
      return;
    }

    if (!selectedLead.customer_id) {
      setMessage("Create or link the customer profile before creating the job.");
      return;
    }

    if (!selectedLeadCustomerApprovalReady) {
      setMessage("Record customer approval before creating the job.");
      return;
    }

    setSavingJobFromQuote(true);
    setMessage("");

    try {
      const result = await createJobFromSelectedLeadQuote(selectedLead, selectedLead.customer_id);
      await loadSales();
      const invoiceWarning = "invoiceWarning" in result ? result.invoiceWarning ?? "" : "";
      const successMessage = result.existing
        ? "Job already linked."
        : "invoiceCreated" in result && result.invoiceCreated
          ? "Job and invoice created from approved quote."
          : "Job created from approved quote.";
      setMessage(appendConversionInvoiceWarning(successMessage, invoiceWarning));
    } catch (error) {
      setMessage(getPortalAsyncErrorMessage(error, "Job could not be created from the quote."));
    } finally {
      setSavingJobFromQuote(false);
    }
  }

  async function handleConvertLeadToCustomer() {
    if (!selectedLead) return;

    if (!canManageSales) {
      setMessage("Office staff must create customer profiles from leads.");
      return;
    }

    if (selectedLead.customer_id) {
      setMessage("This lead already has a customer profile.");
      return;
    }

    if (pendingLeadConversionReview?.blockers.length) {
      setMessage(pendingLeadConversionReview.blockers[0]);
      return;
    }

    if (leadConversionHasHighDuplicate && !leadConversionDuplicateOverride) {
      setMessage("Choose the existing customer or confirm this needs a separate profile.");
      return;
    }

    setSavingConversion(true);
    setMessage("");

    try {
      const { data, error } = await withPortalDataTimeout(
        supabase
          .from("customers")
          .insert(buildLeadCustomerProfileInsert(selectedLead))
          .select("id")
          .single(),
        "Customer profile create"
      );

      if (error) {
        setMessage(error.message);
        return;
      }

      const customerId = data.id as string;
      const contactRow = buildSalesLeadCustomerContactInsertRow({ customerId, lead: selectedLead });
      if (contactRow) {
        const { error: contactError } = await withPortalDataTimeout(
          supabase.from("customer_contacts").insert(contactRow),
          "Sales customer primary contact create"
        );

        if (contactError && !isMissingRelationError(contactError, "customer_contacts")) {
          console.warn("Sales customer primary contact create error:", contactError.message);
        }
      }

      const addressRow = buildSalesLeadCustomerAddressInsertRow({ customerId, lead: selectedLead });
      if (addressRow) {
        const { error: addressError } = await withPortalDataTimeout(
          supabase.from("customer_addresses").insert(addressRow),
          "Sales customer primary address create"
        );

        if (addressError && !isMissingRelationError(addressError, "customer_addresses")) {
          console.warn("Sales customer primary address create error:", addressError.message);
        }
      }

      const shouldCreateJob = shouldCreateJobFromQuoteTotals({
        customerApprovalReady: selectedLeadCustomerApprovalReady,
        materialOnlyQuoteWorkGroupCount: selectedMaterialOnlyQuoteWorkGroupCount,
        quoteLineCount: selectedQuoteLines.length,
        quoteSellTotal: selectedQuoteDisplayTotals.sell,
      });
      const shouldAdvance = shouldAutoAdvanceLeadToSoldReview(selectedLead.status);
      let createdJobId = "";
      let createdInvoiceWarning = "";

      if (shouldCreateJob) {
        try {
          const jobResult = await createJobFromSelectedLeadQuote(
            {
              ...selectedLead,
              customer_id: customerId,
            },
            customerId
          );
          createdJobId = jobResult.jobId;
          createdInvoiceWarning = "invoiceWarning" in jobResult ? jobResult.invoiceWarning ?? "" : "";
        } catch (error) {
          const soldAt = getLeadCustomerLinkSoldAt({
            approvalActivityDate: selectedQuoteApproval?.activityDate,
            lead: selectedLead,
            nowIso: new Date().toISOString(),
          });

          const updateResult = await withPortalDataTimeout(
            supabase
              .from("sales_leads")
              .update(
                buildLeadCustomerLinkPatch({
                  customerId,
                  lead: selectedLead,
                  quoteTotals: selectedQuoteDisplayTotals,
                  shouldAdvanceToSoldReview: shouldAdvance,
                  soldAt,
                })
              )
              .eq("id", selectedLead.id),
            "Lead customer link"
          );

          if (updateResult.error) {
            setMessage(updateResult.error.message);
            return;
          }

          await recordLeadActivity({
            leadId: selectedLead.id,
            ...buildSalesLeadCustomerCreatedActivity(selectedLead),
          });

          await loadSales();
          setLeadConversionPending(false);
          setMessage(
            `Customer profile created, but the job could not be created: ${getPortalAsyncErrorMessage(
              error,
              "Job creation failed."
            )}`
          );
          return;
        }
      } else {
        const soldAt = getLeadCustomerLinkSoldAt({
          approvalActivityDate: selectedQuoteApproval?.activityDate,
          lead: selectedLead,
          nowIso: new Date().toISOString(),
        });

        const updateResult = await withPortalDataTimeout(
          supabase
            .from("sales_leads")
            .update(
              buildLeadCustomerLinkPatch({
                customerId,
                lead: selectedLead,
                quoteTotals: selectedQuoteDisplayTotals,
                shouldAdvanceToSoldReview: shouldAdvance,
                soldAt,
              })
            )
            .eq("id", selectedLead.id),
          "Lead customer link"
        );

        if (updateResult.error) {
          setMessage(updateResult.error.message);
          return;
        }
      }

      await recordLeadActivity({
        leadId: selectedLead.id,
        ...buildSalesLeadCustomerCreatedActivity(selectedLead),
      });

      await loadSales();
      setLeadConversionPending(false);
      setMessage(
        appendConversionInvoiceWarning(
          getLeadCustomerConversionSuccessMessage({
            createdJobId,
            shouldAdvanceToSoldReview: shouldAdvance,
          }),
          createdInvoiceWarning
        )
      );
    } catch (error) {
      setMessage(getPortalAsyncErrorMessage(error, "Customer profile could not be created."));
    } finally {
      setSavingConversion(false);
    }
  }

  async function handleLinkLeadToExistingCustomer(customerId: string) {
    if (!selectedLead || !canManageSales) {
      setMessage("Office staff must link customer profiles from leads.");
      return;
    }

    setSavingConversion(true);
    setMessage("");

    try {
      const updateResult = await withPortalDataTimeout(
        supabase
          .from("sales_leads")
          .update({ customer_id: customerId })
          .eq("id", selectedLead.id),
        "Lead customer link"
      );

      if (updateResult.error) {
        setMessage(updateResult.error.message);
        return;
      }

      const matchedCustomer = customerDirectory.find((customer) => customer.id === customerId);
      await recordLeadActivity({
        leadId: selectedLead.id,
        ...buildSalesLeadExistingCustomerLinkedActivity({ customerId, matchedCustomer }),
      });

      let createdJobId = "";
      let createdInvoiceWarning = "";
      if (
        shouldCreateJobFromQuoteTotals({
          customerApprovalReady: selectedLeadCustomerApprovalReady,
          materialOnlyQuoteWorkGroupCount: selectedMaterialOnlyQuoteWorkGroupCount,
          quoteLineCount: selectedQuoteLines.length,
          quoteSellTotal: selectedQuoteDisplayTotals.sell,
        })
      ) {
        try {
          const jobResult = await createJobFromSelectedLeadQuote(
            {
              ...selectedLead,
              customer_id: customerId,
            },
            customerId
          );
          createdJobId = jobResult.jobId;
          createdInvoiceWarning = "invoiceWarning" in jobResult ? jobResult.invoiceWarning ?? "" : "";
        } catch (error) {
          await loadSales();
          setLeadConversionPending(false);
          setLeadConversionDuplicateOverride(false);
          setMessage(
            `Existing customer linked, but the job could not be created: ${getPortalAsyncErrorMessage(
              error,
              "Job creation failed."
            )}`
          );
          return;
        }
      }

      await loadSales();
      setLeadConversionPending(false);
      setLeadConversionDuplicateOverride(false);
      setMessage(
        appendConversionInvoiceWarning(
          createdJobId ? "Existing customer linked and job created from approved quote." : "Existing customer linked to lead.",
          createdInvoiceWarning
        )
      );
    } catch (error) {
      setMessage(getPortalAsyncErrorMessage(error, "Existing customer could not be linked."));
    } finally {
      setSavingConversion(false);
    }
  }

  async function handleSavePriceRule(e: FormEvent) {
    e.preventDefault();

    if (!canManageSales) {
      setPriceBookMessage("Office staff must manage pricing.");
      return;
    }

    const saveModel = buildPriceRuleSaveModel({
      commissionRateInput: ruleCommissionRate,
      materialType: ruleMaterialType,
      minimumRateInput: ruleMinimumRate,
      notes: ruleNotes,
      productName: ruleProductName,
      suggestedRateInput: ruleSuggestedRate,
      unit: ruleUnit,
    });

    if (saveModel.error) {
      setPriceBookMessage(saveModel.error);
      return;
    }

    if (!saveModel.payload) {
      setPriceBookMessage("Price rule could not be saved.");
      return;
    }

    setSavingPriceRule(true);
    setPriceBookMessage("");

    const savePersistenceModel = buildPriceRuleSavePersistenceModel({
      editingPriceRuleId,
      payload: saveModel.payload,
    });

    try {
      const result = await withPortalDataTimeout(
        savePersistenceModel.priceRuleIdToUpdate
          ? supabase
              .from("sales_price_rules")
              .update(savePersistenceModel.payload)
              .eq("id", savePersistenceModel.priceRuleIdToUpdate)
              .select("*")
              .single()
          : supabase
              .from("sales_price_rules")
              .insert(savePersistenceModel.payload)
              .select("*")
              .single(),
        savePersistenceModel.queryLabel
      );

      const { error } = result;

      if (error) {
        setPriceBookMessage(error.message);
        return;
      }

      resetPriceRuleDraft();
      await loadSales();
      setPriceBookMessage(savePersistenceModel.successMessage);
    } catch (error) {
      setPriceBookMessage(getPortalAsyncErrorMessage(error, "Price rule could not be saved."));
    } finally {
      setSavingPriceRule(false);
    }
  }

  async function handleDeactivatePriceRule() {
    if (!priceRulePendingDeactivate || !canManageSales) return;

    setSavingPriceRule(true);
    setPriceBookMessage("");

    try {
      const deactivateResultModel = buildPriceRuleDeactivateResultModel({
        editingPriceRuleId,
        priceRule: priceRulePendingDeactivate,
      });

      const { error } = await withPortalDataTimeout(
        supabase
          .from("sales_price_rules")
          .update(deactivateResultModel.payload)
          .eq("id", priceRulePendingDeactivate.id),
        "Price rule deactivate"
      );

      if (error) {
        setPriceBookMessage(error.message);
        return;
      }

      if (deactivateResultModel.shouldResetDraft) {
        resetPriceRuleDraft();
      }

      setPriceRulePendingDeactivate(null);
      await loadSales();
      setPriceBookMessage(deactivateResultModel.successMessage);
    } catch (error) {
      setPriceBookMessage(getPortalAsyncErrorMessage(error, "Price rule could not be deactivated."));
    } finally {
      setSavingPriceRule(false);
    }
  }

  async function handleSaveCommissionRate(e: FormEvent) {
    e.preventDefault();

    if (!canManageSales) {
      setPriceBookMessage("Office staff must manage commissions.");
      return;
    }

    const commissionSaveModel = buildCommissionRateSaveModel({
      commissionNotes,
      commissionPerson,
      commissionRateValue,
    });
    if (commissionSaveModel.error) {
      setPriceBookMessage(commissionSaveModel.error);
      return;
    }

    const { closeActivePayload, insertPayload, successMessage } = commissionSaveModel;
    if (!closeActivePayload || !insertPayload || !successMessage) {
      setPriceBookMessage("Commission rate could not be saved.");
      return;
    }

    setSavingCommission(true);
    setPriceBookMessage("");

    try {
      const closeCurrentByUser = await withPortalDataTimeout(
        supabase
          .from("sales_commission_rates")
          .update(closeActivePayload)
          .eq("salesperson_user_id", insertPayload.salesperson_user_id)
          .eq("is_active", true),
        "Current commission close by user"
      );

      if (closeCurrentByUser.error) {
        setPriceBookMessage(closeCurrentByUser.error.message);
        return;
      }

      const closeCurrentByEmail = await withPortalDataTimeout(
        supabase
          .from("sales_commission_rates")
          .update(closeActivePayload)
          .eq("salesperson_email", insertPayload.salesperson_email)
          .eq("is_active", true),
        "Current commission close by email"
      );

      if (closeCurrentByEmail.error) {
        setPriceBookMessage(closeCurrentByEmail.error.message);
        return;
      }

      const { error } = await withPortalDataTimeout(
        supabase.from("sales_commission_rates").insert(insertPayload),
        "Commission rate save"
      );

      if (error) {
        setPriceBookMessage(error.message);
        return;
      }

      setCommissionNotes("");
      await loadSalespeople();
      setPriceBookMessage(successMessage);
    } catch (error) {
      setPriceBookMessage(getPortalAsyncErrorMessage(error, "Commission rate could not be saved."));
    } finally {
      setSavingCommission(false);
    }
  }

  function closeLeadReviewModalThen(action: () => void) {
    setLeadConversionPending(false);
    setLeadStatusPending(null);
    window.setTimeout(action, 0);
  }

  function renderLeadReviewRepairActions({
    needsDetails = false,
    needsQuote = false,
    needsDocuments = false,
    needsFollowUp = false,
    needsJob = false,
  }: {
    needsDetails?: boolean;
    needsQuote?: boolean;
    needsDocuments?: boolean;
    needsFollowUp?: boolean;
    needsJob?: boolean;
  }) {
    return (
      <SalesLeadReviewRepairActions
        needsDetails={needsDetails}
        needsQuote={needsQuote}
        needsDocuments={needsDocuments}
        needsFollowUp={needsFollowUp}
        jobHref={needsJob && selectedLeadLinkedJob ? `/jobs/${selectedLeadLinkedJob.id}` : null}
        canCreateCustomer={Boolean(needsJob && selectedLead && canManageSales && !selectedLead.customer_id)}
        canCreateJob={Boolean(needsJob && selectedLead?.customer_id && !selectedLeadLinkedJob)}
        creatingCustomer={savingConversion}
        creatingJob={savingJobFromQuote}
        onCreateCustomer={() => closeLeadReviewModalThen(requestLeadConversion)}
        onCreateJob={() => closeLeadReviewModalThen(() => void handleCreateJobFromSelectedQuote())}
        onFixDetails={() => closeLeadReviewModalThen(focusSalesLeadDetails)}
        onFixDocuments={() => closeLeadReviewModalThen(focusSalesLeadDocuments)}
        onFixQuote={() => closeLeadReviewModalThen(focusSalesQuoteReadiness)}
        onScheduleFollowUp={() => closeLeadReviewModalThen(prepareQuoteFollowUpDraft)}
      />
    );
  }

  if (identity.loading) return <AuthStateScreen state="checking" />;

  if (!identity.authenticated) return <AuthStateScreen state="redirecting" />;

  if (!canViewSales) {
    return (
      <AppShell title="Leads & Quotes" userEmail={identity.userEmail}>
        <section className="panel-section p-6">
          <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)]">
            Sales Access
          </div>
          <h2 className="mt-2 text-2xl font-semibold tracking-tight text-[var(--ink-strong)]">
            Sales workspace is not enabled for this role
          </h2>
        </section>
      </AppShell>
    );
  }

  const salesStageFilterItems: Array<{
    label: string;
    value: number;
    filter: SalesPipelineFilter;
    keepVisible?: boolean;
  }> = [
    { label: "Open", value: pipelineSummary.open, filter: "open", keepVisible: true },
    { label: "Follow-up", value: pipelineSummary.followUp, filter: "follow_up", keepVisible: true },
    { label: "Approved", value: pipelineSummary.approved, filter: "Approved" },
  ];
  const salesStageFilters: QueueFilterStripItem[] = salesStageFilterItems
    .filter((item) => item.keepVisible || item.value > 0 || statusFilter === item.filter)
    .map((item) => ({
      id: item.filter,
      label: item.label,
      value: item.value,
      active: statusFilter === item.filter,
      onClick: () => selectPipelineFilter(item.filter),
    }));
  const selectedPipelineFilterLabel =
    SALES_PIPELINE_FILTER_OPTIONS.find((option) => option.value === statusFilter)?.label ?? "Open leads";
  const salesBoardColumns = buildSalesBoardColumns(filteredLeads);

  const {
    selectedQuoteMaterialSell,
    selectedQuoteLaborSell,
    selectedQuoteManualAdjustment,
    selectedQuoteHasLines,
    selectedQuoteStatusSteps,
    selectedQuoteReadinessItems,
    selectedQuoteHandoffItems,
    selectedQuoteNextAction: selectedQuoteNextActionModel,
  } = getSelectedQuoteWorkspaceModel({
    materialOnlyQuoteWorkGroupCount: selectedMaterialOnlyQuoteWorkGroupCount,
    selectedLead,
    selectedLeadLinkedJob,
    selectedLeadActivities,
    selectedLeadApprovalDocuments,
    selectedLeadPacketDocuments,
    selectedQuoteApproval,
    selectedQuoteDisplayTotals,
    selectedQuoteLines,
    selectedQuotePrimaryQuantity,
    selectedQuoteReviewLines,
    selectedQuoteTotals,
    selectedMaterialQuoteLines,
    selectedLaborQuoteLines,
    savingConversion,
    savingJobFromQuote,
    savingStatus,
  });

  function runSelectedQuoteNextAction(key: SelectedQuoteNextActionKey) {
    switch (key) {
      case "send_to_customer":
        requestLeadStatusChange("Quote Given");
        break;
      case "add_quote_lines":
        setQuoteLinePickerOpen(true);
        break;
      case "review_quote_lines":
        selectQuoteLineFilter("review");
        break;
      case "attach_materials":
        focusSalesQuoteReadiness();
        break;
      case "set_quote_total":
        openQuoteTotalEditor();
        break;
      case "record_customer_approval":
        openQuoteApprovalModal();
        break;
      case "create_customer":
        requestLeadConversion();
        break;
      case "create_job":
        void handleCreateJobFromSelectedQuote();
        break;
      case "open_job":
        if (selectedLeadLinkedJob) router.push(`/jobs/${selectedLeadLinkedJob.id}`);
        break;
    }
  }

  const selectedQuoteNextAction = {
    label: selectedQuoteNextActionModel.label,
    detail: selectedQuoteNextActionModel.detail,
    disabled: selectedQuoteNextActionModel.disabled,
    onAction: () => runSelectedQuoteNextAction(selectedQuoteNextActionModel.key),
  };

  function renderUnifiedQuoteLinesPanel() {
    return (
      <UnifiedQuoteLinesPanel
        desiredMaterialType={selectedLead?.desired_material_type}
        onEditLine={openQuoteLineEditModal}
        onOpenLaborPicker={() => setQuoteLinePickerOpen(true)}
        onOpenMaterialEditor={() => openQuoteLineEditor("material")}
        onOpenQuoteTotalEditor={openQuoteTotalEditor}
        onRemoveLine={setQuoteLinePendingDelete}
        onSetQuoteLineFilter={setQuoteLineFilter}
        quoteLineFilter={quoteLineFilter}
        reviewLines={selectedQuoteReviewLines}
        selectedQuoteLines={selectedQuoteLines}
        subtotalLabel={formatMoney(selectedQuoteTotals.sell)}
        taxAmountLabel={formatMoney(selectedQuoteDisplayTotals.taxAmount)}
        taxApplies={selectedQuoteDisplayTotals.taxApplies}
        taxIncluded={selectedQuoteDisplayTotals.taxIncluded}
        taxLineLabel={selectedQuoteDisplayTotals.taxLineLabel}
        totalLabel={formatMoney(selectedQuoteDisplayTotals.sell)}
        workGroupCount={selectedQuoteWorkGroups.length}
      />
    );
  }

  function renderUnifiedWorkOrderPreviewPanel() {
    return (
      <UnifiedWorkOrderPreviewPanel
        linkedJobNumber={selectedLeadLinkedJob?.job_number}
        quoteNumber={selectedQuoteNumber}
        workGroups={selectedQuoteWorkGroups}
      />
    );
  }

  function renderQuoteWorkspaceTabContent() {
    if (!selectedLead) return null;
    const activeQuoteWorkspaceTab: VisibleQuoteWorkspaceTab =
      quoteWorkspaceTab === "labor" ? "pricing" : quoteWorkspaceTab === "notes" ? "overview" : quoteWorkspaceTab;

    if (activeQuoteWorkspaceTab === "customer") {
      return (
        <QuoteCustomerTabPanel
          addressLabel={selectedQuoteAddressLine}
          customerLinkLabel={selectedLead.customer_id ? "Linked" : "Lead only"}
          emailLabel={cleanDisplayValue(selectedLead.email) || "No email"}
          jobLinkLabel={selectedLeadLinkedJob ? formatJobLabel(selectedLeadLinkedJob) : "Not created"}
          leadName={selectedLead.lead_name}
          onEditCustomer={focusSalesLeadDetails}
          phoneLabel={getDisplayPhone(selectedLead.phone) || "No phone"}
          salespersonLabel={selectedLead.salesperson_name || selectedLead.salesperson_email || "No salesperson assigned"}
        />
      );
    }

    if (activeQuoteWorkspaceTab === "scope") {
      return (
        <QuoteScopeTabPanel
          emptyLabel="No labor scope lines have been entered."
          lineCount={selectedLaborQuoteLines.length}
          lines={selectedLaborQuoteLines}
          materialOnlyLineCount={selectedMaterialQuoteLines.length}
          materialOnlyWorkGroupCount={selectedMaterialOnlyQuoteWorkGroupCount}
          onAddQuoteLine={() => setQuoteLinePickerOpen(true)}
          onEditLine={openQuoteLineEditModal}
          onOpenMaterials={() => setQuoteWorkspaceTab("materials")}
          onRemoveLine={setQuoteLinePendingDelete}
          workGroupCount={selectedLaborQuoteWorkGroupCount}
        />
      );
    }

    if (activeQuoteWorkspaceTab === "materials") {
      return (
        <QuoteMaterialsTabPanel
          emptyLabel="No material lines entered."
          lines={selectedMaterialQuoteLines}
          onAddMaterial={() => openQuoteLineEditor("material")}
          onEditLine={openQuoteLineEditModal}
          onRemoveLine={setQuoteLinePendingDelete}
          summary={`${selectedQuoteMaterialSummary} / ${formatMoney(selectedQuoteMaterialSell)}`}
        />
      );
    }

    if (activeQuoteWorkspaceTab === "pricing") {
      return (
        <QuotePricingTabPanel
          laborLines={selectedLaborQuoteLines}
          laborSellLabel={formatMoney(selectedQuoteLaborSell)}
          onEditLine={openQuoteLineEditModal}
          onOpenQuoteTotalEditor={openQuoteTotalEditor}
          onPickLaborLines={() => setQuoteLinePickerOpen(true)}
          onRemoveLine={setQuoteLinePendingDelete}
          onReviewLines={() => selectQuoteLineFilter("review")}
          pricingRows={[
            { label: "Materials", value: formatMoney(selectedQuoteMaterialSell) },
            { label: "Labor", value: formatMoney(selectedQuoteLaborSell) },
            { label: "Manual quote adjustment", value: formatMoney(selectedQuoteManualAdjustment) },
            ...(selectedQuoteDisplayTotals.taxApplies
              ? [
                  {
                    label: selectedQuoteDisplayTotals.taxIncluded
                      ? `${selectedQuoteDisplayTotals.taxLineLabel} included`
                      : selectedQuoteDisplayTotals.taxLineLabel,
                    value: formatMoney(selectedQuoteDisplayTotals.taxAmount),
                  },
                ]
              : []),
            { label: "Commission", value: formatMoney(selectedQuoteDisplayTotals.commission) },
          ]}
          reviewLineCount={selectedQuoteReviewLines.length}
          totalLabel={formatMoney(selectedQuoteDisplayTotals.sell)}
        />
      );
    }

    if (activeQuoteWorkspaceTab === "documents") {
      return (
        <QuoteDocumentsTabPanel
          documentType={leadDocumentType}
          documentTypeOptions={SALES_LEAD_DOCUMENT_TYPES}
          documents={selectedLeadDocuments}
          includeInPacket={leadDocumentIncludeInPacket}
          packetCount={selectedLeadPacketDocuments.length}
          savingDocumentId={savingLeadDocumentId}
          totalCount={selectedLeadDocuments.length}
          uploadInputRef={leadDocumentUploadInputRef}
          uploading={uploadingLeadDocument}
          onDefaultUploadClick={() => {
            leadDocumentUploadOverrideRef.current = null;
            leadDocumentUploadInputRef.current?.click();
          }}
          onDocumentTypeChange={(value) => setLeadDocumentType(value as SalesLeadDocumentType)}
          onIncludeInPacketChange={setLeadDocumentIncludeInPacket}
          onOpenDocument={(document) => void openLeadDocument(document)}
          onTogglePacket={(document, includeInPacket) =>
            void handleToggleLeadDocumentPacket(document, includeInPacket)
          }
          onUploadFile={(file) => {
            const uploadOptions = leadDocumentUploadOverrideRef.current ?? undefined;
            leadDocumentUploadOverrideRef.current = null;
            void handleUploadLeadDocument(file, uploadOptions);
          }}
        />
      );
    }

    if (activeQuoteWorkspaceTab === "approval") {
      return (
        <QuoteApprovalTabPanel
          approvalButtonLabel={selectedQuoteApproval ? "Update Approval" : "Record Approval"}
          approvalDocuments={selectedLeadApprovalDocuments}
          notice={
            selectedQuoteApproval
              ? {
                  title: "Customer approval is recorded.",
                  detail: `${selectedQuoteApproval.approvedBy} / ${selectedQuoteApproval.method} / ${formatSimpleDateTimeLabel(selectedQuoteApproval.activityDate)}`,
                  tone: "ready",
                }
              : {
                  title: "Waiting for customer approval.",
                  detail: "Record approval when the customer accepts this quote.",
                  tone: "waiting",
                }
          }
          onOpenApproval={openQuoteApprovalModal}
          onOpenDocument={(document) => void openLeadDocument(document)}
        />
      );
    }

    if (activeQuoteWorkspaceTab === "handoff") {
      return (
        <QuoteHandoffWorkspacePanel
          canCreateCustomer={!selectedLead.customer_id && canManageSales}
          canCreateJob={Boolean(selectedLead.customer_id && !selectedLeadLinkedJob)}
          creatingCustomer={savingConversion}
          creatingJob={savingJobFromQuote}
          handoffMetrics={[
            { label: "Customer", value: selectedLead.customer_id ? "Linked" : "Create customer" },
            { label: "Job", value: selectedLeadLinkedJob ? formatJobLabel(selectedLeadLinkedJob) : "Not created" },
            { label: "Work Orders", value: `${selectedQuoteWorkGroups.length} preview` },
          ]}
          jobHref={selectedLeadLinkedJob ? `/jobs/${selectedLeadLinkedJob.id}` : null}
          linkedJobNumber={selectedLeadLinkedJob?.job_number}
          onCreateCustomer={requestLeadConversion}
          onCreateJob={() => void handleCreateJobFromSelectedQuote()}
          quoteNumber={selectedQuoteNumber}
          workGroups={selectedQuoteWorkGroups}
        />
      );
    }

    if (activeQuoteWorkspaceTab === "history") {
      return (
        <QuoteHistoryTabPanel
          activityRows={selectedLeadActivities.map((activity) => ({
            dateLabel: formatSimpleDateTimeLabel(activity.activity_date),
            id: activity.id,
            notes: activity.notes,
            summary: activity.summary || activity.activity_type,
            typeLabel: getSalesActivityTypeLabel(activity.activity_type),
          }))}
          onAddActivity={() => openLeadWorkspace("touchpoints", "sales-appointments", "center")}
        />
      );
    }

    return (
      <QuoteOverviewTabPanel
        metrics={[
          {
            label: "Quote Summary",
            value: formatMoney(selectedQuoteDisplayTotals.sell),
            detail: `${selectedQuoteLines.length} quote line${selectedQuoteLines.length === 1 ? "" : "s"}`,
            action: {
              label: selectedQuoteHasLines ? "Edit quote pricing" : "Create quote",
              onClick: selectedQuoteHasLines ? openQuoteTotalEditor : () => setQuoteLinePickerOpen(true),
            },
          },
          {
            label: "Quoted Area",
            value: selectedQuotePrimaryQuantity,
            detail: `${selectedQuoteWorkGroups.length} work group${selectedQuoteWorkGroups.length === 1 ? "" : "s"}`,
            action: {
              label: "Open work scope",
              onClick: () => setQuoteWorkspaceTab("scope"),
            },
          },
          {
            label: "Customer / Lead",
            value: selectedLead.lead_name,
            detail: getDisplayPhone(selectedLead.phone) || cleanDisplayValue(selectedLead.email) || "No contact",
            action: {
              label: selectedLead.customer_id ? "Open customer record" : "Open quote customer details",
              onClick: () => {
                if (selectedLead.customer_id) {
                  router.push(`/customers/${selectedLead.customer_id}`);
                  return;
                }
                setQuoteWorkspaceTab("customer");
              },
            },
          },
        ]}
        quoteLinesPanel={renderUnifiedQuoteLinesPanel()}
        workOrderPreviewPanel={renderUnifiedWorkOrderPreviewPanel()}
        sidebar={
          <QuoteWorkspaceSidebar
            handoffItems={selectedQuoteHandoffItems}
            nextAction={selectedQuoteNextAction}
            notesPreview={getVisibleQuoteWorkspaceNotes(selectedLead.notes)}
            onOpenNotes={openQuoteNotesEditor}
            onSelectReadinessTab={setQuoteWorkspaceTab}
            readinessItems={selectedQuoteReadinessItems}
            statusDetail={
              selectedLeadLinkedJob
                ? "Job handoff is linked from this quote."
                : selectedLead.office_approved_at || selectedLead.status === "Approved"
                  ? "Office review is complete. Job handoff is next."
                  : selectedQuoteApproval
                    ? "Customer approval is recorded. Office review is next."
                    : "Waiting for customer approval or the next quote follow-up."
            }
            statusSteps={selectedQuoteStatusSteps}
          />
        }
      />
    );
  }

  function renderQuoteWorkspacePanel() {
    return (
      <SalesQuoteWorkspacePanel
        hasLead={Boolean(selectedLead)}
        headerProps={
          selectedLead
            ? {
                quoteNumber: selectedQuoteNumber,
                leadName: selectedLead.lead_name,
                statusLabel: selectedLead.status === "Lost"
                  ? "Lost"
                  : selectedLeadCustomerApprovalReady
                  ? "Approved"
                  : selectedQuoteReviewLines.length > 0
                    ? "Needs Review"
                    : "Pending Approval",
                statusClassName: selectedLead.status === "Lost"
                  ? "border-red-100 bg-red-50 text-red-700"
                  : selectedLeadCustomerApprovalReady
                  ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                  : selectedQuoteReviewLines.length > 0
                    ? "border-amber-200 bg-amber-50 text-amber-700"
                    : "border-blue-200 bg-blue-50 text-blue-700",
                createdLabel: formatSimpleDateLabel(selectedLead.created_at),
                updatedLabel: formatSimpleDateLabel(selectedLead.updated_at),
                expirationLabel: selectedQuoteExpirationStatusLabel,
                ownerLabel: selectedLead.salesperson_name || selectedLead.salesperson_email || "Unassigned",
                tabs: QUOTE_WORKSPACE_TABS,
                activeTab: quoteWorkspaceTab,
                approvalSaved: Boolean(selectedQuoteApproval),
                linkedJobId: selectedLeadLinkedJob?.id || null,
                hasCustomer: Boolean(selectedLead.customer_id),
                hasQuoteLines: selectedQuoteLines.length > 0,
                customerApprovalReady: selectedLeadCustomerApprovalReady,
                savingStatus,
                savingJob: savingJobFromQuote,
                savingConversion,
                isLost: selectedLead.status === "Lost",
                lostDisabled: savingStatus,
                onReturnToPipeline: returnToSalesPipeline,
                onEditQuoteLines: openQuoteLineBuilder,
                onPreviewQuote: openQuotePreviewModal,
                onSendToCustomer: () => requestLeadStatusChange("Quote Given"),
                onLostQuote: () => requestLeadStatusChange("Lost"),
                onReopenQuote: () =>
                  requestLeadStatusChange(selectedQuoteLines.length > 0 ? "Quote Given" : "New Lead"),
                onRecordApproval: openQuoteApprovalModal,
                onCreateJob: () => void handleCreateJobFromSelectedQuote(),
                onCreateCustomerAndJob: requestLeadConversion,
                onTabChange: setQuoteWorkspaceTab,
              }
            : null
        }
        tabContent={renderQuoteWorkspaceTabContent()}
      />
    );
  }

  return (
    <AppShell title="Leads & Quotes" userEmail={identity.userEmail}>
      <div className="space-y-4">
        {!selectedLead && (
          <SalesPipelineHeader
            filterItems={salesStageFilters}
            onNewLead={() => {
              setLeadIntakeMode("lead");
              setLeadIntakeMessage("");
              setLeadModalOpen(true);
            }}
            onOpenPriceBook={() => {
              setPriceBookMessage("");
              setPriceBookOpen(true);
            }}
          />
        )}

        {!featureReady ? (
          <SalesWorkspaceUnavailablePanel />
        ) : (
          <>
            {message && (
              <section className="panel-section border border-[var(--line-soft)] px-4 py-3 text-sm text-[var(--ink-soft)]">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <span>{message}</span>
                  {recentlyRemovedQuoteLine && selectedLead?.id === recentlyRemovedQuoteLine.lead_id && (
                    <button
                      type="button"
                      onClick={() => void handleRestoreQuoteLine()}
                      disabled={savingQuote}
                      className="border border-[var(--line-soft)] bg-white px-3 py-2 text-xs font-semibold text-[var(--ink-soft)] disabled:opacity-50"
                    >
                      {savingQuote ? "Restoring..." : `Restore deleted line: ${getQuoteLineLabel(recentlyRemovedQuoteLine)}`}
                    </button>
                  )}
                  {recentlyUpdatedQuoteLine && selectedLead?.id === recentlyUpdatedQuoteLine.lead_id && (
                    <button
                      type="button"
                      onClick={() => void handleRestoreQuoteLineUpdate()}
                      disabled={savingQuote}
                      className="border border-[var(--line-soft)] bg-white px-3 py-2 text-xs font-semibold text-[var(--ink-soft)] disabled:opacity-50"
                    >
                      {savingQuote ? "Restoring..." : `Undo line edit: ${getQuoteLineLabel(recentlyUpdatedQuoteLine)}`}
                    </button>
                  )}
                </div>
              </section>
            )}

            <section className="grid gap-4">
              {!selectedLead ? (
                <SalesPipelinePanel
                  loading={loading}
                  selectedPipelineFilterLabel={selectedPipelineFilterLabel}
                  filteredLeads={filteredLeads}
                  search={search}
                  statusFilter={statusFilter}
                  salesSearchSuggestions={salesSearchSuggestions}
                  salesBoardColumns={salesBoardColumns}
                  leadPipelineHealth={leadPipelineHealth}
                  onSearchChange={setSearch}
                  onStatusFilterChange={selectPipelineFilter}
                  onSelectLead={selectLeadForWork}
                  onSignalAction={(leadId, signal) =>
                    runPipelineRepairAction(getPipelineRepairAction(signal), leadId)
                  }
                />
              ) : null}

              <div className={`min-w-0 space-y-4 ${selectedLead ? "" : "hidden"}`}>
                {renderQuoteWorkspacePanel()}

                {selectedLead ? (
                  <>
                    <SalesRecoveryPanel
                      recentLeadStatusChange={
                        recentLeadStatusChange?.leadId === selectedLead.id &&
                        selectedLead.status === recentLeadStatusChange.nextStatus
                          ? recentLeadStatusChange
                          : null
                      }
                      recentlyRemovedQuoteLine={
                        recentlyRemovedQuoteLine?.lead_id === selectedLead.id ? recentlyRemovedQuoteLine : null
                      }
                      recentlyUpdatedQuoteLine={
                        recentlyUpdatedQuoteLine?.lead_id === selectedLead.id ? recentlyUpdatedQuoteLine : null
                      }
                      savingStatus={savingStatus}
                      savingQuote={savingQuote}
                      onUndoLeadStatus={() => void handleUndoLeadStatusChange()}
                      onRestoreQuoteLine={() => void handleRestoreQuoteLine()}
                      onRestoreQuoteLineUpdate={() => void handleRestoreQuoteLineUpdate()}
                    />

                    {leadWorkspace === "pipeline" && (
                      <SalesLeadPipelineModal
                        lead={selectedLead}
                        linkedJob={selectedLeadLinkedJob}
                        canManage={canManageSales}
                        saving={savingStatus || savingConversion}
                        savingConversion={savingConversion}
                        savingJob={savingJobFromQuote}
                        pipelineHealth={selectedLeadPipelineHealth}
                        prioritySignal={selectedLeadPrioritySignal}
                        priorityNextAction={selectedLeadPriorityNextAction}
                        conversionReadiness={salesConversionReadiness}
                        quoteApprovalRecorded={Boolean(selectedQuoteApproval)}
                        quoteLineCount={selectedQuoteLines.length}
                        onClose={returnToSalesOverview}
                        onCreateCustomer={requestLeadConversion}
                        onCreateJob={() => void handleCreateJobFromSelectedQuote()}
                        onOpenApproval={openQuoteApprovalModal}
                        onOpenDetails={focusSalesLeadDetails}
                        onOpenDocuments={focusSalesLeadDocuments}
                        onOpenQuote={focusSalesQuoteReadiness}
                        onRunPipelineAction={runPipelineRepairAction}
                      />
                    )}


                    <div className="mt-5">
                      {leadWorkspace === "details" && (
                        <SalesLeadDetailsModal
                          lead={selectedLead}
                          saving={savingLeadDetails}
                          phoneInputRef={leadPhoneInputRef}
                          emailInputRef={leadEmailInputRef}
                          addressInputRef={leadAddressInputRef}
                          onClose={returnToSalesOverview}
                          onSubmit={handleSaveLeadDetails}
                        />
                      )}

                      {leadWorkspace === "handoff" && (
                        <SalesLeadHandoffModal
                          lead={selectedLead}
                          linkedJob={selectedLeadLinkedJob}
                          canManage={canManageSales}
                          savingConversion={savingConversion}
                          savingJob={savingJobFromQuote}
                          onClose={returnToSalesOverview}
                          onCreateCustomer={requestLeadConversion}
                          onCreateJob={() => void handleCreateJobFromSelectedQuote()}
                        />
                      )}
                    </div>

                    {leadWorkspace === "documents" && (
                      <SalesLeadDocumentsModal
                        lead={selectedLead}
                        documents={selectedLeadDocuments}
                        packetDocuments={selectedLeadPacketDocuments}
                        repairItems={selectedLeadDocumentRepairItems}
                        documentType={leadDocumentType}
                        includeInPacket={leadDocumentIncludeInPacket}
                        uploading={uploadingLeadDocument}
                        savingDocumentId={savingLeadDocumentId}
                        documentTypeSelectRef={leadDocumentTypeSelectRef}
                        uploadActionRef={leadDocumentUploadActionRef}
                        uploadInputRef={leadDocumentUploadInputRef}
                        firstFloorPlanPacketButtonRef={firstLeadFloorPlanPacketButtonRef}
                        onClose={returnToSalesOverview}
                        onDocumentTypeChange={setLeadDocumentType}
                        onIncludeInPacketChange={setLeadDocumentIncludeInPacket}
                        onDefaultUploadClick={() => {
                          leadDocumentUploadOverrideRef.current = null;
                          leadDocumentUploadInputRef.current?.click();
                        }}
                        onUploadFile={(file) => {
                          const uploadOptions = leadDocumentUploadOverrideRef.current ?? undefined;
                          leadDocumentUploadOverrideRef.current = null;
                          void handleUploadLeadDocument(file, uploadOptions);
                        }}
                        onUploadPreset={openLeadDocumentUpload}
                        onOpenDocument={(document) => void openLeadDocument(document)}
                        onTogglePacket={(document, includeInPacket) =>
                          void handleToggleLeadDocumentPacket(document, includeInPacket)
                        }
                      />
                    )}

                    {leadWorkspace === "touchpoints" && (
                      <SalesLeadTouchpointsModal
                        lead={selectedLead}
                        appointments={selectedLeadAppointments}
                        documents={selectedLeadDocuments}
                        activities={selectedLeadActivities}
                        nowSnapshot={nowSnapshot}
                        savingAppointment={savingAppointment}
                        savingActivity={savingActivity}
                        uploadingFloorPlanFor={uploadingFloorPlanFor}
                        editingAppointmentId={editingAppointmentId}
                        newAppointmentType={newAppointmentType}
                        newAppointmentStartsAt={newAppointmentStartsAt}
                        newAppointmentNotes={newAppointmentNotes}
                        activityType={activityType}
                        activityDate={activityDate}
                        activitySummary={activitySummary}
                        activityNotes={activityNotes}
                        onClose={returnToSalesOverview}
                        onEditAppointment={startEditingAppointment}
                        onUpdateAppointmentStatus={(appointment, status) =>
                          void updateAppointmentStatus(appointment, status)
                        }
                        onCancelAppointment={setAppointmentPendingCancel}
                        onUploadFloorPlan={(appointment, file) =>
                          void handleUploadMeasureFloorPlan(appointment, file)
                        }
                        onResetAppointmentDraft={resetAppointmentDraft}
                        onSaveAppointment={handleSaveAppointment}
                        onNewAppointmentTypeChange={setNewAppointmentType}
                        onNewAppointmentStartsAtChange={setNewAppointmentStartsAt}
                        onNewAppointmentNotesChange={setNewAppointmentNotes}
                        onAddActivity={handleAddActivity}
                        onActivityTypeChange={setActivityType}
                        onActivityDateChange={setActivityDate}
                        onActivitySummaryChange={setActivitySummary}
                        onActivityNotesChange={setActivityNotes}
                        onOpenDocument={(document) => void openLeadDocument(document)}
                      />
                    )}

                    {renderQuotePreviewModal()}
                    <QuoteLineReviewModal
                      line={quoteLineReviewState ? reviewingQuoteLine : null}
                      saving={savingQuote}
                      onClose={() => setQuoteLineReviewState(null)}
                      onEditLine={editReviewedQuoteLine}
                      onMarkReviewed={(line) => {
                        setQuoteLineReviewState(null);
                        void handleResolveQuoteLineReview(line);
                      }}
                      onRemoveLine={(line) => {
                        setQuoteLinePendingDelete(line);
                        setQuoteLineReviewState(null);
                      }}
                    />
                    {quoteLinePickerOpen && (
                      <LineItemPickerModal
                        title={`${selectedLead.lead_name} line items`}
                        subtitle="Install, rip/haul, prep, access, minimum, repair, travel, and custom lines."
                        addLabel="Add selected lines to quote"
                        busy={savingQuote}
                        onClose={() => {
                          if (!savingQuote) setQuoteLinePickerOpen(false);
                        }}
                        onAdd={(items) => {
                          void handleAddQuoteCatalogLines(items);
                        }}
                        onMaterialOnlySale={openMaterialOnlyQuoteLineEditor}
                      />
                    )}
                    <SalesQuoteLineEditorModal
                      kind={quoteLineEditorOpen}
                      saving={savingQuote}
                      editing={Boolean(editingQuoteLineId)}
                      title={
                        editingQuoteLine
                          ? getQuoteLineLabel(editingQuoteLine)
                        : quoteLineEditorOpen === "material"
                            ? "Attach material to work order"
                            : "Add labor item"
                      }
                      materialSelectRef={quoteMaterialSelectRef}
                      productInputRef={quoteProductInputRef}
                      sellInputRef={quoteSellInputRef}
                      commissionInputRef={quoteCommissionInputRef}
                      materialType={quoteMaterialType}
                      productName={quoteProductName}
                      productSource={quoteProductSource}
                      paddingMode={quotePaddingMode}
                      paddingDetails={quotePaddingDetails}
                      catalogKey={quoteCatalogKey}
                      selectedCatalogItem={selectedQuoteCatalogItem}
                      quantity={quoteQuantity}
                      unit={quoteUnit}
                      scope={quoteScope}
                      notes={quoteNotes}
                      hasAmount={quoteLineHasAmount}
                      sell={quoteSellPrice}
                      commission={quoteCommission}
                      needsReview={quoteNeedsReview}
                      selectedLeadCommissionRate={selectedLeadCommissionRate}
                      materialWorkGroupOptions={quoteMaterialWorkGroupOptions}
                      selectedMaterialWorkGroupKey={quoteMaterialWorkGroupKey}
                      onClose={() => setQuoteLineEditorOpen(null)}
                      onSubmit={handleSaveQuoteLine}
                      onNeedsReviewChange={setQuoteNeedsReview}
                      onMaterialChange={(nextMaterial) => {
                        const draft = buildQuoteMaterialChangeDraft(nextMaterial);

                        setQuoteLineKind(draft.kind);
                        setQuoteMaterialWorkGroupKey(
                          quoteMaterialWorkGroupKey === MATERIAL_ONLY_QUOTE_WORK_GROUP_KEY
                            ? MATERIAL_ONLY_QUOTE_WORK_GROUP_KEY
                            : draft.workGroupKey
                        );
                        setQuoteCatalogKey(draft.catalogKey);
                        setQuoteMaterialType(draft.materialType);
                        if (draft.paddingMode !== null) {
                          setQuotePaddingMode(draft.paddingMode);
                        }
                        if (draft.paddingDetails !== null) {
                          setQuotePaddingDetails(draft.paddingDetails);
                        }
                      }}
                      onMaterialWorkGroupChange={(key) =>
                        applyQuoteMaterialWorkGroup(key, { replaceQuantity: true, replaceScope: true })
                      }
                      onProductNameChange={(nextProductName) => {
                        const selectedMaterialWorkGroup =
                          quoteMaterialWorkGroupOptions.find(
                            (option) => option.key === quoteMaterialWorkGroupKey
                          ) ?? null;
                        const draft = buildQuoteProductNameChangeDraft({
                          currentMaterialType: quoteMaterialType,
                          currentProductSource: quoteProductSource,
                          currentQuantity: quoteQuantity,
                          currentUnit: quoteUnit,
                          nextProductName,
                          selectedMaterialWorkGroup,
                        });

                        setQuoteProductName(draft.productName);
                        if (draft.productSource !== null) {
                          setQuoteProductSource(draft.productSource);
                        }
                        if (draft.quantity !== null) {
                          setQuoteQuantity(draft.quantity);
                        }
                        if (draft.unit !== null) {
                          setQuoteUnit(draft.unit);
                        }
                      }}
                      onProductSourceChange={setQuoteProductSource}
                      onPaddingModeChange={(nextPaddingMode) => {
                        const draft = buildQuotePaddingModeChangeDraft(nextPaddingMode);

                        setQuotePaddingMode(draft.paddingMode);
                        if (draft.paddingDetails !== null) setQuotePaddingDetails(draft.paddingDetails);
                      }}
                      onPaddingDetailsChange={setQuotePaddingDetails}
                      onCatalogItemSelect={applyQuoteCatalogItem}
                      onCustomLaborNameChange={(nextProductName) => {
                        setQuoteCatalogKey("");
                        setQuoteProductName(nextProductName);
                        setQuoteMaterialType("Labor");
                      }}
                      onQuantityChange={setQuoteQuantity}
                      onUnitChange={setQuoteUnit}
                      onScopeChange={setQuoteScope}
                      onNotesChange={setQuoteNotes}
                      onHasAmountChange={(checked) => {
                        const draft = buildQuoteLineAmountToggleDraft(checked);

                        setQuoteLineHasAmount(draft.hasAmount);
                        if (draft.minimumSell !== null) setQuoteMinimumSell(draft.minimumSell);
                        if (draft.sellPrice !== null) setQuoteSellPrice(draft.sellPrice);
                        if (draft.commission !== null) setQuoteCommission(draft.commission);
                      }}
                      onSellChange={setQuoteSellPrice}
                      onCommissionChange={setQuoteCommission}
                      onClearAmounts={clearQuoteAmounts}
                    />
                    <SalesQuoteTotalModal
                      open={quoteTotalModalOpen}
                      saving={savingQuote}
                      leadName={selectedLead.lead_name}
                      total={quoteTotalSell}
                      commission={quoteTotalCommission}
                      taxAmount={quoteTaxAmount}
                      taxLabel={quoteTaxLabel}
                      taxMode={quoteTaxMode}
                      taxRate={quoteTaxRate}
                      onClose={() => setQuoteTotalModalOpen(false)}
                      onSubmit={handleSaveQuoteTotals}
                      onTotalChange={setQuoteTotalSell}
                      onCommissionChange={setQuoteTotalCommission}
                      onTaxAmountChange={setQuoteTaxAmount}
                      onTaxLabelChange={setQuoteTaxLabel}
                      onTaxModeChange={setQuoteTaxMode}
                      onTaxRateChange={setQuoteTaxRate}
                    />
                    <SalesQuoteNotesModal
                      open={quoteNotesModalOpen}
                      saving={savingQuote}
                      leadName={selectedLead.lead_name}
                      notes={quoteLeadNotesDraft}
                      onClose={() => setQuoteNotesModalOpen(false)}
                      onSubmit={handleSaveQuoteNotes}
                      onNotesChange={setQuoteLeadNotesDraft}
                    />
                    <SalesQuoteApprovalModal
                      open={quoteApprovalModalOpen}
                      saving={savingQuote}
                      leadName={selectedLead.lead_name}
                      quoteNumber={selectedQuoteNumber}
                      expirationLabel={selectedQuoteExpirationLabel}
                      totalLabel={formatMoney(selectedQuoteDisplayTotals.sell)}
                      hasSavedApproval={Boolean(selectedQuoteApproval)}
                      approvalName={quoteApprovalName}
                      approvalMethod={quoteApprovalMethod}
                      approvalNotes={quoteApprovalNotes}
                      onClose={() => setQuoteApprovalModalOpen(false)}
                      onSubmit={handleSaveQuoteApproval}
                      onApprovalNameChange={setQuoteApprovalName}
                      onApprovalMethodChange={setQuoteApprovalMethod}
                      onApprovalNotesChange={setQuoteApprovalNotes}
                    />
                    <SalesQuoteAmountModal
                      field={quoteAmountModalField}
                      saving={savingQuote}
                      title={editingQuoteLine ? getQuoteLineLabel(editingQuoteLine) : "Quote amounts"}
                      editing={Boolean(editingQuoteLineId)}
                      quantity={quoteQuantity}
                      unit={quoteUnit}
                      sell={quoteSellPrice}
                      commission={quoteCommission}
                      commissionPlaceholder={selectedLeadCommissionRate === null ? "" : `Auto ${selectedLeadCommissionRate}%`}
                      onClose={() => setQuoteAmountModalField(null)}
                      onSubmit={handleSaveQuoteLine}
                      onQuantityChange={setQuoteQuantity}
                      onUnitChange={setQuoteUnit}
                      onSellChange={setQuoteSellPrice}
                      onCommissionChange={setQuoteCommission}
                      onClearAmounts={clearQuoteAmounts}
                    />
                  </>
                ) : (
                  <div className="mt-5 border border-dashed border-[var(--line-strong)] bg-[var(--panel-alt)] px-4 py-5 text-sm font-medium text-[var(--ink-muted)]">
                    No lead selected.
                  </div>
                )}
              </div>
            </section>
          </>
        )}

        {leadModalOpen && (
          <SalesLeadIntakeModal
            address={address}
            appointmentStartsAt={appointmentStartsAt}
            appointmentType={appointmentType}
            city={city}
            customerDirectory={customerDirectory}
            email={email}
            intakeCustomerDropdownCustomers={intakeCustomerDropdownCustomers}
            intakeCustomerSuggestions={intakeCustomerSuggestions}
            leadIntakeMessage={leadIntakeMessage}
            leadIntakeMode={leadIntakeMode}
            leadName={leadName}
            leadNotes={leadNotes}
            materialType={materialType}
            phone={phone}
            salespeople={salespeople}
            savingLead={savingLead}
            selectedExistingCustomer={selectedExistingCustomer}
            selectedExistingCustomerId={selectedExistingCustomerId}
            selectedSalesperson={selectedSalesperson}
            selectedSalespersonId={selectedSalespersonId}
            state={state}
            userEmail={identity.userEmail}
            onAddressChange={setAddress}
            onApplyExistingCustomer={applyExistingCustomerToIntake}
            onApplyLeadNotesToFields={applyLeadNotesToFields}
            onAppointmentStartsAtChange={setAppointmentStartsAt}
            onAppointmentTypeChange={setAppointmentType}
            onCityChange={setCity}
            onClearExistingCustomer={() => setSelectedExistingCustomerId("")}
            onClose={closeLeadIntakeModal}
            onEmailChange={setEmail}
            onLeadNameChange={setLeadName}
            onLeadNotesChange={handleLeadNotesChange}
            onMaterialTypeChange={setMaterialType}
            onPhoneChange={setPhone}
            onSalespersonChange={setSelectedSalespersonId}
            onStateChange={setState}
            onSubmit={handleCreateLead}
            onToggleInitialVisit={() => {
              setAppointmentStartsAt((current) => (current ? "" : getTodayAppointmentDefault()));
              if (!appointmentStartsAt) setAppointmentType("Measure");
            }}
          />
        )}

        <SalesPriceBookModal
          canManage={canManageSales}
          commissionNotes={commissionNotes}
          commissionPerson={commissionPerson}
          commissionPersonId={commissionPersonId}
          commissionRateValue={commissionRateValue}
          editingPriceRuleId={editingPriceRuleId}
          message={priceBookMessage}
          open={priceBookOpen}
          priceRuleAmountCheck={priceRuleAmountCheck}
          priceRules={priceRules}
          ruleCommissionRate={ruleCommissionRate}
          ruleMaterialType={ruleMaterialType}
          ruleMinimumRate={ruleMinimumRate}
          ruleNotes={ruleNotes}
          ruleProductName={ruleProductName}
          ruleSuggestedRate={ruleSuggestedRate}
          ruleUnit={ruleUnit}
          salespeople={salespeople}
          savingCommission={savingCommission}
          savingPriceRule={savingPriceRule}
          onClearPriceRuleAmounts={clearPriceRuleAmounts}
          onClose={() => {
            setPriceBookOpen(false);
            setPriceBookMessage("");
            resetPriceRuleDraft();
          }}
          onCommissionNotesChange={setCommissionNotes}
          onCommissionPersonChange={setCommissionPersonId}
          onCommissionRateChange={setCommissionRateValue}
          onCopyRuleMinimumToSuggested={copyRuleMinimumToSuggested}
          onResetPriceRuleDraft={resetPriceRuleDraft}
          onReviewPriceRule={setPriceRuleReviewId}
          onRuleCommissionRateChange={setRuleCommissionRate}
          onRuleMaterialTypeChange={setRuleMaterialType}
          onRuleMinimumRateChange={setRuleMinimumRate}
          onRuleNotesChange={setRuleNotes}
          onRuleProductNameChange={setRuleProductName}
          onRuleSuggestedRateChange={setRuleSuggestedRate}
          onRuleUnitChange={setRuleUnit}
          onSaveCommissionRate={handleSaveCommissionRate}
          onSavePriceRule={handleSavePriceRule}
        />
        <PriceRuleReviewModal
          canManage={canManageSales}
          rule={priceRuleReviewId ? reviewingPriceRule : null}
          saving={savingPriceRule}
          onClose={() => setPriceRuleReviewId(null)}
          onDeactivate={(rule) => {
            setPriceRulePendingDeactivate(rule);
            setPriceRuleReviewId(null);
          }}
          onEdit={editReviewedPriceRule}
        />

        {leadConversionPending && selectedLead && pendingLeadConversionReview && (
          <SalesLeadConversionReviewModal
            lead={selectedLead}
            review={pendingLeadConversionReview}
            duplicateMatches={leadConversionDuplicateMatches}
            duplicateOverride={leadConversionDuplicateOverride}
            hasHighDuplicate={leadConversionHasHighDuplicate}
            packetDocumentCount={selectedLeadPacketDocuments.length}
            repairActions={renderLeadReviewRepairActions({
              needsDetails:
                !hasLeadContact(selectedLead) ||
                !cleanDisplayValue(selectedLead.address_line1),
              needsQuote:
                selectedQuoteLines.length === 0 ||
                selectedQuoteDisplayTotals.sell <= 0 ||
                selectedQuoteReviewLines.length > 0 ||
                selectedMaterialOnlyQuoteWorkGroupCount > 0,
            })}
            saving={savingConversion}
            selectedLeadCustomerApprovalReady={selectedLeadCustomerApprovalReady}
            onCancel={() => {
              if (!savingConversion) {
                setLeadConversionPending(false);
                setLeadConversionDuplicateOverride(false);
              }
            }}
            onConfirm={() => void handleConvertLeadToCustomer()}
            onDuplicateOverrideChange={setLeadConversionDuplicateOverride}
            onLinkExistingCustomer={(customerId) => void handleLinkLeadToExistingCustomer(customerId)}
          />
        )}

        {leadStatusPending && selectedLead && pendingLeadStatusReview && (
          <SalesLeadStatusReviewModal
            lead={selectedLead}
            pendingStatus={leadStatusPending}
            review={pendingLeadStatusReview}
            linkedJob={selectedLeadLinkedJob}
            packetDocumentCount={selectedLeadPacketDocuments.length}
            repairActions={renderLeadReviewRepairActions({
              needsDetails:
                (leadStatusPending === "Quote Given" ||
                  leadStatusPending === "Sold Pending Review" ||
                  leadStatusPending === "Approved") &&
                !hasLeadContact(selectedLead),
              needsQuote:
                (leadStatusPending === "Quote Ready" ||
                  leadStatusPending === "Quote Given" ||
                  leadStatusPending === "Sold Pending Review" ||
                  leadStatusPending === "Approved") &&
                (selectedQuoteLines.length === 0 ||
                  selectedQuoteDisplayTotals.sell <= 0 ||
                  selectedQuoteReviewLines.length > 0 ||
                  selectedMaterialOnlyQuoteWorkGroupCount > 0),
              needsDocuments:
                (leadStatusPending === "Sold Pending Review" || leadStatusPending === "Approved") &&
                selectedLeadPacketDocuments.length === 0,
              needsFollowUp: leadStatusPending === "Quote Given" && !selectedOpenQuoteFollowUp,
              needsJob: leadStatusPending === "Approved" && !selectedLeadLinkedJob,
            })}
            saving={savingStatus}
            confirmLabel={
              selectedLead.status === "Lost" && leadStatusPending !== "Lost"
                ? "Reopen Quote"
                : getLeadStatusConfirmLabel(leadStatusPending)
            }
            confirmTone={getLeadStatusConfirmTone(leadStatusPending)}
            onCancel={() => {
              if (!savingStatus) setLeadStatusPending(null);
            }}
            onConfirm={() => void updateLeadStatus(leadStatusPending)}
          />
        )}

        {quoteDraftDiscardIntent && (
          <ConfirmationModal
            title={quoteDraftDiscardIntent.title}
            body={quoteDraftDiscardIntent.body}
            confirmLabel={quoteDraftDiscardIntent.confirmLabel}
            tone="neutral"
            onCancel={() => setQuoteDraftDiscardIntent(null)}
            onConfirm={quoteDraftDiscardIntent.onConfirm}
          />
        )}

        {quoteLinePendingDelete && (
          <SalesQuoteLineDeleteModal
            line={quoteLinePendingDelete}
            saving={savingQuote}
            onCancel={() => {
              if (!savingQuote) setQuoteLinePendingDelete(null);
            }}
            onConfirm={() => void handleDeleteQuoteLine()}
          />
        )}

        {priceRulePendingDeactivate && (
          <SalesPriceRuleDeactivateModal
            rule={priceRulePendingDeactivate}
            saving={savingPriceRule}
            onCancel={() => {
              if (!savingPriceRule) setPriceRulePendingDeactivate(null);
            }}
            onConfirm={() => void handleDeactivatePriceRule()}
          />
        )}

        {appointmentPendingCancel && (
          <SalesAppointmentCancelModal
            appointment={appointmentPendingCancel}
            saving={savingAppointment}
            onCancel={() => {
              if (!savingAppointment) setAppointmentPendingCancel(null);
            }}
            onConfirm={() => void updateAppointmentStatus(appointmentPendingCancel, "Canceled")}
          />
        )}
      </div>
    </AppShell>
  );
}
