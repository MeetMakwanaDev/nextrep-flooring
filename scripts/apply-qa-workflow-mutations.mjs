import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

const MARKER = "NSF-QA-SEED-2026-05-26";
const LOST_LEAD_NAME = "QA Seed Lost Quote Button Test";
const QUOTE_LEAD_NAME = "QA Seed Quote Workspace";
const fallbackJobNumbers = {
  ready_to_schedule: 413265,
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

function loadSeedManifest() {
  const manifestPath = path.join(process.cwd(), "exports", `qa-workflow-seed-${MARKER}.json`);
  if (!fs.existsSync(manifestPath)) {
    throw new Error(`Missing QA workflow seed manifest: ${manifestPath}`);
  }
  return JSON.parse(fs.readFileSync(manifestPath, "utf8"));
}

function getSeedJobNumber(manifest, scenario) {
  const job = (manifest.jobs ?? []).find((item) => item.scenario === scenario);
  return Number(job?.job_number ?? fallbackJobNumbers[scenario]);
}

async function requireJob(supabase, jobNumber) {
  const { data, error } = await supabase
    .from("jobs")
    .select("id, job_number, installer_id, customers(name)")
    .eq("job_number", jobNumber)
    .single();

  if (error || !data) {
    throw new Error(`QA job ${jobNumber} could not be found.`);
  }

  return data;
}

async function insertJobEvent(supabase, jobId, eventType, eventLabel, eventPayload) {
  const { error } = await supabase.from("job_events").insert({
    job_id: jobId,
    event_type: eventType,
    event_label: eventLabel,
    event_payload: {
      marker: MARKER,
      ...eventPayload,
    },
  });
  if (error) throw error;
}

async function markScheduledPoDispatched(supabase, jobNumber) {
  const job = await requireJob(supabase, jobNumber);
  const dispatchedAt = new Date().toISOString();

  const { error: jobError } = await supabase
    .from("jobs")
    .update({
      status: "Scheduled",
      job_phase: "dispatched",
      dispatch_state: "dispatched",
      dispatched_at: dispatchedAt,
    })
    .eq("id", job.id);
  if (jobError) throw jobError;

  const { error: poError } = await supabase
    .from("job_pos")
    .update({ status: "dispatched", dispatched_at: dispatchedAt })
    .eq("job_id", job.id)
    .eq("po_number", `${jobNumber}-CPT`);
  if (poError) throw poError;

  const { error: visitError } = await supabase
    .from("job_po_visits")
    .update({ status: "dispatched" })
    .eq("job_id", job.id);
  if (visitError) throw visitError;

  await insertJobEvent(supabase, job.id, "job.dispatched", "QA workflow dispatched", {
    jobNumber,
    po_number: `${jobNumber}-CPT`,
  });

  return job;
}

async function closeOutQaJob(supabase, jobNumber) {
  const job = await requireJob(supabase, jobNumber);
  const closedOutAt = new Date().toISOString();
  const completionDate = closedOutAt.slice(0, 10);

  const { error: jobError } = await supabase
    .from("jobs")
    .update({
      status: "Complete",
      job_phase: "closed",
      closeout_state: "closed_out",
      closed_out_at: closedOutAt,
      completion_date: completionDate,
      completion_waiver_signed: false,
      completion_spoke_to_customer: true,
      completion_no_waiver_reason: "QA workflow closeout write-through proof.",
    })
    .eq("id", job.id);
  if (jobError) throw jobError;

  const { error: poError } = await supabase
    .from("job_pos")
    .update({ status: "closed_out", closed_out_at: closedOutAt })
    .eq("job_id", job.id)
    .eq("po_number", `${jobNumber}-CER`);
  if (poError) throw poError;

  const { error: visitError } = await supabase
    .from("job_po_visits")
    .update({ status: "closed_out" })
    .eq("job_id", job.id);
  if (visitError) throw visitError;

  await insertJobEvent(supabase, job.id, "job.closed_out", "QA workflow closeout", {
    jobNumber,
    po_number: `${jobNumber}-CER`,
  });

  return job;
}

async function exportInstallerPay(supabase, jobNumber) {
  const job = await requireJob(supabase, jobNumber);
  const exportedAt = new Date().toISOString();
  const { data: payRows, error: payLookupError } = await supabase
    .from("installer_pay_reviews")
    .select("id, installer_id, work_date")
    .eq("job_id", job.id);
  if (payLookupError) throw payLookupError;

  if ((payRows ?? []).length > 0) {
    const { error } = await supabase
      .from("installer_pay_reviews")
      .update({ status: "exported", exported_at: exportedAt })
      .eq("job_id", job.id);
    if (error) throw error;
    return { job, payRows: payRows ?? [] };
  }

  if (!job.installer_id) {
    throw new Error(`QA payable job ${jobNumber} has no installer for pay export.`);
  }

  const { data, error } = await supabase
    .from("installer_pay_reviews")
    .insert({
      job_id: job.id,
      installer_id: job.installer_id,
      work_date: "2026-05-22",
      status: "exported",
      estimated_pay: 368,
      approved_pay: 368,
      review_notes: `[${MARKER}] QA payable row exported by write-through proof.`,
      approved_at: exportedAt,
      exported_at: exportedAt,
    })
    .select("id, installer_id, work_date");
  if (error) throw error;
  return { job, payRows: data ?? [] };
}

async function linkQuoteLeadToJob(supabase, jobNumber) {
  const job = await requireJob(supabase, jobNumber);
  const { data: lead, error: leadError } = await supabase
    .from("sales_leads")
    .select("id, lead_name, status")
    .eq("lead_name", QUOTE_LEAD_NAME)
    .ilike("notes", `%${MARKER}%`)
    .single();
  if (leadError || !lead) throw new Error("QA quote workspace lead could not be found.");

  const { data, error } = await supabase
    .from("sales_leads")
    .update({
      job_id: job.id,
      status: "Approved",
      office_approved_at: new Date().toISOString(),
    })
    .eq("id", lead.id)
    .select("id, lead_name, status, job_id")
    .single();
  if (error) throw error;

  const { error: activityError } = await supabase.from("sales_lead_activity").insert({
    lead_id: lead.id,
    activity_type: "Job Created",
    summary: "QA quote linked to job",
    notes: `[${MARKER}] QA write-through proof linked quote to job ${jobNumber}.`,
  });
  if (activityError) throw activityError;

  return data;
}

async function ensureLostQuoteLead(supabase) {
  const { data: existing, error: existingError } = await supabase
    .from("sales_leads")
    .select("id, lead_name, status")
    .eq("lead_name", LOST_LEAD_NAME)
    .ilike("notes", `%${MARKER}%`)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (existingError) throw existingError;

  if (existing) return existing;

  const { data: lead, error: leadError } = await supabase
    .from("sales_leads")
    .insert({
      salesperson_name: "Christopher",
      salesperson_email: "chrisharris0n492@gmail.com",
      lead_name: LOST_LEAD_NAME,
      phone: "203-555-4199",
      email: "qa-seed-lost-20260526@example.test",
      address_line1: "199 QA Lost Ln",
      city: "Wallingford",
      state: "CT",
      desired_material_type: "Carpet",
      status: "Quote Ready",
      quoted_amount: 100,
      notes: `[${MARKER}] Disposable lost quote write-through proof.`,
    })
    .select("id, lead_name, status")
    .single();
  if (leadError) throw leadError;

  const { error: lineError } = await supabase.from("sales_quote_lines").insert({
    lead_id: lead.id,
    quote_work_group_id: randomUUID(),
    material_type: "Carpet",
    product_name: "QA Lost Quote Test Line",
    scope: "Install",
    quantity: 1,
    unit: "SY",
    minimum_sell: 100,
    sell_price: 100,
    commission_amount: 0,
    needs_review: false,
    notes: `[${MARKER}] Disposable lost quote line.`,
  });
  if (lineError) throw lineError;

  return lead;
}

async function markLostQuote(supabase) {
  const lead = await ensureLostQuoteLead(supabase);
  const { data, error } = await supabase
    .from("sales_leads")
    .update({ status: "Lost" })
    .eq("id", lead.id)
    .select("id, lead_name, status")
    .single();
  if (error) throw error;

  const { error: activityError } = await supabase.from("sales_lead_activity").insert({
    lead_id: lead.id,
    activity_type: "Status Change",
    summary: "QA quote moved to Lost",
    notes: `[${MARKER}] QA write-through proof moved disposable quote to Lost.`,
  });
  if (activityError) throw activityError;

  return data;
}

async function main() {
  const env = readEnvFile(path.join(process.cwd(), ".env.local"));
  if (!env.NEXT_PUBLIC_SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
    throw new Error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local.");
  }
  const manifest = loadSeedManifest();
  const supabase = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false },
  });

  const scheduledPoJobNumber = getSeedJobNumber(manifest, "scheduled_po");
  const closeoutReadyJobNumber = getSeedJobNumber(manifest, "closeout_ready");
  const completedPayableJobNumber = getSeedJobNumber(manifest, "completed_payable");
  const readyJobNumber = getSeedJobNumber(manifest, "ready_to_schedule");

  const [dispatchJob, closeoutJob, payExport, quoteLead, lostLead] = await Promise.all([
    markScheduledPoDispatched(supabase, scheduledPoJobNumber),
    closeOutQaJob(supabase, closeoutReadyJobNumber),
    exportInstallerPay(supabase, completedPayableJobNumber),
    linkQuoteLeadToJob(supabase, readyJobNumber),
    markLostQuote(supabase),
  ]);

  console.log(
    JSON.stringify(
      {
        marker: MARKER,
        result: "applied",
        mutations: {
          dispatchJob: { id: dispatchJob.id, job_number: dispatchJob.job_number },
          closeoutJob: { id: closeoutJob.id, job_number: closeoutJob.job_number },
          payExport: {
            job: { id: payExport.job.id, job_number: payExport.job.job_number },
            payRows: payExport.payRows.length,
          },
          quoteLead,
          lostLead,
        },
      },
      null,
      2
    )
  );
}

await main();
