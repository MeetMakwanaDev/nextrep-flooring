import fs from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";

const repoRoot = process.cwd();
const historicalBroadKeys = ["carpet", "hsf", "base", "custom"];

function loadLocalEnv() {
  const envPath = path.join(repoRoot, ".env.local");
  const contents = fs.readFileSync(envPath, "utf8");

  return Object.fromEntries(
    contents
      .split(/\r?\n/)
      .filter((line) => /^[A-Za-z0-9_]+=/.test(line))
      .map((line) => {
        const index = line.indexOf("=");
        return [line.slice(0, index), line.slice(index + 1).replace(/^["']|["']$/g, "")];
      })
  );
}

function parseStarterRates() {
  const source = fs.readFileSync(path.join(repoRoot, "src", "lib", "installer-pay.ts"), "utf8");
  const block = source.match(
    /export const INSTALLER_PAY_STARTER_RATES:[\s\S]*?=\s*\[([\s\S]*?)\];\s*export const INSTALLER_PAY_/
  )?.[1];

  if (!block) {
    throw new Error("Could not find INSTALLER_PAY_STARTER_RATES in src/lib/installer-pay.ts.");
  }

  const ratePattern =
    /materialKey:\s*"([^"]+)",[\s\S]*?materialLabel:\s*"([^"]+)",[\s\S]*?unit:\s*"([^"]+)",[\s\S]*?rateAmount:\s*([0-9.]+),[\s\S]*?sortOrder:\s*([0-9]+),[\s\S]*?notes:\s*"([^"]+)"/g;

  const rates = Array.from(block.matchAll(ratePattern)).map((match) => ({
    material_key: match[1],
    material_label: match[2],
    unit: match[3],
    rate_amount: Number(match[4]),
    sort_order: Number(match[5]),
    notes: match[6],
    is_active: true,
  }));

  if (rates.length < 50) {
    throw new Error(`Starter rate parse found only ${rates.length} rows.`);
  }

  return rates;
}

const env = loadLocalEnv();
const supabaseUrl = env.NEXT_PUBLIC_SUPABASE_URL;
const serviceRoleKey = env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !serviceRoleKey) {
  throw new Error("NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required.");
}

const supabase = createClient(supabaseUrl, serviceRoleKey);
const starterRates = parseStarterRates();

const { error: upsertError } = await supabase
  .from("installer_pay_rules")
  .upsert(starterRates, { onConflict: "material_key,unit" });

if (upsertError) throw upsertError;

const { error: historicalRuleError } = await supabase
  .from("installer_pay_rules")
  .update({
    is_active: false,
    notes: "Replaced by clean line-item starter rate book.",
  })
  .in("material_key", historicalBroadKeys);

if (historicalRuleError) throw historicalRuleError;

const { data: verifyRates, count, error: verifyError } = await supabase
  .from("installer_pay_rules")
  .select("material_key,is_active", { count: "exact" });

if (verifyError) throw verifyError;

const activeCount = (verifyRates ?? []).filter((rate) => rate.is_active).length;
const inactiveHistoricalCount = (verifyRates ?? []).filter(
  (rate) => historicalBroadKeys.includes(rate.material_key) && !rate.is_active
).length;

console.log(
  JSON.stringify(
    {
      upserted: starterRates.length,
      total: count ?? verifyRates?.length ?? 0,
      active: activeCount,
      inactiveHistorical: inactiveHistoricalCount,
    },
    null,
    2
  )
);
