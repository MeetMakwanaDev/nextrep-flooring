import fs from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";

const MARKER = "NSF-QA-SEED-2026-05-26";
const fallbackJobNumbers = {
  scheduled_po: 413266,
  closeout_ready: 413268,
  completed_payable: 413269,
};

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

function pass(checks, name, ok, detail = "") {
  checks.push({ name, pass: Boolean(ok), detail });
}

function loadSeedManifest() {
  const manifestPath = path.join(process.cwd(), "exports", `qa-workflow-seed-${MARKER}.json`);
  if (!fs.existsSync(manifestPath)) return null;
  return JSON.parse(fs.readFileSync(manifestPath, "utf8"));
}

function getSeedJobNumber(manifest, scenario) {
  const job = (manifest?.jobs ?? []).find((item) => item.scenario === scenario);
  return Number(job?.job_number ?? fallbackJobNumbers[scenario]);
}

async function main() {
  const env = readEnvFile(path.join(process.cwd(), ".env.local"));
  const manifest = loadSeedManifest();
  const scheduledPoJobNumber = getSeedJobNumber(manifest, "scheduled_po");
  const closeoutReadyJobNumber = getSeedJobNumber(manifest, "closeout_ready");
  const completedPayableJobNumber = getSeedJobNumber(manifest, "completed_payable");
  const supabase = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false },
  });

  const { data: jobs, error: jobsError } = await supabase
    .from("jobs")
    .select("id, job_number, status, job_phase, dispatch_state, closeout_state, completion_date, closed_out_at, notes")
    .or(
      `notes.ilike.%${MARKER}%,job_number.eq.${scheduledPoJobNumber},job_number.eq.${closeoutReadyJobNumber},job_number.eq.${completedPayableJobNumber}`
    )
    .order("job_number", { ascending: true });
  if (jobsError) throw jobsError;

  const jobIds = (jobs ?? []).map((job) => job.id);
  const { data: visits, error: visitsError } = await supabase
    .from("job_po_visits")
    .select("id, job_id, status")
    .in("job_id", jobIds);
  if (visitsError) throw visitsError;

  const { data: pos, error: posError } = await supabase
    .from("job_pos")
    .select("id, job_id, po_number, status, dispatched_at, closed_out_at")
    .in("job_id", jobIds);
  if (posError) throw posError;

  const { data: payRows, error: payError } = await supabase
    .from("installer_pay_reviews")
    .select("id, job_id, status, approved_pay, exported_at")
    .in("job_id", jobIds);
  if (payError) throw payError;

  const { data: leads, error: leadsError } = await supabase
    .from("sales_leads")
    .select("id, lead_name, status, job_id, customer_id, quote_number, notes")
    .or(`notes.ilike.%${MARKER}%,lead_name.eq.QA Seed Lost Quote Button Test,lead_name.eq.QA Seed Quote Workspace`)
    .order("updated_at", { ascending: false });
  if (leadsError) throw leadsError;

  const jobByNumber = new Map((jobs ?? []).map((job) => [Number(job.job_number), job]));
  const visitsByJob = new Map();
  (visits ?? []).forEach((visit) => {
    const current = visitsByJob.get(visit.job_id) ?? [];
    current.push(visit);
    visitsByJob.set(visit.job_id, current);
  });
  const posByJob = new Map();
  (pos ?? []).forEach((po) => {
    const current = posByJob.get(po.job_id) ?? [];
    current.push(po);
    posByJob.set(po.job_id, current);
  });
  const payByJob = new Map((payRows ?? []).map((row) => [row.job_id, row]));
  const checks = [];

  const dispatchedJob = jobByNumber.get(scheduledPoJobNumber);
  const dispatchedVisits = dispatchedJob ? visitsByJob.get(dispatchedJob.id) ?? [] : [];
  const dispatchedPos = dispatchedJob ? posByJob.get(dispatchedJob.id) ?? [] : [];
  pass(
    checks,
    "dispatch QA visit moved to dispatched",
    dispatchedVisits.some((visit) => visit.status === "dispatched"),
    JSON.stringify(dispatchedVisits)
  );
  pass(
    checks,
    "dispatch QA PO moved to dispatched",
    dispatchedPos.some((po) => po.po_number === `${scheduledPoJobNumber}-CPT` && po.status === "dispatched" && po.dispatched_at),
    JSON.stringify(dispatchedPos)
  );

  const closeoutJob = jobByNumber.get(closeoutReadyJobNumber);
  const closeoutVisits = closeoutJob ? visitsByJob.get(closeoutJob.id) ?? [] : [];
  const closeoutPos = closeoutJob ? posByJob.get(closeoutJob.id) ?? [] : [];
  pass(
    checks,
    "closeout QA job completed",
    closeoutJob?.status === "Complete" ||
      closeoutJob?.job_phase === "completed" ||
      closeoutJob?.closeout_state === "completed" ||
      Boolean(closeoutJob?.closed_out_at),
    JSON.stringify(closeoutJob)
  );
  pass(
    checks,
    "closeout QA visit closed out",
    closeoutVisits.some((visit) => visit.status === "closed_out"),
    JSON.stringify(closeoutVisits)
  );
  pass(
    checks,
    "closeout QA PO closed out",
    closeoutPos.some((po) => po.po_number === `${closeoutReadyJobNumber}-CER` && po.status === "closed_out" && po.closed_out_at),
    JSON.stringify(closeoutPos)
  );

  const payableJob = jobByNumber.get(completedPayableJobNumber);
  const payablePay = payableJob ? payByJob.get(payableJob.id) : null;
  pass(
    checks,
    "installer pay QA row exported",
    payablePay?.status === "exported" && Boolean(payablePay.exported_at),
    JSON.stringify(payablePay)
  );

  const approvedLead = (leads ?? []).find((lead) => lead.lead_name === "QA Seed Quote Workspace");
  pass(
    checks,
    "QA quote approved and linked to job",
    approvedLead?.status === "Job Created" || Boolean(approvedLead?.job_id),
    JSON.stringify(approvedLead)
  );

  const lostLead = (leads ?? []).find((lead) => lead.lead_name === "QA Seed Lost Quote Button Test");
  pass(checks, "disposable QA quote moved to lost", lostLead?.status === "Lost", JSON.stringify(lostLead));

  const failures = checks.filter((check) => !check.pass);
  console.log(
    JSON.stringify(
      {
        marker: MARKER,
        checks,
        result: failures.length === 0 ? "pass" : "fail",
      },
      null,
      2
    )
  );
  if (failures.length > 0) process.exitCode = 1;
}

await main();
