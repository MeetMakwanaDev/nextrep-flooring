import type {
  SalesLead,
  SalesLeadActivity,
  SalesLeadDocument,
  SalesQuoteLine,
} from "@/lib/sales-workspace";

type QuoteReadinessTargetTab = "customer" | "scope" | "materials" | "documents";

type SelectedQuoteLeadLike = Pick<
  SalesLead,
  "customer_id" | "job_id" | "office_approved_at" | "sold_at" | "status"
> | null;

export function getQuoteStatusTimelineSteps({
  lineCount,
  quoteSent,
  selectedQuoteStatus,
  customerApproved,
  officeReviewed,
  approved,
  jobHandedOff,
}: {
  lineCount: number;
  quoteSent: boolean;
  selectedQuoteStatus: string;
  customerApproved: boolean;
  officeReviewed: boolean;
  approved: boolean;
  jobHandedOff: boolean;
}) {
  return [
    { label: "Draft", detail: `${lineCount} lines`, complete: lineCount > 0 },
    {
      label: "Sent",
      detail: quoteSent ? "Activity saved" : "Not sent",
      complete: quoteSent || ["Quote Given", "Sold Pending Review", "Approved"].includes(selectedQuoteStatus),
    },
    {
      label: "Customer OK",
      detail: customerApproved ? "Recorded" : "Waiting",
      complete: customerApproved,
    },
    {
      label: "Office Review",
      detail: officeReviewed ? "Complete" : "Needed",
      complete: officeReviewed,
    },
    { label: "Approved", detail: approved ? "Approved" : "Not approved", complete: approved },
    {
      label: "Job Created",
      detail: jobHandedOff ? "Linked" : "Not created",
      complete: jobHandedOff,
    },
  ];
}

export function getQuoteReadinessItems({
  hasSelectedLead,
  materialOnlyQuoteWorkGroupCount = 0,
  quotePrimaryQuantity,
  quoteLines,
  materialLineCount,
  laborLineCount,
  packetDocumentCount,
}: {
  hasSelectedLead: boolean;
  materialOnlyQuoteWorkGroupCount?: number;
  quotePrimaryQuantity: string;
  quoteLines: SalesQuoteLine[];
  materialLineCount: number;
  laborLineCount: number;
  packetDocumentCount: number;
}): Array<{ label: string; ready: boolean; targetTab: QuoteReadinessTargetTab }> {
  const hasQuantity = quoteLines.some((line) => Number(line.quantity || 0) > 0);

  return [
    { label: "Customer / Lead selected", ready: hasSelectedLead, targetTab: "customer" },
    {
      label: `Quoted area captured (${quotePrimaryQuantity})`,
      ready: hasQuantity,
      targetTab: "scope",
    },
    {
      label: `Quote lines added (${quoteLines.length})`,
      ready: quoteLines.length > 0,
      targetTab: "scope",
    },
    {
      label: "Materials selected",
      ready: materialLineCount > 0,
      targetTab: "materials",
    },
    {
      label: "Labor lines added",
      ready: laborLineCount > 0,
      targetTab: "scope",
    },
    {
      label:
        materialOnlyQuoteWorkGroupCount > 0
          ? `Materials attached to work orders (${materialOnlyQuoteWorkGroupCount} to fix)`
          : "Materials attached to work orders",
      ready: materialOnlyQuoteWorkGroupCount === 0,
      targetTab: "materials",
    },
    {
      label: "Documents attached",
      ready: packetDocumentCount > 0,
      targetTab: "documents",
    },
  ];
}

export function getQuoteHandoffPreviewItems({
  hasCustomer,
  hasLinkedJob,
  packetDocumentCount,
}: {
  hasCustomer: boolean;
  hasLinkedJob: boolean;
  packetDocumentCount: number;
}) {
  return [
    {
      label: "Create or link customer",
      ready: hasCustomer,
    },
    {
      label: "Create job",
      ready: hasLinkedJob,
    },
    {
      label: "Generate PO / work orders",
      ready: hasLinkedJob,
    },
    {
      label: "Generate packet / documents",
      ready: packetDocumentCount > 0,
    },
    {
      label: "Make work orders schedulable",
      ready: hasLinkedJob,
    },
  ];
}

export type SelectedQuoteNextActionKey =
  | "send_to_customer"
  | "add_quote_lines"
  | "review_quote_lines"
  | "attach_materials"
  | "set_quote_total"
  | "record_customer_approval"
  | "create_customer"
  | "create_job"
  | "open_job";

export type SelectedQuoteWorkspaceModel = {
  selectedQuoteMaterialSell: number;
  selectedQuoteLaborSell: number;
  selectedQuoteManualAdjustment: number;
  selectedQuoteHasLines: boolean;
  selectedQuoteStatusSteps: ReturnType<typeof getQuoteStatusTimelineSteps>;
  selectedQuoteReadinessItems: ReturnType<typeof getQuoteReadinessItems>;
  selectedQuoteHandoffItems: ReturnType<typeof getQuoteHandoffPreviewItems>;
  selectedQuoteNextAction: {
    key: SelectedQuoteNextActionKey;
    label: string;
    detail: string;
    disabled: boolean;
  };
};

export function getSelectedQuoteWorkspaceModel({
  materialOnlyQuoteWorkGroupCount = 0,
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
}: {
  materialOnlyQuoteWorkGroupCount?: number;
  selectedLead: SelectedQuoteLeadLike;
  selectedLeadLinkedJob: unknown;
  selectedLeadActivities: Array<Pick<SalesLeadActivity, "activity_type">>;
  selectedLeadApprovalDocuments: SalesLeadDocument[];
  selectedLeadPacketDocuments: SalesLeadDocument[];
  selectedQuoteApproval: unknown;
  selectedQuoteDisplayTotals: { sell: number; taxAmount?: number; taxMode?: string };
  selectedQuoteLines: SalesQuoteLine[];
  selectedQuotePrimaryQuantity: string;
  selectedQuoteReviewLines: SalesQuoteLine[];
  selectedQuoteTotals: { sell: number };
  selectedMaterialQuoteLines: SalesQuoteLine[];
  selectedLaborQuoteLines: SalesQuoteLine[];
  savingConversion: boolean;
  savingJobFromQuote: boolean;
  savingStatus: boolean;
}): SelectedQuoteWorkspaceModel {
  const selectedQuoteMaterialSell = selectedMaterialQuoteLines.reduce(
    (total, line) => total + Number(line.sell_price || 0),
    0
  );
  const selectedQuoteLaborSell = selectedLaborQuoteLines.reduce(
    (total, line) => total + Number(line.sell_price || 0),
    0
  );
  const selectedQuotePretaxTotal =
    selectedQuoteDisplayTotals.taxMode === "add"
      ? selectedQuoteDisplayTotals.sell - Number(selectedQuoteDisplayTotals.taxAmount || 0)
      : selectedQuoteDisplayTotals.sell;
  const selectedQuoteManualAdjustment = selectedQuotePretaxTotal - selectedQuoteTotals.sell;
  const selectedQuoteHasLines = selectedQuoteLines.length > 0;
  const quoteSent = selectedLeadActivities.some((activity) => activity.activity_type === "Quote Sent");
  const selectedQuoteStatus = selectedLead?.status || "";
  const selectedQuoteCustomerApproved = Boolean(
    selectedQuoteApproval ||
      selectedLeadApprovalDocuments.length > 0 ||
      selectedLead?.sold_at ||
      selectedQuoteStatus === "Sold Pending Review" ||
      selectedQuoteStatus === "Approved"
  );
  const selectedQuoteOfficeReviewed = Boolean(selectedLead?.office_approved_at || selectedQuoteStatus === "Approved");
  const selectedQuoteJobHandedOff = Boolean(selectedLead?.job_id || selectedLeadLinkedJob);
  const selectedQuoteApproved = selectedQuoteOfficeReviewed || selectedQuoteJobHandedOff;
  const selectedQuoteStatusSteps = getQuoteStatusTimelineSteps({
    lineCount: selectedQuoteLines.length,
    quoteSent,
    selectedQuoteStatus,
    customerApproved: selectedQuoteCustomerApproved,
    officeReviewed: selectedQuoteOfficeReviewed,
    approved: selectedQuoteApproved,
    jobHandedOff: selectedQuoteJobHandedOff,
  });
  const selectedQuoteReadinessItems = getQuoteReadinessItems({
    hasSelectedLead: Boolean(selectedLead),
    materialOnlyQuoteWorkGroupCount,
    quotePrimaryQuantity: selectedQuotePrimaryQuantity,
    quoteLines: selectedQuoteLines,
    materialLineCount: selectedMaterialQuoteLines.length,
    laborLineCount: selectedLaborQuoteLines.length,
    packetDocumentCount: selectedLeadPacketDocuments.length,
  });
  const selectedQuoteHandoffItems = getQuoteHandoffPreviewItems({
    hasCustomer: Boolean(selectedLead?.customer_id),
    hasLinkedJob: Boolean(selectedLeadLinkedJob),
    packetDocumentCount: selectedLeadPacketDocuments.length,
  });
  let selectedQuoteNextAction: SelectedQuoteWorkspaceModel["selectedQuoteNextAction"] = {
    key: "send_to_customer",
    label: "Send to Customer",
    detail: "Send to customer for approval when ready.",
    disabled: selectedQuoteLines.length === 0 || savingStatus,
  };

  if (selectedQuoteLines.length === 0) {
    selectedQuoteNextAction = {
      key: "add_quote_lines",
      label: "Add Quote Lines",
      detail: "Start with labor lines or material for this quote.",
      disabled: false,
    };
  } else if (selectedQuoteReviewLines.length > 0) {
    selectedQuoteNextAction = {
      key: "review_quote_lines",
      label: "Review Quote Lines",
      detail: "Clear flagged lines before approval or job creation.",
      disabled: false,
    };
  } else if (materialOnlyQuoteWorkGroupCount > 0) {
    selectedQuoteNextAction = {
      key: "attach_materials",
      label: "Attach Materials",
      detail: "Attach material-only quote groups to a labor/work-order line before approval.",
      disabled: false,
    };
  } else if (selectedQuoteDisplayTotals.sell <= 0) {
    selectedQuoteNextAction = {
      key: "set_quote_total",
      label: "Set Quote Total",
      detail: "Enter the customer-facing quote total before approval.",
      disabled: false,
    };
  } else if (!selectedQuoteApproval) {
    selectedQuoteNextAction = {
      key: "record_customer_approval",
      label: "Record Customer Approval",
      detail: "Record the customer's approval when accepted.",
      disabled: false,
    };
  } else if (!selectedLead?.customer_id) {
    selectedQuoteNextAction = {
      key: "create_customer",
      label: "Create Customer",
      detail: "Create or link the customer before creating the job.",
      disabled: savingConversion,
    };
  } else if (!selectedLeadLinkedJob) {
    selectedQuoteNextAction = {
      key: "create_job",
      label: "Approve Quote & Create Job",
      detail: "Create the job and its PO/work orders from this approved quote.",
      disabled: savingJobFromQuote,
    };
  } else {
    selectedQuoteNextAction = {
      key: "open_job",
      label: "Open Job Workspace",
      detail: "Continue scheduling, packets, dispatch, and closeout on the job.",
      disabled: false,
    };
  }

  return {
    selectedQuoteMaterialSell,
    selectedQuoteLaborSell,
    selectedQuoteManualAdjustment,
    selectedQuoteHasLines,
    selectedQuoteStatusSteps,
    selectedQuoteReadinessItems,
    selectedQuoteHandoffItems,
    selectedQuoteNextAction,
  };
}
