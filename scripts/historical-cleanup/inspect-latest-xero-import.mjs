import fs from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";

const repoRoot = process.cwd();

function readEnvFile(filePath) {
  const env = {};
  const raw = fs.readFileSync(filePath, "utf8");

  raw.split(/\r?\n/).forEach((line) => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#") || !trimmed.includes("=")) return;

    const index = trimmed.indexOf("=");
    const key = trimmed.slice(0, index).trim();
    const value = trimmed.slice(index + 1).trim().replace(/^['"]|['"]$/g, "");
    env[key] = value;
  });

  return env;
}

function clean(value) {
  return String(value || "").trim();
}

function money(value) {
  const numeric = Number(value || 0);
  return Number.isFinite(numeric) ? Number(numeric.toFixed(2)) : 0;
}

function getXeroInvoiceIdFromNotes(notes) {
  const match = String(notes || "").match(/\[XERO:([^\]]+)\]/);
  return match?.[1] || null;
}

const env = readEnvFile(path.join(repoRoot, ".env.local"));

if (!env.NEXT_PUBLIC_SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
  throw new Error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local.");
}

const supabase = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false },
});

const { data: batches, error: batchError } = await supabase
  .from("import_batches")
  .select("id, source_filename, row_count, success_count, failure_count, imported_at, notes")
  .eq("source_type", "xero_sales_invoices")
  .order("imported_at", { ascending: false })
  .limit(1);

if (batchError) throw batchError;

const batch = batches?.[0] || null;
if (!batch) {
  console.log(JSON.stringify({ latestXeroImport: null }, null, 2));
} else {
  const { data: importRows, error: rowsError } = await supabase
    .from("import_rows")
    .select("external_id, raw_payload")
    .eq("batch_id", batch.id)
    .limit(5000);

  if (rowsError) throw rowsError;

  const rows = importRows || [];
  const invoiceIds = rows.map((row) => clean(row.external_id)).filter(Boolean);
  const lineCounts = rows.map((row) =>
    Array.isArray(row.raw_payload?.lineItems) ? row.raw_payload.lineItems.length : 0
  );
  const rowsWithoutParsedLines = rows
    .filter((row) => (Array.isArray(row.raw_payload?.lineItems) ? row.raw_payload.lineItems.length : 0) === 0)
    .map((row) => clean(row.external_id))
    .filter(Boolean);
  const missingQuantities = rows
    .filter((row) => {
      const lineItems = Array.isArray(row.raw_payload?.lineItems) ? row.raw_payload.lineItems : [];
      return lineItems.some((line) => !line.quantity && clean(line.materialType));
    })
    .map((row) => clean(row.external_id))
    .filter(Boolean);

  const { data: mirroredInvoices, error: invoiceError } = invoiceIds.length
    ? await supabase
        .from("invoices")
        .select("invoice_number, invoice_status, balance_due")
        .in("invoice_number", invoiceIds)
        .limit(5000)
    : { data: [], error: null };

  if (invoiceError) throw invoiceError;

  const { data: importedJobs, error: jobError } = await supabase
    .from("jobs")
    .select("id, job_number, notes, material_type, quantity, unit, status")
    .limit(10000);

  if (jobError) throw jobError;

  const invoiceIdSet = new Set(invoiceIds);
  const matchedJobs = (importedJobs || []).filter((job) => {
    const invoiceId = getXeroInvoiceIdFromNotes(job.notes);
    return invoiceId && invoiceIdSet.has(invoiceId);
  });
  const jobInvoiceIds = new Set(matchedJobs.map((job) => getXeroInvoiceIdFromNotes(job.notes)).filter(Boolean));
  const mirroredInvoiceIds = new Set((mirroredInvoices || []).map((invoice) => clean(invoice.invoice_number)));

  console.log(
    JSON.stringify(
      {
        latestXeroImport: {
          file: batch.source_filename,
          importedAt: batch.imported_at,
          sourceRows: batch.row_count,
          importedInvoices: batch.success_count,
          importRows: rows.length,
          mirroredInvoices: mirroredInvoiceIds.size,
          importedJobsFound: matchedJobs.length,
          missingJobInvoices: invoiceIds.filter((id) => !jobInvoiceIds.has(id)).slice(0, 20),
          missingInvoiceRows: invoiceIds.filter((id) => !mirroredInvoiceIds.has(id)).slice(0, 20),
          parsedLineItems: lineCounts.reduce((sum, count) => sum + count, 0),
          invoicesWithoutParsedLines: rowsWithoutParsedLines.slice(0, 20),
          invoicesWithLineQuantityGaps: Array.from(new Set(missingQuantities)).slice(0, 20),
          openBalanceTotal: money(
            (mirroredInvoices || []).reduce((sum, invoice) => sum + Number(invoice.balance_due || 0), 0)
          ),
          statuses: Array.from(
            new Set((mirroredInvoices || []).map((invoice) => clean(invoice.invoice_status)).filter(Boolean))
          ),
        },
      },
      null,
      2
    )
  );
}
