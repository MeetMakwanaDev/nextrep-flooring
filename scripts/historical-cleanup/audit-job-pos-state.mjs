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

function clean(value) {
  return String(value || "").replace(/\s+/g, " ").trim();
}

function parseArgs(argv) {
  const args = { serviceOnly: false, bogusOnly: false, emptyOnly: false, includeArchived: false, jobNumbers: [] };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "--service-only") args.serviceOnly = true;
    else if (arg === "--bogus-only") args.bogusOnly = true;
    else if (arg === "--empty-only") args.emptyOnly = true;
    else if (arg === "--include-archived") args.includeArchived = true;
    else if (arg === "--job") {
      const next = argv[index + 1];
      if (!next) throw new Error("--job requires a job number.");
      args.jobNumbers.push(Number(next));
      index += 1;
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }
  return args;
}

function isArchivedJob(job) {
  const status = clean(job.status).toLowerCase();
  const phase = clean(job.job_phase).toLowerCase();
  return Boolean(job.archived_at) || status === "cancelled" || phase === "cancelled" || phase === "archived";
}

function isBogusPoNumber(poNumber) {
  return /-(MIXED|MATERIAL|MATERI|MAT|ADDITONAL|ADDITIONAL|TRV|TRAVEL|FRT|FREIGHT|DEP|DEPOSIT|LDAY|LOSTDAY|TOTAL|BAL|OTHER|FURNITURE|FLOORPREP|PREP|SHOE|\d+)$/i.test(
    clean(poNumber)
  );
}

function isServicePo(poNumber, poType, materialType, materialLabel) {
  return (
    clean(poNumber).toUpperCase().endsWith("-S") ||
    clean(poType).toLowerCase() === "service" ||
    clean(materialType).toLowerCase() === "service" ||
    clean(materialLabel).toLowerCase() === "service"
  );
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

  let jobQuery = supabase
    .from("jobs")
    .select("id, job_number, status, job_phase, archived_at, material_type, material_details, customers(name)")
    .order("job_number", { ascending: true });
  if (args.jobNumbers.length > 0) jobQuery = jobQuery.in("job_number", args.jobNumbers);

  const { data: jobs, error: jobError } = await jobQuery;
  if (jobError) throw jobError;
  const activeJobs = (jobs || []).filter((job) => args.includeArchived || !isArchivedJob(job));
  const jobIds = activeJobs.map((job) => job.id);

  const [{ data: pos, error: poError }, { data: lines, error: lineError }] =
    jobIds.length === 0
      ? [{ data: [], error: null }, { data: [], error: null }]
      : await Promise.all([
          supabase
            .from("job_pos")
            .select("id, job_id, po_number, po_type, material_type, material_label, schedule_date, installer_id")
            .in("job_id", jobIds)
            .order("po_number", { ascending: true }),
          supabase
            .from("job_line_items")
            .select("id, job_id, job_po_id, material_type, material_label, line_scope, line_details, quantity, unit")
            .in("job_id", jobIds)
            .order("line_order", { ascending: true }),
        ]);

  if (poError) throw poError;
  if (lineError) throw lineError;

  const rows = [];
  const showAllForRequestedJobs =
    args.jobNumbers.length > 0 && !args.serviceOnly && !args.bogusOnly && !args.emptyOnly;
  activeJobs.forEach((job) => {
    const jobPos = (pos || []).filter((po) => po.job_id === job.id);
    const jobLines = (lines || []).filter((line) => line.job_id === job.id);
    jobPos.forEach((po) => {
      const poLines = jobLines.filter((line) => line.job_po_id === po.id);
      const service = isServicePo(po.po_number, po.po_type, po.material_type, po.material_label);
      const bogus = isBogusPoNumber(po.po_number);
      const empty = poLines.length === 0;
      if (args.serviceOnly && !service) return;
      if (args.bogusOnly && !bogus) return;
      if (args.emptyOnly && !empty) return;
      if (!showAllForRequestedJobs && !args.serviceOnly && !args.bogusOnly && !args.emptyOnly && !service && !bogus) return;
      rows.push({
        jobNumber: job.job_number,
        customer: Array.isArray(job.customers) ? job.customers[0]?.name : job.customers?.name,
        jobMaterial: job.material_type,
        poNumber: po.po_number,
        poType: po.po_type,
        poMaterial: po.material_type,
        scheduleDate: po.schedule_date,
        hasInstaller: Boolean(po.installer_id),
        lineCount: poLines.length,
        lines: poLines.map((line) => ({
          materialType: clean(line.material_type),
          materialLabel: clean(line.material_label),
          scope: clean(line.line_scope),
          details: clean(line.line_details),
          quantity: line.quantity,
          unit: clean(line.unit),
        })),
      });
    });
  });

  console.log(JSON.stringify({ count: rows.length, rows }, null, 2));
}

await main();
