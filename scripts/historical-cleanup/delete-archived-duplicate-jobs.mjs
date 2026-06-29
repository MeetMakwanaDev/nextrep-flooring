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
  const args = { apply: false, includeKaren: false, jobNumbers: [] };

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "--apply") args.apply = true;
    else if (arg === "--include-karen") args.includeKaren = true;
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

function clean(value) {
  return String(value || "").replace(/\s+/g, " ").trim();
}

function normalized(value) {
  return clean(value).toLowerCase();
}

function isMissingRelationError(error, relationName) {
  if (!error) return false;
  const message = clean(error.message);
  return (
    error.code === "42P01" ||
    message.includes(`'${relationName}'`) ||
    message.includes(`"${relationName}"`) ||
    message.toLowerCase().includes("could not find the table") ||
    message.toLowerCase().includes("does not exist")
  );
}

function getRelatedRow(row) {
  return Array.isArray(row) ? row[0] : row || null;
}

function isArchivedJob(job) {
  const status = normalized(job.status);
  const phase = normalized(job.job_phase);
  return Boolean(job.archived_at) || status === "cancelled" || phase === "cancelled" || phase === "archived";
}

function parseCanonicalJobNumber(notes) {
  const match = clean(notes).match(/\[Duplicate Archived[^\]]*\]\s*Canonical job #(\d+)/i);
  return match ? Number(match[1]) : null;
}

function isMarkedDuplicateArchive(job) {
  return isArchivedJob(job) && Boolean(parseCanonicalJobNumber(job.notes));
}

function isKarenBosco(job) {
  return normalized(getRelatedRow(job.customers)?.name).includes("karen bosco");
}

function money(value) {
  const parsed = Number(value || 0);
  return Number.isFinite(parsed) ? parsed : 0;
}

async function selectRows(table, select, column, value) {
  const { data, error } = await supabase.from(table).select(select).eq(column, value);
  if (error) {
    if (isMissingRelationError(error, table)) return { rows: [], missing: true };
    throw error;
  }
  return { rows: data || [], missing: false };
}

async function deleteRows(table, column, value) {
  const { error } = await supabase.from(table).delete().eq(column, value);
  if (error) {
    if (isMissingRelationError(error, table)) return { missing: true };
    throw error;
  }
  return { missing: false };
}

async function deleteRowsById(table, ids) {
  if (ids.length === 0) return { missing: false };
  const { error } = await supabase.from(table).delete().in("id", ids);
  if (error) {
    if (isMissingRelationError(error, table)) return { missing: true };
    throw error;
  }
  return { missing: false };
}

async function deleteNullableReferences(table, column, jobId) {
  const { error } = await supabase.from(table).update({ [column]: null }).eq(column, jobId);
  if (error) {
    if (isMissingRelationError(error, table)) return { missing: true };
    throw error;
  }
  return { missing: false };
}

async function auditCandidate(job, canonicalJobsByNumber) {
  const canonicalJobNumber = parseCanonicalJobNumber(job.notes);
  const canonicalJob = canonicalJobsByNumber.get(canonicalJobNumber);
  const documents = await selectRows("job_documents", "id, document_type, file_path, original_filename", "job_id", job.id);
  const payReviews = await selectRows(
    "installer_pay_reviews",
    "id, status, estimated_pay, approved_pay, review_notes, approved_at, exported_at",
    "job_id",
    job.id
  );
  const salesLeadLinks = await selectRows("sales_leads", "id, customer_name, quote_number", "job_id", job.id);
  const sourceEstimates = await selectRows("estimates", "id, quote_number, source_job_id, converted_job_id", "source_job_id", job.id);
  const convertedEstimates = await selectRows("estimates", "id, quote_number, source_job_id, converted_job_id", "converted_job_id", job.id);
  const lineItems = await selectRows("job_line_items", "id", "job_id", job.id);
  const jobPos = await selectRows("job_pos", "id", "job_id", job.id);
  const scheduleEntries = await selectRows("job_schedule_entries", "id", "job_id", job.id);
  const visits = await selectRows("job_po_visits", "id", "job_id", job.id);
  const events = await selectRows("job_events", "id", "job_id", job.id);

  const blockers = [];
  const warnings = [];
  const riskyPayReviews = payReviews.rows.filter((row) => {
    const status = normalized(row.status);
    return (
      status === "ready" ||
      status === "approved" ||
      status === "exported" ||
      money(row.approved_pay) > 0 ||
      money(row.estimated_pay) > 0 ||
      Boolean(row.approved_at) ||
      Boolean(row.exported_at)
    );
  });

  if (!canonicalJob) blockers.push(`Canonical job #${canonicalJobNumber || "unknown"} was not found.`);
  if (documents.rows.length > 0) blockers.push(`${documents.rows.length} job document row(s) would need manual file review.`);
  if (riskyPayReviews.length > 0) blockers.push(`${riskyPayReviews.length} installer pay row(s) look non-draft or non-zero.`);
  if (salesLeadLinks.rows.length > 0) warnings.push(`${salesLeadLinks.rows.length} sales lead link(s) will be detached.`);
  if (sourceEstimates.rows.length > 0) warnings.push(`${sourceEstimates.rows.length} estimate source link(s) will be detached.`);
  if (convertedEstimates.rows.length > 0) warnings.push(`${convertedEstimates.rows.length} converted estimate link(s) will be detached.`);

  return {
    job,
    canonicalJobNumber,
    canonicalJob,
    blockers,
    warnings,
    dependencies: {
      documents: documents.rows.length,
      payReviews: payReviews.rows.length,
      riskyPayReviews: riskyPayReviews.length,
      salesLeadLinks: salesLeadLinks.rows.length,
      sourceEstimateLinks: sourceEstimates.rows.length,
      convertedEstimateLinks: convertedEstimates.rows.length,
      lineItems: lineItems.rows.length,
      jobPos: jobPos.rows.length,
      scheduleEntries: scheduleEntries.rows.length,
      visits: visits.rows.length,
      events: events.rows.length,
    },
    rows: {
      payReviewIds: payReviews.rows.map((row) => row.id),
    },
  };
}

async function deleteCandidate(candidate) {
  const jobId = candidate.job.id;

  await deleteNullableReferences("sales_leads", "job_id", jobId);
  await deleteNullableReferences("estimates", "source_job_id", jobId);
  await deleteNullableReferences("estimates", "converted_job_id", jobId);

  await deleteRows("job_schedule_entries", "job_id", jobId);
  await deleteRows("job_po_visits", "job_id", jobId);
  await deleteRows("job_line_items", "job_id", jobId);
  await deleteRows("job_events", "job_id", jobId);
  await deleteRows("job_pos", "job_id", jobId);
  await deleteRowsById("installer_pay_reviews", candidate.rows.payReviewIds);

  const { error } = await supabase.from("jobs").delete().eq("id", jobId);
  if (error) throw error;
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
  .select(
    "id, job_number, status, job_phase, archived_at, notes, material_type, material_details, quantity, unit, install_date, customers(id, name)"
  )
  .order("job_number", { ascending: true });

if (jobsError) throw jobsError;

const allJobs = jobs || [];
const canonicalJobsByNumber = new Map(allJobs.map((job) => [Number(job.job_number), job]));
let candidates = allJobs.filter(isMarkedDuplicateArchive);

if (args.jobNumbers.length > 0) {
  const wanted = new Set(args.jobNumbers);
  candidates = candidates.filter((job) => wanted.has(Number(job.job_number)));
}

const skipped = [];
candidates = candidates.filter((job) => {
  if (isKarenBosco(job) && !args.includeKaren) {
    skipped.push({
      jobNumber: job.job_number,
      customer: getRelatedRow(job.customers)?.name || "",
      reason: "Karen Bosco duplicate archives are excluded unless --include-karen is provided.",
    });
    return false;
  }
  return true;
});

const audits = [];
for (const job of candidates) {
  audits.push(await auditCandidate(job, canonicalJobsByNumber));
}

const safe = audits.filter((audit) => audit.blockers.length === 0);
const blocked = audits.filter((audit) => audit.blockers.length > 0);
const deleted = [];

if (args.apply) {
  for (const candidate of safe) {
    await deleteCandidate(candidate);
    deleted.push(candidate.job.job_number);
  }
}

console.log(
  JSON.stringify(
    {
      mode: args.apply ? "apply" : "dry-run",
      foundDuplicateArchiveCandidates: audits.length,
      safeToDelete: safe.length,
      blocked: blocked.length,
      skipped,
      deleted,
      candidates: audits.map((audit) => ({
        jobNumber: audit.job.job_number,
        customer: getRelatedRow(audit.job.customers)?.name || "",
        canonicalJobNumber: audit.canonicalJobNumber,
        canonicalCustomer: getRelatedRow(audit.canonicalJob?.customers)?.name || "",
        blockers: audit.blockers,
        warnings: audit.warnings,
        dependencies: audit.dependencies,
      })),
    },
    null,
    2
  )
);
