import { createClient } from "@supabase/supabase-js";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

const DEFAULT_CSV = "C:\\Users\\Chris\\Downloads\\Contacts Subs.csv";

function loadEnv() {
  const envPath = path.join(process.cwd(), ".env.local");
  if (!existsSync(envPath)) return;

  const lines = readFileSync(envPath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#") || !trimmed.includes("=")) continue;

    const index = trimmed.indexOf("=");
    const key = trimmed.slice(0, index).trim();
    let value = trimmed.slice(index + 1).trim();
    value = value.replace(/^['"]|['"]$/g, "");

    if (!process.env[key]) process.env[key] = value;
  }
}

function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    const next = text[i + 1];

    if (char === '"') {
      if (inQuotes && next === '"') {
        field += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
      continue;
    }

    if (char === "," && !inQuotes) {
      row.push(field);
      field = "";
      continue;
    }

    if ((char === "\n" || char === "\r") && !inQuotes) {
      if (char === "\r" && next === "\n") i += 1;
      row.push(field);
      if (row.some((value) => value.trim())) rows.push(row);
      row = [];
      field = "";
      continue;
    }

    field += char;
  }

  row.push(field);
  if (row.some((value) => value.trim())) rows.push(row);
  return rows;
}

function clean(value) {
  const text = String(value || "").trim();
  return text || null;
}

function digitsOnly(value) {
  const digits = String(value || "").replace(/\D/g, "");
  if (digits.length === 11 && digits.startsWith("1")) return digits.slice(1);
  return digits;
}

function normalizeText(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/\b(llc|inc|corp|corporation|company|co|services|service|dba|the)\b/g, "")
    .replace(/[^a-z0-9]/g, "");
}

function normalizeEmail(value) {
  return String(value || "").trim().toLowerCase();
}

function getName(row) {
  const first = clean(row.FirstName);
  const last = clean(row.LastName);
  const composed = [first, last].filter(Boolean).join(" ").trim();
  return composed || clean(row["*ContactName"]);
}

function rowToInstaller(row) {
  const company = clean(row["*ContactName"]);
  if (!company || company.toLowerCase() === "xero") return null;

  const name = getName(row);
  if (!name) return null;

  const email =
    clean(row.EmailAddress) ||
    clean(row.Person1Email) ||
    clean(row.Person2Email) ||
    clean(row.Person3Email) ||
    clean(row.Person4Email) ||
    clean(row.Person5Email);

  const phone = clean(row.PhoneNumber) || clean(row.MobileNumber) || clean(row.DDINumber);

  return {
    name,
    company,
    phone,
    email,
    notes: null,
  };
}

function isCloseCompanyMatch(left, right) {
  const a = normalizeText(left);
  const b = normalizeText(right);
  if (!a || !b) return false;
  return a === b || a.includes(b) || b.includes(a);
}

function findExistingInstaller(existingRows, incoming) {
  const incomingEmail = normalizeEmail(incoming.email);
  const incomingPhone = digitsOnly(incoming.phone);
  const incomingName = normalizeText(incoming.name);

  if (incomingEmail) {
    const byEmail = existingRows.find((row) => normalizeEmail(row.email) === incomingEmail);
    if (byEmail) return byEmail;
  }

  if (incomingPhone) {
    const byPhone = existingRows.find((row) => digitsOnly(row.phone) === incomingPhone);
    if (byPhone) return byPhone;
  }

  const byNameAndCompany = existingRows.find((row) => {
    const existingName = normalizeText(row.name);
    const nameMatch =
      existingName === incomingName ||
      existingName.startsWith(incomingName) ||
      incomingName.startsWith(existingName);

    return nameMatch && isCloseCompanyMatch(row.company, incoming.company);
  });
  if (byNameAndCompany) return byNameAndCompany;

  return existingRows.find((row) => isCloseCompanyMatch(row.company, incoming.company));
}

function shouldReplaceText(current, incoming) {
  if (!incoming) return false;
  if (!current) return true;
  const currentText = String(current).trim();
  const incomingText = String(incoming).trim();
  if (!currentText) return true;
  if (/@nextstepflooring\.test$/i.test(currentText)) return true;
  return incomingText.length > currentText.length && normalizeText(incomingText).includes(normalizeText(currentText));
}

loadEnv();

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !serviceRoleKey) {
  console.error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local.");
  process.exit(1);
}

const csvPath = process.argv[2] || DEFAULT_CSV;
if (!existsSync(csvPath)) {
  console.error(`CSV not found: ${csvPath}`);
  process.exit(1);
}

const csvRows = parseCsv(readFileSync(csvPath, "utf8"));
const [headers, ...bodyRows] = csvRows;
const sourceRows = bodyRows.map((cells) => {
  const row = {};
  headers.forEach((header, index) => {
    row[header] = cells[index] ?? "";
  });
  return row;
});

const installers = sourceRows.map(rowToInstaller).filter(Boolean);
const supabase = createClient(supabaseUrl, serviceRoleKey, {
  auth: { persistSession: false },
});

const { data: existingData, error: existingError } = await supabase
  .from("installers")
  .select("id, name, company, phone, email, notes")
  .order("name", { ascending: true });

if (existingError) {
  console.error(existingError.message);
  process.exit(1);
}

const existingRows = existingData || [];
const inserted = [];
const updated = [];
const unchanged = [];

for (const installer of installers) {
  const existing = findExistingInstaller(existingRows, installer);

  if (!existing) {
    const { data, error } = await supabase.from("installers").insert(installer).select().single();
    if (error) {
      console.error(`Insert failed for ${installer.name}: ${error.message}`);
      process.exitCode = 1;
      continue;
    }

    existingRows.push(data);
    inserted.push(installer.name);
    continue;
  }

  const patch = {};
  if (shouldReplaceText(existing.name, installer.name)) patch.name = installer.name;
  if (shouldReplaceText(existing.company, installer.company)) patch.company = installer.company;
  if (shouldReplaceText(existing.phone, installer.phone)) patch.phone = installer.phone;
  if (shouldReplaceText(existing.email, installer.email)) patch.email = installer.email;

  if (Object.keys(patch).length === 0) {
    unchanged.push(existing.name || installer.name);
    continue;
  }

  const { data, error } = await supabase
    .from("installers")
    .update(patch)
    .eq("id", existing.id)
    .select()
    .single();

  if (error) {
    console.error(`Update failed for ${installer.name}: ${error.message}`);
    process.exitCode = 1;
    continue;
  }

  Object.assign(existing, data);
  updated.push(`${installer.name} -> ${Object.keys(patch).join(", ")}`);
}

console.log(`Read ${installers.length} installer contact(s).`);
console.log(`Inserted ${inserted.length}: ${inserted.join(", ") || "none"}`);
console.log(`Updated ${updated.length}: ${updated.join("; ") || "none"}`);
console.log(`Unchanged ${unchanged.length}: ${unchanged.join(", ") || "none"}`);
