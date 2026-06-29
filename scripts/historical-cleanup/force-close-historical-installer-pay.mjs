import fs from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";

const repoRoot = process.cwd();
const apply = process.argv.includes("--apply");
const throughArg = process.argv.find((arg) => arg.startsWith("--through="));
const throughDate = (throughArg ? throughArg.slice("--through=".length) : "2026-05-16").slice(0, 10);
const now = new Date().toISOString();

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

function normalize(value) {
  return clean(value).toLowerCase().replace(/[\s_-]+/g, "_");
}

function isClosedJob(job) {
  const status = normalize(job.status);
  const phase = normalize(job.job_phase);
  const closeout = normalize(job.closeout_state);

  return (
    Boolean(clean(job.closed_out_at)) ||
    status === "complete" ||
    phase === "closed" ||
    phase === "closed_out" ||
    phase === "complete" ||
    closeout === "closed_out"
  );
}

function getPayDate(job) {
  return (
    clean(job.closed_out_at).slice(0, 10) ||
    clean(job.completion_date).slice(0, 10) ||
    clean(job.final_install_date).slice(0, 10) ||
    clean(job.install_date).slice(0, 10) ||
    null
  );
}

function money(value) {
  const numeric = Number(value || 0);
  return Number.isFinite(numeric) ? Number(numeric.toFixed(2)) : 0;
}

const env = readEnvFile(path.join(repoRoot, ".env.local"));

if (!env.NEXT_PUBLIC_SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
  throw new Error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local.");
}

const supabase = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false },
});

const { data: jobs, error: jobsError } = await supabase
  .from("jobs")
  .select(
    "id, job_number, installer_id, install_date, final_install_date, completion_date, closed_out_at, closeout_state, job_phase, status, customers(name), installers(name, company)"
  )
  .or(`completion_date.lte.${throughDate},final_install_date.lte.${throughDate},install_date.lte.${throughDate},closed_out_at.lte.${throughDate}T23:59:59`)
  .limit(2000);

if (jobsError) throw jobsError;

const historicalJobs = (jobs || [])
  .map((job) => ({ ...job, payDate: getPayDate(job) }))
  .filter((job) => job.payDate && job.payDate <= throughDate && isClosedJob(job));

const jobIds = historicalJobs.map((job) => job.id);

const { data: reviews, error: reviewsError } = jobIds.length
  ? await supabase
      .from("installer_pay_reviews")
      .select("job_id, installer_id, work_date, status, estimated_pay, approved_pay, review_notes, approved_at, exported_at")
      .in("job_id", jobIds)
  : { data: [], error: null };

if (reviewsError) throw reviewsError;

const reviewByJobId = new Map();
(reviews || []).forEach((review) => {
  if (!reviewByJobId.has(review.job_id) || review.status !== "exported") {
    reviewByJobId.set(review.job_id, review);
  }
});

const payloads = historicalJobs
  .map((job) => {
    const existing = reviewByJobId.get(job.id);
    if (existing?.status === "exported") return null;
    const approvedPay = money(existing?.approved_pay ?? existing?.estimated_pay ?? 0);

    return {
      job_id: job.id,
      installer_id: existing?.installer_id || job.installer_id,
      work_date: existing?.work_date || job.payDate,
      status: "exported",
      estimated_pay: money(existing?.estimated_pay ?? approvedPay),
      approved_pay: approvedPay,
      review_notes:
        clean(existing?.review_notes) ||
        "Historical force close through 05/16/26; installer pay was handled before portal pay review.",
      approved_at: existing?.approved_at || now,
      exported_at: existing?.exported_at || now,
    };
  })
  .filter(Boolean);
const missingInstaller = payloads.filter((payload) => !payload.installer_id);
const upsertable = payloads.filter((payload) => payload.installer_id);

console.log(
  JSON.stringify(
    {
      apply,
      throughDate,
      closedHistoricalJobs: historicalJobs.length,
      alreadyExported: historicalJobs.length - payloads.length,
      toExport: upsertable.length,
      skippedMissingInstaller: missingInstaller.length,
      skippedJobNumbers: missingInstaller.map((payload) => {
        const job = historicalJobs.find((candidate) => candidate.id === payload.job_id);
        return job?.job_number ?? payload.job_id;
      }),
    },
    null,
    2
  )
);

if (!apply || upsertable.length === 0) {
  process.exit(0);
}

const { error: upsertError } = await supabase
  .from("installer_pay_reviews")
  .upsert(upsertable, { onConflict: "job_id,installer_id,work_date" });

if (upsertError) throw upsertError;

console.log(`Force-closed ${upsertable.length} installer pay review row(s) through ${throughDate}.`);
