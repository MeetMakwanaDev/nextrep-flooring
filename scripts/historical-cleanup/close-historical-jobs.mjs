import fs from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";

function readEnvFile(filePath) {
  const env = {};
  const raw = fs.readFileSync(filePath, "utf8");

  raw.split(/\r?\n/).forEach((line) => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) return;
    const separator = trimmed.indexOf("=");
    if (separator < 0) return;
    const key = trimmed.slice(0, separator);
    const value = trimmed.slice(separator + 1).replace(/^['"]|['"]$/g, "");
    env[key] = value;
  });

  return env;
}

function getArgValue(name) {
  const prefix = `${name}=`;
  const match = process.argv.find((arg) => arg.startsWith(prefix));
  return match ? match.slice(prefix.length) : "";
}

const apply = process.argv.includes("--apply");
const cutoffDate = getArgValue("--through") || new Date().toISOString().slice(0, 10);
const envPath = path.join(process.cwd(), ".env.local");
const env = readEnvFile(envPath);

if (!env.NEXT_PUBLIC_SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
  throw new Error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local");
}

const supabase = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: {
    persistSession: false,
  },
});

const { data: rows, error } = await supabase
  .from("jobs")
  .select("id, job_number, status, job_phase, install_date, final_install_date, closeout_state, closed_out_at")
  .not("status", "in", "(Complete,Cancelled)")
  .lte("install_date", cutoffDate)
  .order("install_date", { ascending: true })
  .order("job_number", { ascending: true });

if (error) {
  throw error;
}

const jobs = rows ?? [];
const preview = jobs.map((job) => ({
  job_number: job.job_number,
  install_date: job.install_date,
  final_install_date: job.final_install_date,
  status: job.status,
  job_phase: job.job_phase,
  closeout_state: job.closeout_state,
}));

console.log(
  JSON.stringify(
    {
      mode: apply ? "apply" : "dry-run",
      through: cutoffDate,
      affected: jobs.length,
      jobs: preview,
    },
    null,
    2
  )
);

if (apply && jobs.length > 0) {
  const closeoutNote =
    "Historical import closed for portal launch; waiver paperwork was not tracked in the portal.";

  for (const job of jobs) {
    const completionDate = job.final_install_date || job.install_date || cutoffDate;
    const { error: updateError } = await supabase
      .from("jobs")
      .update({
        status: "Complete",
        job_phase: "closed",
        phase_updated_at: new Date().toISOString(),
        material_received: true,
        closeout_state: "closed_out",
        closed_out_at: new Date().toISOString(),
        completion_date: completionDate,
        completion_waiver_signed: false,
        completion_spoke_to_customer: true,
        completion_no_waiver_reason: closeoutNote,
      })
      .eq("id", job.id);

    if (updateError) {
      throw updateError;
    }
  }

  const events = jobs.map((job) => ({
    job_id: job.id,
    event_type: "launch.historical_closeout",
    event_label: "Historical job closed for launch cleanup",
    event_payload: {
      job_number: job.job_number,
      previous_status: job.status,
      previous_phase: job.job_phase,
      previous_closeout_state: job.closeout_state,
      cleanup_through: cutoffDate,
    },
  }));

  const { error: eventError } = await supabase.from("job_events").insert(events);
  if (eventError) {
    throw eventError;
  }

  console.log(`Closed ${jobs.length} historical job(s).`);
}
