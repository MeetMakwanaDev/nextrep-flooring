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
  const args = { apply: false, jobNumbers: [] };

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "--apply") args.apply = true;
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

function normalizeMaterial(value) {
  const text = clean(value).toLowerCase();
  if (!text) return "";
  if (/\b(lvp|luxury vinyl|vinyl plank|lvpgd|glue[-\s]*down|gluedown)\b/.test(text)) {
    return /\b(lvpgd|glue[-\s]*down|gluedown|gd)\b/.test(text) ? "LVP (GD)" : "LVP (Click)";
  }
  if (/\b(hwd|hardwood|wood|nail[-\s]*down)\b/.test(text)) return "HWD";
  if (/\b(carpet|cpt)\b/.test(text)) return "Carpet";
  if (/\b(laminate|lam)\b/.test(text)) return "LAM";
  if (/\b(tile|ceramic|cer)\b/.test(text)) return "CER";
  if (/\b(sheet vinyl|vinyl sheet)\b/.test(text)) return "Sheet Vinyl";
  return "";
}

function isServicePo(po) {
  const poNumber = clean(po.po_number).toUpperCase();
  return (
    clean(po.po_type).toLowerCase() === "service" ||
    clean(po.material_type).toLowerCase() === "service" ||
    poNumber.endsWith("-S")
  );
}

function getRelatedRow(row) {
  return Array.isArray(row) ? row[0] : row || null;
}

function chooseTargetPo(servicePo, serviceLines, nonServicePos) {
  const serviceText = [
    servicePo.material_type,
    servicePo.material_label,
    ...serviceLines.flatMap((line) => [line.material_type, line.material_label, line.line_details]),
  ]
    .map(clean)
    .join(" ");
  const inferredMaterial = normalizeMaterial(serviceText);

  if (inferredMaterial) {
    const materialMatch = nonServicePos.find((po) => {
      const text = [po.material_type, po.material_label, po.po_number].map(clean).join(" ");
      return normalizeMaterial(text) === inferredMaterial;
    });
    if (materialMatch) return materialMatch;
  }

  return nonServicePos[0] || null;
}

function hasWorkspaceServiceEvent(events, poNumber) {
  const target = clean(poNumber).toLowerCase();
  return events.some((event) => {
    const label = clean(event.event_label).toLowerCase();
    const type = clean(event.event_type).toLowerCase();
    const payload = JSON.stringify(event.event_payload || {}).toLowerCase();
    return (
      label.includes("service po created") ||
      type.includes("service_line_created") ||
      (target && payload.includes(target) && label.includes("service"))
    );
  });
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
  .select("id, job_number, status, job_phase, customers(name)")
  .order("job_number", { ascending: true });

if (args.jobNumbers.length > 0) jobsQuery = jobsQuery.in("job_number", args.jobNumbers);

const { data: jobs, error: jobsError } = await jobsQuery;
if (jobsError) throw jobsError;

const jobIds = (jobs || []).map((job) => job.id);

const [{ data: pos, error: posError }, { data: lines, error: linesError }, { data: events, error: eventsError }] =
  jobIds.length > 0
    ? await Promise.all([
        supabase
          .from("job_pos")
          .select("id, job_id, po_number, po_type, material_type, material_label, schedule_date, installer_id")
          .in("job_id", jobIds),
        supabase
          .from("job_line_items")
          .select("id, job_id, job_po_id, line_order, material_type, material_label, line_scope, line_details, quantity, unit")
          .in("job_id", jobIds),
        supabase
          .from("job_events")
          .select("id, job_id, event_type, event_label, event_payload")
          .in("job_id", jobIds),
      ])
    : [{ data: [], error: null }, { data: [], error: null }, { data: [], error: null }];

if (posError) throw posError;
if (linesError) throw linesError;
if (eventsError) throw eventsError;

const plans = [];

(jobs || []).forEach((job) => {
  const jobPos = (pos || []).filter((po) => po.job_id === job.id);
  const servicePos = jobPos.filter(isServicePo);
  const nonServicePos = jobPos.filter((po) => !isServicePo(po));
  const jobEvents = (events || []).filter((event) => event.job_id === job.id);

  servicePos.forEach((servicePo) => {
    const serviceLines = (lines || []).filter((line) => line.job_po_id === servicePo.id);
    const createdFromWorkspace = hasWorkspaceServiceEvent(jobEvents, servicePo.po_number);

    if (createdFromWorkspace) return;
    if (nonServicePos.length === 0) return;
    if (servicePo.schedule_date || servicePo.installer_id) return;
    if (serviceLines.length === 0) return;

    const targetPo = chooseTargetPo(servicePo, serviceLines, nonServicePos);
    if (!targetPo) return;

    const targetLines = (lines || []).filter((line) => line.job_po_id === targetPo.id);
    const maxOrder = targetLines.reduce((max, line) => Math.max(max, Number(line.line_order) || 0), 0);

    plans.push({
      jobId: job.id,
      jobNumber: job.job_number,
      customer: getRelatedRow(job.customers)?.name || "",
      servicePo,
      targetPo,
      lineUpdates: serviceLines.map((line, index) => ({
        id: line.id,
        job_po_id: targetPo.id,
        material_type: clean(targetPo.material_type) || clean(line.material_type) || null,
        line_scope: clean(line.line_scope).toLowerCase() === "service" ? "Repair" : line.line_scope,
        line_order: maxOrder + index + 1,
      })),
    });
  });
});

console.log(
  JSON.stringify(
    {
      mode: args.apply ? "apply" : "dry-run",
      count: plans.length,
      plans: plans.map((plan) => ({
        jobNumber: plan.jobNumber,
        customer: plan.customer,
        deletePo: plan.servicePo.po_number,
        moveLinesTo: plan.targetPo.po_number,
        lineCount: plan.lineUpdates.length,
      })),
    },
    null,
    2
  )
);

if (!args.apply) process.exit(0);

for (const plan of plans) {
  for (const update of plan.lineUpdates) {
    const { id, ...payload } = update;
    const { error } = await supabase.from("job_line_items").update(payload).eq("id", id);
    if (error) throw error;
  }

  const { error: deleteError } = await supabase.from("job_pos").delete().eq("id", plan.servicePo.id);
  if (deleteError) throw deleteError;
}

console.log(`Cleaned ${plans.length} imported service PO(s).`);
