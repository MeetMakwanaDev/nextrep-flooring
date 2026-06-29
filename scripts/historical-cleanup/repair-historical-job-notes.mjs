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
  return String(value || "").replace(/\s+/g, " ").trim();
}

function cleanMultiline(value) {
  return String(value || "")
    .split(/\r?\n/)
    .map((line) => clean(line))
    .filter(Boolean)
    .join("\n")
    .trim();
}

function formatQuantity(value) {
  if (value === null || value === undefined || !Number.isFinite(Number(value))) return null;
  const rounded = Number(Number(value).toFixed(2));
  return Number.isInteger(rounded) ? rounded : rounded;
}

function parseArgs(argv) {
  const args = {
    apply: false,
    all: false,
    jobNumbers: [],
    limit: null,
    replaceLines: false,
    deleteEmptyPos: false,
    force: false,
  };

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "--apply") args.apply = true;
    else if (arg === "--all") args.all = true;
    else if (arg === "--replace-lines") args.replaceLines = true;
    else if (arg === "--delete-empty-pos") args.deleteEmptyPos = true;
    else if (arg === "--force") args.force = true;
    else if (arg === "--job") {
      const next = argv[index + 1];
      if (!next) throw new Error("--job requires a job number.");
      args.jobNumbers.push(Number(next));
      index += 1;
    } else if (arg === "--limit") {
      const next = argv[index + 1];
      if (!next) throw new Error("--limit requires a number.");
      args.limit = Number(next);
      index += 1;
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }

  if (args.apply && !args.replaceLines) {
    throw new Error("--apply requires --replace-lines so destructive row replacement is explicit.");
  }

  if (!args.all && args.jobNumbers.length === 0) {
    args.limit = args.limit ?? 25;
  }

  return args;
}

function isSystemNoteLine(line) {
  const text = clean(line);
  return (
    /^\[(?:XERO(?: IMPORT|:[^\]]+)?|DEMO WORKFLOW)\]/i.test(text) ||
    /^Imported from\b/i.test(text) ||
    /^Invoice date:/i.test(text) ||
    /^Invoice status:/i.test(text) ||
    /^Invoice total:/i.test(text) ||
    /^Amount paid:/i.test(text) ||
    /^Balance due:/i.test(text) ||
    /^Lead:/i.test(text) ||
    /^Salesperson:/i.test(text) ||
    /^Quoted:/i.test(text) ||
    /^Approval notes:/i.test(text) ||
    /^\d+$/i.test(text) ||
    /^Quote #/i.test(text) ||
    /^Invoice on conversion:/i.test(text) ||
    /^Quote total:/i.test(text) ||
    /^Quote lines:/i.test(text)
  );
}

function isSalesHandoffLine(line) {
  return /^\[Sales Handoff\]/i.test(clean(line));
}

function splitSentences(value) {
  return String(value || "")
    .replace(/\s*\[Sales Handoff\]\s*/gi, "\n[Sales Handoff]\n")
    .split(/\r?\n|(?<=\.)\s+|\s{2,}/)
    .map((part) => clean(part.replace(/\.$/, "")))
    .filter(Boolean);
}

const STRUCTURED_SCOPE_PATTERN =
  /\b(rip|haul|peel and stick|plywood|underlayment|skim|floor prep|prep|install|shoe|molding|baseboard|base board|gas stove|stove|fridge|refrigerator|appliance|carpet|padding|pad|hardwood|hwd|lvp|laminate|vinyl|tile|ceramic|grout|stairs?|treads?)\b/i;

const OFFICE_FOLLOWUP_PATTERN =
  /\b(hand deliver|deliver estimate|samples?|estimate|call|email|text|appointment|appt|return to|follow up|follow-up|customer asked|office|measure|schedule with|either monday|either tuesday)\b/i;

function getHumanNoteSource(notes) {
  const lines = String(notes || "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  return lines
    .filter((line) => !isSystemNoteLine(line))
    .join("\n")
    .trim();
}

function getCleanOfficeNotes(notes) {
  const source = getHumanNoteSource(notes);
  if (!source) return "";

  const fragments = splitSentences(source);
  const kept = [];

  fragments.forEach((fragment) => {
    if (isSystemNoteLine(fragment) || isSalesHandoffLine(fragment)) return;
    if (OFFICE_FOLLOWUP_PATTERN.test(fragment)) {
      kept.push(fragment);
      return;
    }
    if (!STRUCTURED_SCOPE_PATTERN.test(fragment)) kept.push(fragment);
  });

  return cleanMultiline([...new Set(kept)].join("\n"));
}

function getHistoricalScopeSource(job) {
  const notes = getHumanNoteSource(job.notes);
  const beforeHandoff = notes.split(/\[Sales Handoff\]/i)[0] || "";
  const quoteLineSource = clean(String(job.notes || "").match(/Quote lines:\s*([^\r\n]+)/i)?.[1]);
  const values = [beforeHandoff, quoteLineSource, job.material_type, job.material_details]
    .map(clean)
    .filter(Boolean);
  return clean(values.join(" "));
}

function normalizeMaterialType(value) {
  const text = clean(value).toLowerCase();
  if (!text) return "";
  if (/\b(lvp|luxury vinyl|vinyl plank)\b/.test(text) && /\b(glue|gd)\b/.test(text)) return "LVP (GD)";
  if (/\b(lvp|luxury vinyl|vinyl plank)\b/.test(text)) return "LVP (Click)";
  if (/\b(hwd|hardwood|wood)\b/.test(text)) return "HWD";
  if (/\b(carpet|cpt)\b/.test(text)) return "Carpet";
  if (/\b(laminate|lam)\b/.test(text)) return "LAM";
  if (/\b(tile|ceramic|cer)\b/.test(text)) return "CER";
  if (/\b(sheet vinyl|vinyl sheet)\b/.test(text)) return "Sheet Vinyl";
  return "";
}

function getPoSuffix(materialType, serviceLike) {
  if (serviceLike) return "S";
  const material = normalizeMaterialType(materialType);
  if (material === "LVP (GD)") return "LVPGD";
  if (material === "LVP (Click)") return "LVPCL";
  if (material === "HWD") return "HWD";
  if (material === "Carpet") return "CPT";
  if (material === "LAM") return "LAM";
  if (material === "CER") return "CER";
  if (material === "Sheet Vinyl") return "SV";
  return "GEN";
}

function looksLikeProductName(value) {
  const text = clean(value);
  if (!text) return false;
  if (normalizeMaterialType(text)) return false;
  return /\b(resort|traditions?|collection|series|oak|maple|walnut|gray|grey|dovetail|honey|prefinished|coastal|outlast|mohawk|shaw|coretec|lifeproof)\b/i.test(
    text
  );
}

function splitProductColor(value) {
  const text = clean(value);
  if (!text) return { product: "", color: "" };
  const parts = text.split(/\s*-\s*/).map(clean).filter(Boolean);
  if (parts.length >= 2) return { product: parts[0], color: parts.slice(1).join(" - ") };
  return { product: text, color: "" };
}

function isExplicitHistoricalServiceRequest(source) {
  const text = clean(source).toLowerCase();
  return (
    /^service\s*(po|for|[-:])/.test(text) ||
    /\b(service po|service for|callback|call back|touch[-\s]*up|warranty|return trip)\b/.test(text)
  );
}

function hasInstallScopeSignal(source, existingLines = []) {
  const text = clean(source).toLowerCase();
  const existingInstallLine = existingLines.some((line) => {
    const scope = clean(line.line_scope).toLowerCase();
    return scope && scope !== "service" && scope !== "material";
  });

  return (
    existingInstallLine ||
    /\b(install|installation|supply\s*&\s*install|supply\s+and\s+install|nail[-\s]*down|glue[-\s]*down|floating floor|shoe molding|baseboard)\b/.test(
      text
    )
  );
}

function extractQuantity(source, preferredUnit = null) {
  const matches = [...String(source || "").matchAll(/(\d+(?:\.\d+)?)\s*(SF|SQ\.?\s*FT|SY|SYD|YDS?|LF|EA)\b/gi)].map(
    (match) => ({
      value: Number(match[1]),
      unit: match[2].replace(/\./g, "").replace(/\s+/g, "").toUpperCase(),
    })
  );
  if (matches.length === 0) return { value: null, unit: preferredUnit };
  const normalized = matches.map((match) => ({
    value: match.value,
    unit: match.unit === "SQFT" ? "SF" : match.unit === "YDS" || match.unit === "YD" ? "SY" : match.unit,
  }));
  if (preferredUnit) return normalized.find((match) => match.unit === preferredUnit) ?? normalized[0];
  return normalized[0];
}

function extractQuantityNear(source, pattern, preferredUnit = null) {
  const text = String(source || "");
  const match = text.match(pattern);
  if (!match || match.index === undefined) return { value: null, unit: preferredUnit };
  const start = Math.max(0, match.index - 60);
  const end = Math.min(text.length, match.index + match[0].length + 60);
  return extractQuantity(text.slice(start, end), preferredUnit);
}

function estimatePrepQuantity(baseQuantity) {
  const quantity = Number(baseQuantity);
  if (!Number.isFinite(quantity) || quantity <= 0) return null;
  return formatQuantity(quantity * 0.9);
}

function buildLine(lineOrder, materialType, materialLabel, quantity, unit, lineScope, lineDetails, isPrimary = false) {
  return {
    line_order: lineOrder,
    material_type: clean(materialType) || null,
    material_label: clean(materialLabel) || null,
    quantity: formatQuantity(quantity),
    unit: clean(unit) || null,
    line_scope: clean(lineScope) || null,
    line_details: clean(lineDetails) || null,
    include_in_packet: true,
    is_primary: isPrimary,
  };
}

function getKnownStructuredRepair(job) {
  if (Number(job.job_number) !== 413340) return null;

  return {
    source: getHistoricalScopeSource(job),
    cleanOfficeNotes: getCleanOfficeNotes(job.notes),
    materialType: "HWD",
    materialDetails: "Maine Traditions 3 1/4 inch Prefinished Hardwood / 1135 SF",
    quantity: 1135,
    unit: "SF",
    po: {
      po_number: `${job.job_number}-HWD`,
      po_type: "install",
      material_type: "HWD",
      material_label: "HWD",
    },
    lineItems: [
      buildLine(
        1,
        "HWD",
        "Maine Traditions 3 1/4 inch Prefinished Hardwood",
        1135,
        "SF",
        "Material",
        "Material for nail-down hardwood install. Includes 1 stairnose, underlayment, and 290 LF shoe molding.",
        true
      ),
      buildLine(2, "HWD", "HWD Nail-Down Install", 1135, "SF", "Install", "Install 1135 SF nail-down hardwood."),
      buildLine(
        3,
        "HWD",
        "Rip & Haul Carpet/Padding",
        950,
        "SF",
        "Rip & Haul",
        "Remove and haul away 950 SF existing carpet and padding before hardwood install."
      ),
      buildLine(
        4,
        "HWD",
        "Rip & Haul Nail-Down Hardwood",
        80,
        "SF",
        "Rip & Haul",
        "Remove and haul away 80 SF existing nail-down hardwood."
      ),
      buildLine(5, "HWD", "Shoe Molding Install", 290, "LF", "Trim", "Install white shoe molding."),
    ],
    shouldReview: false,
  };
}

function inferStructuredJob(job, existingLines = []) {
  const knownRepair = getKnownStructuredRepair(job);
  if (knownRepair) return knownRepair;

  const source = getHistoricalScopeSource(job);
  const sourceLower = source.toLowerCase();
  const existingLineMaterial = existingLines
    .map((line) => normalizeMaterialType(line.material_type))
    .find(Boolean);
  const existingMaterial = normalizeMaterialType(job.material_type);
  const sourceMaterial = normalizeMaterialType(source);
  const materialType = sourceMaterial || existingLineMaterial || existingMaterial || clean(job.material_type) || "Other";
  const rawServiceLike = /\b(weave in|repair|touch[-\s]*up|callback|call back|warranty|service|scratch|change out|bed was removed)\b/i.test(
    source
  );
  const serviceLike =
    rawServiceLike && (isExplicitHistoricalServiceRequest(source) || !hasInstallScopeSignal(source, existingLines));
  const complexScope = /;|\b(additional labor|travel fee|material only|furniture moving|custom labor)\b/i.test(source);
  const primaryQuantity = extractQuantity(source, job.unit || null);
  const jobQuantity = formatQuantity(job.quantity) ?? primaryQuantity.value;
  const unit = clean(job.unit) || primaryQuantity.unit || (normalizeMaterialType(materialType) === "Carpet" ? "SY" : "SF");

  const productCandidate = looksLikeProductName(job.material_type)
    ? job.material_type
    : looksLikeProductName(job.material_details)
      ? job.material_details
      : "";
  const product = splitProductColor(productCandidate);
  const lineItems = [];
  let order = 1;

  if (product.product) {
    lineItems.push(
      buildLine(
        order++,
        materialType,
        product.product,
        jobQuantity,
        unit,
        "Material",
        product.color ? `Color: ${product.color}` : "Material product.",
        true
      )
    );
  }

  if (!serviceLike && normalizeMaterialType(materialType)) {
    const installLabel =
      normalizeMaterialType(materialType) === "LVP (GD)"
        ? "LVP Glue-Down Install"
        : `${normalizeMaterialType(materialType)} Install`;
    lineItems.push(
      buildLine(order++, materialType, installLabel, jobQuantity, unit, "Install", `Install ${jobQuantity || ""} ${unit || ""}.`)
    );
  }

  if (/\brip(?: up)?\b/i.test(source) || /\bhaul\b/i.test(source)) {
    const ripLabel = /peel and stick/i.test(source)
      ? "Rip & Haul Peel-and-Stick"
      : /carpet|pad|padding/i.test(source)
        ? "Rip & Haul Carpet/Padding"
        : /hardwood|hwd|nail/i.test(source)
          ? "Rip & Haul Hardwood"
          : "Rip & Haul";
    const nearRipQuantity = extractQuantityNear(source, /\brip(?: up)?\b|\bhaul\b/i, unit).value;
    const ripQuantity = nearRipQuantity && nearRipQuantity !== jobQuantity ? nearRipQuantity : estimatePrepQuantity(jobQuantity);
    lineItems.push(
      buildLine(order++, materialType, ripLabel, ripQuantity, unit, "Rip & Haul", "Remove and haul away existing material.")
    );
  }

  if (/\b(1\/4|quarter)[-\s]*inch plywood\b/i.test(source) || /\bplywood\b/i.test(source)) {
    lineItems.push(
      buildLine(
        order++,
        materialType,
        "1/4 Inch Plywood Install",
        estimatePrepQuantity(jobQuantity),
        unit,
        "Floor Prep",
        "Install 1/4 inch plywood."
      )
    );
  }

  if (/\bfloor prep\b|\bskim\b/i.test(source)) {
    lineItems.push(
      buildLine(order++, materialType, "Floor Prep", estimatePrepQuantity(jobQuantity), unit, "Floor Prep", "Floor prep per scope notes.")
    );
  }

  const applianceMatches = source.match(/\b(gas stove|stove|fridge|refrigerator)\b/gi) ?? [];
  if (applianceMatches.length > 0) {
    const appliances = [...new Set(applianceMatches.map((match) => match.toLowerCase()))].join(", ");
    lineItems.push(
      buildLine(order++, materialType, "Appliance R/R", applianceMatches.length, "EA", "Access", `Move/reset appliance(s): ${appliances}.`)
    );
  }

  if (/\b(shoe molding|shoe|baseboard|base board|base molding)\b/i.test(source)) {
    const label = /baseboard|base board/i.test(source) ? "Baseboard/Shoe Molding" : "Shoe Molding Install";
    lineItems.push(buildLine(order++, materialType, label, null, "LF", "Trim", "Install trim/molding per scope notes."));
  }

  if (serviceLike) {
    lineItems.push(
      buildLine(order++, "Service", "Custom Service Work", jobQuantity, unit || "EA", "Service", source || "Service scope.")
    );
  }

  const uniqueLines = [];
  const seen = new Set();
  lineItems.forEach((line) => {
    const key = [line.material_label, line.line_scope, line.line_details, line.quantity, line.unit].join("|").toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    uniqueLines.push({ ...line, line_order: uniqueLines.length + 1 });
  });

  const poSuffix = getPoSuffix(materialType, serviceLike);

  return {
    source,
    cleanOfficeNotes: getCleanOfficeNotes(job.notes),
    materialType,
    materialDetails: product.product ? [product.product, product.color].filter(Boolean).join(" - ") : clean(job.material_details),
    quantity: jobQuantity,
    unit,
    po: {
      po_number: `${job.job_number}-${poSuffix}`,
      po_type: serviceLike ? "service" : "install",
      material_type: serviceLike ? "Service" : materialType,
      material_label: serviceLike ? "Service" : normalizeMaterialType(materialType) || materialType,
    },
    lineItems: uniqueLines,
    shouldReview:
      !source ||
      uniqueLines.length === 0 ||
      complexScope ||
      /not sure|unknown|maybe|tbd|roughly|possible/i.test(sourceLower),
  };
}

function hasProductOrGenericPoSuffix(pos) {
  return pos.some((po) => {
    const poNumber = clean(po.po_number);
    return /-[A-Z0-9]{5,}$/.test(poNumber) && !/(LVPGD|LVPCL|FLOORP)$/.test(poNumber);
  });
}

function hasHumanHistoricalScopeBlob(notes) {
  const source = getHumanNoteSource(notes).split(/\[Sales Handoff\]/i)[0] || "";
  return STRUCTURED_SCOPE_PATTERN.test(source);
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
    .select("id, job_number, material_type, material_details, quantity, unit, notes, installer_instructions, customers(name)")
    .order("job_number", { ascending: true });

  if (args.jobNumbers.length > 0) query = query.in("job_number", args.jobNumbers);
  if (args.limit && args.jobNumbers.length === 0) query = query.limit(args.limit);

  const { data: jobs, error: jobsError } = await query;
  if (jobsError) throw jobsError;

  const jobIds = (jobs || []).map((job) => job.id);
  const [{ data: existingLines, error: lineError }, { data: existingPos, error: poError }] =
    jobIds.length > 0
      ? await Promise.all([
          supabase
            .from("job_line_items")
            .select("id, job_id, material_type, material_label, line_scope, line_details, quantity, unit, job_po_id")
            .in("job_id", jobIds),
          supabase
            .from("job_pos")
            .select("id, job_id, po_number, po_type, material_type, material_label, schedule_date, installer_id")
            .in("job_id", jobIds),
        ])
      : [{ data: [], error: null }, { data: [], error: null }];

  if (lineError) throw lineError;
  if (poError) throw poError;

  const candidates = (jobs || [])
    .map((job) => {
      const lines = (existingLines || []).filter((line) => line.job_id === job.id);
      const pos = (existingPos || []).filter((po) => po.job_id === job.id);
      const proposal = inferStructuredJob(job, lines);
      const reviewedProposal = {
        ...proposal,
        shouldReview:
          proposal.shouldReview ||
          (lines.length > proposal.lineItems.length && lines.length > 1) ||
          proposal.po.po_number.endsWith("-GEN"),
      };
      const hasHistoricalBlob =
        hasHumanHistoricalScopeBlob(job.notes) ||
        looksLikeProductName(job.material_type) ||
        hasProductOrGenericPoSuffix(pos);
      return {
        job,
        proposal: reviewedProposal,
        existing: {
          lineCount: lines.length,
          poNumbers: pos.map((po) => po.po_number).filter(Boolean),
        },
        selected:
          args.jobNumbers.includes(Number(job.job_number)) ||
          (args.all && hasHistoricalBlob) ||
          (!args.all && hasHistoricalBlob),
      };
    })
    .filter((candidate) => candidate.selected);

  if (!args.apply) {
    console.log(
      JSON.stringify(
        {
          mode: "dry-run",
          applyCommand:
            "node scripts\\historical-cleanup\\repair-historical-job-notes.mjs --job <jobNumber> --replace-lines --delete-empty-pos --apply",
          count: candidates.length,
          candidates: candidates.map(({ job, proposal, existing }) => ({
            jobNumber: job.job_number,
            customer: Array.isArray(job.customers) ? job.customers[0]?.name : job.customers?.name,
            existing,
            proposedPo: proposal.po,
            proposedJob: {
              materialType: proposal.materialType,
              materialDetails: proposal.materialDetails,
              quantity: proposal.quantity,
              unit: proposal.unit,
              officeNotes: proposal.cleanOfficeNotes || null,
            },
            proposedLines: proposal.lineItems,
            review: proposal.shouldReview,
            source: proposal.source,
            existingLines: (existingLines || [])
              .filter((line) => line.job_id === job.id)
              .map((line) => ({
                materialType: line.material_type,
                materialLabel: line.material_label,
                scope: line.line_scope,
                details: line.line_details,
                quantity: line.quantity,
                unit: line.unit,
                jobPoId: line.job_po_id,
              })),
          })),
        },
        null,
        2
      )
    );
    return;
  }

  if (candidates.length > 1 && !args.all) {
    throw new Error("Refusing to apply multiple jobs unless --all is provided.");
  }

  const applied = [];
  for (const { job, proposal } of candidates) {
    if (proposal.shouldReview && !args.force) {
      throw new Error(
        `Job ${job.job_number} needs human review; rerun with --force only after confirming the dry-run proposal.`
      );
    }

    const { data: poRows, error: upsertPoError } = await supabase
      .from("job_pos")
      .upsert(
        {
          job_id: job.id,
          po_number: proposal.po.po_number,
          po_type: proposal.po.po_type,
          material_type: proposal.po.material_type,
          material_label: proposal.po.material_label,
        },
        { onConflict: "job_id,po_number" }
      )
      .select("id")
      .limit(1);

    if (upsertPoError) throw upsertPoError;
    const poId = poRows?.[0]?.id;
    if (!poId) throw new Error(`Could not upsert PO for job ${job.job_number}.`);

    const { error: updateJobError } = await supabase
      .from("jobs")
      .update({
        material_type: proposal.materialType || null,
        material_details: proposal.materialDetails || null,
        quantity: proposal.quantity,
        unit: proposal.unit || null,
        notes: proposal.cleanOfficeNotes || null,
      })
      .eq("id", job.id);

    if (updateJobError) throw updateJobError;

    const { error: deleteLinesError } = await supabase.from("job_line_items").delete().eq("job_id", job.id);
    if (deleteLinesError) throw deleteLinesError;

    if (proposal.lineItems.length > 0) {
      const { error: insertLinesError } = await supabase.from("job_line_items").insert(
        proposal.lineItems.map((line) => ({
          ...line,
          job_id: job.id,
          job_po_id: poId,
        }))
      );
      if (insertLinesError) throw insertLinesError;
    }

    if (args.deleteEmptyPos) {
      const { data: remainingLines, error: remainingLinesError } = await supabase
        .from("job_line_items")
        .select("job_po_id")
        .eq("job_id", job.id);
      if (remainingLinesError) throw remainingLinesError;
      const usedPoIds = new Set((remainingLines || []).map((line) => line.job_po_id).filter(Boolean));
      const stalePoIds = (existingPos || [])
        .filter((po) => po.job_id === job.id && po.id !== poId && !po.schedule_date && !po.installer_id && !usedPoIds.has(po.id))
        .map((po) => po.id);
      if (stalePoIds.length > 0) {
        const { error: deletePosError } = await supabase.from("job_pos").delete().in("id", stalePoIds);
        if (deletePosError) throw deletePosError;
      }
    }

    applied.push({
      jobNumber: job.job_number,
      poNumber: proposal.po.po_number,
      lineCount: proposal.lineItems.length,
      officeNotes: proposal.cleanOfficeNotes || null,
    });
  }

  console.log(JSON.stringify({ mode: "applied", count: applied.length, applied }, null, 2));
}

await main();
