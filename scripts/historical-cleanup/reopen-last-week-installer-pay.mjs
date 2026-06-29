import fs from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";

const repoRoot = process.cwd();
const apply = process.argv.includes("--apply");
const startArg = process.argv.find((arg) => arg.startsWith("--start="));
const endArg = process.argv.find((arg) => arg.startsWith("--end="));
const startDate = (startArg ? startArg.slice("--start=".length) : "2026-05-11").slice(0, 10);
const endDate = (endArg ? endArg.slice("--end=".length) : "2026-05-16").slice(0, 10);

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

const env = readEnvFile(path.join(repoRoot, ".env.local"));

if (!env.NEXT_PUBLIC_SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
  throw new Error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local.");
}

const supabase = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false },
});

const { data: rows, error } = await supabase
  .from("installer_pay_reviews")
  .select("id, job_id, installer_id, work_date, status, estimated_pay, approved_pay, review_notes, jobs(job_number, customers(name))")
  .gte("work_date", startDate)
  .lte("work_date", endDate)
  .ilike("review_notes", "Legacy force close through 05/16/26%");

if (error) throw error;

const reviewRows = rows || [];

console.log(
  JSON.stringify(
    {
      apply,
      startDate,
      endDate,
      rowsToReopen: reviewRows.length,
      jobs: reviewRows.map((row) => ({
        job: row.jobs?.job_number ?? row.job_id,
        customer: row.jobs?.customers?.name ?? "",
        workDate: row.work_date,
        status: row.status,
        approvedPay: row.approved_pay,
      })),
    },
    null,
    2
  )
);

if (apply && reviewRows.length > 0) {
  const { error: updateError } = await supabase
    .from("installer_pay_reviews")
    .update({
      status: "draft",
      approved_at: null,
      exported_at: null,
      review_notes: "Reopened for week ending 05/16/26 installer pay review.",
    })
    .in(
      "id",
      reviewRows.map((row) => row.id)
    );

  if (updateError) throw updateError;

  console.log(`Reopened ${reviewRows.length} installer pay review row(s) for week ending 05/16/26.`);
}
