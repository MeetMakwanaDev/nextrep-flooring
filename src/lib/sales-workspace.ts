export const SALES_APPOINTMENT_TYPES = [
  "Measure",
  "Inspection",
  "Product Selection",
  "Quote Follow-up",
] as const;

export const SALES_LEAD_STATUSES = [
  "New Lead",
  "Appointment Set",
  "Measured",
  "Quote Ready",
  "Quote Given",
  "Sold Pending Review",
  "Approved",
  "Lost",
] as const;

export const SALES_QUOTE_UNITS = ["SF", "SY", "LF", "EA", "LS"] as const;

export const SALES_MATERIAL_OPTIONS = [
  "Carpet",
  "Hardwood",
  "Laminate",
  "LVP Glue Down",
  "LVP Click",
  "Ceramic",
  "Sheet Vinyl",
  "Wall Base",
  "Other",
] as const;

export const SALES_ACTIVITY_TYPES = [
  "Call",
  "Measure",
  "Product Selected",
  "Quote Sent",
  "Follow Up",
  "Internal Note",
  "Customer Created",
  "Job Created",
  "Status Change",
] as const;

export type SalesAppointmentType = (typeof SALES_APPOINTMENT_TYPES)[number];
export type SalesActivityType = (typeof SALES_ACTIVITY_TYPES)[number];
export type SalesLeadStatus = (typeof SALES_LEAD_STATUSES)[number];
export type SalesQuoteUnit = (typeof SALES_QUOTE_UNITS)[number];
export type SalesQuoteTaxMode = "none" | "add" | "included";

export type SalesLead = {
  id: string;
  created_by: string | null;
  customer_id: string | null;
  job_id: string | null;
  salesperson_user_id: string | null;
  salesperson_name: string | null;
  salesperson_email: string | null;
  lead_name: string;
  phone: string | null;
  email: string | null;
  address_line1: string | null;
  city: string | null;
  state: string | null;
  desired_material_type: string | null;
  status: SalesLeadStatus;
  quoted_amount: number | null;
  commission_amount: number | null;
  sold_amount: number | null;
  quote_tax_mode?: SalesQuoteTaxMode | null;
  quote_tax_label?: string | null;
  quote_tax_rate?: number | null;
  quote_tax_amount?: number | null;
  quote_number?: number | null;
  converted_invoice_number?: string | null;
  quote_ready_at: string | null;
  sold_at: string | null;
  office_approved_at: string | null;
  notes: string | null;
  created_at: string | null;
  updated_at: string | null;
};

export type SalesLeadActivity = {
  id: string;
  lead_id: string;
  created_by: string | null;
  created_by_email: string | null;
  activity_type: SalesActivityType;
  activity_date: string;
  summary: string | null;
  notes: string | null;
  created_at: string | null;
};

export type SalesLeadDocument = {
  id: string;
  lead_id: string;
  appointment_id: string | null;
  created_by: string | null;
  file_name: string;
  file_path: string;
  document_type: string | null;
  include_on_work_order: boolean;
  created_at: string | null;
};

export type SalesAppointment = {
  id: string;
  lead_id: string;
  created_by: string | null;
  salesperson_user_id: string | null;
  salesperson_name: string | null;
  salesperson_email: string | null;
  appointment_type: SalesAppointmentType;
  starts_at: string;
  status: "Scheduled" | "Complete" | "Canceled";
  notes: string | null;
  created_at: string | null;
  updated_at: string | null;
};

export type SalesQuoteLine = {
  id: string;
  lead_id: string;
  created_by: string | null;
  quote_work_group_id: string | null;
  material_type: string | null;
  product_name: string | null;
  scope: string | null;
  quantity: number | null;
  unit: SalesQuoteUnit | null;
  minimum_sell: number | null;
  sell_price: number | null;
  commission_amount: number | null;
  needs_review: boolean;
  notes: string | null;
  created_at: string | null;
  updated_at: string | null;
};

export type SalesPriceRule = {
  id: string;
  material_type: string;
  product_name: string | null;
  unit: SalesQuoteUnit | null;
  minimum_rate: number | null;
  suggested_rate: number | null;
  commission_rate: number | null;
  is_active: boolean;
  effective_start: string | null;
  effective_end: string | null;
  notes: string | null;
  created_at: string | null;
  updated_at: string | null;
};

export type SalespersonProfile = {
  userId: string;
  email: string;
  displayName: string;
  role: string;
  defaultCommissionRate: number | null;
  commissionRateId: string | null;
};

export function getSalesStatusClass(status: string | null | undefined) {
  switch (status) {
    case "Appointment Set":
      return "border border-sky-200 bg-sky-50 text-sky-800";
    case "Measured":
      return "border border-blue-200 bg-blue-50 text-blue-800";
    case "Quote Ready":
      return "border border-slate-200 bg-slate-50 text-slate-800";
    case "Quote Given":
      return "border border-slate-200 bg-slate-50 text-slate-800";
    case "Sold Pending Review":
      return "border border-slate-200 bg-slate-50 text-slate-900";
    case "Approved":
      return "border border-slate-200 bg-slate-50 text-slate-700";
    case "Lost":
      return "border border-stone-200 bg-stone-100 text-stone-700";
    default:
      return "border border-slate-200 bg-slate-50 text-slate-700";
  }
}

export function getAppointmentTypeClass(type: string | null | undefined) {
  switch (type) {
    case "Inspection":
      return "border-slate-300 bg-slate-50 text-slate-700";
    case "Product Selection":
      return "border-slate-300 bg-slate-50 text-slate-700";
    case "Quote Follow-up":
      return "border-slate-300 bg-slate-50 text-slate-700";
    default:
      return "border-slate-300 bg-slate-50 text-slate-700";
  }
}
