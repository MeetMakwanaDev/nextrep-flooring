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
    const key = trimmed.slice(0, index).trim();
    const value = trimmed.slice(index + 1).trim().replace(/^['"]|['"]$/g, "");
    env[key] = value;
  });

  return env;
}

function clean(value) {
  return String(value || "").trim();
}

function parseArgs(argv) {
  const args = { includeArchived: false };
  for (const arg of argv) {
    if (arg === "--include-archived") args.includeArchived = true;
    else throw new Error(`Unknown argument: ${arg}`);
  }
  return args;
}

function isArchivedJob(job) {
  const status = clean(job.status).toLowerCase();
  const phase = clean(job.job_phase).toLowerCase();
  return Boolean(job.archived_at) || status === "cancelled" || phase === "cancelled" || phase === "archived";
}

function lowerText(values) {
  return values.map(clean).filter(Boolean).join(" ").toLowerCase();
}

function isKnownPoMaterial(value) {
  return /^(carpet|hwd|lam|lvp \(gd\)|lvp \(click\)|cer|sheet vinyl|wall base|rubber base|padding|service|general|other|mixed|labor|floorprep)$/i.test(
    clean(value)
  );
}

function looksLikeProductOrColor(value) {
  const text = clean(value).toLowerCase();
  if (!text || isKnownPoMaterial(text)) return false;
  return (
    /\b(resort|traditions?|collection|series|oak|maple|walnut|gray|grey|dovetail|honey|prefinished|waterproof|coastal)\b/.test(
      text
    ) || /[-/]/.test(text)
  );
}

function hasUndecomposedScope(text) {
  return /\b(rip up|peel and stick|plywood|gas stove|fridge|shoe molding|quarter inch|1\/4 inch)\b/.test(text);
}

function hasServiceLikeWork(text) {
  return /\b(weave in|change out|bed was removed|scratching|repair|touch[-\s]*up|restretch|callback|call back|warranty)\b/.test(
    text
  );
}

const args = parseArgs(process.argv.slice(2));
const env = readEnvFile(path.join(repoRoot, ".env.local"));

if (!env.NEXT_PUBLIC_SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
  throw new Error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local.");
}

const supabase = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false },
});

const { data: jobs, error: jobsError } = await supabase
  .from("jobs")
  .select("id, job_number, status, job_phase, archived_at, material_type, material_details, quantity, unit, notes, customers(name)")
  .order("job_number");

if (jobsError) throw jobsError;

const activeJobs = (jobs || []).filter((job) => args.includeArchived || !isArchivedJob(job));
const jobIds = activeJobs.map((job) => job.id);

const [{ data: lineItems, error: lineItemsError }, { data: poRows, error: poRowsError }] =
  await Promise.all([
    supabase
      .from("job_line_items")
      .select("id, job_id, material_type, material_label, line_scope, line_details, quantity, unit, job_po_id")
      .in("job_id", jobIds),
    supabase
      .from("job_pos")
      .select("id, job_id, po_number, po_type, material_type, material_label, schedule_date")
      .in("job_id", jobIds),
  ]);

if (lineItemsError) throw lineItemsError;
if (poRowsError) throw poRowsError;

const issues = [];

activeJobs.forEach((job) => {
  const lines = (lineItems || []).filter((line) => line.job_id === job.id);
  const pos = (poRows || []).filter((po) => po.job_id === job.id);
  const text = lowerText([
    job.material_type,
    job.material_details,
    job.notes,
    ...lines.flatMap((line) => [line.material_type, line.material_label, line.line_scope, line.line_details]),
  ]);
  const rowIssues = [];

  if (looksLikeProductOrColor(job.material_type)) {
    rowIssues.push("job material looks like product/color");
  }

  if (
    pos.some((po) => {
      const poNumber = clean(po.po_number);
      return /-[A-Z0-9]{5,}$/.test(poNumber) && !/(LVPGD|LVPCL|FLOORP)$/.test(poNumber);
    })
  ) {
    rowIssues.push("product/generic-looking PO suffix");
  }

  if (hasUndecomposedScope(text) && lines.length < 3) {
    rowIssues.push("scope notes not decomposed into work lines");
  }

  if (hasServiceLikeWork(text) && !pos.some((po) => po.po_type === "service" || /-S$/.test(clean(po.po_number)))) {
    rowIssues.push("service-like work not service PO");
  }

  if (!rowIssues.length) return;

  issues.push({
    jobNumber: job.job_number,
    customer: Array.isArray(job.customers) ? job.customers[0]?.name : job.customers?.name,
    materialType: job.material_type,
    lineCount: lines.length,
    poNumbers: pos.map((po) => po.po_number).filter(Boolean),
    issues: rowIssues,
  });
});

console.log(
  JSON.stringify(
    {
      jobCount: (jobs || []).length,
      activeJobCount: activeJobs.length,
      issueCount: issues.length,
      issues,
    },
    null,
    2
  )
);
