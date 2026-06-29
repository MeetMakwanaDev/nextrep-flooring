import { NextRequest } from "next/server";
import {
  getAmountPaid,
  getBalanceDue,
  getInvoiceTotal,
  normalizeInvoiceStatus,
  type InvoiceRow,
} from "@/lib/customer-financials";
import {
  buildCustomerInvoicePrintHtml,
  escapeInvoiceHtml,
  formatCustomerInvoiceDate,
  getCustomerInvoiceLineRows,
  getCustomerInvoiceNumber,
  type CustomerInvoiceDocumentLineItem,
} from "@/lib/customer-invoice-document";
import { JOB_INVOICE_SELECT } from "@/lib/job-financial-invoices";
import { cleanDisplayValue } from "@/lib/job-workflow";
import { formatMoney } from "@/lib/optional-data";
import { getPortalEmailRuntimeStatus, sendPortalEmail } from "@/lib/server-auth-email";
import { requirePortalRequestRole } from "@/lib/server-portal-auth";
import { privateJsonResponse } from "@/lib/server-response";
import { buildSupabaseServiceClient, getSupabaseServiceRuntimeStatus } from "@/lib/server-supabase";

export const runtime = "nodejs";

type CustomerInvoiceJob = {
  id: string;
  customer_id: string | null;
  job_number: number | null;
  material_type: string | null;
  quantity: number | null;
  unit: string | null;
  install_address: string | null;
  customers?: {
    name: string | null;
    phone: string | null;
    email: string | null;
    address?: string | null;
  } | null;
};

function isLikelyEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function sanitizeFileNamePart(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9.]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

function buildInvoiceEmailHtml({
  invoice,
  invoiceHtml,
  job,
  lineItems,
}: {
  invoice: InvoiceRow;
  invoiceHtml: string;
  job: CustomerInvoiceJob;
  lineItems: CustomerInvoiceDocumentLineItem[];
}) {
  const rows = getCustomerInvoiceLineRows({
    invoice,
    job: {
      jobNumber: job.job_number,
      customerName: job.customers?.name,
      customerPhone: job.customers?.phone,
      customerEmail: job.customers?.email,
      customerAddress: job.customers?.address,
      installAddress: job.install_address,
      materialType: job.material_type,
      quantity: job.quantity,
      unit: job.unit,
    },
    lineItems,
  });
  const invoiceNumber = getCustomerInvoiceNumber(invoice);
  const customerName = cleanDisplayValue(job.customers?.name) || "there";
  const itemRows = rows
    .slice(0, 8)
    .map(
      (row) => `
        <tr>
          <td style="padding: 8px 0; border-bottom: 1px solid #e5e7eb;">
            <strong>${escapeInvoiceHtml(row.title)}</strong>
            <div style="color: #667085; font-size: 12px;">${escapeInvoiceHtml(row.detail)}</div>
          </td>
          <td style="padding: 8px 0; border-bottom: 1px solid #e5e7eb; text-align: right;">${escapeInvoiceHtml(row.quantityLabel)}</td>
        </tr>
      `
    )
    .join("");

  return `
    <div style="font-family: Arial, Helvetica, sans-serif; color: #1f2933; line-height: 1.55;">
      <p>Hi ${escapeInvoiceHtml(customerName)},</p>
      <p>Your Next Step Flooring invoice <strong>${escapeInvoiceHtml(invoiceNumber)}</strong> is ready.</p>
      <table style="width: 100%; max-width: 540px; border-collapse: collapse; margin: 16px 0;">
        <tr><td style="color: #667085;">Invoice total</td><td style="text-align: right;"><strong>${escapeInvoiceHtml(formatMoney(getInvoiceTotal(invoice)))}</strong></td></tr>
        <tr><td style="color: #667085;">Paid</td><td style="text-align: right;"><strong>${escapeInvoiceHtml(formatMoney(getAmountPaid(invoice)))}</strong></td></tr>
        <tr><td style="color: #667085;">Balance due</td><td style="text-align: right;"><strong>${escapeInvoiceHtml(formatMoney(getBalanceDue(invoice)))}</strong></td></tr>
        <tr><td style="color: #667085;">Status</td><td style="text-align: right;">${escapeInvoiceHtml(normalizeInvoiceStatus(invoice.invoice_status))}</td></tr>
        <tr><td style="color: #667085;">Invoice date</td><td style="text-align: right;">${escapeInvoiceHtml(formatCustomerInvoiceDate(invoice.invoice_date))}</td></tr>
      </table>
      <table style="width: 100%; max-width: 640px; border-collapse: collapse; margin: 16px 0;">
        ${itemRows}
      </table>
      <p>A printable invoice copy is attached.</p>
      <p>Thank you,<br />Next Step Flooring</p>
      <div style="display: none;">${escapeInvoiceHtml(invoiceHtml).slice(0, 1)}</div>
    </div>
  `;
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requirePortalRequestRole(request, "office_staff");
    if (!auth.ok) {
      return privateJsonResponse({ error: auth.error }, { status: auth.status });
    }

    const emailRuntime = getPortalEmailRuntimeStatus("Customer invoice email");
    const supabaseRuntime = getSupabaseServiceRuntimeStatus("Customer invoice email validation");

    if (!supabaseRuntime.ready) {
      return privateJsonResponse({ error: "Supabase service credentials are not configured." }, { status: 500 });
    }

    if (!emailRuntime.ready) {
      return privateJsonResponse({ error: emailRuntime.detail }, { status: 500 });
    }

    const { id } = await context.params;
    const payload = (await request.json().catch(() => ({}))) as { invoiceId?: string };
    const invoiceId = cleanDisplayValue(payload.invoiceId);

    if (!invoiceId) {
      return privateJsonResponse({ error: "Choose an invoice to send." }, { status: 400 });
    }

    const supabase = buildSupabaseServiceClient();
    const [
      { data: jobData, error: jobError },
      { data: invoiceData, error: invoiceError },
      { data: lineItemsData, error: lineItemsError },
    ] = await Promise.all([
      supabase
        .from("jobs")
        .select("id, customer_id, job_number, material_type, quantity, unit, install_address, customers(name, phone, email, address)")
        .eq("id", id)
        .single(),
      supabase.from("invoices").select(JOB_INVOICE_SELECT).eq("id", invoiceId).single(),
      supabase
        .from("job_line_items")
        .select(
          "id, line_order, material_type, material_label, color_name, material_location, received_date, quantity, unit, line_scope, line_details, include_in_packet, is_primary"
        )
        .eq("job_id", id)
        .order("line_order", { ascending: true }),
    ]);

    if (jobError || !jobData) {
      return privateJsonResponse({ error: "Job was not found." }, { status: 404 });
    }

    if (invoiceError || !invoiceData) {
      return privateJsonResponse({ error: "Invoice was not found." }, { status: 404 });
    }

    if (lineItemsError) {
      console.error("Customer invoice line item load error:", lineItemsError);
    }

    const job = jobData as unknown as CustomerInvoiceJob;
    const invoice = invoiceData as InvoiceRow;

    if (!job.customer_id || invoice.customer_id !== job.customer_id) {
      return privateJsonResponse({ error: "This invoice is not linked to the job customer." }, { status: 400 });
    }

    const targetEmail = cleanDisplayValue(job.customers?.email);
    if (!targetEmail) {
      return privateJsonResponse({ error: "No customer email is saved on this job." }, { status: 400 });
    }

    if (!isLikelyEmail(targetEmail)) {
      return privateJsonResponse({ error: "The saved customer email does not look valid." }, { status: 400 });
    }

    const lineItems = ((lineItemsData as CustomerInvoiceDocumentLineItem[]) ?? []);
    const invoiceHtml = buildCustomerInvoicePrintHtml({
      invoice,
      job: {
        id: job.id,
        jobNumber: job.job_number,
        customerName: job.customers?.name,
        customerPhone: job.customers?.phone,
        customerEmail: job.customers?.email,
        customerAddress: job.customers?.address,
        installAddress: job.install_address,
        materialType: job.material_type,
        quantity: job.quantity,
        unit: job.unit,
      },
      lineItems,
    });
    const invoiceNumber = getCustomerInvoiceNumber(invoice);
    const invoiceFileName = sanitizeFileNamePart(invoiceNumber) || "invoice";

    await sendPortalEmail({
      to: targetEmail,
      subject: `Next Step Flooring invoice ${invoiceNumber}`,
      text: [
        `Hi ${cleanDisplayValue(job.customers?.name) || "there"},`,
        "",
        `Your Next Step Flooring invoice ${invoiceNumber} is ready.`,
        `Invoice total: ${formatMoney(getInvoiceTotal(invoice))}`,
        `Paid: ${formatMoney(getAmountPaid(invoice))}`,
        `Balance due: ${formatMoney(getBalanceDue(invoice))}`,
        "",
        "A printable invoice copy is attached.",
        "",
        "Next Step Flooring",
      ].join("\n"),
      html: buildInvoiceEmailHtml({ invoice, invoiceHtml, job, lineItems }),
      attachments: [
        {
          filename: `${invoiceFileName}.html`,
          content: Buffer.from(invoiceHtml).toString("base64"),
        },
      ],
    });

    return privateJsonResponse({ ok: true });
  } catch (error) {
    console.error("Customer invoice email route error:", error);
    return privateJsonResponse({ error: "Failed to email customer invoice." }, { status: 500 });
  }
}
