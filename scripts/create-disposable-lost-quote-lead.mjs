import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

const MARKER = "NSF-QA-SEED-2026-05-26";
const LEAD_NAME = "QA Seed Lost Quote Button Test";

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

async function main() {
  const env = readEnvFile(path.join(process.cwd(), ".env.local"));
  const supabase = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false },
  });

  const { data: existing, error: existingError } = await supabase
    .from("sales_leads")
    .select("id, lead_name, status")
    .eq("lead_name", LEAD_NAME)
    .ilike("notes", `%${MARKER}%`)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (existingError) throw existingError;

  let lead = existing;
  if (!lead) {
    const { data, error } = await supabase
      .from("sales_leads")
      .insert({
        salesperson_name: "Christopher",
        salesperson_email: "chrisharris0n492@gmail.com",
        lead_name: LEAD_NAME,
        phone: "203-555-4199",
        email: "qa-seed-lost-20260526@example.test",
        address_line1: "199 QA Lost Ln",
        city: "Wallingford",
        state: "CT",
        desired_material_type: "Carpet",
        status: "Quote Ready",
        quoted_amount: 100,
        notes: `[${MARKER}] Disposable lost quote UI mutation test.`,
      })
      .select("id, lead_name, status")
      .single();
    if (error) throw error;
    lead = data;

    const { error: lineError } = await supabase.from("sales_quote_lines").insert({
      lead_id: lead.id,
      quote_work_group_id: randomUUID(),
      material_type: "Carpet",
      product_name: "QA Lost Quote Test Line",
      scope: "Install",
      quantity: 1,
      unit: "SY",
      minimum_sell: 100,
      sell_price: 100,
      commission_amount: 0,
      needs_review: false,
      notes: `[${MARKER}] Disposable lost quote line.`,
    });
    if (lineError) throw lineError;
  } else {
    const { error: lineRepairError } = await supabase
      .from("sales_quote_lines")
      .update({ quote_work_group_id: randomUUID() })
      .eq("lead_id", lead.id)
      .is("quote_work_group_id", null);
    if (lineRepairError) throw lineRepairError;

    if (lead.status === "Lost") {
      const { data, error } = await supabase
        .from("sales_leads")
        .update({ status: "Quote Ready" })
        .eq("id", lead.id)
        .select("id, lead_name, status")
        .single();
      if (error) throw error;
      lead = data;
    }
  }

  console.log(JSON.stringify({ lead }, null, 2));
}

await main();
