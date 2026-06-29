import fs from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";

const MARKER = "NSF-QA-SEED-2026-05-26";
const fallbackJobNumbers = {
  scheduled_po: 413266,
  closeout_ready: 413268,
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
  if (!fs.existsSync(manifestPath)) return null;
  return JSON.parse(fs.readFileSync(manifestPath, "utf8"));
}

function getSeedJobNumber(manifest, scenario) {
  const job = (manifest?.jobs ?? []).find((item) => item.scenario === scenario);
  return Number(job?.job_number ?? fallbackJobNumbers[scenario]);
}

async function requireJob(supabase, jobNumber) {
  const { data, error } = await supabase
    .from("jobs")
    .select("id, job_number, notes")
    .eq("job_number", jobNumber)
    .single();

  if (error || !data) {
    throw new Error(`QA job ${jobNumber} could not be found.`);
  }

  return data;
}

async function resetDispatchTarget(supabase, jobNumber) {
  const job = await requireJob(supabase, jobNumber);

  const { error: jobError } = await supabase
    .from("jobs")
    .update({
      status: "Scheduled",
      job_phase: "scheduled",
      dispatch_state: "ready_for_dispatch",
      dispatched_at: null,
    })
    .eq("id", job.id);
  if (jobError) throw jobError;

  const { error: poError } = await supabase
    .from("job_pos")
    .update({ status: "ready_for_dispatch", dispatched_at: null })
    .eq("job_id", job.id)
    .eq("po_number", `${jobNumber}-CPT`);
  if (poError) throw poError;

  const { error: visitError } = await supabase
    .from("job_po_visits")
    .update({ status: "ready_for_dispatch" })
    .eq("job_id", job.id);
  if (visitError) throw visitError;

  return job;
}

async function resetCloseoutTarget(supabase, jobNumber) {
  const job = await requireJob(supabase, jobNumber);

  const { error: jobError } = await supabase
    .from("jobs")
    .update({
      status: "Scheduled",
      job_phase: "completion_pending",
      closeout_state: "ready_to_close",
      closed_out_at: null,
      completion_date: null,
      dispatch_state: "dispatched",
    })
    .eq("id", job.id);
  if (jobError) throw jobError;

  const { error: poError } = await supabase
    .from("job_pos")
    .update({ status: "dispatched", closed_out_at: null })
    .eq("job_id", job.id)
    .eq("po_number", `${jobNumber}-CER`);
  if (poError) throw poError;

  const { error: visitError } = await supabase
    .from("job_po_visits")
    .update({ status: "dispatched" })
    .eq("job_id", job.id);
  if (visitError) throw visitError;

  return job;
}

async function main() {
  const env = readEnvFile(path.join(process.cwd(), ".env.local"));
  const manifest = loadSeedManifest();
  const scheduledPoJobNumber = getSeedJobNumber(manifest, "scheduled_po");
  const closeoutReadyJobNumber = getSeedJobNumber(manifest, "closeout_ready");
  const supabase = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false },
  });

  const [dispatchJob, closeoutJob] = await Promise.all([
    resetDispatchTarget(supabase, scheduledPoJobNumber),
    resetCloseoutTarget(supabase, closeoutReadyJobNumber),
  ]);

  console.log(
    JSON.stringify(
      {
        marker: MARKER,
        reset: [
          { scenario: "scheduled_po", id: dispatchJob.id, job_number: dispatchJob.job_number },
          { scenario: "closeout_ready", id: closeoutJob.id, job_number: closeoutJob.job_number },
        ],
      },
      null,
      2
    )
  );
}

await main();
