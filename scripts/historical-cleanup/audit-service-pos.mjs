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
  const args = { includeArchived: false, jobNumbers: [] };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "--include-archived") args.includeArchived = true;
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

function getRelatedRow(row) {
  return Array.isArray(row) ? row[0] : row || null;
}

function isArchivedJob(job) {
  const status = normalized(job.status);
  const phase = normalized(job.job_phase);
  return Boolean(job.archived_at) || status === "cancelled" || phase === "cancelled" || phase === "archived";
}

function isServicePo(po) {
  return (
    normalized(po.po_type) === "service" ||
    normalized(po.material_type) === "service" ||
    normalized(po.material_label) === "service" ||
    clean(po.po_number).toUpperCase().endsWith("-S")
  );
}

function isExplicitServiceLine(line) {
  const scope = normalized(line.line_scope);
  const label = normalized(line.material_label);
  const details = normalized(line.line_details);
  const materialType = normalized(line.material_type);
  const text = [label, details].filter(Boolean).join(" ");
  const serviceScoped = scope === "service" || materialType === "service";

  if (label.startsWith("service po") || label.startsWith("service for")) return true;
  if (!serviceScoped) return false;
  if (/\b(additional labor|travel fee|freight|delivery|material only|supply risers?)\b/.test(text)) return false;
  if (/\bcustom labor\b/.test(text) && /\b(weave|patch|change\s*out|replace|repair|scratch|scratching|touch[-\s]*up|restretch|callback|call\s*back|return trip|warranty|bed\s+was\s+removed)\b/.test(text)) {
    return true;
  }
  if (/\b(repair|callback|call\s*back|touch[-\s]*up|restretch|warranty|courtesy|return trip|change\s*out|scratch|scratching)\b/.test(text)) {
    return true;
  }
  return /\bservice\b/.test(text);
}

function isLikelyStandaloneServiceJob(job, serviceLines, nonServicePos) {
  const material = [job.material_type, job.material_details].map(normalized).join(" ");
  const text = [
    material,
    ...serviceLines.flatMap((line) => [line.material_label, line.line_details, line.line_scope]).map(normalized),
  ].join(" ");

  if (nonServicePos.length > 0) return false;
  return /\b(service|repair|touch[-\s]*up|restretch|callback|call\s*back|warranty|change\s*out|scratch|scratching|weave|patch)\b/.test(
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

let jobsQuery = supabase
  .from("jobs")
  .select(
    "id, job_number, status, job_phase, archived_at, material_type, material_details, quantity, unit, install_date, completion_date, final_install_date, notes, customers(id, name)"
  )
  .order("job_number", { ascending: true });

if (args.jobNumbers.length > 0) jobsQuery = jobsQuery.in("job_number", args.jobNumbers);

const { data: jobs, error: jobsError } = await jobsQuery;
if (jobsError) throw jobsError;

const scopedJobs = (jobs || []).filter((job) => args.includeArchived || !isArchivedJob(job));
const jobIds = scopedJobs.map((job) => job.id);

const [{ data: pos, error: posError }, { data: lines, error: linesError }, { data: events, error: eventsError }] =
  jobIds.length > 0
    ? await Promise.all([
        supabase
          .from("job_pos")
          .select("id, job_id, po_number, po_type, material_type, material_label, status, schedule_date, installer_id, notes, created_at")
          .in("job_id", jobIds)
          .order("po_number", { ascending: true }),
        supabase
          .from("job_line_items")
          .select("id, job_id, job_po_id, line_order, material_type, material_label, line_scope, line_details, quantity, unit")
          .in("job_id", jobIds)
          .order("line_order", { ascending: true }),
        supabase
          .from("job_events")
          .select("id, job_id, event_type, event_label, event_payload, event_date")
          .in("job_id", jobIds)
          .order("event_date", { ascending: true }),
      ])
    : [{ data: [], error: null }, { data: [], error: null }, { data: [], error: null }];

if (posError) throw posError;
if (linesError) throw linesError;
if (eventsError) throw eventsError;

const linesByPoId = new Map();
(lines || []).forEach((line) => {
  const key = line.job_po_id || "";
  const existing = linesByPoId.get(key) || [];
  existing.push(line);
  linesByPoId.set(key, existing);
});

const audits = scopedJobs
  .map((job) => {
    const jobPos = (pos || []).filter((po) => po.job_id === job.id);
    const servicePos = jobPos.filter(isServicePo);
    if (servicePos.length === 0) return null;

    const nonServicePos = jobPos.filter((po) => !isServicePo(po));
    const jobEvents = (events || []).filter((event) => event.job_id === job.id);

    return {
      jobNumber: job.job_number,
      customer: getRelatedRow(job.customers)?.name || "",
      jobStatus: job.status,
      jobPhase: job.job_phase,
      jobMaterial: clean(job.material_type),
      jobMaterialDetails: clean(job.material_details),
      jobQuantity: [clean(job.quantity), clean(job.unit)].filter(Boolean).join(" "),
      jobDate: clean(job.install_date || job.final_install_date || job.completion_date),
      nonServicePoNumbers: nonServicePos.map((po) => po.po_number),
      servicePos: servicePos.map((po) => {
        const serviceLines = linesByPoId.get(po.id) || [];
        const explicitServiceLines = serviceLines.filter(isExplicitServiceLine);
        const createdEvents = jobEvents.filter((event) => {
          const payloadText = JSON.stringify(event.event_payload || {}).toLowerCase();
          return (
            normalized(event.event_label).includes("service") ||
            normalized(event.event_type).includes("service") ||
            payloadText.includes(clean(po.po_number).toLowerCase())
          );
        });

        let classification = "review";
        if (createdEvents.some((event) => normalized(event.event_label).includes("service po created"))) {
          classification = "created-from-workspace";
        } else if (isLikelyStandaloneServiceJob(job, explicitServiceLines, nonServicePos)) {
          classification = "standalone-service-candidate";
        } else if (nonServicePos.length > 0 && explicitServiceLines.length > 0) {
          classification = "service-on-existing-job";
        }

        return {
          poNumber: po.po_number,
          status: po.status,
          scheduleDate: po.schedule_date,
          hasInstaller: Boolean(po.installer_id),
          classification,
          createdAt: po.created_at,
          notes: clean(po.notes),
          lineCount: serviceLines.length,
          explicitServiceLineCount: explicitServiceLines.length,
          lines: serviceLines.map((line) => ({
            materialType: line.material_type,
            materialLabel: line.material_label,
            scope: line.line_scope,
            details: line.line_details,
            quantity: line.quantity,
            unit: line.unit,
            explicitService: isExplicitServiceLine(line),
          })),
          serviceEvents: createdEvents.map((event) => ({
            type: event.event_type,
            label: event.event_label,
            date: event.event_date,
            payload: event.event_payload,
          })),
        };
      }),
    };
  })
  .filter(Boolean);

console.log(JSON.stringify({ count: audits.length, audits }, null, 2));
