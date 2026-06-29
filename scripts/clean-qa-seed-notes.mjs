import fs from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";

const MARKER = "NSF-QA-SEED-2026-05-26";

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

function stripSeedNote(value) {
  const cleaned = String(value || "")
    .split(/\r?\n/)
    .map((line) =>
      line
        .replace(/\[NSF-QA-SEED[^\]]*\]\s*/gi, "")
        .replace(/\bNSF-QA-SEED-\d{4}-\d{2}-\d{2}\b/gi, "")
        .trim()
    )
    .filter((line) => line && !/\b(qa seed|seeded qa|test fixture|quote workspace qa)\b/i.test(line))
    .join("\n")
    .trim();

  if (
    /\b(material ready|scheduled po job|packet printed|completed payable|closeout ready|service po job|disposable lost quote ui mutation|qa payable row seeded|open quote lead for unified quote workspace qa)\b/i.test(
      cleaned
    )
  ) {
    return null;
  }

  return cleaned || null;
}

async function loadRows(supabase, table, column) {
  const { data, error } = await supabase
    .from(table)
    .select(`id, ${column}`)
    .ilike(column, `%${MARKER}%`)
    .limit(1000);

  if (error) throw error;
  return data || [];
}

async function cleanTable(supabase, table, column, apply) {
  const rows = await loadRows(supabase, table, column);
  const changes = rows
    .map((row) => ({
      id: row.id,
      before: row[column],
      after: stripSeedNote(row[column]),
    }))
    .filter((row) => row.before !== row.after);

  if (apply) {
    for (const row of changes) {
      const { error } = await supabase
        .from(table)
        .update({ [column]: row.after })
        .eq("id", row.id);
      if (error) throw error;
    }
  }

  return {
    table,
    column,
    scanned: rows.length,
    changed: changes.length,
    samples: changes.slice(0, 5).map((row) => ({
      id: row.id,
      before: String(row.before || "").slice(0, 120),
      after: row.after,
    })),
  };
}

async function main() {
  const apply = process.argv.includes("--apply");
  const repoRoot = process.cwd();
  const env = readEnvFile(path.join(repoRoot, ".env.local"));
  if (!env.NEXT_PUBLIC_SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
    throw new Error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local.");
  }

  const supabase = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false },
  });

  const checks = [];
  checks.push(await cleanTable(supabase, "jobs", "notes", apply));
  checks.push(await cleanTable(supabase, "sales_leads", "notes", apply));
  checks.push(await cleanTable(supabase, "installer_pay_reviews", "review_notes", apply));

  console.log(
    JSON.stringify(
      {
        mode: apply ? "applied" : "dry-run",
        marker: MARKER,
        checks,
      },
      null,
      2
    )
  );
}

await main();
