import fs from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";

const apply = process.argv.includes("--apply");
const now = new Date().toISOString();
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

function normalizeText(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/\b(llc|inc|corp|corporation|company|co|services|service|dba|the)\b/g, "")
    .replace(/[^a-z0-9]/g, "");
}

function findInstaller(installers, nameOrCompany) {
  const target = normalizeText(nameOrCompany);
  return installers.find((installer) => {
    const name = normalizeText(installer.name);
    const company = normalizeText(installer.company);
    return name === target || company === target || name.includes(target) || company.includes(target);
  });
}

function money(value) {
  return Number(value || 0).toFixed(2);
}

const env = readEnvFile(path.join(repoRoot, ".env.local"));

if (!env.NEXT_PUBLIC_SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
  throw new Error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local.");
}

const supabase = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false },
});

const closeoutPatch = {
  status: "Complete",
  job_phase: "closed",
  phase_updated_at: now,
  material_received: true,
  closeout_state: "closed_out",
  closed_out_at: now,
  completion_spoke_to_customer: true,
  completion_waiver_signed: false,
  completion_no_waiver_reason:
    "Catch-up from Xero installer bill; closeout paperwork was handled outside the portal.",
};

const corrections = [
  {
    jobNumber: 413251,
    summary: "KN Crafted / Belchertown - 275 SF HWD nail-down, paid Step $485",
    jobPatch: {
      material_type: "HWD",
      material_details: "HWD Nail-Down Install / 275 SF",
      quantity: 275,
      unit: "SF",
    },
    lineItems: [
      {
        material_type: "HWD",
        material_label: "HWD Nail-Down Install",
        quantity: 275,
        unit: "SF",
        line_scope: "Install",
        line_details: "Prefinished nail-down hardwood - Belchertown MA",
        include_in_packet: true,
        is_primary: true,
      },
    ],
    review: {
      installer: "Step Flooring Services LLC",
      workDate: "2026-05-04",
      estimatedPay: 485,
      approvedPay: 485,
      note: "Catch-up from Xero installer bill week ending 05/09/26: Labor - 275 SF Naildown - Belchertown MA.",
    },
  },
  {
    jobNumber: 413252,
    summary: "Handy Works / Hamden stairs - paid Liz Carpet $100",
    installer: "Liz Carpet LLC",
    jobPatch: {
      material_type: "Carpet",
      material_details: "Carpet stairs and landing / 14 SY customer invoice",
      quantity: 14,
      unit: "SYD",
    },
    lineItems: [
      {
        material_type: "Carpet",
        material_label: "Stair/Tread Runner",
        quantity: 1,
        unit: "EA",
        line_scope: "Install",
        line_details: "Carpet stairs and landing; customer invoice shows 14 SY and 4 specialty steps.",
        include_in_packet: true,
        is_primary: true,
      },
    ],
    review: {
      installer: "Liz Carpet LLC",
      workDate: "2026-05-06",
      estimatedPay: 100,
      approvedPay: 100,
      note: "Catch-up from Xero installer bill week ending 05/09/26: Labor - 13 Yds Carpet - Stairs - Hamden.",
    },
  },
  {
    jobNumber: 413253,
    summary: "Mike Lyons / Unionville - 275 SF HWD glue-down, paid Step $485",
    jobPatch: {
      material_type: "HWD",
      material_details: "HWD Glue-Down Install / 275 SF",
      quantity: 275,
      unit: "SF",
    },
    lineItems: [
      {
        material_type: "HWD",
        material_label: "HWD Glue-Down Install",
        quantity: 275,
        unit: "SF",
        line_scope: "Install",
        line_details: "Prefinished glue-down hardwood - Unionville",
        include_in_packet: true,
        is_primary: true,
      },
    ],
    review: {
      installer: "Step Flooring Services LLC",
      workDate: "2026-05-06",
      estimatedPay: 485,
      approvedPay: 485,
      note: "Catch-up from Xero installer bill week ending 05/09/26: Labor - 275 Gluedown Hardwood - Unionville.",
    },
  },
  {
    jobNumber: 413254,
    summary: "LE Property / Plainville - 125 SF LVP glue-down, paid Jason $250",
    closeOut: true,
    jobPatch: {
      material_type: "LVP (GD)",
      material_details: "LVP Glue-Down Install / 125 SF / pull toilet included",
      quantity: 125,
      unit: "SF",
      completion_date: "2026-05-07",
    },
    lineItems: [
      {
        material_type: "LVP (GD)",
        material_label: "LVP Glue-Down Install",
        quantity: 125,
        unit: "SF",
        line_scope: "Install",
        line_details: "Pull toilet included in billed scope; no separate installer payout on this bill.",
        include_in_packet: true,
        is_primary: true,
      },
    ],
    review: {
      installer: "Jason Weaver dba The Floor Expert",
      workDate: "2026-05-07",
      estimatedPay: 250,
      approvedPay: 250,
      note: "Catch-up from Xero installer bill week ending 05/09/26: Labor - 125 SF LVP - Pull Toilet - Plainville.",
    },
  },
  {
    jobNumber: 413255,
    summary: "Gwenn Mitchell / Wolcott - 125 SF LVP glue-down, paid Step $250",
    closeOut: true,
    jobPatch: {
      material_type: "LVP (GD)",
      material_details: "LVP Glue-Down Install / 125 SF",
      quantity: 125,
      unit: "SF",
      completion_date: "2026-05-08",
    },
    lineItems: [
      {
        material_type: "LVP (GD)",
        material_label: "LVP Glue-Down Install",
        quantity: 125,
        unit: "SF",
        line_scope: "Install",
        line_details: "Glue-down LVP - Wolcott.",
        include_in_packet: true,
        is_primary: true,
      },
    ],
    review: {
      installer: "Step Flooring Services LLC",
      workDate: "2026-05-08",
      estimatedPay: 250,
      approvedPay: 250,
      note: "Catch-up from Xero installer bill week ending 05/09/26: Labor - 125 SF LVP - Wolcott.",
    },
  },
  {
    jobNumber: 413256,
    summary: "Favarh / Avon - 65 SF LVP glue-down minimum, paid Step $165",
    closeOut: true,
    jobPatch: {
      material_type: "LVP (GD)",
      material_details: "LVP Glue-Down Install / 65 SF / minimum payout",
      quantity: 65,
      unit: "SF",
      completion_date: "2026-05-06",
    },
    lineItems: [
      {
        material_type: "LVP (GD)",
        material_label: "LVP Glue-Down Install",
        quantity: 65,
        unit: "SF",
        line_scope: "Install",
        line_details: "Weave-in LVP; customer invoice included prep/base scope, installer bill paid LVP minimum.",
        include_in_packet: true,
        is_primary: true,
      },
    ],
    review: {
      installer: "Step Flooring Services LLC",
      workDate: "2026-05-06",
      estimatedPay: 165,
      approvedPay: 165,
      note: "Catch-up from Xero installer bill week ending 05/09/26: Labor - 65 SF LVP - Avon.",
    },
  },
  {
    jobNumber: 413319,
    summary: "Karen Bosco - split bulk invoice text into readable labor/material lines",
    jobPatch: {
      material_type: "Mixed",
      material_details:
        "HWD nail-down install, carpet/pad removal, existing HWD removal, white shoe molding, and Maine Traditions material",
      quantity: 1135,
      unit: "SF",
    },
    lineItems: [
      {
        material_type: "HWD",
        material_label: "HWD Nail-Down Install",
        quantity: 1135,
        unit: "SF",
        line_scope: "Install",
        line_details: "Install 1135 SF nail-down hardwood.",
        include_in_packet: true,
        is_primary: true,
      },
      {
        material_type: "Carpet",
        material_label: "Rip & Haul Carpet/Pad for HSF",
        quantity: 105.56,
        unit: "SYD",
        line_scope: "Rip & Haul",
        line_details: "Customer invoice listed 950 SF carpet/pad removal before hard surface install.",
        include_in_packet: true,
        is_primary: false,
      },
      {
        material_type: "HWD",
        material_label: "Rip & Haul Nail-Down HWD",
        quantity: 80,
        unit: "SF",
        line_scope: "Rip & Haul",
        line_details: "Remove and haul away existing hardwood.",
        include_in_packet: true,
        is_primary: false,
      },
      {
        material_type: "Base",
        material_label: "Shoe Molding Install",
        quantity: 290,
        unit: "LF",
        line_scope: "Install",
        line_details: "Install white shoe molding.",
        include_in_packet: true,
        is_primary: false,
      },
      {
        material_type: "HWD",
        material_label: "Maine Traditions 3 1/4 inch Prefinished Hardwood",
        quantity: 1135,
        unit: "SF",
        line_scope: "Material",
        line_details: "Material only: hardwood, stairnose, underlayment, and 290 LF shoe molding.",
        include_in_packet: true,
        is_primary: false,
      },
    ],
  },
];

const jobNumbers = corrections.map((correction) => correction.jobNumber);
const { data: jobs, error: jobsError } = await supabase
  .from("jobs")
  .select("id, job_number, status, job_phase, closeout_state, install_date, final_install_date, completion_date, installer_id")
  .in("job_number", jobNumbers)
  .order("job_number");

if (jobsError) throw jobsError;

const { data: installers, error: installersError } = await supabase
  .from("installers")
  .select("id, name, company, phone, email, notes")
  .order("name");

if (installersError) throw installersError;

const jobsByNumber = new Map((jobs ?? []).map((job) => [Number(job.job_number), job]));
const installerRows = installers ?? [];
let lizInstaller = findInstaller(installerRows, "Liz Carpet LLC");

const missingJobs = jobNumbers.filter((jobNumber) => !jobsByNumber.has(jobNumber));
if (missingJobs.length > 0) {
  throw new Error(`Missing expected job number(s): ${missingJobs.join(", ")}`);
}

if (!lizInstaller) {
  const lizPayload = {
    name: "Liz Carpet",
    company: "Liz Carpet LLC",
    notes: "Created from installer pay catch-up for week ending 05/09/26.",
  };

  if (apply) {
    const { data, error } = await supabase.from("installers").insert(lizPayload).select().single();
    if (error) throw error;
    lizInstaller = data;
    installerRows.push(data);
  } else {
    lizInstaller = { id: "DRY_RUN_LIZ_CARPET", ...lizPayload };
  }
}

const plan = [];
const eventRows = [];

for (const correction of corrections) {
  const job = jobsByNumber.get(correction.jobNumber);
  const installerName = correction.installer || correction.review?.installer;
  const installer = installerName ? findInstaller(installerRows, installerName) : null;
  const jobPatch = {
    ...correction.jobPatch,
    ...(correction.installer ? { installer_id: installer?.id ?? null } : {}),
    ...(correction.closeOut ? closeoutPatch : {}),
  };

  if (correction.closeOut && !jobPatch.completion_date) {
    jobPatch.completion_date = job.final_install_date || job.install_date;
  }

  plan.push({
    job_number: correction.jobNumber,
    summary: correction.summary,
    job_patch: jobPatch,
    line_items: correction.lineItems.map((line) => ({
      label: line.material_label,
      quantity: line.quantity,
      unit: line.unit,
      scope: line.line_scope,
    })),
    installer_review: correction.review
      ? {
          installer: installer?.company || installer?.name || installerName,
          work_date: correction.review.workDate,
          status: "exported",
          approved_pay: money(correction.review.approvedPay),
        }
      : null,
  });

  if (!apply) continue;

  const { error: updateError } = await supabase.from("jobs").update(jobPatch).eq("id", job.id);
  if (updateError) throw updateError;

  const { error: deleteLineError } = await supabase.from("job_line_items").delete().eq("job_id", job.id);
  if (deleteLineError) throw deleteLineError;

  const lineRows = correction.lineItems.map((line, index) => ({
    job_id: job.id,
    line_order: index + 1,
    ...line,
  }));

  const { error: insertLineError } = await supabase.from("job_line_items").insert(lineRows);
  if (insertLineError) throw insertLineError;

  if (correction.review) {
    if (!installer) {
      throw new Error(`Could not find installer for job ${correction.jobNumber}: ${correction.review.installer}`);
    }

    const reviewPayload = {
      job_id: job.id,
      installer_id: installer.id,
      work_date: correction.review.workDate,
      status: "exported",
      estimated_pay: correction.review.estimatedPay,
      approved_pay: correction.review.approvedPay,
      review_notes: correction.review.note,
      approved_at: now,
      exported_at: now,
    };

    const { error: reviewError } = await supabase
      .from("installer_pay_reviews")
      .upsert(reviewPayload, { onConflict: "job_id,installer_id,work_date" });
    if (reviewError) throw reviewError;
  }

  eventRows.push({
    job_id: job.id,
    event_type: "installer_pay.catchup",
    event_label: "Installer pay and job lines caught up from Xero bill",
    event_date: now,
    event_payload: {
      job_number: correction.jobNumber,
      summary: correction.summary,
      source: "Invoices 18May2026 PDFs and bill example",
      exported_pay: correction.review?.approvedPay ?? null,
      closeout_applied: Boolean(correction.closeOut),
    },
  });
}

if (apply && eventRows.length > 0) {
  const { error: eventError } = await supabase.from("job_events").insert(eventRows);
  if (eventError) throw eventError;
}

console.log(
  JSON.stringify(
    {
      mode: apply ? "apply" : "dry-run",
      jobs: plan.length,
      creates_liz_installer: !findInstaller(installers ?? [], "Liz Carpet LLC"),
      plan,
    },
    null,
    2
  )
);
