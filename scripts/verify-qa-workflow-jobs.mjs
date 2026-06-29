import fs from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";

const repoRoot = process.cwd();
const DEFAULT_MARKER = "NSF-QA-SEED-2026-05-26";

const expectedJobTemplates = [
  { scenario: "ready_to_schedule", fallbackJobNumber: 413265, suffix: "LVPCL", scheduled: false, lines: 2 },
  { scenario: "scheduled_po", fallbackJobNumber: 413266, suffix: "CPT", scheduled: true, visitStatus: "ready_for_dispatch", productionQuantity: 74, productionUnit: "SY", lines: 1 },
  { scenario: "packet_dispatched", fallbackJobNumber: 413267, suffix: "HWD", scheduled: true, visitStatus: "dispatched", productionQuantity: 410, productionUnit: "SF", lines: 2 },
  { scenario: "closeout_ready", fallbackJobNumber: 413268, suffix: "CER", scheduled: true, visitStatus: "dispatched", productionQuantity: 145, productionUnit: "SF", lines: 2 },
  { scenario: "completed_payable", fallbackJobNumber: 413269, suffix: "CPT", scheduled: true, visitStatus: "closed_out", productionQuantity: 92, productionUnit: "SY", lines: 2 },
  { scenario: "service_po", fallbackJobNumber: 413270, suffix: "S", scheduled: false, poType: "service", lines: 1 },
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
  const args = { marker: DEFAULT_MARKER, requireSeed: false };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "--marker") {
      const next = argv[index + 1];
      if (!next) throw new Error("--marker requires a value.");
      args.marker = next;
      index += 1;
    } else if (arg === "--require-seed") {
      args.requireSeed = true;
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }
  return args;
}

function loadSeedManifest(marker) {
  const manifestPath = path.join(repoRoot, "exports", `qa-workflow-seed-${marker}.json`);
  if (!fs.existsSync(manifestPath)) return null;
  return JSON.parse(fs.readFileSync(manifestPath, "utf8"));
}

function getExpectedJobs(marker) {
  const manifest = loadSeedManifest(marker);
  const jobsByScenario = new Map((manifest?.jobs ?? []).map((job) => [job.scenario, job]));

  return expectedJobTemplates.map((template) => {
    const manifestJob = jobsByScenario.get(template.scenario);
    const jobNumber = Number(manifestJob?.job_number ?? template.fallbackJobNumber);
    return {
      ...template,
      jobNumber,
      poNumber: `${jobNumber}-${template.suffix}`,
    };
  });
}

function byJobId(rows) {
  const map = new Map();
  (rows ?? []).forEach((row) => {
    const current = map.get(row.job_id) ?? [];
    current.push(row);
    map.set(row.job_id, current);
  });
  return map;
}

function byPoId(rows) {
  const map = new Map();
  (rows ?? []).forEach((row) => {
    const current = map.get(row.job_po_id) ?? [];
    current.push(row);
    map.set(row.job_po_id, current);
  });
  return map;
}

function assertCheck(checks, name, pass, detail = "") {
  checks.push({ name, pass: Boolean(pass), detail });
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const expectedJobs = getExpectedJobs(args.marker);
  const env = readEnvFile(path.join(repoRoot, ".env.local"));
  if (!env.NEXT_PUBLIC_SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
    throw new Error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local.");
  }

  const supabase = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false },
  });

  const [{ error: scheduleCapabilityError }, { error: visitCapabilityError }] = await Promise.all([
    supabase.from("job_schedule_entries").select("id, job_po_id, job_po_visit_id").limit(1),
    supabase.from("job_po_visits").select("id").limit(1),
  ]);
  const capabilities = {
    scheduleEntriesJobPoId: !scheduleCapabilityError,
    scheduleEntriesJobPoVisitId: !scheduleCapabilityError,
    jobPoVisits: !visitCapabilityError,
  };

  const [{ data: jobs, error: jobsError }, { data: leads, error: leadsError }] = await Promise.all([
    supabase
      .from("jobs")
      .select("id, job_number, status, job_phase, dispatch_state, closeout_state, install_date, completion_date, customer_id, installer_id, notes, customers(name)")
      .ilike("notes", `%${args.marker}%`)
      .order("job_number", { ascending: true }),
    supabase
      .from("sales_leads")
      .select("id, lead_name, status, quoted_amount, customer_id, notes")
      .ilike("notes", `%${args.marker}%`),
  ]);

  if (jobsError) throw jobsError;
  if (leadsError) throw leadsError;

  if ((jobs ?? []).length === 0 && (leads ?? []).length === 0 && !args.requireSeed) {
    const checks = [];
    assertCheck(checks, "schema exposes schedule job_po_id/job_po_visit_id", capabilities.scheduleEntriesJobPoId && capabilities.scheduleEntriesJobPoVisitId, JSON.stringify(capabilities));
    assertCheck(checks, "schema exposes job_po_visits", capabilities.jobPoVisits, JSON.stringify(capabilities));
    assertCheck(checks, "QA workflow seed is not present", true, "No QA seed jobs or quote leads found. Use --require-seed when validating seeded workflow fixtures.");

    console.log(
      JSON.stringify(
        {
          marker: args.marker,
          capabilities,
          counts: {
            jobs: 0,
            jobPos: 0,
            scheduleEntries: 0,
            jobPoVisits: 0,
            jobLineItems: 0,
            quoteLines: 0,
            installerPayReviews: 0,
            invoices: 0,
            customerFinancials: 0,
          },
          checks,
          result: "not_seeded",
        },
        null,
        2
      )
    );
    return;
  }

  const jobIds = (jobs ?? []).map((job) => job.id);
  const customerIds = (jobs ?? []).map((job) => job.customer_id).filter(Boolean);
  const leadIds = (leads ?? []).map((lead) => lead.id);

  const [
    { data: pos, error: posError },
    { data: schedules, error: schedulesError },
    { data: visits, error: visitsError },
    { data: lines, error: linesError },
    { data: quoteLines, error: quoteLinesError },
    { data: payReviews, error: payError },
    { data: invoices, error: invoicesError },
    { data: financials, error: financialsError },
  ] = await Promise.all([
    supabase.from("job_pos").select("id, job_id, po_number, po_type, status, schedule_date, installer_id, include_in_packet").in("job_id", jobIds),
    supabase.from("job_schedule_entries").select("id, job_id, job_po_id, job_po_visit_id, schedule_date, stop_label, installer_id, is_active").in("job_id", jobIds),
    supabase.from("job_po_visits").select("id, job_id, job_po_id, job_schedule_entry_id, visit_number, schedule_date, installer_id, status, production_quantity, production_unit").in("job_id", jobIds),
    supabase.from("job_line_items").select("id, job_id, job_po_id, material_type, quantity, unit, line_scope").in("job_id", jobIds),
    leadIds.length > 0 ? supabase.from("sales_quote_lines").select("id, lead_id, quantity, unit, minimum_sell").in("lead_id", leadIds) : Promise.resolve({ data: [], error: null }),
    supabase.from("installer_pay_reviews").select("id, job_id, installer_id, work_date, status, estimated_pay, approved_pay, exported_at").in("job_id", jobIds),
    supabase.from("invoices").select("id, customer_id, invoice_number, invoice_total, amount_paid, balance_due, invoice_status").in("customer_id", customerIds),
    supabase.from("customer_financials").select("id, customer_id, xero_invoice_id, invoice_total, amount_paid, balance_due, invoice_status").in("customer_id", customerIds),
  ]);

  if (posError) throw posError;
  if (schedulesError) throw schedulesError;
  if (visitsError) throw visitsError;
  if (linesError) throw linesError;
  if (quoteLinesError) throw quoteLinesError;
  if (payError) throw payError;
  if (invoicesError) throw invoicesError;
  if (financialsError) throw financialsError;

  const checks = [];
  assertCheck(checks, "schema exposes schedule job_po_id/job_po_visit_id", capabilities.scheduleEntriesJobPoId && capabilities.scheduleEntriesJobPoVisitId, JSON.stringify(capabilities));
  assertCheck(checks, "schema exposes job_po_visits", capabilities.jobPoVisits, JSON.stringify(capabilities));
  assertCheck(checks, "expected QA jobs exist", (jobs ?? []).length === expectedJobs.length, `${jobs?.length ?? 0} job(s)`);
  assertCheck(checks, "quote lead exists", (leads ?? []).length === 1, `${leads?.length ?? 0} lead(s)`);
  assertCheck(checks, "quote lines exist", (quoteLines ?? []).length === 2, `${quoteLines?.length ?? 0} line(s)`);

  const jobsByNumber = new Map((jobs ?? []).map((job) => [job.job_number, job]));
  const posByJob = byJobId(pos);
  const schedulesByJob = byJobId(schedules);
  const visitsByJob = byJobId(visits);
  const linesByPo = byPoId(lines);

  expectedJobs.forEach((expected) => {
    const job = jobsByNumber.get(expected.jobNumber);
    assertCheck(checks, `${expected.scenario} job ${expected.jobNumber} exists`, Boolean(job));
    if (!job) return;

    const jobPos = posByJob.get(job.id) ?? [];
    const po = jobPos.find((item) => item.po_number === expected.poNumber);
    assertCheck(checks, `${expected.poNumber} exists`, Boolean(po), `${jobPos.length} PO row(s) on job`);
    if (!po) return;

    assertCheck(checks, `${expected.poNumber} line count`, (linesByPo.get(po.id) ?? []).length === expected.lines, `${(linesByPo.get(po.id) ?? []).length} line(s)`);
    if (expected.poType) {
      assertCheck(checks, `${expected.poNumber} PO type`, po.po_type === expected.poType, po.po_type ?? "null");
    }

    const scheduleRows = (schedulesByJob.get(job.id) ?? []).filter((row) => row.stop_label === expected.poNumber);
    const visitRows = (visitsByJob.get(job.id) ?? []).filter((row) => row.job_po_id === po.id);

    if (expected.scheduled) {
      const schedule = scheduleRows[0] ?? null;
      const visit = visitRows[0] ?? null;
      assertCheck(checks, `${expected.poNumber} schedule row exists`, Boolean(schedule), `${scheduleRows.length} matching schedule row(s)`);
      assertCheck(checks, `${expected.poNumber} visit row exists`, Boolean(visit), `${visitRows.length} matching visit row(s)`);
      if (schedule && visit) {
        assertCheck(checks, `${expected.poNumber} schedule links to PO`, schedule.job_po_id === po.id, `${schedule.job_po_id ?? "null"} -> ${po.id}`);
        assertCheck(checks, `${expected.poNumber} schedule links to visit`, schedule.job_po_visit_id === visit.id, `${schedule.job_po_visit_id ?? "null"} -> ${visit.id}`);
        assertCheck(checks, `${expected.poNumber} visit links to schedule`, visit.job_schedule_entry_id === schedule.id, `${visit.job_schedule_entry_id ?? "null"} -> ${schedule.id}`);
        assertCheck(checks, `${expected.poNumber} schedule date matches`, schedule.schedule_date === po.schedule_date && visit.schedule_date === po.schedule_date, `${schedule.schedule_date} / ${visit.schedule_date} / ${po.schedule_date}`);
      }
      assertCheck(checks, `${expected.poNumber} visit status`, visit?.status === expected.visitStatus, visit?.status ?? "missing");
      assertCheck(checks, `${expected.poNumber} visit production`, Number(visit?.production_quantity) === expected.productionQuantity && visit?.production_unit === expected.productionUnit, `${visit?.production_quantity ?? "null"} ${visit?.production_unit ?? ""}`);
    } else {
      assertCheck(checks, `${expected.poNumber} unscheduled has no visit`, visitRows.length === 0, `${visitRows.length} visit row(s)`);
    }
  });

  const payableExpected = expectedJobs.find((job) => job.scenario === "completed_payable");
  const payableJob = payableExpected ? jobsByNumber.get(payableExpected.jobNumber) : null;
  const payablePayRows = payableJob ? (payReviews ?? []).filter((row) => row.job_id === payableJob.id) : [];
  assertCheck(checks, "completed payable installer pay row ready", payablePayRows.length === 1 && payablePayRows[0].status === "ready" && Number(payablePayRows[0].approved_pay) === 368 && !payablePayRows[0].exported_at, JSON.stringify(payablePayRows[0] ?? null));

  const payableCustomerId = payableJob?.customer_id ?? "";
  const payableInvoices = (invoices ?? []).filter((invoice) => invoice.customer_id === payableCustomerId);
  const payableFinancials = (financials ?? []).filter((row) => row.customer_id === payableCustomerId);
  const payableInvoiceNumber = payableExpected ? `QA-${payableExpected.jobNumber}` : "";
  assertCheck(checks, "completed payable invoice exists", payableInvoices.some((invoice) => invoice.invoice_number === payableInvoiceNumber && Number(invoice.balance_due) === 3125), `${payableInvoices.length} invoice row(s)`);
  assertCheck(checks, "completed payable financial row exists", payableFinancials.some((row) => row.xero_invoice_id === payableInvoiceNumber && Number(row.balance_due) === 3125), `${payableFinancials.length} financial row(s)`);

  const failures = checks.filter((check) => !check.pass);
  console.log(
    JSON.stringify(
      {
        marker: args.marker,
        capabilities,
        counts: {
          jobs: jobs?.length ?? 0,
          jobPos: pos?.length ?? 0,
          scheduleEntries: schedules?.length ?? 0,
          jobPoVisits: visits?.length ?? 0,
          jobLineItems: lines?.length ?? 0,
          quoteLines: quoteLines?.length ?? 0,
          installerPayReviews: payReviews?.length ?? 0,
          invoices: invoices?.length ?? 0,
          customerFinancials: financials?.length ?? 0,
        },
        checks,
        result: failures.length === 0 ? "pass" : "fail",
      },
      null,
      2
    )
  );

  if (failures.length > 0) {
    process.exitCode = 1;
  }
}

await main();
