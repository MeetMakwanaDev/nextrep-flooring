import fs from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";

const repoRoot = process.cwd();
const reportDir = path.join(repoRoot, "exports", "cleanup");
const defaultMarkers = [
  "QA Seed",
  "Codex Handoff QA",
  "NSF-QA-SEED",
  "TEST DATA seeded by Codex",
  "@example.test",
  "codex-handoff",
  "qa-seed-20260526",
];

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

function parseArgs(argv) {
  const args = {
    applyCleanup: false,
    allowSeededWorkflowCleanup: false,
    confirmDisposableQaDelete: false,
    markers: [...defaultMarkers],
  };

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "--apply-cleanup") args.applyCleanup = true;
    else if (arg === "--allow-seeded-workflow-cleanup") args.allowSeededWorkflowCleanup = true;
    else if (arg === "--confirm-disposable-qa-delete") args.confirmDisposableQaDelete = true;
    else if (arg === "--marker") {
      const next = argv[index + 1];
      if (!next) throw new Error("--marker requires a value.");
      args.markers.push(next);
      index += 1;
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }

  return args;
}

function clean(value) {
  return String(value ?? "").replace(/\s+/g, " ").trim();
}

function includesMarker(value, markers) {
  const normalized = clean(value).toLowerCase();
  if (!normalized) return false;
  return markers.some((marker) => normalized.includes(marker.toLowerCase()));
}

function unique(values) {
  return [...new Set(values.filter(Boolean))];
}

function compactRow(row, fields) {
  const output = {};
  fields.forEach((field) => {
    if (row[field] !== undefined) output[field] = row[field];
  });
  return output;
}

function matchRows(rows, fields, markers) {
  return (rows ?? []).filter((row) => fields.some((field) => includesMarker(row[field], markers)));
}

async function safeSelect(supabase, table, select, buildQuery = (query) => query) {
  try {
    const query = buildQuery(supabase.from(table).select(select));
    const { data, error } = await query;
    if (error) return { table, data: [], error: error.message };
    return { table, data: data ?? [], error: null };
  } catch (error) {
    return { table, data: [], error: error?.message ?? String(error) };
  }
}

async function safeDeleteIn(supabase, table, column, ids) {
  if (ids.length === 0) return { table, deleted: 0, error: null };
  const { data, error } = await supabase.from(table).delete().in(column, ids).select("id");
  return { table, deleted: error ? 0 : data?.length ?? 0, error: error?.message ?? null };
}

async function loadInventory(supabase, markers) {
  const base = {};
  const baseQueries = await Promise.all([
    safeSelect(
      supabase,
      "customers",
      "id, name, email, phone, address, city, state, created_at",
      (query) => query.order("created_at", { ascending: false })
    ),
    safeSelect(
      supabase,
      "sales_leads",
      "id, customer_id, job_id, quote_number, lead_name, status, phone, email, notes, created_at, updated_at",
      (query) => query.order("created_at", { ascending: false })
    ),
    safeSelect(
      supabase,
      "jobs",
      "id, customer_id, job_number, status, job_phase, notes, created_at",
      (query) => query.order("job_number", { ascending: true })
    ),
    safeSelect(
      supabase,
      "installer_pay_reviews",
      "id, job_id, installer_id, status, review_notes, created_at",
      (query) => query.order("created_at", { ascending: false })
    ),
    safeSelect(
      supabase,
      "invoices",
      "id, customer_id, invoice_number, invoice_status, xero_contact_name, xero_contact_email, notes, created_at",
      (query) => query.order("created_at", { ascending: false })
    ),
    safeSelect(
      supabase,
      "customer_financials",
      "id, customer_id, xero_contact_id, xero_invoice_id, invoice_status, created_at",
      (query) => query.order("created_at", { ascending: false })
    ),
  ]);

  baseQueries.forEach((result) => {
    base[result.table] = result;
  });

  const matchedCustomers = matchRows(base.customers.data, ["name", "email", "phone", "address"], markers);
  const matchedLeads = matchRows(base.sales_leads.data, ["lead_name", "email", "phone", "notes"], markers);
  const matchedJobs = matchRows(base.jobs.data, ["job_number", "notes"], markers);
  const matchedPayReviews = matchRows(base.installer_pay_reviews.data, ["status", "review_notes"], markers);
  const matchedInvoices = matchRows(base.invoices.data, ["invoice_number", "xero_contact_name", "xero_contact_email", "notes"], markers);
  const matchedFinancials = matchRows(base.customer_financials.data, ["xero_contact_id", "xero_invoice_id", "invoice_status"], markers);

  const customerIds = unique([
    ...matchedCustomers.map((row) => row.id),
    ...matchedLeads.map((row) => row.customer_id),
    ...matchedJobs.map((row) => row.customer_id),
    ...matchedInvoices.map((row) => row.customer_id),
    ...matchedFinancials.map((row) => row.customer_id),
  ]);
  const leadIds = unique(matchedLeads.map((row) => row.id));
  const jobIds = unique([...matchedJobs.map((row) => row.id), ...matchedLeads.map((row) => row.job_id)]);

  const related = {};
  const relatedQueries = await Promise.all([
    safeSelect(
      supabase,
      "customer_contacts",
      "id, customer_id, full_name, email, phone, role_label, notes, created_at",
      (query) => (customerIds.length > 0 ? query.in("customer_id", customerIds) : query.limit(0))
    ),
    safeSelect(
      supabase,
      "customer_addresses",
      "id, customer_id, address_type, address_line_1, address_line_2, city, state, postal_code, created_at",
      (query) => (customerIds.length > 0 ? query.in("customer_id", customerIds) : query.limit(0))
    ),
    safeSelect(
      supabase,
      "sales_quote_lines",
      "id, lead_id, quote_work_group_id, material_type, product_name, scope, quantity, unit, notes, created_at",
      (query) => (leadIds.length > 0 ? query.in("lead_id", leadIds) : query.limit(0))
    ),
    safeSelect(
      supabase,
      "sales_appointments",
      "id, lead_id, appointment_type, starts_at, status, notes, created_at",
      (query) => (leadIds.length > 0 ? query.in("lead_id", leadIds) : query.limit(0))
    ),
    safeSelect(
      supabase,
      "sales_lead_activity",
      "id, lead_id, activity_type, activity_date, summary, notes, created_at",
      (query) => (leadIds.length > 0 ? query.in("lead_id", leadIds) : query.limit(0))
    ),
    safeSelect(
      supabase,
      "sales_lead_documents",
      "id, lead_id, appointment_id, file_name, file_path, document_type, created_at",
      (query) => (leadIds.length > 0 ? query.in("lead_id", leadIds) : query.limit(0))
    ),
    safeSelect(
      supabase,
      "jobs",
      "id, customer_id, job_number, status, job_phase, notes, created_at",
      (query) => (customerIds.length > 0 ? query.in("customer_id", customerIds) : query.limit(0))
    ),
    safeSelect(
      supabase,
      "invoices",
      "id, customer_id, invoice_number, invoice_status, notes, created_at",
      (query) => (customerIds.length > 0 ? query.in("customer_id", customerIds) : query.limit(0))
    ),
    safeSelect(
      supabase,
      "customer_financials",
      "id, customer_id, xero_contact_id, xero_invoice_id, invoice_status, created_at",
      (query) => (customerIds.length > 0 ? query.in("customer_id", customerIds) : query.limit(0))
    ),
    safeSelect(
      supabase,
      "job_events",
      "id, job_id, event_type, event_label, event_payload, created_at",
      (query) => (jobIds.length > 0 ? query.in("job_id", jobIds) : query.limit(0))
    ),
    safeSelect(
      supabase,
      "job_documents",
      "id, job_id, file_name, file_path, document_type, created_at",
      (query) => (jobIds.length > 0 ? query.in("job_id", jobIds) : query.limit(0))
    ),
    safeSelect(
      supabase,
      "job_pos",
      "id, job_id, po_number, po_type, status, notes, created_at",
      (query) => (jobIds.length > 0 ? query.in("job_id", jobIds) : query.limit(0))
    ),
    safeSelect(
      supabase,
      "installer_pay_reviews",
      "id, job_id, installer_id, status, review_notes, created_at",
      (query) => (jobIds.length > 0 ? query.in("job_id", jobIds) : query.limit(0))
    ),
  ]);

  relatedQueries.forEach((result) => {
    related[result.table] = result;
  });

  const linkedJobs = related.jobs.data ?? [];
  const linkedInvoices = related.invoices.data ?? [];
  const linkedFinancials = related.customer_financials.data ?? [];
  const linkedPayReviews = related.installer_pay_reviews.data ?? [];
  const cleanupBlockedBy = [];
  if (matchedJobs.length > 0 || linkedJobs.length > 0) cleanupBlockedBy.push("jobs");
  if (matchedInvoices.length > 0 || linkedInvoices.length > 0) cleanupBlockedBy.push("invoices");
  if (matchedFinancials.length > 0 || linkedFinancials.length > 0) cleanupBlockedBy.push("customer_financials");
  if (matchedPayReviews.length > 0 || linkedPayReviews.length > 0) cleanupBlockedBy.push("installer_pay_reviews");

  return {
    markers,
    matched: {
      customers: matchedCustomers,
      salesLeads: matchedLeads,
      jobs: matchedJobs,
      installerPayReviews: matchedPayReviews,
      invoices: matchedInvoices,
      customerFinancials: matchedFinancials,
    },
    related,
    errors: [...baseQueries, ...relatedQueries].filter((result) => result.error).map((result) => ({
      table: result.table,
      error: result.error,
    })),
    cleanup: {
      blocked: cleanupBlockedBy.length > 0,
      blockedBy: cleanupBlockedBy,
      customerIds,
      leadIds,
      jobIds,
    },
  };
}

function summarizeInventory(inventory) {
  return {
    markers: inventory.markers,
    matchedCounts: {
      customers: inventory.matched.customers.length,
      salesLeads: inventory.matched.salesLeads.length,
      jobs: inventory.matched.jobs.length,
      installerPayReviews: inventory.matched.installerPayReviews.length,
      invoices: inventory.matched.invoices.length,
      customerFinancials: inventory.matched.customerFinancials.length,
    },
    relatedCounts: Object.fromEntries(
      Object.entries(inventory.related).map(([table, result]) => [table, result.data.length])
    ),
    cleanup: inventory.cleanup,
    errors: inventory.errors,
    reviewRows: {
      customers: inventory.matched.customers.map((row) =>
        compactRow(row, ["id", "name", "email", "phone", "address", "city", "state", "created_at"])
      ),
      salesLeads: inventory.matched.salesLeads.map((row) =>
        compactRow(row, ["id", "customer_id", "job_id", "quote_number", "lead_name", "status", "email", "notes"])
      ),
      jobs: inventory.matched.jobs.map((row) =>
        compactRow(row, ["id", "customer_id", "job_number", "status", "job_phase", "notes"])
      ),
      invoices: inventory.matched.invoices.map((row) =>
        compactRow(row, ["id", "customer_id", "invoice_number", "invoice_status", "xero_contact_name"])
      ),
    },
  };
}

async function applyCleanup(supabase, inventory, options = {}) {
  if (inventory.cleanup.blocked && !options.allowSeededWorkflowCleanup) {
    return {
      applied: false,
      reason: `Cleanup blocked by linked ${inventory.cleanup.blockedBy.join(", ")} rows.`,
      deletes: [],
    };
  }

  const leadIds = inventory.cleanup.leadIds;
  const customerIds = inventory.cleanup.customerIds;
  const jobIds = inventory.cleanup.jobIds;
  const deleteSteps = [
    ["sales_lead_documents", "lead_id", leadIds],
    ["sales_lead_activity", "lead_id", leadIds],
    ["sales_appointments", "lead_id", leadIds],
    ["sales_quote_lines", "lead_id", leadIds],
    ["sales_leads", "id", leadIds],
    ["job_events", "job_id", jobIds],
    ["job_documents", "job_id", jobIds],
    ["installer_pay_reviews", "job_id", jobIds],
    ["job_po_visits", "job_id", jobIds],
    ["job_schedule_entries", "job_id", jobIds],
    ["job_line_items", "job_id", jobIds],
    ["job_pos", "job_id", jobIds],
    ["invoices", "customer_id", customerIds],
    ["customer_financials", "customer_id", customerIds],
    ["jobs", "id", jobIds],
    ["customer_contacts", "customer_id", customerIds],
    ["customer_addresses", "customer_id", customerIds],
    ["customers", "id", customerIds],
  ];

  const deletes = [];
  for (const [table, column, ids] of deleteSteps) {
    deletes.push(await safeDeleteIn(supabase, table, column, ids));
  }

  return {
    applied: deletes.every((result) => !result.error),
    reason: null,
    deletes,
  };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const env = readEnvFile(path.join(repoRoot, ".env.local"));
  if (!env.NEXT_PUBLIC_SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
    throw new Error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local.");
  }

  const supabase = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false },
  });

  fs.mkdirSync(reportDir, { recursive: true });
  const inventory = await loadInventory(supabase, args.markers);
  const summary = summarizeInventory(inventory);
  const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
  const reportPath = path.join(reportDir, `qa-test-data-audit-${timestamp}.json`);
  const backupPath = path.join(reportDir, `qa-test-data-cleanup-backup-${timestamp}.json`);

  const output = {
    mode: args.applyCleanup ? "apply-cleanup" : "dry-run",
    generatedAt: new Date().toISOString(),
    summary,
    reportPath,
    backupPath: args.applyCleanup ? backupPath : null,
    cleanupResult: null,
    next: args.applyCleanup
      ? null
      : "Review the report. To delete only unblocked disposable QA rows, rerun with --apply-cleanup --confirm-disposable-qa-delete.",
  };

  fs.writeFileSync(reportPath, `${JSON.stringify({ ...output, inventory }, null, 2)}\n`);

  if (args.applyCleanup) {
    if (!args.confirmDisposableQaDelete) {
      output.cleanupResult = {
        applied: false,
        reason: "Missing --confirm-disposable-qa-delete.",
        deletes: [],
      };
    } else {
      fs.writeFileSync(backupPath, `${JSON.stringify(inventory, null, 2)}\n`);
      output.cleanupResult = await applyCleanup(supabase, inventory, {
        allowSeededWorkflowCleanup: args.allowSeededWorkflowCleanup,
      });
      const postCleanup = await loadInventory(supabase, args.markers);
      output.postCleanupSummary = summarizeInventory(postCleanup);
    }
    fs.writeFileSync(reportPath, `${JSON.stringify({ ...output, inventory }, null, 2)}\n`);
  }

  console.log(JSON.stringify(output, null, 2));
  if (output.cleanupResult?.applied === false && args.applyCleanup) process.exitCode = 1;
}

await main();
