import fs from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";

function readEnvFile(filePath) {
  const env = {};
  const raw = fs.readFileSync(filePath, "utf8");
  raw.split(/\r?\n/).forEach((line) => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#") || !trimmed.includes("=")) return;
    const index = trimmed.indexOf("=");
    env[trimmed.slice(0, index).trim()] = trimmed
      .slice(index + 1)
      .trim()
      .replace(/^['"]|['"]$/g, "");
  });
  return env;
}

function escapeCsvCell(value) {
  const text = value === null || value === undefined ? "" : String(value);
  const escaped = text.replace(/"/g, '""');
  return /[",\r\n]/.test(escaped) ? `"${escaped}"` : escaped;
}

function buildCsvText(headers, rows) {
  return [headers, ...rows]
    .map((row) => row.map(escapeCsvCell).join(","))
    .join("\r\n");
}

function parseCsvText(text) {
  const rows = [];
  let current = "";
  let row = [];
  let inQuotes = false;

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    const next = text[index + 1];

    if (char === '"') {
      if (inQuotes && next === '"') {
        current += '"';
        index += 1;
        continue;
      }
      if (inQuotes) {
        const nextIsDelimiter =
          next === undefined ||
          next === "," ||
          next === "\n" ||
          next === "\r";
        if (nextIsDelimiter) inQuotes = false;
        else current += char;
        continue;
      }
      if (current.trim().length === 0) {
        current = "";
        inQuotes = true;
        continue;
      }
      current += char;
      continue;
    }

    if (char === "," && !inQuotes) {
      row.push(current);
      current = "";
      continue;
    }

    if ((char === "\n" || char === "\r") && !inQuotes) {
      if (char === "\r" && next === "\n") index += 1;
      row.push(current);
      if (row.some((cell) => cell.trim())) rows.push(row);
      row = [];
      current = "";
      continue;
    }

    current += char;
  }

  row.push(current);
  if (row.some((cell) => cell.trim())) rows.push(row);
  return rows;
}

function cleanDisplayValue(value) {
  return String(value || "").trim();
}

function formatDateStamp(date = new Date()) {
  return date.toISOString().replace(/[:.]/g, "-");
}

async function writeAndVerifyExport({ filePath, headers, rows }) {
  const csv = buildCsvText(headers, rows);
  fs.writeFileSync(filePath, `\uFEFF${csv}`, "utf8");
  const raw = fs.readFileSync(filePath, "utf8").replace(/^\uFEFF/, "");
  const parsed = parseCsvText(raw);
  const parsedHeaders = parsed[0] || [];
  const parsedRows = Math.max(0, parsed.length - 1);
  const headersMatch =
    headers.length === parsedHeaders.length &&
    headers.every((header, index) => header === parsedHeaders[index]);

  if (!headersMatch) {
    throw new Error(`Header verification failed for ${filePath}`);
  }
  if (parsedRows !== rows.length) {
    throw new Error(`Row count verification failed for ${filePath}: expected ${rows.length}, got ${parsedRows}`);
  }

  return {
    filePath,
    rows: parsedRows,
    bytes: fs.statSync(filePath).size,
  };
}

async function main() {
  const repoRoot = process.cwd();
  const env = readEnvFile(path.join(repoRoot, ".env.local"));
  if (!env.NEXT_PUBLIC_SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
    throw new Error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local.");
  }

  const supabase = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false },
  });
  const exportDir = path.join(repoRoot, "exports", "verified");
  fs.mkdirSync(exportDir, { recursive: true });
  const stamp = formatDateStamp();

  const { data: invoices, error: invoicesError } = await supabase
    .from("invoices")
    .select("invoice_number, invoice_status, invoice_total, amount_paid, balance_due, reference_label, xero_contact_name, last_synced_at, customers(name, phone, email)")
    .order("balance_due", { ascending: false, nullsFirst: false })
    .limit(100);
  if (invoicesError) throw invoicesError;

  const { data: workOrders, error: workOrdersError } = await supabase
    .from("job_pos")
    .select("po_number, status, schedule_date, material_type, material_label, jobs(job_number, customers(name)), installers(name)")
    .order("po_number", { ascending: false })
    .limit(100);
  if (workOrdersError) throw workOrdersError;

  const { data: payRows, error: payRowsError } = await supabase
    .from("installer_pay_reviews")
    .select("work_date, status, approved_pay, approved_at, exported_at, jobs(job_number, customers(name)), installers(name)")
    .order("work_date", { ascending: false, nullsFirst: false })
    .limit(100);
  if (payRowsError) throw payRowsError;

  const verified = [];
  verified.push(
    await writeAndVerifyExport({
      filePath: path.join(exportDir, `financial-balances-${stamp}.csv`),
      headers: [
        "Customer",
        "Contact",
        "Invoice",
        "Status",
        "Reference",
        "Invoice Total",
        "Paid",
        "Balance Due",
        "Last Synced",
      ],
      rows: (invoices || []).map((invoice) => [
        cleanDisplayValue(invoice.customers?.name) || cleanDisplayValue(invoice.xero_contact_name),
        [invoice.customers?.phone, invoice.customers?.email].map(cleanDisplayValue).filter(Boolean).join(" / "),
        invoice.invoice_number,
        invoice.invoice_status,
        invoice.reference_label,
        Number(invoice.invoice_total || 0),
        Number(invoice.amount_paid || 0),
        Number(invoice.balance_due || 0),
        invoice.last_synced_at || "",
      ]),
    })
  );
  verified.push(
    await writeAndVerifyExport({
      filePath: path.join(exportDir, `work-orders-${stamp}.csv`),
      headers: ["Work Order", "Parent Job", "Customer", "Trade", "Status", "Schedule", "Installer", "Total"],
      rows: (workOrders || []).map((po) => [
        po.po_number || "",
        po.jobs?.job_number || "",
        po.jobs?.customers?.name || "",
        po.material_label || po.material_type || "",
        po.status || "",
        po.schedule_date || "",
        po.installers?.name || "",
        "",
      ]),
    })
  );
  verified.push(
    await writeAndVerifyExport({
      filePath: path.join(exportDir, `installer-pay-${stamp}.csv`),
      headers: ["Work Date", "Installer", "Job", "Customer", "Status", "Pay", "Approved", "Exported"],
      rows: (payRows || []).map((row) => [
        row.work_date || "",
        row.installers?.name || "",
        row.jobs?.job_number || "",
        row.jobs?.customers?.name || "",
        row.status || "",
        Number(row.approved_pay || 0),
        row.approved_at || "",
        row.exported_at || "",
      ]),
    })
  );

  console.log(JSON.stringify({ verified }, null, 2));
}

await main();
