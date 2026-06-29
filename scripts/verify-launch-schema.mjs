import fs from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";

const repoRoot = process.cwd();

const requiredRelations = [
  {
    table: "follow_up_actions",
    select: "id, follow_up_key, snoozed_until, dismissed_at, updated_at",
    reason: "Calls follow-up snooze/dismiss state.",
  },
  {
    table: "customer_contacts",
    select: "id, customer_id, full_name, phone, email, role_label, is_primary",
    reason: "Customer primary contact fields for account/customer profiles.",
  },
  {
    table: "job_schedule_entries",
    select: "id, job_id, job_po_id, job_po_visit_id, schedule_date, installer_id, is_active",
    reason: "PO/work-order schedule rows and multi-day visit linking.",
  },
  {
    table: "job_po_visits",
    select:
      "id, job_id, job_po_id, job_schedule_entry_id, visit_number, schedule_date, installer_id, status, production_quantity, production_unit",
    reason: "Future multi-day/continuation PO visit model.",
  },
  {
    table: "job_pos",
    select: "id, job_id, po_number, po_type, status, schedule_date, installer_id, packet_printed_at, dispatched_at, closed_out_at",
    reason: "PO/work-order operations, scheduling, dispatch, packets, and closeout.",
  },
  {
    table: "installer_pay_reviews",
    select: "id, job_id, installer_id, status, estimated_pay, approved_pay, review_notes, pay_line_notes, pay_line_snapshot, exported_at",
    reason: "Installer pay review/export workflow and compact printable bill line snapshots.",
  },
  {
    table: "sales_leads",
    select: "id, lead_name, status, customer_id, job_id, quote_number",
    reason: "Canonical leads and quote workspace.",
  },
  {
    table: "sales_quote_lines",
    select:
      "id, lead_id, quote_work_group_id, material_type, product_name, scope, quantity, unit, minimum_sell, sell_price, needs_review",
    reason: "Quote builder line items, exact quote work groups, and quote preview totals.",
  },
];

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

async function checkRelation(supabase, relation) {
  const { error } = await supabase.from(relation.table).select(relation.select).limit(1);

  return {
    table: relation.table,
    reason: relation.reason,
    select: relation.select,
    pass: !error,
    error: error
      ? {
          code: error.code ?? null,
          message: error.message ?? null,
          details: error.details ?? null,
          hint: error.hint ?? null,
        }
      : null,
  };
}

async function main() {
  const env = readEnvFile(path.join(repoRoot, ".env.local"));
  if (!env.NEXT_PUBLIC_SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
    throw new Error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local.");
  }

  const supabase = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false },
  });

  const checks = await Promise.all(requiredRelations.map((relation) => checkRelation(supabase, relation)));
  const failures = checks.filter((check) => !check.pass);

  console.log(
    JSON.stringify(
      {
        checked: checks.length,
        failures,
        checks,
        result: failures.length === 0 ? "pass" : "fail",
      },
      null,
      2
    )
  );

  if (failures.length > 0) {
    process.exitCode = 1;
  }
}

await main();
