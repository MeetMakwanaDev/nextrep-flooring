import { NextRequest } from "next/server";
import { PDFDocument, PDFFont, PDFPage, StandardFonts, rgb } from "pdf-lib";
import { generateCustomerLeaveBehindPdf } from "@/lib/customer-leave-behind-pdf";
import { summarizeJobMaterialLines } from "@/lib/job-material-lines";
import { getPortalEmailRuntimeStatus, sendPortalEmail } from "@/lib/server-auth-email";
import { requirePortalRequestRole } from "@/lib/server-portal-auth";
import { privateJsonResponse } from "@/lib/server-response";
import { buildSupabaseServiceClient, getSupabaseServiceRuntimeStatus } from "@/lib/server-supabase";
import { getJobDocumentStoragePrefix, isStoragePathWithinPrefix } from "@/lib/storage-path-policy";

export const runtime = "nodejs";

type JobDocument = {
  id: string;
  file_name: string;
  file_path: string;
  document_type: string | null;
};

type JobLineItem = {
  id: string;
  job_id: string;
  line_order: number | null;
  material_type: string | null;
  material_label: string | null;
  quantity: number | null;
  unit: string | null;
  line_scope: string | null;
  line_details: string | null;
  include_in_packet: boolean | null;
  is_primary: boolean | null;
};

type CustomerDocumentJob = {
  id: string;
  customer_id: string | null;
  job_number: number | null;
  material_type: string | null;
  quantity: number | null;
  unit: string | null;
  install_address: string | null;
  install_date: string | null;
  arrival_window: string | null;
  customers?: {
    name: string | null;
    phone: string | null;
    email: string | null;
  } | null;
};

const OFFICE_PHONE = "203 753 9700";
const OFFICE_EMAIL = "adamk@nxtstepflooring.com";

function cleanDisplayValue(value: string | null | undefined) {
  const trimmed = (value || "").trim();
  if (!trimmed || trimmed.toLowerCase() === "edit") return "";
  return trimmed;
}

function formatDate(value: string | null | undefined) {
  if (!value) return "";
  const [year, month, day] = value.split("-");
  if (!year || !month || !day) return value;
  return `${month}/${day}/${year}`;
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function sanitizeFileNamePart(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9.]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

function isLikelyEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function wrapText(text: string, maxChars: number) {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = "";

  for (const word of words) {
    const next = current ? `${current} ${word}` : word;
    if (next.length <= maxChars) {
      current = next;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }

  if (current) lines.push(current);
  return lines;
}

function drawWrappedText(
  page: PDFPage,
  text: string,
  x: number,
  startY: number,
  maxChars: number,
  lineHeight: number,
  font: PDFFont,
  size = 10,
  color = rgb(0.2, 0.2, 0.2)
) {
  let y = startY;
  for (const line of wrapText(text, maxChars)) {
    page.drawText(line, { x, y, size, font, color });
    y -= lineHeight;
  }
  return y;
}

function drawField(
  page: PDFPage,
  label: string,
  value: string,
  x: number,
  y: number,
  font: PDFFont,
  boldFont: PDFFont
) {
  if (!value) return;

  page.drawText(`${label}:`, {
    x,
    y,
    size: 10,
    font: boldFont,
    color: rgb(0.12, 0.12, 0.12),
  });
  page.drawText(value, {
    x: x + 106,
    y,
    size: 10,
    font,
    color: rgb(0.22, 0.22, 0.22),
  });
}

async function generateBlankWaiverPdf(job: CustomerDocumentJob) {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const boldFont = await pdf.embedFont(StandardFonts.HelveticaBold);
  const page = pdf.addPage([612, 792]);

  page.drawText("Customer Acknowledgement / Waiver", {
    x: 56,
    y: 724,
    size: 20,
    font: boldFont,
    color: rgb(0.08, 0.08, 0.08),
  });
  page.drawText("Complete and return if a signed copy is not already on file.", {
    x: 56,
    y: 700,
    size: 11,
    font,
    color: rgb(0.3, 0.3, 0.3),
  });

  drawField(page, "Customer", cleanDisplayValue(job.customers?.name), 56, 650, font, boldFont);
  drawField(page, "Job Number", String(job.job_number ?? ""), 56, 628, font, boldFont);
  drawField(page, "Install Date", formatDate(job.install_date), 56, 606, font, boldFont);
  drawField(page, "Address", cleanDisplayValue(job.install_address), 56, 584, font, boldFont);

  drawWrappedText(
    page,
    "I acknowledge the completed installation work for the project listed above and understand that any exception, waiver, or follow-up item should be documented with Next Step Flooring.",
    56,
    520,
    82,
    16,
    font,
    11
  );

  page.drawLine({ start: { x: 56, y: 390 }, end: { x: 300, y: 390 }, thickness: 1 });
  page.drawText("Customer Signature", { x: 56, y: 372, size: 10, font, color: rgb(0.25, 0.25, 0.25) });
  page.drawLine({ start: { x: 340, y: 390 }, end: { x: 520, y: 390 }, thickness: 1 });
  page.drawText("Date", { x: 340, y: 372, size: 10, font, color: rgb(0.25, 0.25, 0.25) });

  page.drawText("Next Step Flooring", {
    x: 56,
    y: 84,
    size: 11,
    font: boldFont,
    color: rgb(0.08, 0.08, 0.08),
  });
  page.drawText(`${OFFICE_PHONE} / ${OFFICE_EMAIL}`, {
    x: 56,
    y: 66,
    size: 10,
    font,
    color: rgb(0.28, 0.28, 0.28),
  });

  return Buffer.from(await pdf.save());
}

function isWaiverDocument(doc: JobDocument) {
  const normalized = (doc.document_type || "").trim().toLowerCase();
  return normalized === "waiver" || normalized === "signed completion";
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

    const emailRuntime = getPortalEmailRuntimeStatus("Customer document email");
    const supabaseRuntime = getSupabaseServiceRuntimeStatus("Customer document email validation");

    if (!supabaseRuntime.ready) {
      return privateJsonResponse({ error: "Supabase service credentials are not configured." }, { status: 500 });
    }

    if (!emailRuntime.ready) {
      return privateJsonResponse(
        { error: emailRuntime.detail },
        { status: 500 }
      );
    }

    const { id } = await context.params;
    const supabase = buildSupabaseServiceClient();

    const [
      { data: jobData, error: jobError },
      { data: docsData, error: docsError },
      { data: lineItemsData, error: lineItemsError },
    ] =
      await Promise.all([
        supabase
          .from("jobs")
          .select("id, customer_id, job_number, material_type, quantity, unit, install_address, install_date, arrival_window, customers(name, phone, email)")
          .eq("id", id)
          .single(),
        supabase
          .from("job_documents")
          .select("id, file_name, file_path, document_type")
          .eq("job_id", id)
          .order("created_at", { ascending: true }),
        supabase
          .from("job_line_items")
          .select(
            "id, job_id, line_order, material_type, material_label, quantity, unit, line_scope, line_details, include_in_packet, is_primary"
          )
          .eq("job_id", id)
          .order("line_order", { ascending: true }),
      ]);

    if (jobError || !jobData) {
      return privateJsonResponse({ error: "Job was not found." }, { status: 404 });
    }

    if (docsError) {
      return privateJsonResponse({ error: "Job documents could not be loaded." }, { status: 500 });
    }

    if (lineItemsError) {
      console.error("Customer document line item load error:", lineItemsError);
    }

    const job = jobData as unknown as CustomerDocumentJob;
    const customerName = cleanDisplayValue(job.customers?.name);
    if (!job.customer_id || !customerName) {
      return privateJsonResponse(
        { error: "Attach this job to a named customer before emailing customer documents." },
        { status: 400 }
      );
    }

    if (!cleanDisplayValue(job.install_address)) {
      return privateJsonResponse(
        { error: "Set the job install address before emailing customer documents. The customer address can be copied onto the job when it is the same work site." },
        { status: 400 }
      );
    }

    const targetEmail = cleanDisplayValue(job.customers?.email);

    if (!targetEmail) {
      return privateJsonResponse({ error: "No customer email is saved on this job." }, { status: 400 });
    }

    if (!isLikelyEmail(targetEmail)) {
      return privateJsonResponse({ error: "The saved customer email does not look valid." }, { status: 400 });
    }

    const materialSummary = summarizeJobMaterialLines(
      (lineItemsData as JobLineItem[]) ?? [],
      {
        material_type: job.material_type,
        quantity: job.quantity,
        unit: job.unit,
      }
    );
    const waiverDocs = ((docsData as JobDocument[]) || []).filter(isWaiverDocument);
    const documentPrefix = getJobDocumentStoragePrefix(id);
    const hasUnsafeWaiverPath = waiverDocs.some(
      (doc) => !isStoragePathWithinPrefix(doc.file_path, documentPrefix)
    );

    if (hasUnsafeWaiverPath) {
      return privateJsonResponse(
        { error: "Customer documents need review before they can be emailed." },
        { status: 500 }
      );
    }

    const attachments: Array<{ filename: string; content: string }> = [];

    for (const doc of waiverDocs) {
      const { data: fileData, error: downloadError } = await supabase.storage
        .from("job-documents")
        .download(doc.file_path);

      if (downloadError || !fileData) {
        console.error("Customer document download error:", downloadError);
        return privateJsonResponse(
          { error: `Could not attach ${doc.file_name}.` },
          { status: 500 }
        );
      }

      const fileBuffer = Buffer.from(await fileData.arrayBuffer());
      attachments.push({
        filename: sanitizeFileNamePart(doc.file_name) || "signed-waiver.pdf",
        content: fileBuffer.toString("base64"),
      });
    }

    if (attachments.length === 0) {
      const blankWaiver = await generateBlankWaiverPdf(job);
      attachments.push({
        filename: `job-${job.job_number || "customer"}-blank-waiver.pdf`,
        content: blankWaiver.toString("base64"),
      });
    }

    const leaveBehind = await generateCustomerLeaveBehindPdf({
      variant: "color",
      job: {
        jobNumber: job.job_number,
        customerName: job.customers?.name,
        installDate: job.install_date,
        materialType: materialSummary.materialSummary,
        quantity: materialSummary.quantitySummary === "--" ? null : materialSummary.quantitySummary,
        unit: null,
        installAddress: job.install_address,
      },
    });
    attachments.push({
      filename: `job-${job.job_number || "customer"}-next-step-guide.pdf`,
      content: leaveBehind.toString("base64"),
    });

    const emailCustomerName = customerName || "there";
    const jobNumber = job.job_number ? `#${job.job_number}` : "";
    const safeCustomerName = escapeHtml(emailCustomerName);
    const safeJobNumber = escapeHtml(jobNumber);

    await sendPortalEmail({
      to: targetEmail,
      subject: `Next Step Flooring documents ${jobNumber}`.trim(),
      text: [
        `Hi ${emailCustomerName},`,
        "",
        `Attached are your Next Step Flooring document(s)${jobNumber ? ` for job ${jobNumber}` : ""}.`,
        "",
        "Thank you again for choosing us.",
        "",
        "Next Step Flooring",
        `${OFFICE_PHONE}`,
      ].join("\n"),
      html: `
        <div style="font-family: Arial, Helvetica, sans-serif; color: #1f2933; line-height: 1.55;">
          <p>Hi ${safeCustomerName},</p>
          <p>Attached are your Next Step Flooring document(s)${safeJobNumber ? ` for job <strong>${safeJobNumber}</strong>` : ""}.</p>
          <p>Thank you again for choosing us.</p>
          <p>Next Step Flooring<br />${OFFICE_PHONE}</p>
        </div>
      `,
      attachments,
    });

    return privateJsonResponse({ ok: true });
  } catch (error) {
    console.error("Customer document email route error:", error);
    return privateJsonResponse({ error: "Failed to email customer documents." }, { status: 500 });
  }
}
