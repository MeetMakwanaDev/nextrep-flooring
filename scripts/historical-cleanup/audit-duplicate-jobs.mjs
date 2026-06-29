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
    env[trimmed.slice(0, index).trim()] = trimmed
      .slice(index + 1)
      .trim()
      .replace(/^['"]|['"]$/g, "");
  });

  return env;
}

function parseArgs(argv) {
  const args = { includeArchived: false };
  for (const arg of argv) {
    if (arg === "--include-archived") args.includeArchived = true;
    else throw new Error(`Unknown argument: ${arg}`);
  }
  return args;
}

function clean(value) {
  return String(value || "").replace(/\s+/g, " ").trim();
}

function normalized(value) {
  return clean(value).toLowerCase();
}

function isArchivedJob(job) {
  const status = normalized(job.status);
  const phase = normalized(job.job_phase);
  return Boolean(job.archived_at) || status === "cancelled" || phase === "cancelled" || phase === "archived";
}

function getRelatedRow(row) {
  return Array.isArray(row) ? row[0] : row || null;
}

function getJobDate(job) {
  return clean(job.install_date || job.final_install_date || job.completion_date);
}

function getJobAddress(job) {
  const customer = getRelatedRow(job.customers);
  return clean(job.install_address || [customer?.address, customer?.city, customer?.state].filter(Boolean).join(", "));
}

function getDuplicateKey(job) {
  const customer = getRelatedRow(job.customers);
  return [
    customer?.id || normalized(customer?.name),
    normalized(getJobAddress(job)),
    getJobDate(job),
    normalized(job.material_type),
    normalized(job.material_details),
    clean(job.quantity),
    normalized(job.unit),
  ].join("|");
}

const args = parseArgs(process.argv.slice(2));
const env = readEnvFile(path.join(repoRoot, ".env.local"));
if (!env.NEXT_PUBLIC_SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
  throw new Error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local.");
}

const supabase = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false },
});

const { data: jobs, error } = await supabase
  .from("jobs")
  .select(
    "id, job_number, status, job_phase, archived_at, material_type, material_details, quantity, unit, install_address, install_date, final_install_date, completion_date, customers(id, name, address, city, state)"
  )
  .order("job_number", { ascending: true });

if (error) throw error;

const activeJobs = (jobs || []).filter((job) => args.includeArchived || !isArchivedJob(job));
const groups = new Map();

activeJobs.forEach((job) => {
  const key = getDuplicateKey(job);
  if (!groups.has(key)) groups.set(key, []);
  groups.get(key).push(job);
});

const duplicateGroups = [...groups.values()]
  .filter((group) => group.length > 1)
  .map((group) => ({
    key: getDuplicateKey(group[0]),
    jobs: group.map((job) => ({
      jobNumber: job.job_number,
      customer: getRelatedRow(job.customers)?.name || "",
      status: job.status,
      phase: job.job_phase,
      archived: Boolean(job.archived_at),
      date: getJobDate(job),
      address: getJobAddress(job),
      material: clean(job.material_type),
      quantity: [clean(job.quantity), clean(job.unit)].filter(Boolean).join(" "),
    })),
  }));

console.log(
  JSON.stringify(
    {
      totalJobs: (jobs || []).length,
      auditedJobs: activeJobs.length,
      duplicateGroupCount: duplicateGroups.length,
      duplicateGroups,
    },
    null,
    2
  )
);
