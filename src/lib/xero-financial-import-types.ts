export type CsvRow = Record<string, string>;

export type XeroInvoiceImportCandidate = {
  customerName: string;
  email: string;
  phone: string;
  invoiceId: string;
  reference: string;
  invoiceDate: string | null;
  dueDate: string | null;
  plannedDate: string | null;
  total: number;
  paid: number;
  due: number;
  status: string;
  billAddress: string;
  billCity: string;
  billState: string;
  billZip: string;
  serviceAddress: string;
  serviceCity: string;
  serviceState: string;
  serviceZip: string;
  materialType: string;
  materialDetails: string;
  quantity: number | null;
  unit: string | null;
  rowCount: number;
  lineItems: ImportedJobLineCandidate[];
};

export type ImportedJobLineCandidate = {
  materialType: string | null;
  materialLabel: string | null;
  quantity: number | null;
  unit: "SF" | "SYD" | "LF" | null;
  lineScope: string | null;
  lineDetails: string | null;
  includeInPacket: boolean;
  isPrimary: boolean;
};

export type XeroImportGroup = {
  customerId: string | null;
  customerName: string;
  email: string;
  phone: string;
  invoiceIds: string[];
  invoices: XeroInvoiceImportCandidate[];
  invoiceTotal: number;
  amountPaid: number;
  balanceDue: number;
  invoiceStatus: string;
  rowCount: number;
};

export type InvoiceImportRow = {
  customer_id: string;
  invoice_number: string;
  xero_invoice_id: string | null;
  invoice_status: string;
  invoice_date: string | null;
  due_date: string | null;
  invoice_total: number;
  amount_paid: number;
  balance_due: number;
  xero_contact_name: string | null;
  xero_contact_email: string | null;
  reference_label: string | null;
  notes: string | null;
  last_synced_at: string;
};

export type CustomerFinancialImportRow = {
  customer_id: string;
  xero_contact_id: string | null;
  xero_invoice_id: string | null;
  invoice_total: number;
  amount_paid: number;
  balance_due: number;
  invoice_status: string;
  last_synced_at: string;
};

export type XeroImportPreview = {
  fileName: string;
  sourceRows: number;
  matched: XeroImportGroup[];
  unmatched: XeroImportGroup[];
  existingImportedInvoiceIds: string[];
  invoiceJobMatches: XeroInvoiceJobMatch[];
};

export type XeroImportImpact = {
  invoiceCount: number;
  invoicesToImport: number;
  matchedInvoiceCount: number;
  unmatchedInvoiceCount: number;
  matchedBalanceTotal: number;
  unmatchedBalanceTotal: number;
  groupedLineCount: number;
  groupedInvoiceIds: string[];
  customersToReview: number;
  matchedJobCount: number;
  unmatchedJobCount: number;
  existingImportedJobCount: number;
  paidOrZeroInvoiceCount: number;
  paidOrZeroInvoiceIds: string[];
  creditInvoiceCount: number;
  creditInvoiceIds: string[];
  creditTotal: number;
};

export type XeroInvoiceJobMatch = {
  invoiceId: string;
  jobId: string;
  jobNumber: number | null;
  matchType: "reference" | "work";
};

export type ExistingJobForImport = {
  id: string;
  customer_id?: string | null;
  created_at?: string | null;
  job_number: number | null;
  install_address?: string | null;
  install_date?: string | null;
  final_install_date?: string | null;
  material_type?: string | null;
  material_details?: string | null;
  quantity?: number | null;
  unit?: string | null;
  notes: string | null;
};

export type ExistingJobLineForImport = {
  job_id: string;
  line_scope: string | null;
  material_type: string | null;
  material_label: string | null;
  line_details: string | null;
  quantity: number | null;
  unit: string | null;
};

export type DescriptionQuantityMatch = {
  value: number;
  unit: "SF" | "SYD" | "LF";
};
