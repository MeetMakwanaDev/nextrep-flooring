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
  const args = { apply: false, force: false, jobNumbers: [] };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "--apply") args.apply = true;
    else if (arg === "--force") args.force = true;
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
    .select("id, job_number, customers(name)")
    .order("job_number", { ascending: true });
  if (args.jobNumbers.length > 0) jobQuery = jobQuery.in("job_number", args.jobNumbers);

  const { data: jobs, error: jobError } = await jobQuery;
  if (jobError) throw jobError;
  const jobIds = (jobs || []).map((job) => job.id);

  const [{ data: pos, error: poError }, { data: lines, error: lineError }] =
    jobIds.length === 0
      ? [{ data: [], error: null }, { data: [], error: null }]
      : await Promise.all([
          supabase
            .from("job_pos")
            .select("id, job_id, po_number, po_type, material_type, schedule_date, installer_id")
            .in("job_id", jobIds)
            .order("po_number", { ascending: true }),
          supabase.from("job_line_items").select("job_po_id").in("job_id", jobIds),
        ]);

  if (poError) throw poError;
  if (lineError) throw lineError;

  const usedPoIds = new Set((lines || []).map((line) => line.job_po_id).filter(Boolean));
  const jobsById = new Map((jobs || []).map((job) => [job.id, job]));
  const emptyPos = (pos || [])
    .filter((po) => !usedPoIds.has(po.id))
    .map((po) => {
      const job = jobsById.get(po.job_id);
      return {
        id: po.id,
        jobNumber: job?.job_number,
        customer: Array.isArray(job?.customers) ? job.customers[0]?.name : job?.customers?.name,
        poNumber: po.po_number,
        poType: po.po_type,
        materialType: po.material_type,
        scheduleDate: po.schedule_date,
        hasInstaller: Boolean(po.installer_id),
        requiresForce: Boolean(po.schedule_date || po.installer_id),
      };
    });

  const skipped = emptyPos.filter((po) => po.requiresForce && !args.force);
  const deletable = emptyPos.filter((po) => !po.requiresForce || args.force);

  if (!args.apply) {
    console.log(JSON.stringify({ mode: "dry-run", count: emptyPos.length, deletable, skipped }, null, 2));
    return;
  }

  if (deletable.length > 0) {
    const { error: deleteError } = await supabase
      .from("job_pos")
      .delete()
      .in(
        "id",
        deletable.map((po) => po.id)
      );
    if (deleteError) throw deleteError;
  }

  console.log(JSON.stringify({ mode: "applied", count: deletable.length, deleted: deletable, skipped }, null, 2));
}

await main();
