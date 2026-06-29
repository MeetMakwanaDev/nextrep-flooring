import fs from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";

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

function getArgValue(name) {
  const index = process.argv.indexOf(name);
  if (index < 0) return "";
  return process.argv[index + 1] || "";
}

function cleanDisplayValue(value) {
  const trimmed = String(value || "").trim();
  if (!trimmed) return "";
  if (trimmed.toLowerCase() === "edit") return "";
  return trimmed;
}

function parseCsvText(text) {
  const rows = [];
  let current = "";
  let row = [];
  let inQuotes = false;

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    const next = text[index + 1];

    if (char === '"') {
      if (inQuotes && next === '"') {
        current += '"';
        index += 1;
        continue;
      }

      if (inQuotes) {
        const nextIsDelimiter =
          next === undefined ||
          next === "," ||
          next === "\n" ||
          next === "\r";

        if (nextIsDelimiter) inQuotes = false;
        else current += char;
        continue;
      }

      if (current.trim().length === 0) {
        current = "";
        inQuotes = true;
        continue;
      }

      current += char;
      continue;
    }

    if (char === "," && !inQuotes) {
      row.push(current);
      current = "";
      continue;
    }

    if ((char === "\n" || char === "\r") && !inQuotes) {
      if (char === "\r" && next === "\n") index += 1;
      row.push(current);
      if (row.some((cell) => cell.trim())) rows.push(row);
      row = [];
      current = "";
      continue;
    }

    current += char;
  }

  row.push(current);
  if (row.some((cell) => cell.trim())) rows.push(row);

  const [headers = [], ...body] = rows;
  return body.map((cells) =>
    headers.reduce((result, header, index) => {
      result[header.trim()] = (cells[index] || "").trim();
      return result;
    }, {})
  );
}

function getCsvValue(row, candidates) {
  const entries = Object.entries(row);
  for (const candidate of candidates) {
    if (row[candidate] !== undefined) return row[candidate];
    const lowerCandidate = candidate.toLowerCase();
    const match = entries.find(([key]) => key.toLowerCase() === lowerCandidate);
    if (match) return match[1];
  }
  return "";
}

function normalizeMatchKey(value) {
  return cleanDisplayValue(value)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

function normalizePhoneKey(value) {
  const digits = cleanDisplayValue(value).replace(/\D/g, "");
  if (digits.length === 11 && digits.startsWith("1")) return digits.slice(1);
  return digits;
}

const FIRST_NAME_ALIASES = {
  bill: ["william"],
  bob: ["robert"],
  chris: ["christopher"],
  dave: ["david"],
  david: ["dave"],
  jim: ["james"],
  mike: ["michael"],
  rob: ["robert"],
  steve: ["steven", "stephen"],
  tom: ["thomas"],
  william: ["bill"],
};

function getNameMatchKeys(value) {
  const normalized = normalizeMatchKey(value);
  if (!normalized) return [];

  const parts = normalized.split(" ");
  const firstName = parts[0];
  const rest = parts.slice(1);
  const aliases = FIRST_NAME_ALIASES[firstName] || [];

  return Array.from(
    new Set([
      normalized,
      ...aliases.map((alias) => [alias, ...rest].filter(Boolean).join(" ")),
    ])
  );
}

function parseCurrencyValue(value) {
  const parsed = Number(String(value || "").replace(/[$,]/g, "").trim());
  return Number.isFinite(parsed) ? parsed : 0;
}

function roundMoney(value) {
  return Number(value.toFixed(2));
}

function parseXeroDate(value) {
  const trimmed = cleanDisplayValue(value);
  if (!trimmed) return null;

  const iso = trimmed.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (iso) {
    const [, year, month, day] = iso;
    return `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
  }

  const slash = trimmed.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})$/);
  if (slash) {
    const [, month, day, rawYear] = slash;
    const year = rawYear.length === 2 ? `20${rawYear}` : rawYear;
    return `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
  }

  return null;
}

function normalizeInvoiceStatus(value) {
  const status = cleanDisplayValue(value);
  const normalized = status.toLowerCase();

  if (!status) return "Awaiting Payment";
  if (normalized.includes("credit")) return "Credit";
  if (normalized === "paid") return "Paid";
  if (normalized === "authorised" || normalized === "authorized") return "Awaiting Payment";
  if (normalized === "part paid" || normalized === "partially paid") return "Partially Paid";
  if (normalized === "overdue") return "Overdue";
  return "Awaiting Payment";
}

function isPastDueDate(dateString) {
  if (!dateString) return false;
  return dateString < new Date().toISOString().slice(0, 10);
}

function getXeroInvoiceFinancialStatus(invoice) {
  const due = roundMoney(invoice.due);
  const paid = roundMoney(invoice.paid);
  const total = roundMoney(invoice.total);
  const normalizedStatus = normalizeInvoiceStatus(invoice.status);

  if (due < -0.01 || normalizedStatus === "Credit") return "Credit";
  if (due <= 0.01 || (total > 0 && paid >= total - 0.01)) return "Paid";
  if (isPastDueDate(invoice.dueDate) || normalizedStatus === "Overdue") return "Overdue";
  if (paid > 0 || normalizedStatus === "Partially Paid") return "Partially Paid";
  return "Awaiting Payment";
}

function getCustomerFinancialStatusFromInvoices(invoices) {
  const netDue = roundMoney(invoices.reduce((sum, invoice) => sum + roundMoney(invoice.due), 0));
  const openInvoices = invoices.filter((invoice) => roundMoney(invoice.due) > 0.01);
  if (openInvoices.length === 0) return netDue < -0.01 ? "Credit" : "Paid";

  if (
    openInvoices.some(
      (invoice) => isPastDueDate(invoice.dueDate) || getXeroInvoiceFinancialStatus(invoice) === "Overdue"
    )
  ) {
    return "Overdue";
  }

  if (openInvoices.some((invoice) => roundMoney(invoice.paid) > 0)) return "Partially Paid";
  return "Awaiting Payment";
}

function isXeroCreditRow(row) {
  const text = [
    getCsvValue(row, ["Description", "LineDescription"]),
    getCsvValue(row, ["InventoryItemCode", "ItemCode", "Code"]),
    getCsvValue(row, ["Reference", "PO Reference", "POReference"]),
    getCsvValue(row, ["Status", "InvoiceStatus"]),
    getCsvValue(row, ["Type"]),
  ]
    .join(" ")
    .toLowerCase();

  return (
    text.includes("overpayment credit") ||
    text.includes("customer credit") ||
    text.includes("credit memo") ||
    text.includes("credit note") ||
    text.includes("credit adjustment")
  );
}

function extractImportedJobNumberRefs(value) {
  const refs = new Set();
  const text = cleanDisplayValue(value);
  for (const match of text.matchAll(/\b(\d{5,7})(?:-[A-Za-z0-9]+)?\b/g)) {
    const jobNumber = Number(match[1]);
    if (Number.isFinite(jobNumber)) refs.add(jobNumber);
  }
  return Array.from(refs);
}

function buildInvoices(rows) {
  const invoices = new Map();

  rows.forEach((row, index) => {
    const customerName = getCsvValue(row, ["ContactName", "*ContactName", "Customer", "Name"]);
    const rawInvoiceId = getCsvValue(row, ["InvoiceNumber", "Invoice Number", "InvoiceNo"]);
    const fallbackInvoiceId =
      [
        "no-invoice",
        customerName,
        getCsvValue(row, ["Reference", "PO Reference", "POReference"]),
        getCsvValue(row, ["InvoiceDate", "Invoice Date"]),
        getCsvValue(row, ["Total", "InvoiceTotal", "Invoice Total"]),
      ]
        .map(normalizeMatchKey)
        .filter(Boolean)
        .join("-") || `row-${index + 1}`;
    const invoiceId = cleanDisplayValue(rawInvoiceId) || fallbackInvoiceId;
    const key = `${normalizeMatchKey(customerName)}|${invoiceId}`;
    const existing = invoices.get(key);

    if (existing) {
      existing.rowCount += 1;
      return;
    }

    const creditRow = isXeroCreditRow(row);
    const rawTotal = parseCurrencyValue(getCsvValue(row, ["Total", "InvoiceTotal", "Invoice Total"]));
    const rawPaid = parseCurrencyValue(getCsvValue(row, ["InvoiceAmountPaid", "AmountPaid", "Paid"]));
    const rawDue = parseCurrencyValue(getCsvValue(row, ["InvoiceAmountDue", "AmountDue", "Balance", "BalanceDue"]));

    invoices.set(key, {
      customerName,
      email: getCsvValue(row, ["EmailAddress", "Email"]),
      phone: getCsvValue(row, ["Phone", "PhoneNumber", "Telephone", "Mobile", "Cell"]),
      invoiceId,
      reference: getCsvValue(row, ["Reference", "PO Reference", "POReference"]),
      invoiceDate: parseXeroDate(getCsvValue(row, ["InvoiceDate", "Invoice Date"])),
      dueDate: parseXeroDate(getCsvValue(row, ["DueDate", "Due Date"])),
      total: creditRow ? -Math.abs(rawTotal || rawDue) : rawTotal,
      paid: creditRow ? 0 : rawPaid,
      due: creditRow ? -Math.abs(rawDue || rawTotal) : rawDue,
      status: creditRow ? "Credit" : normalizeInvoiceStatus(getCsvValue(row, ["Status", "InvoiceStatus"])),
      rowCount: 1,
    });
  });

  return Array.from(invoices.values()).map((invoice) => ({
    ...invoice,
    total: roundMoney(invoice.total),
    paid: roundMoney(invoice.paid),
    due: roundMoney(invoice.due),
    status: getXeroInvoiceFinancialStatus(invoice),
  }));
}

function groupInvoicesByCustomer(invoices, customers) {
  const customersByPhone = new Map();
  const customersByEmail = new Map();
  const customersByName = new Map();

  customers.forEach((customer) => {
    const phone = normalizePhoneKey(customer.phone);
    const email = normalizeMatchKey(customer.email);
    if (phone) customersByPhone.set(phone, customer);
    if (email) customersByEmail.set(email, customer);
    getNameMatchKeys(customer.name).forEach((name) => {
      if (!customersByName.has(name)) customersByName.set(name, customer);
    });
  });

  const groups = new Map();

  invoices.forEach((invoice) => {
    const phoneKey = normalizePhoneKey(invoice.phone);
    const emailKey = normalizeMatchKey(invoice.email);
    const nameKeys = getNameMatchKeys(invoice.customerName);
    const customer =
      (phoneKey && customersByPhone.get(phoneKey)) ||
      (emailKey && customersByEmail.get(emailKey)) ||
      nameKeys.map((nameKey) => customersByName.get(nameKey)).find(Boolean) ||
      null;
    const groupKey = customer?.id || `unmatched:${nameKeys[0] || invoice.email || invoice.invoiceId}`;
    const existing = groups.get(groupKey);

    if (existing) {
      existing.invoiceIds.push(invoice.invoiceId);
      existing.invoices.push(invoice);
      existing.invoiceTotal += invoice.total;
      existing.amountPaid += invoice.paid;
      existing.balanceDue += invoice.due;
      existing.rowCount += invoice.rowCount;
      existing.invoiceStatus = getCustomerFinancialStatusFromInvoices(existing.invoices);
      return;
    }

    groups.set(groupKey, {
      customerId: customer?.id || null,
      customerName: customer?.name || invoice.customerName || "Unnamed Customer",
      email: customer?.email || invoice.email || "",
      phone: customer?.phone || invoice.phone || "",
      invoiceIds: [invoice.invoiceId],
      invoices: [invoice],
      invoiceTotal: invoice.total,
      amountPaid: invoice.paid,
      balanceDue: invoice.due,
      invoiceStatus: getCustomerFinancialStatusFromInvoices([invoice]),
      rowCount: invoice.rowCount,
    });
  });

  return Array.from(groups.values()).map((group) => ({
    ...group,
    invoiceTotal: roundMoney(group.invoiceTotal),
    amountPaid: roundMoney(group.amountPaid),
    balanceDue: roundMoney(group.balanceDue),
  }));
}

function buildInvoicePayload(groups, fileName, jobMatches) {
  const lastSyncedAt = new Date().toISOString();
  const jobMatchesByInvoice = new Map(jobMatches.map((match) => [match.invoiceId, match]));

  return groups.flatMap((group) => {
    if (!group.customerId) return [];

    return group.invoices.map((invoice) => {
      const invoiceNumber = cleanDisplayValue(invoice.invoiceId);
      const reference = cleanDisplayValue(invoice.reference);
      const jobMatch = jobMatchesByInvoice.get(invoice.invoiceId);
      const notes = [
        `Imported financial record from ${fileName}.`,
        reference ? `Reference: ${reference}.` : "",
        jobMatch?.jobId ? `[job:${jobMatch.jobId}]` : "",
        jobMatch?.jobNumber ? `Job #${jobMatch.jobNumber}.` : "",
      ]
        .filter(Boolean)
        .join(" ");

      return {
        customer_id: group.customerId,
        invoice_number: invoiceNumber || `XERO-${group.customerId}`,
        xero_invoice_id: invoiceNumber || null,
        invoice_status: cleanDisplayValue(invoice.status) || "Awaiting Payment",
        invoice_date: invoice.invoiceDate,
        due_date: invoice.dueDate,
        invoice_total: Number(invoice.total.toFixed(2)),
        amount_paid: Number(invoice.paid.toFixed(2)),
        balance_due: Number(invoice.due.toFixed(2)),
        xero_contact_name: cleanDisplayValue(invoice.customerName) || cleanDisplayValue(group.customerName) || null,
        xero_contact_email: cleanDisplayValue(group.email) || null,
        reference_label: reference || null,
        notes,
        last_synced_at: lastSyncedAt,
      };
    });
  });
}

function buildBalancePayload(groups) {
  return groups
    .filter((group) => group.customerId)
    .map((group) => ({
      customer_id: group.customerId,
      xero_contact_id: group.email || null,
      xero_invoice_id: group.invoiceIds.slice(0, 12).join(", "),
      invoice_total: Number(group.invoiceTotal.toFixed(2)),
      amount_paid: Number(group.amountPaid.toFixed(2)),
      balance_due: Number(group.balanceDue.toFixed(2)),
      invoice_status: group.invoiceStatus,
      last_synced_at: new Date().toISOString(),
    }));
}

async function saveCustomerFinancialSnapshots(supabase, payload) {
  if (payload.length === 0) return;
  const { error } = await supabase.from("customer_financials").upsert(payload, {
    onConflict: "customer_id",
  });
  if (error) throw error;
}

async function saveInvoiceRows(supabase, payload) {
  if (payload.length === 0) return;
  const { error } = await supabase.from("invoices").upsert(payload, {
    onConflict: "invoice_number",
  });
  if (error) throw error;
}

async function persistImportBatch(supabase, preview, note) {
  const invoices = [...preview.matched, ...preview.unmatched].flatMap((group) => group.invoices);
  if (invoices.length === 0) return null;

  const importedInvoiceIds = new Set(preview.matched.flatMap((group) => group.invoices.map((invoice) => invoice.invoiceId)));
  const jobMatchesByInvoice = new Map(preview.jobMatches.map((match) => [match.invoiceId, match]));

  const { data: batch, error: batchError } = await supabase
    .from("import_batches")
    .insert({
      source_type: "xero_sales_invoices",
      source_name: "xero_csv",
      source_filename: preview.fileName,
      row_count: preview.sourceRows,
      success_count: importedInvoiceIds.size,
      failure_count: invoices.length - importedInvoiceIds.size,
      notes: note,
    })
    .select("id")
    .single();

  if (batchError) {
    if (String(batchError.message || "").toLowerCase().includes("import_batches")) return null;
    throw batchError;
  }

  const { error: rowsError } = await supabase.from("import_rows").insert(
    invoices.map((invoice) => ({
      batch_id: batch.id,
      external_id: invoice.invoiceId,
      target_table: importedInvoiceIds.has(invoice.invoiceId) ? "invoices" : "xero_invoice_import_review",
      target_id: jobMatchesByInvoice.get(invoice.invoiceId)?.jobId ?? null,
      row_status: importedInvoiceIds.has(invoice.invoiceId) ? "imported" : "needs_review",
      raw_payload: {
        ...invoice,
        sourceFileName: preview.fileName,
        jobMatch: jobMatchesByInvoice.get(invoice.invoiceId) ?? null,
        reviewReason: importedInvoiceIds.has(invoice.invoiceId) ? null : "No existing customer match.",
      },
    }))
  );

  if (rowsError && !String(rowsError.message || "").toLowerCase().includes("import_rows")) throw rowsError;
  return batch.id;
}

async function loadJobMatches(supabase, groups) {
  const customerIds = groups.map((group) => group.customerId).filter(Boolean);
  if (customerIds.length === 0) return [];

  const { data: jobs, error } = await supabase
    .from("jobs")
    .select("id, customer_id, job_number")
    .in("customer_id", customerIds)
    .limit(10000);
  if (error) throw error;

  const claimedJobIds = new Set();
  const matches = [];

  groups.forEach((group) => {
    group.invoices.forEach((invoice) => {
      const refs = new Set([
        ...extractImportedJobNumberRefs(invoice.reference),
        ...extractImportedJobNumberRefs(invoice.invoiceId),
      ]);
      if (refs.size === 0) return;

      const match = (jobs || []).find(
        (job) =>
          job.customer_id === group.customerId &&
          !claimedJobIds.has(job.id) &&
          job.job_number !== null &&
          refs.has(Number(job.job_number))
      );
      if (!match) return;

      claimedJobIds.add(match.id);
      matches.push({
        invoiceId: invoice.invoiceId,
        jobId: match.id,
        jobNumber: match.job_number,
        matchType: "reference",
      });
    });
  });

  return matches;
}

async function main() {
  const filePath = getArgValue("--file") || getArgValue("-f");
  const apply = process.argv.includes("--apply");
  if (!filePath) {
    throw new Error("Usage: node scripts\\import-xero-financial-records.mjs --file <xero.csv> [--apply]");
  }

  const repoRoot = process.cwd();
  const env = readEnvFile(path.join(repoRoot, ".env.local"));
  if (!env.NEXT_PUBLIC_SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
    throw new Error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local.");
  }

  const supabase = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false },
  });

  const fileName = path.basename(filePath);
  const rows = parseCsvText(fs.readFileSync(filePath, "utf8"));
  const { data: customers, error: customerError } = await supabase
    .from("customers")
    .select("id, name, phone, email")
    .limit(10000);
  if (customerError) throw customerError;

  const invoices = buildInvoices(rows);
  const groups = groupInvoicesByCustomer(invoices, customers || []);
  const matched = groups.filter((group) => group.customerId);
  const unmatched = groups.filter((group) => !group.customerId);
  const jobMatches = await loadJobMatches(supabase, matched);
  const invoicePayload = buildInvoicePayload(matched, fileName, jobMatches);
  const financialPayload = buildBalancePayload(matched);

  const paidOrClear = matched
    .flatMap((group) => group.invoices)
    .filter((invoice) => invoice.due <= 0.01 || invoice.status === "Paid").length;
  const creditTotal = roundMoney(
    matched
      .flatMap((group) => group.invoices)
      .reduce((sum, invoice) => sum + (invoice.due < -0.01 ? Math.abs(invoice.due) : 0), 0)
  );
  const openBalance = roundMoney(financialPayload.reduce((sum, row) => sum + Number(row.balance_due || 0), 0));
  const openCustomers = financialPayload.filter((row) => Number(row.balance_due || 0) > 0.01).length;

  const result = {
    mode: apply ? "applied" : "dry-run",
    file: fileName,
    sourceRows: rows.length,
    invoiceCount: invoices.length,
    matchedCustomerGroups: matched.length,
    unmatchedCustomerGroups: unmatched.length,
    invoicesToUpsert: invoicePayload.length,
    financialSnapshotsToUpsert: financialPayload.length,
    jobReferenceMatches: jobMatches.length,
    paidOrClear,
    creditTotal,
    openBalance,
    openCustomers,
    noJobsOrCustomersCreated: true,
    sampleUnmatchedCustomers: unmatched.slice(0, 8).map((group) => ({
      customer: group.customerName,
      invoices: group.invoiceIds.slice(0, 4),
      balanceDue: group.balanceDue,
    })),
  };

  if (apply) {
    await saveInvoiceRows(supabase, invoicePayload);
    await saveCustomerFinancialSnapshots(supabase, financialPayload);
    result.importBatchId = await persistImportBatch(
      supabase,
      {
        fileName,
        sourceRows: rows.length,
        matched,
        unmatched,
        jobMatches,
      },
      "Financial-record import from Xero CSV via CLI. Unmatched rows were held for review; no portal jobs or customers were created."
    );
  }

  console.log(JSON.stringify(result, null, 2));
}

await main();
