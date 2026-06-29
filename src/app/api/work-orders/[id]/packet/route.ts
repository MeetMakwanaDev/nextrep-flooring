import { NextRequest, NextResponse } from "next/server";
import { PDFFont, PDFDocument, PDFPage, StandardFonts, rgb } from "pdf-lib";
import { readFile } from "fs/promises";
import path from "path";
import { isMissingRelationError } from "@/lib/customer-financials";
import { generateCustomerLeaveBehindPdf } from "@/lib/customer-leave-behind-pdf";
import { getDisplayPhone } from "@/lib/contact-fields";
import { isLaborLineItem, summarizeJobMaterialLines } from "@/lib/job-material-lines";
import { isPaddingPoLike, isServicePoLike } from "@/lib/job-po";
import {
  drawKeyValue,
  drawPanel,
  drawParagraph,
  drawSectionTitle,
  wrapPdfText as wrapText,
} from "@/lib/pdf-drawing";
import { validateInstallerPacketReadiness } from "@/lib/server-packet-readiness";
import { requirePortalRequestRole } from "@/lib/server-portal-auth";
import {
  PRIVATE_NO_STORE_HEADERS,
  privateJsonResponse,
  privateNoStoreHeaders,
} from "@/lib/server-response";
import { buildSupabaseServiceClient, getSupabaseServiceRuntimeStatus } from "@/lib/server-supabase";
import { getJobDocumentStoragePrefix, isStoragePathWithinPrefix } from "@/lib/storage-path-policy";
import {
  formatPacketScopeLines as formatScopeLines,
  formatPacketDate as formatDate,
  getPacketJobPoInstallerName as getJobPoInstallerName,
  getPacketMaterialDetails,
  getVisibleInstallerInstructions,
  safePacketValue as safeValue,
  sortPacketJobPos as sortJobPoRows,
  type PacketMaterialDetails,
  type PacketScopeLine as ScopeLine,
} from "@/lib/work-order-packet-display";

type JobDocument = {
  id: string;
  job_id: string;
  file_name: string;
  file_path: string;
  document_type: string | null;
  include_on_work_order: boolean;
  created_at: string;
};

type JobLineItem = {
  id: string;
  job_id: string;
  job_po_id: string | null;
  line_order: number | null;
  material_type: string | null;
  material_label: string | null;
  quantity: number | null;
  unit: string | null;
  line_scope: string | null;
  line_details: string | null;
  include_in_packet: boolean;
  is_primary: boolean;
  color_name?: string | null;
  material_location?: string | null;
  received_date?: string | null;
};

type JobPoRow = {
  id: string;
  job_id: string;
  po_number: string | null;
  po_type: string | null;
  material_type: string | null;
  material_label: string | null;
  status: string | null;
  installer_id: string | null;
  schedule_date: string | null;
  arrival_window: string | null;
  route_order: number | null;
  include_in_packet: boolean | null;
  notes: string | null;
  created_at: string | null;
  installers?:
    | {
        id: string;
        name: string | null;
      }
    | {
        id: string;
        name: string | null;
      }[]
    | null;
};

type JobScheduleEntry = {
  id: string;
  job_id: string;
  installer_id: string | null;
  schedule_date: string;
  arrival_window: string | null;
  route_order: number | null;
  stop_label: string | null;
  is_active: boolean;
  notes: string | null;
  installers?: {
    id: string;
    name: string | null;
  } | null;
};

type WorkOrderJob = {
  id: string;
  customer_id: string | null;
  installer_id: string | null;
  job_number: number | null;
  job_type: string | null;
  material_type: string | null;
  material_details: string | null;
  material_location: string | null;
  quantity: number | null;
  unit: string | null;
  install_address: string | null;
  install_date: string | null;
  arrival_window: string | null;
  status: string | null;
  installer_instructions: string | null;
  rip_haul_required: boolean | null;
  rip_haul_quantity: number | null;
  furniture_required: boolean | null;
  furniture_details: string | null;
  floor_prep_required: boolean | null;
  floor_prep_details: string | null;
  is_multi_day?: boolean | null;
  multi_day_count?: number | null;
  customers?: {
    id: string;
    name: string | null;
    phone: string | null;
    email: string | null;
    address: string | null;
    city: string | null;
    state: string | null;
    zip: string | null;
  } | null;
  installers?: {
    id: string;
    name: string | null;
  } | null;
};

type PacketSupabaseClient = {
  storage: {
    from: (bucket: string) => {
      createSignedUrl: (
        filePath: string,
        expiresIn: number
      ) => Promise<{
        data: {
          signedUrl?: string | null;
        } | null;
      }>;
    };
  };
};

const SERVICE_LINE_SCOPE = "Service";

const OFFICE_PHONE = "203 753 9700";
const OFFICE_EMAIL = "adamk@nxtstepflooring.com";
const OFFICE_ADDRESS = "1604 Thomaston Ave, Waterbury, CT 06704";
const PDF_RESPONSE_HEADERS = privateNoStoreHeaders({
  "Content-Type": "application/pdf",
});
const ERROR_RESPONSE_HEADERS = PRIVATE_NO_STORE_HEADERS;

function getServicePoNumber(job: WorkOrderJob, jobPoRows: JobPoRow[] = []) {
  const servicePoNumber = sortJobPoRows(jobPoRows)
    .map((po) => safeValue(po.po_number))
    .find(Boolean);
  if (servicePoNumber) return servicePoNumber;

  const jobNumber = String(job.job_number ?? "").trim();
  return jobNumber ? `${jobNumber}-S` : "Service";
}

function isServiceLineItem(item: JobLineItem, jobPoById?: Map<string, JobPoRow>) {
  const linkedPo = item.job_po_id ? jobPoById?.get(item.job_po_id) : null;
  const poType = safeValue(linkedPo?.po_type).toLowerCase();
  const poLabel = safeValue(linkedPo?.material_label || linkedPo?.material_type).toLowerCase();
  const scope = safeValue(item.line_scope).toLowerCase();
  const label = safeValue(item.material_label).toLowerCase();

  return (
    poType === "service" ||
    poLabel === "service" ||
    scope === SERVICE_LINE_SCOPE.toLowerCase() ||
    label.startsWith("service po")
  );
}

function sortActiveScheduleEntries(entries: JobScheduleEntry[]) {
  return [...entries]
    .filter((entry) => entry.is_active !== false)
    .sort((a, b) => a.schedule_date.localeCompare(b.schedule_date));
}

function getPrimaryScheduleEntry(entries: JobScheduleEntry[]) {
  const sorted = sortActiveScheduleEntries(entries);
  return sorted[0] ?? null;
}

function getDisplayInstallDate(job: WorkOrderJob, entries: JobScheduleEntry[], jobPoRows: JobPoRow[] = []) {
  const poScheduleDate = sortJobPoRows(jobPoRows).find((po) => safeValue(po.schedule_date))?.schedule_date;
  if (poScheduleDate) return poScheduleDate;
  return getPrimaryScheduleEntry(entries)?.schedule_date ?? job.install_date ?? null;
}

function getDisplayArrivalWindow(job: WorkOrderJob, entries: JobScheduleEntry[], jobPoRows: JobPoRow[] = []) {
  const poArrivalWindow = sortJobPoRows(jobPoRows).map((po) => safeValue(po.arrival_window)).find(Boolean);
  if (poArrivalWindow) return poArrivalWindow;
  return (
    safeValue(getPrimaryScheduleEntry(entries)?.arrival_window) ||
    safeValue(job.arrival_window) ||
    ""
  );
}

function getDisplayInstallerName(job: WorkOrderJob, entries: JobScheduleEntry[], jobPoRows: JobPoRow[] = []) {
  const poInstaller = sortJobPoRows(jobPoRows).map(getJobPoInstallerName).find(Boolean);
  if (poInstaller) return poInstaller;
  return (
    safeValue(getPrimaryScheduleEntry(entries)?.installers?.name) ||
    safeValue(job.installers?.name) ||
    "Unassigned"
  );
}

function drawMaterialDetailsPanel(
  page: PDFPage,
  details: PacketMaterialDetails,
  x: number,
  yTop: number,
  width: number,
  height: number,
  font: PDFFont,
  boldFont: PDFFont
) {
  drawPanel(page, x, yTop, width, height);
  page.drawText("Material Details", {
    x: x + 12,
    y: yTop - 20,
    size: 10,
    font: boldFont,
    color: rgb(0.1, 0.1, 0.1),
  });
  let cursorY = yTop - 38;
  const visibleLines = details.lines.slice(0, 2);

  visibleLines.forEach((line, index) => {
    const wrappedLine = wrapText(line, index === 0 ? boldFont : font, index === 0 ? 8.2 : 7.8, width - 26)[0] || line;
    page.drawText(wrappedLine, {
      x: x + 12,
      y: cursorY,
      size: index === 0 ? 8.2 : 7.8,
      font: index === 0 ? boldFont : font,
      color: rgb(0.18, 0.18, 0.18),
    });
    cursorY -= 11;
  });

  if (details.lines.length > visibleLines.length) {
    page.drawText("See Material Details Continued page.", {
      x: x + 12,
      y: cursorY,
      size: 7.6,
      font,
      color: rgb(0.42, 0.42, 0.42),
    });
  }

  const bannerHeight = 24;
  const bannerX = x + 12;
  const bannerY = yTop - height + 12;
  const bannerWidth = width - 24;

  page.drawRectangle({
    x: bannerX,
    y: bannerY,
    width: bannerWidth,
    height: bannerHeight,
    color: rgb(0.95, 0.96, 0.96),
    borderWidth: 0.8,
    borderColor: rgb(0.82, 0.84, 0.84),
  });
  page.drawText("MATERIAL LOCATION", {
    x: bannerX + 10,
    y: bannerY + 14,
    size: 6.4,
    font: boldFont,
    color: rgb(0.4, 0.45, 0.48),
  });

  const locationLines = wrapText(details.location, boldFont, 8.2, bannerWidth - 20).slice(0, 1);
  page.drawText(locationLines[0] || "Not specified", {
    x: bannerX + 10,
    y: bannerY + 5,
    size: 8.2,
    font: boldFont,
    color: rgb(0.1, 0.12, 0.14),
  });
}

function appendMaterialDetailsContinuationPages(
  packet: PDFDocument,
  details: PacketMaterialDetails,
  font: PDFFont,
  boldFont: PDFFont
) {
  if (details.lines.length <= 2) return;

  let remainingLines: ScopeLine[] = details.lines.map((line) => ({
    title: line,
    quantity: "",
    detail: "",
  }));
  let nextLineNumber = 1;
  let guard = 0;

  while (remainingLines.length > 0 && guard < 8) {
    guard += 1;
    const page = packet.addPage([612, 792]);
    const height = page.getSize().height;

    drawSummaryPill(page, "Material Location", details.location, 40, height - 42, 220, font, boldFont);

    const draw = drawScopeSection(
      page,
      remainingLines,
      40,
      height - 96,
      532,
      650,
      font,
      boldFont,
      {
        title: guard === 1 ? "Material Details Continued" : "Material Details",
        startLineNumber: nextLineNumber,
      }
    );

    if (draw.rendered === 0 && draw.remaining.length === remainingLines.length) {
      break;
    }

    remainingLines = draw.remaining;
    nextLineNumber = draw.nextLineNumber;
  }
}

function drawScopeSection(
  page: PDFPage,
  lines: ScopeLine[],
  x: number,
  yTop: number,
  width: number,
  height: number,
  font: PDFFont,
  boldFont: PDFFont,
  options: {
    title?: string;
    startLineNumber?: number;
  } = {}
) {
  drawPanel(page, x, yTop, width, height);
  page.drawText(options.title || "PO / Scope", {
    x: x + 12,
    y: yTop - 16,
    size: 10.5,
    font: boldFont,
    color: rgb(0.1, 0.1, 0.1),
  });

  let cursorY = yTop - 36;
  const footerY = yTop - height + 12;
  const quantityWidth = 66;
  const titleX = x + 14;
  const titleWidth = width - 34 - quantityWidth;
  const detailX = x + 24;
  const detailWidth = width - 44 - quantityWidth;
  let rendered = 0;
  let visibleLineNumber = options.startLineNumber ?? 1;

  function getRequiredHeight(line: ScopeLine, index: number) {
    const titleText = line.isGroupHeader ? line.title : `${visibleLineNumber + index}. ${line.title}`;
    const titleSize = line.isGroupHeader ? 8 : 8.25;
    const detailSize = line.isGroupHeader ? 7.2 : 7.6;
    const titleLines = wrapText(titleText, boldFont, titleSize, titleWidth);
    const detailLines = line.detail ? wrapText(line.detail, font, detailSize, detailWidth) : [];
    return (
      titleLines.length * 8.8 +
      (detailLines.length > 0 ? 1.5 + detailLines.length * 8 : 0) +
      (line.isGroupHeader ? 3 : 4)
    );
  }

  for (const [index, line] of lines.entries()) {
    const titleText = line.isGroupHeader ? line.title : `${visibleLineNumber}. ${line.title}`;
    const titleSize = line.isGroupHeader ? 8 : 8.25;
    const detailSize = line.isGroupHeader ? 7.2 : 7.6;
    const titleLines = wrapText(titleText, boldFont, titleSize, titleWidth);
    const detailLines = line.detail ? wrapText(line.detail, font, detailSize, detailWidth) : [];
    const requiredHeight =
      titleLines.length * 8.8 +
      (detailLines.length > 0 ? 1.5 + detailLines.length * 8 : 0) +
      (line.isGroupHeader ? 3 : 4);
    const orphanProtectionHeight =
      line.isGroupHeader && lines[index + 1] ? getRequiredHeight(lines[index + 1], 0) : 0;

    if (cursorY - requiredHeight - orphanProtectionHeight < footerY) {
      return {
        remaining: lines.slice(index),
        nextLineNumber: visibleLineNumber,
        rendered,
      };
    }

    if (line.isGroupHeader) {
      page.drawRectangle({
        x: x + 10,
        y: cursorY - requiredHeight + 3,
        width: width - 20,
        height: requiredHeight + 3,
        color: rgb(0.965, 0.965, 0.965),
      });
    }

    titleLines.forEach((titleLine, titleIndex) => {
      page.drawText(titleLine, {
        x: titleX,
        y: cursorY - titleIndex * 8.8,
        size: titleSize,
        font: boldFont,
        color: line.isGroupHeader ? rgb(0.22, 0.22, 0.22) : rgb(0.1, 0.1, 0.1),
      });
    });

    if (line.quantity && !line.isGroupHeader) {
      const pillWidth = quantityWidth - 8;
      const pillX = x + width - pillWidth - 12;
      const pillY = cursorY - 8.5;
      page.drawRectangle({
        x: pillX,
        y: pillY,
        width: pillWidth,
        height: 13,
        borderWidth: 1,
        borderColor: rgb(0.84, 0.84, 0.84),
        color: rgb(0.985, 0.985, 0.985),
      });
      page.drawText(line.quantity, {
        x: pillX + 6,
        y: pillY + 3.2,
        size: 7.6,
        font: boldFont,
        color: rgb(0.15, 0.15, 0.15),
      });
    }

    cursorY -= titleLines.length * 8.8 + 1.5;

    detailLines.forEach((detailLine) => {
      page.drawText(detailLine, {
        x: detailX,
        y: cursorY,
        size: detailSize,
        font,
        color: rgb(0.28, 0.28, 0.28),
      });
      cursorY -= 8;
    });

    cursorY -= line.isGroupHeader ? 2 : 4;
    if (!line.isGroupHeader) {
      visibleLineNumber += 1;
      rendered += 1;
    }
  }

  if (rendered === 0) {
    page.drawText("No scope lines were provided for this job.", {
      x: x + 14,
      y: yTop - 48,
      size: 9.25,
      font,
      color: rgb(0.42, 0.42, 0.42),
    });
  }

  return {
    remaining: [] as ScopeLine[],
    nextLineNumber: visibleLineNumber,
    rendered,
  };
}

async function appendCustomerLeaveBehindPage(
  packet: PDFDocument,
  job: WorkOrderJob,
  lineItems: JobLineItem[]
) {
  const materialSummary = summarizeJobMaterialLines(lineItems, {
    material_type: job.material_type,
    quantity: job.quantity,
    unit: job.unit,
    material_details: job.material_details,
  });
  const leaveBehindBytes = await generateCustomerLeaveBehindPdf({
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
  const leaveBehind = await PDFDocument.load(leaveBehindBytes);
  const copiedPages = await packet.copyPages(leaveBehind, leaveBehind.getPageIndices());
  copiedPages.forEach((page) => packet.addPage(page));
}

async function fetchArrayBuffer(url: string) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed to fetch attachment: ${res.status}`);
  return await res.arrayBuffer();
}

function sortDocsForPacket(docs: JobDocument[]) {
  const priority = (doc: JobDocument) => {
    const type = (doc.document_type || "").toLowerCase();
    if (type === "floor plan") return 0;
    if (type === "photo") return 1;
    if (type === "customer document") return 2;
    if (type === "signed completion") return 3;
    if (type === "other") return 4;
    if (type === "internal document") return 5;
    return 6;
  };

  return [...docs].sort((a, b) => {
    const diff = priority(a) - priority(b);
    if (diff !== 0) return diff;
    return a.created_at.localeCompare(b.created_at);
  });
}

async function appendStorageDocuments(
  packet: PDFDocument,
  docs: JobDocument[],
  supabase: PacketSupabaseClient,
  boldFont: PDFFont
) {
  for (const doc of docs) {
    const { data: signed } = await supabase.storage
      .from("job-documents")
      .createSignedUrl(doc.file_path, 60 * 30);

    if (!signed?.signedUrl) continue;

    const bytes = await fetchArrayBuffer(signed.signedUrl);
    const lower = doc.file_name.toLowerCase();

    if (lower.endsWith(".pdf")) {
      const srcPdf = await PDFDocument.load(bytes);
      const copiedPages = await packet.copyPages(srcPdf, srcPdf.getPageIndices());
      copiedPages.forEach((page) => packet.addPage(page));
      continue;
    }

    if (
      lower.endsWith(".jpg") ||
      lower.endsWith(".jpeg") ||
      lower.endsWith(".png")
    ) {
      const imagePage = packet.addPage([612, 792]);
      const image = lower.endsWith(".png")
        ? await packet.embedPng(bytes)
        : await packet.embedJpg(bytes);

      imagePage.drawText(doc.file_name, {
        x: 40,
        y: 758,
        size: 11,
        font: boldFont,
        color: rgb(0.1, 0.1, 0.1),
      });

      const imgDims = image.scale(1);
      const maxWidth = 532;
      const maxHeight = 680;
      const scale = Math.min(maxWidth / imgDims.width, maxHeight / imgDims.height, 1);
      const drawWidth = imgDims.width * scale;
      const drawHeight = imgDims.height * scale;

      imagePage.drawImage(image, {
        x: (612 - drawWidth) / 2,
        y: (720 - drawHeight) / 2,
        width: drawWidth,
        height: drawHeight,
      });
    }
  }
}

function drawSummaryPill(
  page: PDFPage,
  label: string,
  value: string,
  x: number,
  yTop: number,
  width: number,
  font: PDFFont,
  boldFont: PDFFont
) {
  page.drawText(label.toUpperCase(), {
    x,
    y: yTop - 12,
    size: 6.8,
    font: boldFont,
    color: rgb(0.45, 0.45, 0.45),
  });

  const displayValue = value || "Not set";
  const valueLines = wrapText(displayValue, font, 10.4, width);
  page.drawText(valueLines[0] || "Not set", {
    x,
    y: yTop - 28,
    size: 10.4,
    font,
    color: rgb(0.1, 0.1, 0.1),
  });

  page.drawRectangle({
    x,
    y: yTop - 36,
    width,
    height: 0.6,
    color: rgb(0.82, 0.82, 0.82),
  });
}

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requirePortalRequestRole(request, "office_staff");

    if (!auth.ok) {
      return privateJsonResponse({ error: auth.error }, { status: auth.status });
    }

    const { id } = await context.params;
    const dispatchDate = request.nextUrl.searchParams.get("dispatchDate")?.trim() || "";
    const mode = request.nextUrl.searchParams.get("mode")?.trim() || "packet";
    const scope = request.nextUrl.searchParams.get("scope")?.trim().toLowerCase() || "";
    const requestedPoId = request.nextUrl.searchParams.get("poId")?.trim() || "";
    const requestedPoNumber = request.nextUrl.searchParams.get("poNumber")?.trim() || "";
    const workOrderOnly = mode === "work-order";
    const serviceOnly = scope === "service" || mode === "service";

    if (!workOrderOnly) {
      const readiness = await validateInstallerPacketReadiness([id], {
        context: "Installer packet generation",
        dispatchDate,
        allowUnassignedInstaller: true,
      });

      if (!readiness.ok) {
        return new NextResponse(readiness.error, {
          status: readiness.status,
          headers: ERROR_RESPONSE_HEADERS,
        });
      }
    }

    const supabaseRuntime = getSupabaseServiceRuntimeStatus(
      workOrderOnly ? "Work order generation" : "Installer packet generation"
    );

    if (!supabaseRuntime.ready) {
      return new NextResponse(
        "Missing SUPABASE_SERVICE_ROLE_KEY or NEXT_PUBLIC_SUPABASE_URL.",
        { status: 500, headers: ERROR_RESPONSE_HEADERS }
      );
    }

    const supabase = buildSupabaseServiceClient();

    const docsPromise = workOrderOnly
      ? Promise.resolve({ data: [] as JobDocument[], error: null })
      : supabase
          .from("job_documents")
          .select("*")
          .eq("job_id", id)
          .order("created_at", { ascending: true });

    const [
      { data: jobData, error: jobError },
      { data: docsData, error: docsError },
      { data: lineItemsData, error: lineItemsError },
      { data: scheduleEntriesData, error: scheduleEntriesError },
      { data: jobPoData, error: jobPoError },
    ] = await Promise.all([
      supabase
        .from("jobs")
        .select("*, customers(id, name, phone, email, address, city, state, zip), installers(id, name)")
        .eq("id", id)
        .single(),
      docsPromise,
      supabase
        .from("job_line_items")
        .select("*")
        .eq("job_id", id)
        .order("line_order", { ascending: true }),
      supabase
        .from("job_schedule_entries")
        .select("*, installers(id, name)")
        .eq("job_id", id)
        .order("schedule_date", { ascending: true }),
      supabase
        .from("job_pos")
        .select(
          "id, job_id, po_number, po_type, material_type, material_label, status, installer_id, schedule_date, arrival_window, route_order, include_in_packet, notes, created_at, installers(id, name)"
        )
        .eq("job_id", id)
        .order("route_order", { ascending: true })
        .order("created_at", { ascending: true }),
    ]);

    if (jobError || !jobData) {
      return new NextResponse("Work order job not found.", {
        status: 404,
        headers: ERROR_RESPONSE_HEADERS,
      });
    }

    if (
      docsError ||
      lineItemsError ||
      scheduleEntriesError ||
      (jobPoError && !isMissingRelationError(jobPoError, "job_pos"))
    ) {
      return new NextResponse("Failed to load packet details.", {
        status: 500,
        headers: ERROR_RESPONSE_HEADERS,
      });
    }

    const job = jobData as WorkOrderJob;
    const packetDocs = ((docsData as JobDocument[]) ?? []).filter((doc) => {
      const type = (doc.document_type || "").toLowerCase();
      return doc.include_on_work_order || type === "floor plan";
    });
    const docs = sortDocsForPacket(packetDocs);
    const documentPrefix = getJobDocumentStoragePrefix(id);
    const hasUnsafeDocumentPath = docs.some(
      (doc) => !isStoragePathWithinPrefix(doc.file_path, documentPrefix)
    );

    if (hasUnsafeDocumentPath) {
      return new NextResponse(
        "Packet documents need review before this packet can be generated.",
        { status: 500, headers: ERROR_RESPONSE_HEADERS }
      );
    }

    const lineItems = (lineItemsData as JobLineItem[]) ?? [];
    const jobPosRows = jobPoError ? [] : ((jobPoData as JobPoRow[]) ?? []);
    const jobPoById = new Map(jobPosRows.map((po) => [po.id, po]));
    const selectedJobPo =
      requestedPoId || requestedPoNumber
        ? jobPosRows.find(
            (po) =>
              (requestedPoId && po.id === requestedPoId) ||
              (requestedPoNumber && safeValue(po.po_number) === requestedPoNumber)
          ) ?? null
        : null;
    if ((requestedPoId || requestedPoNumber) && !selectedJobPo) {
      return new NextResponse("Selected PO packet could not be found.", {
        status: 404,
        headers: ERROR_RESPONSE_HEADERS,
      });
    }

    const selectedPoLineItems = selectedJobPo
      ? lineItems.filter((item) => item.job_po_id === selectedJobPo.id)
      : [];
    const selectedPoMaterialCompanionItems =
      selectedJobPo && !isPaddingPoLike(selectedJobPo) && !isServicePoLike(selectedJobPo)
      ? lineItems.filter((item) => {
          if (!item.job_po_id || item.job_po_id === selectedJobPo.id) return false;
          if (isLaborLineItem(item)) return false;
          const linkedPo = jobPoById.get(item.job_po_id);
          return isPaddingPoLike(linkedPo);
        })
      : [];
    const packetLineItems = selectedJobPo
      ? [...selectedPoLineItems, ...selectedPoMaterialCompanionItems]
      : serviceOnly
        ? lineItems.filter((item) => isServiceLineItem(item, jobPoById))
        : lineItems;
    const packetJobPosRows = selectedJobPo
      ? [selectedJobPo]
      : serviceOnly
        ? jobPosRows.filter(
            (po) =>
              safeValue(po.po_type).toLowerCase() === "service" ||
              packetLineItems.some((item) => item.job_po_id === po.id)
          )
        : jobPosRows;
    const scheduleEntries = (scheduleEntriesData as JobScheduleEntry[]) ?? [];

    if (serviceOnly && packetLineItems.length === 0) {
      return new NextResponse("No service PO lines are available for this job.", {
        status: 404,
        headers: ERROR_RESPONSE_HEADERS,
      });
    }

    const floorPlanDocs = docs.filter(
      (doc) => (doc.document_type || "").toLowerCase() === "floor plan"
    );

    const packet = await PDFDocument.create();
    const font = await packet.embedFont(StandardFonts.Helvetica);
    const boldFont = await packet.embedFont(StandardFonts.HelveticaBold);

    const page = packet.addPage([612, 792]);
    const { height } = page.getSize();

    try {
      const logoPath = path.join(process.cwd(), "public", "next-step-logo.png");
      const logoBytes = await readFile(logoPath);
      const logoImage = await packet.embedPng(logoBytes);

      const logoDims = logoImage.scale(1);
      const maxLogoWidth = 46;
      const maxLogoHeight = 46;
      const logoScale = Math.min(
        maxLogoWidth / logoDims.width,
        maxLogoHeight / logoDims.height,
        1
      );

      page.drawImage(logoImage, {
        x: 40,
        y: height - 62,
        width: logoDims.width * logoScale,
        height: logoDims.height * logoScale,
      });
    } catch (error) {
      console.error("Logo embed failed:", error);
    }

    page.drawText("Next Step Flooring", {
      x: 96,
      y: height - 29,
      size: 17,
      font: boldFont,
      color: rgb(0.05, 0.05, 0.05),
    });

    page.drawText(OFFICE_ADDRESS, {
      x: 96,
      y: height - 43,
      size: 8,
      font,
      color: rgb(0.35, 0.35, 0.35),
    });

    page.drawText(`${OFFICE_PHONE}  |  ${OFFICE_EMAIL}`, {
      x: 96,
      y: height - 54,
      size: 8,
      font,
      color: rgb(0.35, 0.35, 0.35),
    });

    page.drawRectangle({
      x: 40,
      y: height - 86,
      width: 532,
      height: 12,
      color: rgb(0.12, 0.12, 0.12),
    });

    const selectedPoNumber = safeValue(selectedJobPo?.po_number);
    const workOrderTitle = selectedJobPo
      ? `${selectedPoNumber || "PO"} WORK ORDER`
      : serviceOnly
        ? "SERVICE WORK ORDER"
        : "INSTALL WORK ORDER";
    const titleWidth = boldFont.widthOfTextAtSize(workOrderTitle, 9);
    page.drawText(workOrderTitle, {
      x: 306 - titleWidth / 2,
      y: height - 82.5,
      size: 9,
      font: boldFont,
      color: rgb(1, 1, 1),
    });

    const displayInstallDate = getDisplayInstallDate(job, scheduleEntries, packetJobPosRows);
    const displayArrivalWindow = getDisplayArrivalWindow(job, scheduleEntries, packetJobPosRows);
    const displayInstallerName = getDisplayInstallerName(job, scheduleEntries, packetJobPosRows);
    const activeScheduleEntries = sortActiveScheduleEntries(scheduleEntries);
    const plannedDayCount =
      activeScheduleEntries.length > 0
        ? activeScheduleEntries.length
        : job.is_multi_day
          ? Number(job.multi_day_count ?? 1) || 1
          : 1;

    drawSummaryPill(
      page,
      selectedJobPo ? "PO" : serviceOnly ? "Service PO" : "Job #",
      selectedJobPo
        ? selectedPoNumber
        : serviceOnly
          ? getServicePoNumber(job, packetJobPosRows)
          : String(job.job_number ?? ""),
      40,
      height - 96,
      120,
      font,
      boldFont
    );
    drawSummaryPill(
      page,
      "Install Date",
      formatDate(displayInstallDate) || "Not set",
      176,
      height - 96,
      120,
      font,
      boldFont
    );
    drawSummaryPill(
      page,
      "Arrival",
      displayArrivalWindow || "Not set",
      312,
      height - 96,
      120,
      font,
      boldFont
    );
    drawSummaryPill(
      page,
      "Installer",
      displayInstallerName,
      448,
      height - 96,
      124,
      font,
      boldFont
    );

    const resolvedInstallAddress =
      safeValue(job.install_address) ||
      [safeValue(job.customers?.address), safeValue(job.customers?.city), safeValue(job.customers?.state), safeValue(job.customers?.zip)]
        .filter(Boolean)
        .join(", ");

    const customerTop = height - 126;
    drawSectionTitle(page, "Customer / Site", 52, customerTop - 18, boldFont);
    let customerY = customerTop - 42;
    customerY = drawKeyValue(
      page,
      "Customer",
      safeValue(job.customers?.name),
      52,
      customerY,
      58,
      178,
      font,
      boldFont
    );
    customerY = drawKeyValue(
      page,
      "Phone",
      getDisplayPhone(job.customers?.phone) || "--",
      52,
      customerY,
      58,
      178,
      font,
      boldFont
    );
    customerY = drawKeyValue(
      page,
      "Email",
      safeValue(job.customers?.email),
      52,
      customerY,
      58,
      178,
      font,
      boldFont
    );
    drawKeyValue(
      page,
      "Install To",
      resolvedInstallAddress,
      52,
      customerY,
      58,
      178,
      font,
      boldFont
    );

    drawSectionTitle(page, "Run Plan", 332, customerTop - 18, boldFont);
    let scheduleY = customerTop - 42;
    scheduleY = drawKeyValue(
      page,
      "Status",
      safeValue(job.status),
      332,
      scheduleY,
      72,
      158,
      font,
      boldFont
    );
    scheduleY = drawKeyValue(
      page,
      "Job Type",
      serviceOnly ? "Service" : safeValue(job.job_type),
      332,
      scheduleY,
      72,
      158,
      font,
      boldFont
    );
    scheduleY = drawKeyValue(
      page,
      "Multi-Day",
      plannedDayCount > 1 ? "Yes" : "No",
      332,
      scheduleY,
      72,
      158,
      font,
      boldFont
    );
    drawKeyValue(
      page,
      "Planned Days",
      String(plannedDayCount),
      332,
      scheduleY,
      72,
      158,
      font,
      boldFont
    );

    const scopeLines = formatScopeLines(job, packetLineItems, packetJobPosRows);
    const firstScopeDraw = drawScopeSection(page, scopeLines, 40, height - 244, 532, 352, font, boldFont, {
      title: "Install Details / PO Scope",
    });
    let remainingScopeLines = firstScopeDraw.remaining;
    let nextScopeLineNumber = firstScopeDraw.nextLineNumber;
    let scopeContinuationGuard = 0;

    while (remainingScopeLines.length > 0 && scopeContinuationGuard < 8) {
      scopeContinuationGuard += 1;
      const scopePage = packet.addPage([612, 792]);
      const scopePageHeight = scopePage.getSize().height;
      const scopeDraw = drawScopeSection(
        scopePage,
        remainingScopeLines,
        40,
        scopePageHeight - 42,
        532,
        700,
        font,
        boldFont,
        {
          title: "PO / Scope Continued",
          startLineNumber: nextScopeLineNumber,
        }
      );

      if (scopeDraw.rendered === 0 && scopeDraw.remaining.length === remainingScopeLines.length) {
        break;
      }

      remainingScopeLines = scopeDraw.remaining;
      nextScopeLineNumber = scopeDraw.nextLineNumber;
    }

    const installerNotes = getVisibleInstallerInstructions(job.installer_instructions);
    const materialDetails = getPacketMaterialDetails(job, packetLineItems, jobPosRows);

    drawMaterialDetailsPanel(page, materialDetails, 40, height - 636, 252, 88, font, boldFont);
    appendMaterialDetailsContinuationPages(packet, materialDetails, font, boldFont);

    drawPanel(page, 320, height - 636, 252, 88);
    page.drawText("Installer Notes", {
      x: 332,
      y: height - 654,
      size: 10,
      font: boldFont,
      color: rgb(0.1, 0.1, 0.1),
    });
    drawParagraph(
      page,
      safeValue(installerNotes) || "No installer notes provided.",
      332,
      height - 670,
      224,
      font,
      8,
      9.5
    );

    if (!workOrderOnly) {
      await appendStorageDocuments(packet, floorPlanDocs, supabase, boldFont);

      const finalPage = packet.addPage([612, 792]);

      finalPage.drawText("Completion, Warranty & Sign-Off", {
        x: 40,
        y: 744,
        size: 20,
        font: boldFont,
        color: rgb(0.05, 0.05, 0.05),
      });

    finalPage.drawText(`Job #: ${job.job_number ?? ""}`, {
      x: 40,
      y: 720,
      size: 11,
      font,
      color: rgb(0.25, 0.25, 0.25),
    });

    if (safeValue(job.customers?.name)) {
      finalPage.drawText(`Customer: ${safeValue(job.customers?.name)}`, {
        x: 150,
        y: 720,
        size: 11,
        font,
        color: rgb(0.25, 0.25, 0.25),
      });
    }

    drawPanel(finalPage, 40, 680, 532, 122);
    drawSectionTitle(finalPage, "Customer Completion Acknowledgment", 52, 662, boldFont);
    drawParagraph(
      finalPage,
      "By signing below, the customer confirms the work was completed or notes any remaining items in the completion notes area. If there is an issue, damage, or concern, contact the office before outside repairs are arranged.",
      52,
      638,
      500,
      font,
      10,
      14
    );

    finalPage.drawText("Customer Signature", {
      x: 52,
      y: 580,
      size: 10,
      font: boldFont,
      color: rgb(0.2, 0.2, 0.2),
    });
    finalPage.drawLine({
      start: { x: 52, y: 566 },
      end: { x: 282, y: 566 },
      thickness: 1,
      color: rgb(0.35, 0.35, 0.35),
    });

    finalPage.drawText("Date", {
      x: 330,
      y: 580,
      size: 10,
      font: boldFont,
      color: rgb(0.2, 0.2, 0.2),
    });
    finalPage.drawLine({
      start: { x: 330, y: 566 },
      end: { x: 560, y: 566 },
      thickness: 1,
      color: rgb(0.35, 0.35, 0.35),
    });

    drawPanel(finalPage, 40, 530, 532, 82);
    drawSectionTitle(finalPage, "Installer Sign-Off", 52, 512, boldFont);

    finalPage.drawText("Installer Signature", {
      x: 52,
      y: 472,
      size: 10,
      font: boldFont,
      color: rgb(0.2, 0.2, 0.2),
    });
    finalPage.drawLine({
      start: { x: 52, y: 458 },
      end: { x: 282, y: 458 },
      thickness: 1,
      color: rgb(0.35, 0.35, 0.35),
    });

    finalPage.drawText("Date", {
      x: 330,
      y: 472,
      size: 10,
      font: boldFont,
      color: rgb(0.2, 0.2, 0.2),
    });
    finalPage.drawLine({
      start: { x: 330, y: 458 },
      end: { x: 560, y: 458 },
      thickness: 1,
      color: rgb(0.35, 0.35, 0.35),
    });

    drawPanel(finalPage, 40, 420, 532, 152);
    drawSectionTitle(finalPage, "Completion Notes / Exceptions", 52, 402, boldFont);
    finalPage.drawRectangle({
      x: 52,
      y: 282,
      width: 508,
      height: 92,
      borderWidth: 1,
      borderColor: rgb(0.8, 0.8, 0.8),
    });

    drawPanel(finalPage, 40, 250, 532, 146);
    drawSectionTitle(finalPage, "Warranty / Claim Guidance", 52, 232, boldFont);
    drawParagraph(
      finalPage,
      "Labor is warranted for one year for installation-related issues only. Any concerns regarding workmanship, damage, or related claims should be reported to the office promptly. Do not arrange outside repairs or modifications before contacting the office. If there is property damage, a jobsite incident, or an injury, notify the office immediately so the matter can be documented and routed appropriately.",
      52,
      208,
      500,
      font,
      10,
      14
    );

    finalPage.drawText("Office Contact", {
      x: 40,
      y: 82,
      size: 12,
      font: boldFont,
      color: rgb(0.1, 0.1, 0.1),
    });
    finalPage.drawText(`Next Step Flooring  |  ${OFFICE_PHONE}  |  ${OFFICE_EMAIL}`, {
      x: 40,
      y: 62,
      size: 9.5,
      font,
      color: rgb(0.25, 0.25, 0.25),
    });

      await appendCustomerLeaveBehindPage(packet, job, packetLineItems);
    }

    const pdfBytes = await packet.save();
    const selectedPoFileName = selectedPoNumber
      ? `po-${selectedPoNumber.replace(/[^a-z0-9-]+/gi, "-").toLowerCase()}`
      : "";
    const fileBaseName = selectedJobPo
      ? selectedPoFileName || "po-packet"
      : serviceOnly
        ? "service-packet"
        : workOrderOnly
          ? "work-order-only"
          : "installer-packet";

    return new NextResponse(Buffer.from(pdfBytes), {
      status: 200,
      headers: {
        ...PDF_RESPONSE_HEADERS,
        "Content-Disposition": `inline; filename="${fileBaseName}-${job.job_number ?? id}.pdf"`,
      },
    });
  } catch (error) {
    console.error(error);
    const mode = request.nextUrl.searchParams.get("mode")?.trim() || "packet";
    const scope = request.nextUrl.searchParams.get("scope")?.trim().toLowerCase() || "";
    const label = scope === "service" || mode === "service" ? "service packet" : mode === "work-order" ? "work order" : "packet";
    return new NextResponse(`Failed to generate ${label} PDF.`, {
      status: 500,
      headers: ERROR_RESPONSE_HEADERS,
    });
  }
}
