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
  const args = { apply: false, all: false, force: false, includeArchived: false, jobNumbers: [] };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "--apply") args.apply = true;
    else if (arg === "--all") args.all = true;
    else if (arg === "--force") args.force = true;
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
  if (!args.all && args.jobNumbers.length === 0) {
    throw new Error("Use --all or at least one --job <jobNumber>.");
  }
  return args;
}

function isArchivedJob(job) {
  const status = clean(job.status).toLowerCase();
  const phase = clean(job.job_phase).toLowerCase();
  return Boolean(job.archived_at) || status === "cancelled" || phase === "cancelled" || phase === "archived";
}

function normalizeMaterial(value) {
  const text = clean(value).toLowerCase();
  if (!text) return "";
  if (/\b(rubber base|rubber wall base|wall base|cove base|pinnacle base)\b/.test(text)) return "Wall Base";
  if (/\b(lvp|luxury vinyl|vinyl plank|gluedown|glue down|glue-down|lvpgd)\b/.test(text)) {
    return /\b(gluedown|glue down|glue-down|lvpgd|gd)\b/.test(text) ? "LVP (GD)" : "LVP (Click)";
  }
  if (/\b(hwd|hardwood|wood|naildown|nail down|bamboo)\b/.test(text)) return "HWD";
  if (/\b(carpet|cpt)\b/.test(text)) return "Carpet";
  if (/\b(laminate|lam)\b/.test(text)) return "LAM";
  if (/\b(ceramic|cer|tile)\b/.test(text)) return "CER";
  if (/\b(sheet vinyl|vinyl sheet|vct)\b/.test(text)) return "Sheet Vinyl";
  return "";
}

function suffixForMaterial(material) {
  if (material === "LVP (GD)") return "LVPGD";
  if (material === "LVP (Click)") return "LVPCL";
  if (material === "HWD") return "HWD";
  if (material === "Carpet") return "CPT";
  if (material === "LAM") return "LAM";
  if (material === "CER") return "CER";
  if (material === "Sheet Vinyl") return "SV";
  if (material === "Wall Base") return "WB";
  return "GEN";
}

function isGenericPoNumber(poNumber) {
  const text = clean(poNumber).toUpperCase();
  return /-(MIXED|MATERIAL|MATERI|MAT|ADDITONAL|ADDITIONAL|TRV|TRAVEL|FRT|FREIGHT|DEP|DEPOSIT|LDAY|LOSTDAY|TOTAL|BAL|OTHER|FURNITURE|FLOORPREP|PREP|SHOE|\d+)$/.test(
    text
  );
}

function isExplicitServiceLine(line) {
  const scope = clean(line.line_scope).toLowerCase();
  const materialType = clean(line.material_type).toLowerCase();
  const label = clean(line.material_label).toLowerCase();
  const details = clean(line.line_details).toLowerCase();
  const text = [label, details].filter(Boolean).join(" ");
  const serviceScoped = scope === "service" || materialType === "service";

  if (label.startsWith("service po") || label.startsWith("service for")) return true;
  if (!serviceScoped) return false;
  if (/\b(additional labor|travel fee|freight|delivery|material only|supply risers?|material deposit)\b/.test(text)) {
    return false;
  }
  if (/\bcustom labor\b/.test(text) && /\b(weave|bed was removed|patch|repair|touch|callback|service)\b/.test(text)) {
    return true;
  }
  if (/\b(touch[-\s]*up|callback|call back|warranty|repair|re[-\s]*stretch|restretch|scratch|scratching|change out)\b/.test(text)) {
    return true;
  }
  return /\bservice\b/.test(text);
}

function isFinancialOnlyLine(line) {
  const text = [line.material_type, line.material_label, line.line_scope, line.line_details].map(clean).join(" ").toLowerCase();
  return /\b(balance due|remaining balance|overpayment credit|tax included|total charge|house fire|will not collect)\b/.test(text);
}

function inferLineMaterial(line, fallbackMaterial) {
  const materialType = clean(line.material_type).toLowerCase();
  const fallback = normalizeMaterial(fallbackMaterial);
  const directMaterial = normalizeMaterial(line.material_type);
  if (
    directMaterial &&
    !["labor", "install labor", "general", "other", "mixed", "base"].includes(materialType) &&
    !isGenericPoNumber(`JOB-${materialType.toUpperCase()}`)
  ) {
    return directMaterial;
  }

  const labelMaterial = normalizeMaterial(line.material_label);
  if (labelMaterial) return labelMaterial;

  const detailsMaterial = normalizeMaterial(line.line_details);
  if (detailsMaterial) return detailsMaterial;

  return fallback || normalizeMaterial(line.material_type) || "";
}

function normalizeScope(line) {
  const text = [line.material_label, line.line_scope, line.line_details].map(clean).join(" ").toLowerCase();
  const currentScope = clean(line.line_scope);
  if (isExplicitServiceLine(line)) return "Service";
  if (/\b(discount|credit|deposit|balance due|remaining balance|total charge|standard charge|partial payment|payment)\b/.test(text)) {
    return "Adjustment";
  }
  if (/^material(?:\s+only)?$/i.test(currentScope)) return "Material";
  if (/\b(freight|delivery|material pick\s*up|pick up material|pick up carpet)\b/.test(text)) return "Material";
  if (/\b(toilet|stove|fridge|refrigerator|appliance)\b/.test(text)) return "Access";
  if (/\badditional labor\b/.test(text)) return "Labor";
  if (/\bcustom labor\b/.test(text)) return "Labor";
  if (/\btravel|trv\b/.test(text)) return "Travel";
  if (/\bfurniture\b/.test(text)) return "Furniture";
  if (/\b(baseboard|base board|shoe|molding|cove base|trim)\b/.test(text)) return "Trim";
  if (/\b(floor prep|skim|patch|level|scrap|plywood|underlayment)\b/.test(text)) return "Floor Prep";
  if (/\b(rip|haul|remove & haul|remove and haul)\b/.test(text)) return "Rip & Haul";
  if (/\b(material only|supply risers|material-|\bsupply\b)/.test(text) && !/\binstall\b/.test(text)) return "Material";
  return clean(line.line_scope) || "Labor";
}

function normalizeLabel(line) {
  const original = clean(line.material_label) || clean(line.material_type) || "Work line";
  if (/^material(?:\s+only)?$/i.test(clean(line.line_scope))) return original;
  const text = [line.material_label, line.line_details].map(clean).join(" ").toLowerCase();
  if (isExplicitServiceLine(line)) {
    const details = clean(line.line_details);
    if (/^service po/i.test(original) && details) {
      return clean(details.replace(/^(other|service)\s*\/\s*/i, "")) || "Service Work";
    }
    if (/\bcustom labor\b/.test(text)) return "Custom Service Work";
    if (/\btouch[-\s]*up\b/.test(text)) return "Touch-Up";
    return original;
  }
  if (/\btravel|trv\b/.test(text)) return "Travel Fee";
  if (/\bfurniture\b/.test(text)) return original.includes("Furniture") ? original : "Furniture Moving";
  if (/\b(remove and replace baseboards|baseboards?|base board)\b/.test(text)) return "Baseboard R/R";
  if (/\bcove base\b/.test(text)) return "Cove Base Install";
  if (/\bshoe\b|\bmolding\b/.test(text)) return original.toLowerCase().includes("shoe") ? original : "Shoe Molding Install";
  if (/\btread\b/.test(text)) return "Hardwood Treads Install";
  if (/\briser\b/.test(text)) return original.toLowerCase().includes("riser") ? original : "Risers";
  if (/\btoilet\b/.test(text)) return "Toilet R/R";
  return original;
}

function inferMainMaterial(job, lines, pos) {
  const votes = [];
  const addVote = (value, weight = 1) => {
    const material = normalizeMaterial(value);
    if (material) votes.push({ material, weight });
  };

  addVote(job.material_type, 2);
  addVote(job.material_details, 1);
  lines.forEach((line) => {
    if (isFinancialOnlyLine(line) || isExplicitServiceLine(line)) return;
    addVote(line.material_type, 3);
    addVote(line.material_label, 2);
    addVote(line.line_details, 1);
  });
  pos.forEach((po) => {
    if (clean(po.po_type).toLowerCase() === "service") return;
    addVote(po.material_type, 2);
    addVote(po.material_label, 1);
    addVote(po.po_number, 1);
  });

  const counts = new Map();
  votes.forEach(({ material, weight }) => counts.set(material, (counts.get(material) || 0) + weight));
  return [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || "";
}

function shouldReviewJob(job, lines) {
  if (lines.length === 0) return true;
  if (lines.every(isFinancialOnlyLine)) return true;
  const text = [job.material_type, job.material_details, job.notes, ...lines.flatMap((line) => [line.material_type, line.material_label, line.line_details])]
    .map(clean)
    .join(" ")
    .toLowerCase();
  return /\b(balance due|remaining balance|overpayment credit|house fire|will not collect|total charge)\b/.test(text);
}

function buildPlan(job, lines, pos) {
  const mainMaterial = inferMainMaterial(job, lines, pos);
  const mainSuffix = suffixForMaterial(mainMaterial);
  const mainPoNumber = `${job.job_number}-${mainSuffix}`;
  const targetPos = new Map();

  const ensureTarget = (poNumber, poType, materialType, materialLabel) => {
    if (!targetPos.has(poNumber)) {
      const matchingExisting = pos.find((po) => clean(po.po_number) === poNumber);
      targetPos.set(poNumber, {
        existingId: matchingExisting?.id || null,
        po_number: poNumber,
        po_type: poType,
        material_type: materialType,
        material_label: materialLabel,
        schedule_date:
          matchingExisting?.schedule_date ||
          pos.find((po) => po.schedule_date && (clean(po.po_number) === mainPoNumber || isGenericPoNumber(po.po_number)))
            ?.schedule_date ||
          null,
        installer_id:
          matchingExisting?.installer_id ||
          pos.find((po) => po.installer_id && (clean(po.po_number) === mainPoNumber || isGenericPoNumber(po.po_number)))
            ?.installer_id ||
          null,
      });
    }
    return targetPos.get(poNumber);
  };

  const lineUpdates = lines.map((line) => {
      const financialOnly = isFinancialOnlyLine(line);
      const service = isExplicitServiceLine(line);
      const lineMaterial = inferLineMaterial(line, mainMaterial || job.material_type);
      const target = financialOnly
        ? ensureTarget(`${job.job_number}-GEN`, "general", "General", "General Labor")
        : service
        ? ensureTarget(`${job.job_number}-S`, "service", "Service", "Service")
        : ensureTarget(
            `${job.job_number}-${suffixForMaterial(lineMaterial)}`,
            "install",
            lineMaterial || mainMaterial || clean(job.material_type) || "Other",
            lineMaterial || mainMaterial || clean(job.material_type) || "Other"
          );
      return {
        id: line.id,
        from_po_id: line.job_po_id,
        to_po_number: target.po_number,
        material_type: financialOnly ? "General" : service ? "Service" : lineMaterial || mainMaterial || clean(line.material_type) || clean(job.material_type) || null,
        material_label: normalizeLabel(line),
        line_scope: financialOnly ? "Adjustment" : normalizeScope(line),
        include_in_packet: financialOnly ? false : undefined,
      };
    });

  const usedPoNumbers = new Set(lineUpdates.map((line) => line.to_po_number));
  const deletePoNumbers = pos
    .filter((po) => !usedPoNumbers.has(clean(po.po_number)))
    .filter((po) => isGenericPoNumber(po.po_number) || clean(po.po_type).toLowerCase() === "service")
    .map((po) => clean(po.po_number));

  const needsCleanup =
    pos.some((po) => isGenericPoNumber(po.po_number)) ||
    lineUpdates.some((line) => {
      const source = lines.find((item) => item.id === line.id);
      return (
        clean(source?.material_type) !== clean(line.material_type) ||
        clean(source?.material_label) !== clean(line.material_label) ||
        clean(source?.line_scope) !== clean(line.line_scope)
      );
    }) ||
    deletePoNumbers.length > 0;

  return {
    review: shouldReviewJob(job, lines) || !mainMaterial,
    needsCleanup,
    mainPoNumber,
    targetPos: [...targetPos.values()],
    lineUpdates,
    deletePoNumbers,
  };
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

  let query = supabase
    .from("jobs")
    .select("id, job_number, status, job_phase, archived_at, material_type, material_details, notes, customers(name)")
    .order("job_number", { ascending: true });
  if (args.jobNumbers.length > 0) query = query.in("job_number", args.jobNumbers);

  const { data: jobs, error: jobError } = await query;
  if (jobError) throw jobError;
  const activeJobs = (jobs || []).filter((job) => args.includeArchived || !isArchivedJob(job));
  const jobIds = activeJobs.map((job) => job.id);

  const [{ data: lines, error: lineError }, { data: pos, error: poError }] =
    jobIds.length === 0
      ? [{ data: [], error: null }, { data: [], error: null }]
      : await Promise.all([
          supabase
            .from("job_line_items")
            .select("id, job_id, job_po_id, material_type, material_label, line_scope, line_details, quantity, unit")
            .in("job_id", jobIds),
          supabase
            .from("job_pos")
            .select("id, job_id, po_number, po_type, material_type, material_label, schedule_date, installer_id")
            .in("job_id", jobIds),
        ]);

  if (lineError) throw lineError;
  if (poError) throw poError;

  const plans = activeJobs
    .map((job) => {
      const jobLines = (lines || []).filter((line) => line.job_id === job.id);
      const jobPos = (pos || []).filter((po) => po.job_id === job.id);
      return { job, lines: jobLines, pos: jobPos, plan: buildPlan(job, jobLines, jobPos) };
    })
    .filter(({ plan }) => plan.needsCleanup);

  if (!args.apply) {
    console.log(
      JSON.stringify(
        {
          mode: "dry-run",
          count: plans.length,
          plans: plans.map(({ job, lines, pos, plan }) => ({
            jobNumber: job.job_number,
            customer: Array.isArray(job.customers) ? job.customers[0]?.name : job.customers?.name,
            review: plan.review,
            existingPos: pos.map((po) => po.po_number),
            mainPoNumber: plan.mainPoNumber,
            deletePoNumbers: plan.deletePoNumbers,
            lineUpdates: plan.lineUpdates,
            existingLines: lines.map((line) => ({
              id: line.id,
              materialType: line.material_type,
              materialLabel: line.material_label,
              scope: line.line_scope,
              details: line.line_details,
              quantity: line.quantity,
              unit: line.unit,
            })),
          })),
        },
        null,
        2
      )
    );
    return;
  }

  const applied = [];
  const skipped = [];
  for (const { job, plan } of plans) {
    if (plan.review && !args.force) {
      skipped.push({
        jobNumber: job.job_number,
        mainPoNumber: plan.mainPoNumber,
        reason: "review_required",
      });
      continue;
    }

    const poIdsByNumber = new Map();
    for (const po of plan.targetPos) {
      const { data: upserted, error: upsertError } = await supabase
        .from("job_pos")
        .upsert(
          {
            job_id: job.id,
            po_number: po.po_number,
            po_type: po.po_type,
            material_type: po.material_type,
            material_label: po.material_label,
            schedule_date: po.schedule_date,
            installer_id: po.installer_id,
          },
          { onConflict: "job_id,po_number" }
        )
        .select("id")
        .single();
      if (upsertError) throw upsertError;
      poIdsByNumber.set(po.po_number, upserted.id);
    }

    for (const line of plan.lineUpdates) {
      const targetPoId = poIdsByNumber.get(line.to_po_number);
      if (!targetPoId) throw new Error(`Missing target PO ${line.to_po_number} for job ${job.job_number}.`);
      const { error: updateLineError } = await supabase
        .from("job_line_items")
        .update({
          job_po_id: targetPoId,
          material_type: line.material_type,
          material_label: line.material_label,
          line_scope: line.line_scope,
          ...(typeof line.include_in_packet === "boolean" ? { include_in_packet: line.include_in_packet } : {}),
        })
        .eq("id", line.id);
      if (updateLineError) throw updateLineError;
    }

    if (plan.deletePoNumbers.length > 0) {
      const { error: deleteError } = await supabase
        .from("job_pos")
        .delete()
        .eq("job_id", job.id)
        .in("po_number", plan.deletePoNumbers);
      if (deleteError) throw deleteError;
    }

    applied.push({
      jobNumber: job.job_number,
      mainPoNumber: plan.mainPoNumber,
      lineCount: plan.lineUpdates.length,
      deletedPoNumbers: plan.deletePoNumbers,
    });
  }

  console.log(JSON.stringify({ mode: "applied", count: applied.length, applied, skipped }, null, 2));
}

await main();
