import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { chromium } from "playwright-core";
import { createClient } from "@supabase/supabase-js";

const DEFAULT_BASE_URL = "http://127.0.0.1:3002";
const SAFE_TIMEOUT_MS = 12_000;
const DEFAULT_TEST_EMAIL = "launch.qa.codex@nextstepflooring.test";
const DEFAULT_TEST_ROLE = "admin";
const artifactDir = path.join(process.cwd(), "exports", "browser-clickthrough");
const mergedCountLabelPrefixes = [
  "Open",
  "Follow-up",
  "Approved",
  "Jobs to Schedule",
  "Closeout Needed",
  "Follow-Ups",
  "Open Jobs",
  "Awaiting Material",
  "Needs Contact",
  "Unassigned",
  "All Jobs",
  "Closed",
  "Job Documents",
  "Waivers",
  "Office Library",
  "Uploads",
  "All Crews",
  "Missing Email",
  "Work Orders",
  "Scheduled",
  "Needs Closeout",
  "Dispatched",
  "Customer",
  "Balance Due",
  "Quote Total",
  "OK",
];
const allowedDuplicateActionLabels = new Set(["Schedule", "Dispatch", "Close"]);

function loadEnvFile(filePath = ".env.local") {
  return fs
    .readFile(filePath, "utf8")
    .then((content) => {
      for (const line of content.split(/\r?\n/)) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith("#")) continue;
        const match = trimmed.match(/^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/);
        if (!match || process.env[match[1]]) continue;
        process.env[match[1]] = match[2].replace(/^['"]|['"]$/g, "");
      }
    })
    .catch(() => {});
}

function getArgValue(name) {
  const index = process.argv.indexOf(name);
  return index >= 0 ? process.argv[index + 1] : "";
}

function hasArg(name) {
  return process.argv.includes(name);
}

function getLaunchTestRole() {
  const role = process.env.LAUNCH_TEST_ROLE || DEFAULT_TEST_ROLE;
  const allowedRoles = new Set(["owner", "admin", "office_staff", "outside_sales", "sales_rep", "read_only"]);
  return allowedRoles.has(role) ? role : DEFAULT_TEST_ROLE;
}

function joinUrl(baseUrl, route) {
  return new URL(route, baseUrl).toString();
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function looksLikeMergedActionCount(label) {
  return mergedCountLabelPrefixes.some((prefix) =>
    new RegExp(`^${escapeRegExp(prefix)}\\d+(?:\\b|$)`).test(label)
  );
}

function cleanLaunchValue(value) {
  return String(value ?? "").trim();
}

function normalizeLaunchPoMaterial(value) {
  const normalized = cleanLaunchValue(value).toLowerCase();
  if (!normalized) return "";
  if (normalized === "service" || normalized.startsWith("service po") || normalized.startsWith("service for")) {
    return "service";
  }
  if (normalized.includes("pad") && !normalized.includes("ipad")) return "padding";
  return normalized;
}

function isLaunchLaborPoCandidate(po) {
  const poNumber = cleanLaunchValue(po?.po_number).toUpperCase();
  const poType = cleanLaunchValue(po?.po_type).toLowerCase();
  const materialType = normalizeLaunchPoMaterial(po?.material_type);
  const materialLabel = normalizeLaunchPoMaterial(po?.material_label);

  if (!poNumber || !po?.job_id) return false;
  if (poType === "padding" || materialType === "padding" || materialLabel === "padding" || poNumber.endsWith("-P")) {
    return false;
  }
  if (poType === "service" || materialType === "service" || materialLabel === "service" || poNumber.endsWith("-S")) {
    return false;
  }
  return true;
}

function getSaturdayWeekEnd(dateOnly) {
  const date = new Date(`${dateOnly}T00:00:00`);
  if (Number.isNaN(date.getTime())) return "";

  const offset = (6 - date.getDay() + 7) % 7;
  date.setDate(date.getDate() + offset);
  return date.toISOString().slice(0, 10);
}

async function getDataBackedRoutes(result) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceRoleKey) return [];

  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
  const routes = [];

  const [
    { data: payRows, error: payError },
    { count: awaitingMaterialCount, error: awaitingMaterialError },
    { data: jobPoRows, error: jobPoError },
    { data: customerRows, error: customerError },
    { data: installerRows, error: installerError },
    { data: salesLeadRows, error: salesLeadError },
    { data: lostSalesLeadRows, error: lostSalesLeadError },
    { data: quoteLineRows, error: quoteLineError },
  ] = await Promise.all([
    adminClient
      .from("installer_pay_reviews")
      .select("work_date, installer_id")
      .not("work_date", "is", null)
      .order("work_date", { ascending: false })
      .limit(1),
    adminClient
      .from("jobs")
      .select("id", { count: "exact", head: true })
      .or("status.eq.Awaiting Material,job_phase.eq.awaiting_material"),
    adminClient
      .from("job_pos")
      .select("id, job_id, po_number, po_type, material_type, material_label")
      .not("job_id", "is", null)
      .order("created_at", { ascending: false })
      .limit(50),
    adminClient
      .from("customers")
      .select("id")
      .order("created_at", { ascending: false })
      .limit(1),
    adminClient
      .from("installers")
      .select("id")
      .order("created_at", { ascending: false })
      .limit(1),
    adminClient
      .from("sales_leads")
      .select("id")
      .order("updated_at", { ascending: false })
      .limit(25),
    adminClient
      .from("sales_leads")
      .select("id")
      .eq("status", "Lost")
      .order("updated_at", { ascending: false })
      .limit(1),
    adminClient
      .from("sales_quote_lines")
      .select("lead_id")
      .not("lead_id", "is", null)
      .limit(25),
  ]);

  if (payError) {
    result.warnings.push(`Data-backed installer-pay route lookup failed: ${payError.message}`);
  } else {
    const periodEnd = getSaturdayWeekEnd(payRows?.[0]?.work_date);
    result.dataContext.installerPayPeriodEnd = periodEnd || null;
    if (periodEnd) routes.push(`/installer-pay?periodEnd=${periodEnd}&view=all`);
  }

  if (awaitingMaterialError) {
    result.warnings.push(`Data-backed awaiting-material lookup failed: ${awaitingMaterialError.message}`);
  } else {
    result.dataContext.awaitingMaterialJobs = awaitingMaterialCount ?? 0;
  }

  if (jobPoError) {
    result.warnings.push(`Data-backed job workspace lookup failed: ${jobPoError.message}`);
  } else {
    const jobPoIds = (jobPoRows ?? []).map((row) => row.id).filter(Boolean);
    let linkedJobPoIds = new Set();
    if (jobPoIds.length > 0) {
      const { data: lineRows, error: lineError } = await adminClient
        .from("job_line_items")
        .select("job_po_id")
        .in("job_po_id", jobPoIds)
        .limit(500);
      if (lineError) {
        result.warnings.push(`Data-backed job PO line lookup failed: ${lineError.message}`);
      } else {
        linkedJobPoIds = new Set((lineRows ?? []).map((row) => row.job_po_id).filter(Boolean));
      }
    }

    const laborCandidates = (jobPoRows ?? []).filter(isLaunchLaborPoCandidate);
    const detailJobPoRow =
      laborCandidates.find((row) => linkedJobPoIds.has(row.id)) ||
      laborCandidates[0] ||
      jobPoRows?.[0] ||
      null;
    const detailJobId = detailJobPoRow?.job_id || "";
    const detailJobPoNumber = detailJobPoRow?.po_number || "";
    result.dataContext.detailJobId = detailJobId || null;
    result.dataContext.detailJobPoNumber = detailJobPoNumber || null;
    if (detailJobId) {
      routes.push(
        `/jobs/${detailJobId}`,
        `/jobs/${detailJobId}?tab=workorders`,
        `/jobs/${detailJobId}?tab=materials`,
        `/jobs/${detailJobId}?tab=schedule`,
        `/jobs/${detailJobId}?tab=dispatch`,
        `/jobs/${detailJobId}?tab=documents`,
        `/jobs/${detailJobId}?tab=financials`,
        `/jobs/${detailJobId}?tab=closeout`
      );
      if (detailJobPoNumber) {
        routes.push(`/jobs/${detailJobId}?tab=workorders&po=${encodeURIComponent(detailJobPoNumber)}`);
      }
    }
  }

  if (customerError) {
    result.warnings.push(`Data-backed customer workspace lookup failed: ${customerError.message}`);
  } else {
    const detailCustomerId = customerRows?.[0]?.id || "";
    result.dataContext.detailCustomerId = detailCustomerId || null;
    if (detailCustomerId) routes.push(`/customers/${detailCustomerId}`);
  }

  if (installerError) {
    result.warnings.push(`Data-backed installer profile lookup failed: ${installerError.message}`);
  } else {
    const detailInstallerId = payRows?.[0]?.installer_id || installerRows?.[0]?.id || "";
    result.dataContext.detailInstallerId = detailInstallerId || null;
    if (detailInstallerId) {
      routes.push(
        `/installers/${detailInstallerId}`,
        `/installers/${detailInstallerId}?tab=financials`,
        `/installers/${detailInstallerId}?tab=documents`
      );
    }
  }

  if (salesLeadError || quoteLineError) {
    result.warnings.push(
      `Data-backed quote workspace lookup failed: ${(salesLeadError || quoteLineError).message}`
    );
  } else {
    const validLeadIds = new Set((salesLeadRows ?? []).map((row) => row.id));
    const detailSalesLeadQuoteLineRow = quoteLineRows?.find((row) => row.lead_id && validLeadIds.has(row.lead_id));
    const detailSalesLeadId =
      detailSalesLeadQuoteLineRow?.lead_id ||
      salesLeadRows?.[0]?.id ||
      "";
    result.dataContext.detailSalesLeadId = detailSalesLeadId || null;
    result.dataContext.detailSalesLeadHasQuoteLine = Boolean(detailSalesLeadQuoteLineRow);
    if (detailSalesLeadId) {
      routes.push(
        `/sales?leadId=${detailSalesLeadId}`,
        `/sales?leadId=${detailSalesLeadId}&workspace=details`,
        `/sales?leadId=${detailSalesLeadId}&workspace=pipeline`,
        `/sales?leadId=${detailSalesLeadId}&workspace=quote`,
        `/sales?leadId=${detailSalesLeadId}&workspace=documents`,
        `/sales?leadId=${detailSalesLeadId}&workspace=touchpoints`,
        `/sales?leadId=${detailSalesLeadId}&workspace=handoff`
      );
    }
  }

  if (lostSalesLeadError) {
    result.warnings.push(`Data-backed lost quote lookup failed: ${lostSalesLeadError.message}`);
  } else {
    const lostSalesLeadId = lostSalesLeadRows?.[0]?.id || "";
    result.dataContext.lostSalesLeadId = lostSalesLeadId || null;
    routes.push("/sales?filter=Lost");
    if (lostSalesLeadId) {
      routes.push(`/sales?leadId=${lostSalesLeadId}&workspace=quote`);
    }
  }

  return routes;
}

async function findAuthUserByEmail(adminClient, email) {
  const targetEmail = email.toLowerCase();

  for (let page = 1; page <= 20; page += 1) {
    const { data, error } = await adminClient.auth.admin.listUsers({
      page,
      perPage: 1000,
    });

    if (error) throw error;

    const users = data?.users ?? [];
    const user = users.find((item) => item.email?.toLowerCase() === targetEmail);
    if (user) return user;
    if (users.length < 1000) return null;
  }

  return null;
}

async function provisionLaunchTestUser(result) {
  if (!hasArg("--provision-test-user") && process.env.LAUNCH_BROWSER_PROVISION_TEST_USER !== "true") {
    return null;
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceRoleKey) {
    result.failures.push(
      "Cannot provision launch test user because NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY is missing."
    );
    return null;
  }

  const email = process.env.PORTAL_TEST_EMAIL || process.env.NEXT_STEP_TEST_EMAIL || DEFAULT_TEST_EMAIL;
  const password = `NsfLaunch1!-${crypto.randomBytes(18).toString("base64url")}`;
  const role = getLaunchTestRole();
  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
  const userMetadata = {
    display_name: "Launch QA",
    default_start_page: "/",
    portal_test_user: true,
  };

  let user = await findAuthUserByEmail(adminClient, email);

  if (user) {
    const { data, error } = await adminClient.auth.admin.updateUserById(user.id, {
      password,
      email_confirm: true,
      user_metadata: {
        ...(user.user_metadata ?? {}),
        ...userMetadata,
      },
    });
    if (error) throw error;
    user = data.user;
  } else {
    const { data, error } = await adminClient.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: userMetadata,
    });
    if (error) throw error;
    user = data.user;
  }

  if (!user?.id) {
    throw new Error("Launch test user could not be created.");
  }

  const { error: roleError } = await adminClient.from("app_user_roles").upsert(
    {
      user_id: user.id,
      role,
      invite_email: email,
    },
    { onConflict: "user_id" }
  );

  if (roleError) throw roleError;

  result.provisionedTestUser = {
    email,
    role,
  };

  return { email, password };
}

async function launchBrowser(headed) {
  const errors = [];
  for (const channel of ["msedge", "chrome"]) {
    try {
      return await chromium.launch({
        channel,
        headless: !headed,
      });
    } catch (error) {
      errors.push(`${channel}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  try {
    return await chromium.launch({ headless: !headed });
  } catch (error) {
    errors.push(`bundled chromium: ${error instanceof Error ? error.message : String(error)}`);
  }

  throw new Error(`No launchable Chromium browser found.\n${errors.join("\n")}`);
}

async function snapshotPage(page, label) {
  const safeLabel = label.replace(/[^a-z0-9._-]+/gi, "-").replace(/^-+|-+$/g, "") || "page";
  const filePath = path.join(artifactDir, `${safeLabel}.png`);
  await page.screenshot({ path: filePath, fullPage: false });
  return filePath;
}

async function closeOverlayIfPresent(page) {
  await page.keyboard.press("Escape").catch(() => {});
  await page.waitForTimeout(150);

  const printablePreviewClose = page
    .locator("[data-print-preview-overlay='true']")
    .getByRole("button", { name: "Close", exact: true });
  if ((await printablePreviewClose.count().catch(() => 0)) > 0) {
    await printablePreviewClose.first().click({ timeout: 2_000 }).catch(() => {});
    await page.waitForTimeout(150);
    return;
  }

  const closeButtons = page.getByRole("button", { name: "Close", exact: true });
  const closeCount = await closeButtons.count().catch(() => 0);
  if (closeCount > 0) {
    await closeButtons.first().click({ timeout: 2_000 }).catch(() => {});
    await page.waitForTimeout(150);
  }
}

async function recordVisibleActions(page, route, result) {
  const actions = await page
    .locator("button, a[href]")
    .evaluateAll((elements) =>
      elements
        .filter((element) => {
          const rect = element.getBoundingClientRect();
          const style = window.getComputedStyle(element);
          return rect.width > 0 && rect.height > 0 && style.visibility !== "hidden" && style.display !== "none";
        })
        .map((element) => ({
          kind: element.tagName.toLowerCase() === "a" ? "link" : "button",
          label: (element.getAttribute("aria-label") || element.textContent || "").replace(/\s+/g, " ").trim(),
          href: element.tagName.toLowerCase() === "a" ? element.getAttribute("href") || "" : "",
        }))
        .filter((action) => action.label)
        .filter((action) => action.label !== "Open Next.js Dev Tools")
        .slice(0, 80)
    )
    .catch(() => []);

  result.actionInventory.push({ route, actions });

  for (const action of actions) {
    if (looksLikeMergedActionCount(action.label)) {
      result.failures.push(`${route} has merged action/count label: ${action.label}`);
    }
  }

  const actionLabelCounts = actions.reduce((counts, action) => {
    counts.set(action.label, (counts.get(action.label) ?? 0) + 1);
    return counts;
  }, new Map());
  for (const [label, count] of actionLabelCounts.entries()) {
    if (count > 1 && !allowedDuplicateActionLabels.has(label)) {
      result.failures.push(`${route} has duplicate visible action label: ${label} (${count})`);
    }
  }
}

async function clickUniqueButton(page, name, result, options = {}) {
  const button = page.getByRole("button", { name, exact: true });
  const count = await button.count();
  if (count === 0) {
    result.checks.push({ kind: "button", name, status: "missing", optional: Boolean(options.optional) });
    if (!options.optional) result.failures.push(`Missing button: ${name}`);
    return false;
  }
  if (count > 1 && !options.allowMultiple) {
    result.checks.push({ kind: "button", name, status: "duplicate", count });
    result.failures.push(`Duplicate button label needs review: ${name} (${count})`);
    return false;
  }

  await button.first().click({ timeout: SAFE_TIMEOUT_MS });
  await page.waitForTimeout(options.waitMs ?? 250);
  result.checks.push({ kind: "button", name, status: "clicked", count });
  return true;
}

async function clickUniqueAction(page, name, result, options = {}) {
  const button = page.getByRole("button", { name, exact: true });
  const link = page.getByRole("link", { name, exact: true });
  const buttonCount = await button.count();
  const linkCount = await link.count();
  const count = buttonCount + linkCount;

  if (count === 0) {
    result.checks.push({ kind: "action", name, status: "missing", optional: Boolean(options.optional) });
    if (!options.optional) result.failures.push(`Missing action: ${name}`);
    return false;
  }

  if (count > 1 && !options.allowMultiple) {
    result.checks.push({ kind: "action", name, status: "duplicate", count, buttonCount, linkCount });
    result.failures.push(`Duplicate action label needs review: ${name} (${count})`);
    return false;
  }

  const target = buttonCount > 0 ? button.first() : link.first();
  const enabled = await target.isEnabled({ timeout: 1_000 }).catch(() => false);
  if (!enabled) {
    result.checks.push({ kind: "action", name, status: "disabled", count, buttonCount, linkCount });
    if (!options.optional) result.failures.push(`Action is disabled: ${name}`);
    return false;
  }

  await target.click({ timeout: SAFE_TIMEOUT_MS });
  await page.waitForTimeout(options.waitMs ?? 250);
  result.checks.push({ kind: "action", name, status: "clicked", count, buttonCount, linkCount });
  return true;
}

async function verifyPrintablePreviewVisible(page, result, sourceLabel) {
  const previewTitleVisible = await page
    .getByText("Printable Preview", { exact: true })
    .first()
    .isVisible({ timeout: 1_000 })
    .catch(() => false);
  const printSaveButtonVisible = await page
    .getByRole("button", { name: "Print / Save PDF", exact: true })
    .first()
    .isVisible({ timeout: 1_000 })
    .catch(() => false);

  result.checks.push({
    kind: "print-preview",
    name: `${sourceLabel} opens printable preview`,
    status: previewTitleVisible && printSaveButtonVisible ? "visible" : "missing",
  });
  if (!previewTitleVisible || !printSaveButtonVisible) {
    result.failures.push(`Expected ${sourceLabel} to open Printable Preview with a Print / Save PDF action.`);
  }
}

async function verifyUniqueButtonExists(page, name, result, options = {}) {
  const button = page.getByRole("button", { name, exact: true });
  const count = await button.count();
  const status = count === 0 ? "missing" : count === 1 ? "present" : "duplicate";
  result.checks.push({ kind: "button-exists", name, status, count, optional: Boolean(options.optional) });

  if (count === 0 && !options.optional) {
    result.failures.push(`Missing button: ${name}`);
  }

  if (count > 1 && !options.allowMultiple) {
    result.failures.push(`Duplicate button label needs review: ${name} (${count})`);
  }

  return count > 0;
}

async function verifyOneButtonFromNames(page, names, result, label, options = {}) {
  const counts = await Promise.all(
    names.map(async (name) => ({
      name,
      count: await page.getByRole("button", { name, exact: true }).count(),
    }))
  );
  const total = counts.reduce((sum, item) => sum + item.count, 0);
  const status = total === 0 ? "missing" : total === 1 ? "present" : "duplicate";

  result.checks.push({ kind: "button-name-set", name: label, status, counts, optional: Boolean(options.optional) });

  if (total === 0 && !options.optional) {
    result.failures.push(`Missing button: ${label}`);
  }

  if (total > 1 && !options.allowMultiple) {
    result.failures.push(`Duplicate button label needs review: ${label} (${total})`);
  }

  return total > 0;
}

async function verifyNoCrash(page, route, result) {
  const url = page.url();
  const title = await page.title().catch(() => "");
  const h1Text = await page
    .locator("h1")
    .first()
    .textContent({ timeout: 1_000 })
    .then((value) => (value || "").trim())
    .catch(() => "");
  const bodyText = await page
    .locator("main")
    .first()
    .textContent({ timeout: 1_500 })
    .then((value) => (value || "").slice(0, 3_000))
    .catch(() => "");

  const crashed =
    /application error|runtime error|unhandled/i.test(bodyText) ||
    /this page could not be found/i.test(bodyText);
  const redirectedToLogin = new URL(url).pathname === "/login" && route !== "/login";

  result.pages.push({
    route,
    url,
    title,
    h1Text,
    redirectedToLogin,
    crashed,
  });

  if (crashed) {
    const screenshot = await snapshotPage(page, `failure-${route}`);
    result.failures.push(`${route} showed an app crash or 404. Screenshot: ${screenshot}`);
  }
  if (redirectedToLogin) {
    result.failures.push(`${route} redirected to login before authenticated checks could run.`);
  }
}

async function verifyHeaderQuickAdd(page, result) {
  const quickAddOpened = await clickUniqueButton(page, "+ New", result, { optional: true });
  if (!quickAddOpened) return;

  const menuText = await page
    .locator("#app-shell-quick-add-menu")
    .textContent({ timeout: 2_000 })
    .then((value) => value || "")
    .catch(() => "");
  const expectedItems = [
    ["New Lead", "/sales?newLead=1"],
    ["New Quote", "/sales?newQuote=1"],
    ["New Customer", "/customers/new"],
    ["New Job", "/jobs/new"],
    ["New Installer", "/installers/new"],
  ];
  const menuLinks = await page
    .locator("#app-shell-quick-add-menu a")
    .evaluateAll((links) =>
      links.map((link) => ({
        label: link.textContent?.trim() || "",
        href: link.getAttribute("href") || "",
      }))
    )
    .catch(() => []);

  for (const [item, expectedHref] of expectedItems) {
    const present = menuText.includes(item);
    const link = menuLinks.find((entry) => entry.label === item);
    const hrefMatches = link?.href === expectedHref;
    result.checks.push({
      kind: "quick-add",
      item,
      expectedHref,
      actualHref: link?.href || "",
      status: present && hrefMatches ? "present" : present ? "wrong-href" : "missing",
    });
    if (!present) result.failures.push(`Quick add missing ${item}`);
    if (present && !hrefMatches) {
      result.failures.push(`Quick add ${item} points to ${link?.href || "(missing href)"}, expected ${expectedHref}`);
    }
  }
  await closeOverlayIfPresent(page);
}

async function verifyRouteActions(page, route, result) {
  const retiredProjectJobVisible = await page
    .getByText("Project Job", { exact: false })
    .first()
    .isVisible({ timeout: 1_000 })
    .catch(() => false);
  result.checks.push({
    kind: "po-language",
    name: "Parent job wording replaces project job wording",
    route,
    status: retiredProjectJobVisible ? "needs-review" : "clean",
  });
  if (retiredProjectJobVisible) {
    result.failures.push(`${route} still shows Project Job; use Parent Job for the customer/project container.`);
  }

  if (route.startsWith("/jobs/") && route !== "/jobs/new") {
    const routeUrl = new URL(route, result.baseUrl);
    const activeTabId = routeUrl.searchParams.get("tab") || "overview";
    const requestedPoNumber = routeUrl.searchParams.get("po") || "";
    for (const tab of [
      ["overview", "Overview"],
      ["workorders", "PO / Work Orders"],
      ["materials", "Work Lines & Materials"],
      ["schedule", "Schedule"],
      ["dispatch", "Dispatch & Packet"],
      ["documents", "Documents"],
      ["financials", "Financials"],
      ["closeout", "Closeout / History"],
    ]) {
      const [tabId, tabLabel] = tab;
      await verifyUniqueButtonExists(page, `${activeTabId === tabId ? "Showing" : "Open"} ${tabLabel} tab`, result);
    }

    if (activeTabId === "overview" && result.dataContext.detailJobPoNumber) {
      const overviewPoNumber = result.dataContext.detailJobPoNumber;
      const overviewPoButton = page
        .getByRole("button", { name: `Open ${overviewPoNumber} PO details`, exact: true })
        .first();
      const overviewPoButtonVisible = await overviewPoButton
        .isVisible({ timeout: 1_000 })
        .catch(() => false);
      result.checks.push({
        kind: "job-overview",
        name: "Overview work order row exposes PO detail action",
        status: overviewPoButtonVisible ? "visible" : "missing",
      });
      if (!overviewPoButtonVisible) {
        result.failures.push(`Expected ${route} overview snapshot to expose ${overviewPoNumber} PO details.`);
      } else {
        await overviewPoButton.click({ timeout: SAFE_TIMEOUT_MS });
        const workOrdersTabSelected = await page
          .getByRole("button", { name: "Showing PO / Work Orders tab", exact: true })
          .first()
          .isVisible({ timeout: 1_000 })
          .catch(() => false);
        const poManageModalVisible = await page
          .getByRole("dialog", { name: new RegExp(`Edit\\s+${escapeRegExp(overviewPoNumber)}`) })
          .first()
          .isVisible({ timeout: 1_000 })
          .catch(() => false);
        result.checks.push({
          kind: "job-overview",
          name: "Overview PO opens work-order detail",
          status: workOrdersTabSelected && poManageModalVisible ? "visible" : "missing",
        });
        if (!workOrdersTabSelected || !poManageModalVisible) {
          result.failures.push(
            `Expected ${route} overview snapshot click to open Work Orders and ${overviewPoNumber} details.`
          );
        }
        await closeOverlayIfPresent(page);
      }
    }

    if (activeTabId === "workorders" && requestedPoNumber) {
      const selectedPoVisible = await page
        .locator('button[aria-current="true"]')
        .filter({ hasText: requestedPoNumber })
        .first()
        .isVisible({ timeout: 1_000 })
        .catch(() => false);
      result.checks.push({
        kind: "po-context",
        name: `Selected work order ${requestedPoNumber}`,
        status: selectedPoVisible ? "visible" : "missing",
      });
      if (!selectedPoVisible) {
        result.failures.push(`Expected ${route} to mark ${requestedPoNumber} as the selected work order.`);
      }

      if (await clickUniqueAction(page, "Create PO", result, { optional: true })) {
        const addPoModalVisible = await page
          .getByRole("dialog", { name: /Add PO/ })
          .first()
          .isVisible({ timeout: 1_000 })
          .catch(() => false);
        result.checks.push({
          kind: "job-workorders",
          name: "Create PO opens Add PO modal",
          status: addPoModalVisible ? "visible" : "missing",
        });
        if (!addPoModalVisible) {
          result.failures.push(`Expected ${route} Create PO to open the Add PO modal.`);
        }
        await closeOverlayIfPresent(page);
      }

      if (await clickUniqueAction(page, "Create Service PO", result, { optional: true })) {
        const servicePoModalVisible = await page
          .getByRole("dialog", { name: /Create Service/ })
          .first()
          .isVisible({ timeout: 1_000 })
          .catch(() => false);
        result.checks.push({
          kind: "job-workorders",
          name: "Create Service PO opens service modal",
          status: servicePoModalVisible ? "visible" : "missing",
        });
        if (!servicePoModalVisible) {
          result.failures.push(`Expected ${route} Create Service PO to open the service PO modal.`);
        }
        await closeOverlayIfPresent(page);
      }

      if (await clickUniqueAction(page, `Edit ${requestedPoNumber}`, result, { optional: true })) {
        const poManageModalVisible = await page
          .getByRole("dialog", { name: new RegExp(`Edit\\s+${escapeRegExp(requestedPoNumber)}`) })
          .first()
          .isVisible({ timeout: 1_000 })
          .catch(() => false);
        const addVisitVisible = await page
          .getByRole("button", { name: "Add Visit", exact: true })
          .first()
          .isVisible({ timeout: 1_000 })
          .catch(() => false);
        result.checks.push({
          kind: "job-workorders",
          name: "Edit PO opens manage modal",
          status: poManageModalVisible && addVisitVisible ? "visible" : "missing",
        });
        if (!poManageModalVisible || !addVisitVisible) {
          result.failures.push(`Expected ${route} Edit ${requestedPoNumber} to open the PO manage modal.`);
        }
        await closeOverlayIfPresent(page);
      }
    }

    if (activeTabId === "financials") {
      if (await clickUniqueAction(page, "Create Invoice", result, { optional: true })) {
        const invoiceModalVisible = await page
          .getByRole("dialog", { name: /Record Job Value|Adjust Job Value/ })
          .first()
          .isVisible({ timeout: 1_000 })
          .catch(() => false);
        result.checks.push({
          kind: "job-financials",
          name: "Create Invoice opens job value modal",
          status: invoiceModalVisible ? "visible" : "missing",
        });
        if (!invoiceModalVisible) {
          result.failures.push(`Expected ${route} Create Invoice to open the job value modal.`);
        }
        await closeOverlayIfPresent(page);
      }
    }

    if (activeTabId === "materials") {
      const retiredAddMaterialButtonVisible = await page
        .getByRole("button", { name: "Add Material", exact: true })
        .first()
        .isVisible({ timeout: 1_000 })
        .catch(() => false);
      const addMaterialLineButton = page.getByRole("button", { name: "Add Material Line", exact: true }).first();
      const addMaterialLineVisible = await addMaterialLineButton
        .isVisible({ timeout: 1_000 })
        .catch(() => false);

      result.checks.push({
        kind: "job-materials",
        name: "Job materials use Add Material Line wording",
        status: addMaterialLineVisible && !retiredAddMaterialButtonVisible ? "clean" : "needs-review",
      });
      if (!addMaterialLineVisible || retiredAddMaterialButtonVisible) {
        result.failures.push(`Expected ${route} materials tab to use Add Material Line, not retired Add Material wording.`);
      }

      if (addMaterialLineVisible) {
        await addMaterialLineButton.click({ timeout: SAFE_TIMEOUT_MS });
        const materialLineModalVisible = await page
          .getByRole("dialog", { name: /Material Line/i })
          .first()
          .isVisible({ timeout: 1_000 })
          .catch(() => false);
        result.checks.push({
          kind: "job-materials",
          name: "Add Material Line opens material line modal",
          status: materialLineModalVisible ? "visible" : "missing",
        });
        if (!materialLineModalVisible) {
          result.failures.push(`Expected ${route} Add Material Line to open the material line modal.`);
        }
        await closeOverlayIfPresent(page);
      }
    }

    if (activeTabId === "dispatch") {
      const retiredInstallerNotesActionVisible = await page
        .getByRole("button", { name: "Add installer-facing notes for packet and dispatch.", exact: true })
        .first()
        .isVisible({ timeout: 1_000 })
        .catch(() => false);
      const editInstallerNotesVisible = await page
        .getByRole("button", { name: "Edit Installer Notes", exact: true })
        .first()
        .isVisible({ timeout: 1_000 })
        .catch(() => false);
      result.checks.push({
        kind: "job-dispatch",
        name: "Dispatch notes use concise edit action",
        status: !retiredInstallerNotesActionVisible && editInstallerNotesVisible ? "clean" : "needs-review",
      });
      if (retiredInstallerNotesActionVisible || !editInstallerNotesVisible) {
        result.failures.push(`Expected ${route} dispatch notes to use Edit Installer Notes, not a sentence-length note button.`);
      }
    }

    if (activeTabId === "closeout") {
      const retiredFinalWalkthroughVisible = await page
        .getByText("Final walkthrough", { exact: true })
        .first()
        .isVisible({ timeout: 1_000 })
        .catch(() => false);
      result.checks.push({
        kind: "job-closeout",
        name: "Closeout checklist excludes final walkthrough",
        status: retiredFinalWalkthroughVisible ? "retired-item-visible" : "clean",
      });
      if (retiredFinalWalkthroughVisible) {
        result.failures.push(`Expected ${route} closeout checklist to exclude Final walkthrough.`);
      }
    }
  }

  if (route === "/documents") {
    const waiversFolder = page.getByRole("button").filter({ hasText: "Waivers" });
    const waiversFolderCount = await waiversFolder.count();
    result.checks.push({
      kind: "documents",
      name: "Documents exposes waiver folder",
      status: waiversFolderCount === 1 ? "present" : waiversFolderCount === 0 ? "missing" : "duplicate",
      count: waiversFolderCount,
    });
    if (waiversFolderCount !== 1) {
      result.failures.push(`Expected /documents to expose one Waivers folder, found ${waiversFolderCount}.`);
    } else {
      await waiversFolder.first().click({ timeout: SAFE_TIMEOUT_MS });
      await page.waitForTimeout(250);
      const waiversHeadingVisible = await page
        .getByText("Signed waiver files", { exact: true })
        .first()
        .isVisible({ timeout: 1_000 })
        .catch(() => false);
      const jobCustomerHeaderVisible = await page
        .getByText("Job / Customer", { exact: true })
        .first()
        .isVisible({ timeout: 1_000 })
        .catch(() => false);
      result.checks.push({
        kind: "documents",
        name: "Waiver folder opens job-linked waiver list",
        status: waiversHeadingVisible && jobCustomerHeaderVisible ? "visible" : "missing",
      });
      if (!waiversHeadingVisible || !jobCustomerHeaderVisible) {
        result.failures.push("Expected /documents Waivers folder to show signed waiver files with job/customer context.");
      }
    }
  }

  if (route === "/sales") {
    if (await clickUniqueButton(page, "New Lead", result, { optional: true })) {
      await closeOverlayIfPresent(page);
    }
    if (await clickUniqueButton(page, "Price Book", result, { optional: true })) {
      const priceBookModalVisible = await page
        .getByRole("dialog", { name: /Sales pricing rules/ })
        .first()
        .isVisible({ timeout: 1_000 })
        .catch(() => false);
      result.checks.push({
        kind: "sales",
        name: "Price Book opens pricing rules modal",
        status: priceBookModalVisible ? "visible" : "missing",
      });
      if (!priceBookModalVisible) {
        result.failures.push("Expected /sales Price Book to open the pricing rules modal.");
      }
      await closeOverlayIfPresent(page);
    }
  }

  if (route === "/sales?filter=Lost") {
    const lostFilterSelect = page.locator("select").filter({ has: page.locator("option[value='Lost']") }).first();
    const lostFilterValue = await lostFilterSelect
      .inputValue({ timeout: 1_000 })
      .catch(() => "");
    const lostFilterHeadingVisible = await page
      .getByText("Lost", { exact: true })
      .first()
      .isVisible({ timeout: 1_000 })
      .catch(() => false);
    result.checks.push({
      kind: "sales",
      name: "Lost quotes are accessible without showing in active pipeline",
      status: lostFilterValue === "Lost" && lostFilterHeadingVisible ? "visible" : "missing",
    });
    if (lostFilterValue !== "Lost" || !lostFilterHeadingVisible) {
      result.failures.push("Expected /sales?filter=Lost to open the hidden Lost quote queue.");
    }
  }

  if (route.startsWith("/sales?leadId=")) {
    const routeUrl = new URL(route, result.baseUrl);
    const leadWorkspace = routeUrl.searchParams.get("workspace");
    const retiredEditLineItemsVisible = await page
      .getByRole("button", { name: "Edit Line Items", exact: true })
      .first()
      .isVisible({ timeout: 1_000 })
      .catch(() => false);
    const retiredMergedNotesActionVisible = await page
      .getByRole("button", { name: "NotesView all notes", exact: false })
      .first()
      .isVisible({ timeout: 1_000 })
      .catch(() => false);
    const editNotesVisible = await page
      .getByRole("button", { name: "Edit Notes", exact: true })
      .first()
      .isVisible({ timeout: 1_000 })
      .catch(() => false);
    result.checks.push({
      kind: "sales",
      name: "Quote workspace has one broad line-edit action",
      status: retiredEditLineItemsVisible ? "duplicate" : "single-action",
    });
    if (retiredEditLineItemsVisible) {
      result.failures.push(`Expected ${route} to retire duplicate Edit Line Items action.`);
    }
    result.checks.push({
      kind: "sales",
      name: "Quote notes use concise edit action",
      status: !retiredMergedNotesActionVisible && editNotesVisible ? "clean" : "needs-review",
    });
    if (retiredMergedNotesActionVisible || !editNotesVisible) {
      result.failures.push(`Expected ${route} quote notes to use Edit Notes, not a merged notes-card action.`);
    }

    const leadWorkspaceSelectorByRoute = {
      details: "#sales-lead-details",
      pipeline: "#sales-conversion-readiness",
      documents: "#sales-lead-documents",
      touchpoints: "#sales-appointments",
      handoff: "#sales-customer-handoff",
    };
    if (leadWorkspace in leadWorkspaceSelectorByRoute) {
      const workspaceSelector = leadWorkspaceSelectorByRoute[leadWorkspace];
      let workspaceVisible = false;
      try {
        await page.locator(workspaceSelector).first().waitFor({
          state: "visible",
          timeout: SAFE_TIMEOUT_MS,
        });
        workspaceVisible = true;
      } catch {
        workspaceVisible = false;
      }
      result.checks.push({
        kind: "sales",
        name: `Sales ${leadWorkspace} workspace deep link opens`,
        status: workspaceVisible ? "visible" : "missing",
      });
      if (!workspaceVisible) {
        result.failures.push(`Expected ${route} to show ${workspaceSelector}.`);
      }
      if (leadWorkspace === "documents") {
        const uploadDocumentVisible = await page
          .getByRole("button", { name: "Upload Document", exact: true })
          .first()
          .isVisible({ timeout: 1_000 })
          .catch(() => false);
        result.checks.push({
          kind: "sales",
          name: "Sales documents workspace exposes upload action",
          status: uploadDocumentVisible ? "visible" : "missing",
        });
        if (!uploadDocumentVisible) {
          result.failures.push(`Expected ${route} to expose the Upload Document action.`);
        }
      }
      if (leadWorkspace === "pipeline") {
        const readinessCardVisible = await page
          .getByText("Conversion Readiness", { exact: true })
          .first()
          .isVisible({ timeout: 1_000 })
          .catch(() => false);
        result.checks.push({
          kind: "sales",
          name: "Sales pipeline workspace exposes conversion readiness",
          status: readinessCardVisible ? "visible" : "missing",
        });
        if (!readinessCardVisible) {
          result.failures.push(`Expected ${route} to show conversion readiness.`);
        }
      }
      if (leadWorkspace === "touchpoints") {
        const addVisitVisible = await page
          .getByRole("button", { name: /Add Visit \/ Follow-Up|Update Visit/ })
          .first()
          .isVisible({ timeout: 1_000 })
          .catch(() => false);
        result.checks.push({
          kind: "sales",
          name: "Sales touchpoints workspace exposes visit form",
          status: addVisitVisible ? "visible" : "missing",
        });
        if (!addVisitVisible) {
          result.failures.push(`Expected ${route} to expose the visit/follow-up form.`);
        }
      }
      await closeOverlayIfPresent(page);
    }

    if (leadWorkspace === "quote") {
      const unifiedWorkspaceVisible = await page
        .locator("#sales-quote-workspace")
        .first()
        .isVisible({ timeout: 1_000 })
        .catch(() => false);
      const retiredQuoteDialogVisible = await page
        .getByRole("dialog", { name: /Quote Workspace/ })
        .first()
        .isVisible({ timeout: 1_000 })
        .catch(() => false);
      result.checks.push({
        kind: "sales",
        name: "Quote workspace deep link opens unified workspace",
        status: unifiedWorkspaceVisible ? "visible" : "missing",
      });
      result.checks.push({
        kind: "sales",
        name: "Retired quote workspace modal absent",
        status: retiredQuoteDialogVisible ? "visible" : "absent",
      });
      if (!unifiedWorkspaceVisible) {
        result.failures.push(`Expected ${route} to show the unified quote workspace.`);
      }
      if (retiredQuoteDialogVisible) {
        result.failures.push(`Expected ${route} to avoid opening the retired quote workspace modal.`);
      }
      if (result.dataContext.lostSalesLeadId && route.includes(`leadId=${result.dataContext.lostSalesLeadId}`)) {
        const reopenQuoteVisible = await page
          .getByRole("button", { name: "Reopen Quote", exact: true })
          .first()
          .isVisible({ timeout: 1_000 })
          .catch(() => false);
        const lostStatusVisible = await page
          .getByText("Lost", { exact: true })
          .first()
          .isVisible({ timeout: 1_000 })
          .catch(() => false);
        result.checks.push({
          kind: "sales",
          name: "Lost quote workspace exposes reopen path",
          status: lostStatusVisible && reopenQuoteVisible ? "visible" : "missing",
        });
        if (!lostStatusVisible || !reopenQuoteVisible) {
          result.failures.push(`Expected ${route} lost quote workspace to show Lost status and Reopen Quote.`);
        }
      }
    }

    for (const tabLabel of [
      "Overview",
      "Customer",
      "Work Scope",
      "Materials",
      "Pricing",
      "Documents",
      "Approval",
      "Handoff",
      "History",
    ]) {
      await verifyOneButtonFromNames(
        page,
        [`Open Quote ${tabLabel} tab`, `Showing Quote ${tabLabel} tab`],
        result,
        `Quote ${tabLabel} tab`
      );
    }
    const openedApproval =
      (await clickUniqueButton(page, "Record Approval", result, { optional: true })) ||
      (await clickUniqueButton(page, "Approval Saved", result, { optional: true }));
    if (openedApproval) {
      const approvalModalVisible = await page
        .getByRole("dialog", { name: /Quote approval|Approve quote/i })
        .first()
        .isVisible({ timeout: 1_000 })
        .catch(() => false);
      result.checks.push({
        kind: "sales",
        name: "Quote approval action opens approval modal",
        status: approvalModalVisible ? "visible" : "missing",
      });
      if (!approvalModalVisible) {
        result.failures.push(`Expected ${route} quote approval action to open the approval modal.`);
      }
      await closeOverlayIfPresent(page);
    }
    const pricingTabButton = page
      .getByRole("button", { name: /Open Quote Pricing tab|Showing Quote Pricing tab/ })
      .first();
    if (await pricingTabButton.isVisible({ timeout: 1_000 }).catch(() => false)) {
      await pricingTabButton.click({ timeout: SAFE_TIMEOUT_MS });
      const editPricing = page.getByText("Edit Pricing", { exact: true }).first();
      if (await editPricing.isVisible({ timeout: 1_000 }).catch(() => false)) {
        await editPricing.click({ timeout: SAFE_TIMEOUT_MS });
        const quoteTotalModalVisible = await page
          .getByRole("dialog", { name: /quote total/i })
          .first()
          .isVisible({ timeout: 1_000 })
          .catch(() => false);
        result.checks.push({
          kind: "sales",
          name: "Edit Pricing opens quote total modal",
          status: quoteTotalModalVisible ? "visible" : "missing",
        });
        if (!quoteTotalModalVisible) {
          result.failures.push(`Expected ${route} Edit Pricing to open the quote total modal.`);
        }
        await closeOverlayIfPresent(page);
      }
    }
    const overviewTabButton = page
      .getByRole("button", { name: /Open Quote Overview tab|Showing Quote Overview tab/ })
      .first();
    if (await overviewTabButton.isVisible({ timeout: 1_000 }).catch(() => false)) {
      await overviewTabButton.click({ timeout: SAFE_TIMEOUT_MS });
      const roomsAreasHeaderVisible = await page
        .getByText("Rooms / Areas", { exact: true })
        .first()
        .isVisible({ timeout: 1_000 })
        .catch(() => false);
      const retiredAreaNotesHeaderVisible = await page
        .getByText("Area / Notes", { exact: true })
        .first()
        .isVisible({ timeout: 1_000 })
        .catch(() => false);
      result.checks.push({
        kind: "sales",
        name: "Work order preview uses rooms/areas wording",
        status: roomsAreasHeaderVisible && !retiredAreaNotesHeaderVisible ? "clear" : "needs-review",
      });
      if (!roomsAreasHeaderVisible || retiredAreaNotesHeaderVisible) {
        result.failures.push(`Expected ${route} work-order preview to label the column Rooms / Areas, not Area / Notes.`);
      }
      const retiredAddMaterialButtonVisible = await page
        .getByRole("button", { name: "Add Material", exact: true })
        .first()
        .isVisible({ timeout: 1_000 })
        .catch(() => false);
      const addMaterialButton = page.getByRole("button", { name: "Attach Material", exact: true }).first();
      if (await addMaterialButton.isVisible({ timeout: 1_000 }).catch(() => false)) {
        await addMaterialButton.click({ timeout: SAFE_TIMEOUT_MS });
        const materialModalVisible = await page
          .getByRole("dialog", { name: /Attach material to work order/i })
          .first()
          .isVisible({ timeout: 1_000 })
          .catch(() => false);
        result.checks.push({
          kind: "sales",
          name: "Attach Material opens quote line editor",
          status: materialModalVisible && !retiredAddMaterialButtonVisible ? "visible" : "missing",
        });
        if (!materialModalVisible || retiredAddMaterialButtonVisible) {
          result.failures.push(`Expected ${route} Attach Material to open the quote line editor modal without the retired Add Material label.`);
        }
        if (materialModalVisible) {
          const attachWorkOrderVisible = await page
            .getByText("Attach to Work Order", { exact: true })
            .first()
            .isVisible({ timeout: 1_000 })
            .catch(() => false);
          const productStyleColorVisible = await page
            .getByText("Product / Style / Color", { exact: true })
            .first()
            .isVisible({ timeout: 1_000 })
            .catch(() => false);
          const retiredProductColorVisible = await page
            .getByText("Product / Color", { exact: true })
            .first()
            .isVisible({ timeout: 1_000 })
            .catch(() => false);
          const areaLabelVisible = await page
            .getByText("Area / Room", { exact: true })
            .first()
            .isVisible({ timeout: 1_000 })
            .catch(() => false);
          const lineNoteLabelVisible = await page
            .getByText("Line Note", { exact: true })
            .first()
            .isVisible({ timeout: 1_000 })
            .catch(() => false);
          const retiredScopeNotesVisible = await page
            .getByText("Scope / Notes", { exact: true })
            .first()
            .isVisible({ timeout: 1_000 })
            .catch(() => false);
          result.checks.push({
            kind: "sales",
            name: "Quote line editor separates area and note fields",
            status:
              attachWorkOrderVisible &&
              productStyleColorVisible &&
              !retiredProductColorVisible &&
              areaLabelVisible &&
              lineNoteLabelVisible &&
              !retiredScopeNotesVisible
                ? "visible"
                : "missing",
          });
          if (
            !attachWorkOrderVisible ||
            !productStyleColorVisible ||
            retiredProductColorVisible ||
            !areaLabelVisible ||
            !lineNoteLabelVisible ||
            retiredScopeNotesVisible
          ) {
            result.failures.push(`Expected ${route} quote line editor to show Attach to Work Order, Product / Style / Color, plus separate Area / Room and Line Note fields.`);
          }
        }
        await closeOverlayIfPresent(page);
      } else {
        result.failures.push(`Expected ${route} to expose Attach Material from the quote overview.`);
      }

      if (result.dataContext.detailSalesLeadHasQuoteLine) {
        const removeQuoteLineButton = page.locator('button[aria-label^="Delete quote line"]').first();
        const removeQuoteLineVisible = await removeQuoteLineButton
          .isVisible({ timeout: 1_000 })
          .catch(() => false);
        result.checks.push({
          kind: "sales",
          name: "Quote lines expose delete action",
          status: removeQuoteLineVisible ? "visible" : "missing",
        });
        if (!removeQuoteLineVisible) {
          result.failures.push(`Expected ${route} quote lines to expose a Delete action for mistaken lines.`);
        } else {
          await removeQuoteLineButton.click({ timeout: SAFE_TIMEOUT_MS });
          const removeModalVisible = await page
            .getByRole("dialog", { name: /Delete Quote Line/i })
            .first()
            .isVisible({ timeout: 1_000 })
            .catch(() => false);
          const removeConfirmVisible = await page
            .getByRole("button", { name: "Delete Line", exact: true })
            .first()
            .isVisible({ timeout: 1_000 })
            .catch(() => false);
          result.checks.push({
            kind: "sales",
            name: "Delete quote line opens confirmation",
            status: removeModalVisible && removeConfirmVisible ? "visible" : "missing",
          });
          if (!removeModalVisible || !removeConfirmVisible) {
            result.failures.push(`Expected ${route} Delete quote line to open a confirmation before changing data.`);
          }
          await closeOverlayIfPresent(page);
        }
      }
    }
    if (await clickUniqueAction(page, "Preview Quote", result, { optional: true })) {
      const quotePrintSaveVisible = await page
        .getByRole("button", { name: "Print / Save PDF", exact: true })
        .first()
        .isVisible({ timeout: 1_000 })
        .catch(() => false);
      const retiredPrintQuoteVisible = await page
        .getByRole("button", { name: "Print Quote", exact: true })
        .first()
        .isVisible({ timeout: 1_000 })
        .catch(() => false);
      result.checks.push({
        kind: "quote-preview",
        name: "Quote preview uses preview-first print wording",
        status: quotePrintSaveVisible && !retiredPrintQuoteVisible ? "visible" : "missing",
      });
      if (!quotePrintSaveVisible || retiredPrintQuoteVisible) {
        result.failures.push(`Expected ${route} quote preview to show Print / Save PDF and no Print Quote button.`);
      }
      if (quotePrintSaveVisible) {
        await clickUniqueButton(page, "Print / Save PDF", result, { optional: false });
        await verifyPrintablePreviewVisible(page, result, "quote preview Print / Save PDF");
      }
      await closeOverlayIfPresent(page);
      await closeOverlayIfPresent(page);
    }
    if (
      (await clickUniqueButton(page, "Add / Edit Lines", result, { optional: true })) ||
      (await clickUniqueButton(page, "Edit Quote Lines", result, { optional: true }))
    ) {
      await closeOverlayIfPresent(page);
    }
  }

  if (route === "/schedule") {
    await clickUniqueButton(page, "Today", result, { optional: true, allowMultiple: true });
    const weekModeVisible = await page
      .getByText("Week", { exact: true })
      .first()
      .isVisible({ timeout: 1_000 })
      .catch(() => false);
    result.checks.push({ kind: "schedule-mode", name: "Week", status: weekModeVisible ? "visible" : "missing" });
    const verboseScheduleHeaderVisible = await page
      .getByText(/Monday,\s+\w+\s+\d{1,2},\s+\d{4}\s+to\s+Saturday,/)
      .first()
      .isVisible({ timeout: 1_000 })
      .catch(() => false);
    const compactScheduleMetricsVisible = await Promise.all(
      ["Work", "CPT", "HSF"].map((label) =>
        page.getByText(label, { exact: true }).first().isVisible({ timeout: 1_000 }).catch(() => false)
      )
    );
    result.checks.push({
      kind: "schedule",
      name: "Schedule header uses compact metrics",
      status: !verboseScheduleHeaderVisible && compactScheduleMetricsVisible.every(Boolean) ? "compact" : "verbose",
    });
    if (verboseScheduleHeaderVisible || !compactScheduleMetricsVisible.every(Boolean)) {
      result.failures.push("Expected /schedule to use the compact Work/CPT/HSF header without verbose date-range copy.");
    }
  }

  if (route === "/dispatch") {
    const tersePacketButtonVisible = await page
      .getByRole("button", { name: "Packet", exact: true })
      .first()
      .isVisible({ timeout: 1_000 })
      .catch(() => false);
    result.checks.push({
      kind: "dispatch",
      name: "Dispatch packet actions use preview wording",
      status: tersePacketButtonVisible ? "terse" : "clear",
    });
    if (tersePacketButtonVisible) {
      result.failures.push("Expected /dispatch packet buttons to read Preview Packet, not Packet.");
    }
  }

  if (route === "/calls?tab=followups") {
    const ambiguousDoneButtonVisible = await page
      .getByRole("button", { name: "Done", exact: true })
      .first()
      .isVisible({ timeout: 1_000 })
      .catch(() => false);
    const logContactButtonVisible = await page
      .getByRole("button", { name: "Log Contact", exact: true })
      .first()
      .isVisible({ timeout: 1_000 })
      .catch(() => false);
    const directClearButtonVisible = await page
      .getByRole("button", { name: "Clear From Calls", exact: true })
      .first()
      .isVisible({ timeout: 1_000 })
      .catch(() => false);
    result.checks.push({
      kind: "calls",
      name: "Follow-up queue records contact outcomes",
      status:
        !ambiguousDoneButtonVisible && logContactButtonVisible && !directClearButtonVisible
          ? "clear"
          : "needs-review",
      logContactButtonVisible,
      directClearButtonVisible,
    });
    if (ambiguousDoneButtonVisible) {
      result.failures.push("Expected Calls follow-up action to avoid ambiguous Done wording.");
    }
    if (!logContactButtonVisible || directClearButtonVisible) {
      result.failures.push("Expected Calls follow-up detail to use Log Contact instead of direct Clear From Calls.");
    }
  }

  if (route === "/jobs" || route.startsWith("/jobs?view=")) {
    const awaitingMaterialQueueVisible = await page
      .getByRole("link", { name: /Awaiting Material/i })
      .first()
      .isVisible({ timeout: 1_000 })
      .catch(() => false);
    const retiredAddMaterialLinkVisible = await page
      .getByRole("link", { name: "Add material", exact: true })
      .first()
      .isVisible({ timeout: 1_000 })
      .catch(() => false);
    const retiredAddMaterialButtonVisible = await page
      .getByRole("button", { name: "Add material", exact: true })
      .first()
      .isVisible({ timeout: 1_000 })
      .catch(() => false);
    const terseAssignButtonVisible = await page
      .getByRole("button", { name: "Assign", exact: true })
      .first()
      .isVisible({ timeout: 1_000 })
      .catch(() => false);

    result.checks.push({
      kind: "jobs",
      name: "Jobs list keeps Awaiting Material queue visible",
      status: awaitingMaterialQueueVisible ? "visible" : "missing",
    });
    result.checks.push({
      kind: "jobs",
      name: "Jobs list uses explicit repair action wording",
      status: retiredAddMaterialLinkVisible || retiredAddMaterialButtonVisible || terseAssignButtonVisible ? "terse" : "clear",
    });
    if (!awaitingMaterialQueueVisible) {
      result.failures.push("Expected jobs list to keep Awaiting Material visible as a stable work queue.");
    }
    if (retiredAddMaterialLinkVisible || retiredAddMaterialButtonVisible) {
      result.failures.push("Expected jobs list material repair actions to read Add material line, not Add material.");
    }
    if (terseAssignButtonVisible) {
      result.failures.push("Expected jobs list installer repair actions to read Assign installer, not Assign.");
    }
  }

  if (route === "/jobs?view=awaiting-material") {
    if (result.dataContext.awaitingMaterialJobs === 0) {
      result.checks.push({
        kind: "data-backed-action",
        name: "Receive material",
        status: "not-applicable",
        detail: "0 awaiting-material jobs in the current database.",
      });
    } else if (await clickUniqueButton(page, "Receive material", result, { optional: true, allowMultiple: true })) {
      const receiveMaterialModalVisible = await page
        .getByRole("dialog", { name: /Receive Material/ })
        .first()
        .isVisible({ timeout: 1_000 })
        .catch(() => false);
      result.checks.push({
        kind: "jobs",
        name: "Receive material opens confirmation modal",
        status: receiveMaterialModalVisible ? "visible" : "missing",
      });
      if (!receiveMaterialModalVisible) {
        result.failures.push("Expected Receive material to open a confirmation modal before mutating the job.");
      }
      await closeOverlayIfPresent(page);
    }
  }

  if (route.startsWith("/installer-pay")) {
    if (await clickUniqueAction(page, "Review Payroll", result, { optional: true })) {
      if (await clickUniqueButton(page, "Preview Bill", result, { optional: true })) {
        await verifyPrintablePreviewVisible(page, result, "installer pay Preview Bill");
        await closeOverlayIfPresent(page);
      }
      await closeOverlayIfPresent(page);
    }
    if (route.includes("periodEnd") && await clickUniqueAction(page, "Review", result, { optional: true, allowMultiple: true })) {
      if (await clickUniqueButton(page, "Preview Bill", result, { optional: true })) {
        await verifyPrintablePreviewVisible(page, result, "installer pay row Preview Bill");
        await closeOverlayIfPresent(page);
      }
      await closeOverlayIfPresent(page);
    }
  }

  if (/^\/installers\/[^/?]+/.test(route) && route !== "/installers/new") {
    const routeUrl = new URL(route, result.baseUrl);
    const activeTabId = routeUrl.searchParams.get("tab") || "profile";
    for (const label of ["Profile", "Financials", "Documents"]) {
      const tabId = label.toLowerCase();
      const actionName = `${activeTabId === tabId ? "Showing" : "Open"} installer ${label} tab`;
      const tabVisible = await page
        .getByRole("link", { name: actionName, exact: true })
        .first()
        .isVisible({ timeout: 1_000 })
        .catch(() => false);
      result.checks.push({
        kind: "installer-profile",
        name: actionName,
        status: tabVisible ? "visible" : "missing",
      });
      if (!tabVisible) result.failures.push(`Expected ${route} to expose ${actionName}.`);
    }

    if (activeTabId === "profile") {
      const profileCards = await Promise.all(
        ["Certifications / Docs", "Compliance / Setup", "Current Workload"].map(async (label) => ({
          label,
          visible: await page
            .getByText(label, { exact: true })
            .first()
            .isVisible({ timeout: 1_000 })
            .catch(() => false),
        }))
      );
      const missingCards = profileCards.filter((entry) => !entry.visible).map((entry) => entry.label);
      result.checks.push({
        kind: "installer-profile",
        name: "Installer profile launch cards",
        status: missingCards.length === 0 ? "visible" : "missing",
        missingCards,
      });
      if (missingCards.length > 0) {
        result.failures.push(`Expected ${route} to show launch-ready installer cards: ${missingCards.join(", ")}.`);
      }
    }

    if (activeTabId === "financials") {
      const recentPayRowsVisible = await page
        .getByText("Recent Pay Rows", { exact: true })
        .first()
        .isVisible({ timeout: 1_000 })
        .catch(() => false);
      const workOrderHeaderVisible = await page
        .getByText("Work Order", { exact: true })
        .first()
        .isVisible({ timeout: 1_000 })
        .catch(() => false);
      const payLinesHeaderVisible = await page
        .getByText("Pay Lines", { exact: true })
        .first()
        .isVisible({ timeout: 1_000 })
        .catch(() => false);
      const retiredDescriptionNotesVisible = await page
        .getByText("Description / Notes", { exact: true })
        .first()
        .isVisible({ timeout: 1_000 })
        .catch(() => false);
      result.checks.push({
        kind: "installer-financials",
        name: "Recent pay rows use compact bill-line headers",
        status:
          recentPayRowsVisible && workOrderHeaderVisible && payLinesHeaderVisible && !retiredDescriptionNotesVisible
            ? "clean"
            : "needs-review",
      });
      if (!recentPayRowsVisible || !workOrderHeaderVisible || !payLinesHeaderVisible || retiredDescriptionNotesVisible) {
        result.failures.push(`Expected ${route} Recent Pay Rows to use Work Order / Pay Lines headers.`);
      }
    }
  }

  if (route === "/financials") {
    const financialImportHeadingVisible = await page
      .getByText("Import Xero financial records", { exact: true })
      .first()
      .isVisible({ timeout: 1_000 })
      .catch(() => false);
    const chooseFinancialCsvVisible = await page
      .getByText("Choose financial CSV", { exact: true })
      .first()
      .isVisible({ timeout: 1_000 })
      .catch(() => false);
    const retiredBalanceImportVisible = await page
      .getByText("Import balances from CSV", { exact: true })
      .first()
      .isVisible({ timeout: 1_000 })
      .catch(() => false);
    result.checks.push({
      kind: "financials",
      name: "Xero import is labeled financial-record-only",
      status:
        financialImportHeadingVisible && chooseFinancialCsvVisible && !retiredBalanceImportVisible
          ? "clear"
          : "unclear",
    });
    if (!financialImportHeadingVisible || !chooseFinancialCsvVisible || retiredBalanceImportVisible) {
      result.failures.push("Expected /financials Xero import to use financial-record-only wording.");
    }

    const weeklyPayReviewVisible = await page
      .getByText("Weekly pay review", { exact: true })
      .first()
      .isVisible({ timeout: 1_000 })
      .catch(() => false);
    const installerBillStatusOptions = await page
      .locator('select[aria-label="Installer bill status"]')
      .textContent({ timeout: 1_000 })
      .then((value) => value || "")
      .catch(() => "");
    const activeBillsVisible = installerBillStatusOptions.includes("Active bills");
    const retiredWeekEndingBillsVisible = await page
      .getByText("Week-ending bills", { exact: true })
      .first()
      .isVisible({ timeout: 1_000 })
      .catch(() => false);
    const retiredAllStatusesVisible = installerBillStatusOptions.includes("All statuses");
    result.checks.push({
      kind: "financials",
      name: "Installer bills are week-first with launch status filters",
      status:
        weeklyPayReviewVisible && activeBillsVisible && !retiredWeekEndingBillsVisible && !retiredAllStatusesVisible
          ? "clear"
          : "unclear",
    });
    if (!weeklyPayReviewVisible || !activeBillsVisible || retiredWeekEndingBillsVisible || retiredAllStatusesVisible) {
      result.failures.push("Expected /financials installer bills to use weekly pay review wording and launch status filters.");
    }

    const originalUrl = page.url();
    if (await clickUniqueAction(page, "Open Pay Review", result, { optional: true })) {
      await page.waitForTimeout(300);
      result.checks.push({ kind: "navigation", name: "Open Pay Review", url: page.url() });
      await page.goto(originalUrl, { waitUntil: "networkidle", timeout: SAFE_TIMEOUT_MS });
    }
  }

  if (route === "/purchase-orders") {
    const poContextLinkCount = await page.locator('a[href*="tab=workorders"][href*="po="]').count();
    result.checks.push({
      kind: "po-context",
      name: "PO index work-order links include selected PO",
      status: poContextLinkCount > 0 ? "visible" : "missing",
      count: poContextLinkCount,
    });
    if (poContextLinkCount === 0) {
      result.failures.push("Expected /purchase-orders to link PO rows with a selected po= query parameter.");
    }
  }

  if (route === "/reports") {
    const retiredWaiversReportVisible = await page
      .getByText("Waivers", { exact: true })
      .first()
      .isVisible({ timeout: 1_000 })
      .catch(() => false);
    result.checks.push({
      kind: "reports",
      name: "Waivers report is not in launch report library",
      status: retiredWaiversReportVisible ? "visible" : "retired",
    });
    if (retiredWaiversReportVisible) {
      result.failures.push("Expected /reports to keep waiver follow-up out of the report library.");
    }

    const retiredTopExportVisible = await page
      .getByRole("button", { name: "Export PDF", exact: true })
      .first()
      .isVisible({ timeout: 1_000 })
      .catch(() => false);
    const retiredViewDetailsVisible = await page
      .getByRole("button", { name: "View Details", exact: true })
      .first()
      .isVisible({ timeout: 1_000 })
      .catch(() => false);
    const reportExportButtons = await Promise.all(
      ["Excel", "PDF", "CSV"].map(async (name) => ({
        name,
        visible: await page
          .getByRole("button", { name, exact: true })
          .first()
          .isVisible({ timeout: 1_000 })
          .catch(() => false),
      }))
    );
    const missingReportExports = reportExportButtons.filter((entry) => !entry.visible).map((entry) => entry.name);
    result.checks.push({
      kind: "reports",
      name: "Reports use one export action group",
      status:
        !retiredTopExportVisible && !retiredViewDetailsVisible && missingReportExports.length === 0
          ? "clean"
          : "needs-review",
      missingReportExports,
    });
    if (retiredTopExportVisible || retiredViewDetailsVisible || missingReportExports.length > 0) {
      result.failures.push("Expected /reports to retire View Details/top Export PDF and keep Excel/PDF/CSV export buttons together.");
    }

    const reportPoLinkCount = await page.locator('a[href*="tab=workorders"][href*="po="]').count();
    result.checks.push({
      kind: "po-context",
      name: "Reports work-order links include selected PO",
      status: reportPoLinkCount > 0 ? "visible" : "missing",
      count: reportPoLinkCount,
    });
    if (reportPoLinkCount === 0) {
      result.failures.push("Expected /reports work-order rows to link with a selected po= query parameter.");
    }
  }

  if (route === "/admin") {
    if (await clickUniqueButton(page, "Add User", result, { optional: true })) {
      await closeOverlayIfPresent(page);
    }
  }
}

async function signInIfConfigured(page, baseUrl, result) {
  const provisionedCredentials = await provisionLaunchTestUser(result);
  const email =
    provisionedCredentials?.email ||
    process.env.PORTAL_TEST_EMAIL ||
    process.env.NEXT_STEP_TEST_EMAIL ||
    "";
  const password =
    provisionedCredentials?.password ||
    process.env.PORTAL_TEST_PASSWORD ||
    process.env.NEXT_STEP_TEST_PASSWORD ||
    "";

  await page.goto(joinUrl(baseUrl, "/login"), { waitUntil: "networkidle", timeout: SAFE_TIMEOUT_MS });
  await verifyNoCrash(page, "/login", result);

  if (!email || !password) {
    result.authenticated = false;
    result.skippedAuthenticatedChecks =
      "Set PORTAL_TEST_EMAIL and PORTAL_TEST_PASSWORD to run authenticated click-through checks.";
    return false;
  }

  await page.locator('input[name="email"]').fill(email, { timeout: SAFE_TIMEOUT_MS });
  await page.locator('input[name="password"]').fill(password, { timeout: SAFE_TIMEOUT_MS });
  await Promise.allSettled([
    page.waitForURL((url) => url.pathname !== "/login", { timeout: SAFE_TIMEOUT_MS, waitUntil: "networkidle" }),
    page.getByRole("button", { name: "Sign In", exact: true }).click({ timeout: SAFE_TIMEOUT_MS }),
  ]);

  if (new URL(page.url()).pathname === "/login") {
    const screenshot = await snapshotPage(page, "login-failed");
    result.failures.push(`Configured login did not leave /login. Screenshot: ${screenshot}`);
    return false;
  }

  result.authenticated = true;
  return true;
}

await loadEnvFile();
await fs.mkdir(artifactDir, { recursive: true });

const baseUrl = getArgValue("--base-url") || process.env.LAUNCH_BASE_URL || DEFAULT_BASE_URL;
const requireAuth = hasArg("--require-auth") || process.env.LAUNCH_BROWSER_REQUIRE_AUTH === "true";
const headed = hasArg("--headed") || process.env.LAUNCH_BROWSER_HEADED === "true";

const result = {
  baseUrl,
  authenticated: false,
  skippedAuthenticatedChecks: "",
  provisionedTestUser: null,
  pages: [],
  checks: [],
  actionInventory: [],
  dataContext: {
    installerPayPeriodEnd: null,
    awaitingMaterialJobs: null,
    detailJobId: null,
    detailJobPoNumber: null,
    detailCustomerId: null,
    detailInstallerId: null,
    detailSalesLeadId: null,
    lostSalesLeadId: null,
  },
  warnings: [],
  failures: [],
};

const browser = await launchBrowser(headed);
const context = await browser.newContext({
  ignoreHTTPSErrors: true,
  viewport: { width: 1407, height: 720 },
});
const page = await context.newPage();

page.on("pageerror", (error) => {
  result.failures.push(`Browser page error: ${error.message}`);
});
page.on("console", (message) => {
  if (message.type() === "error") result.warnings.push(`Console error: ${message.text()}`);
});
page.on("response", (response) => {
  if (response.status() >= 400) {
    result.warnings.push(`HTTP ${response.status()}: ${response.url()}`);
  }
});

try {
  const authenticated = await signInIfConfigured(page, baseUrl, result);
  if (!authenticated) {
    if (requireAuth) {
      result.failures.push("Authenticated click-through was required, but no working test login was available.");
    }
  } else {
    const baseRoutes = [
      "/",
      "/sales",
      "/sales?newLead=1",
      "/sales?newQuote=1",
      "/customers",
      "/customers/new",
      "/calls",
      "/calls?tab=followups",
      "/schedule",
      "/dispatch",
      "/jobs",
      "/jobs?view=awaiting-material",
      "/jobs/new",
      "/documents",
      "/installers",
      "/installers/new",
      "/installer-pay",
      "/financials",
      "/reports",
      "/admin",
      "/settings",
      "/purchase-orders",
      "/closeout",
    ];
    const routes = [...baseRoutes, ...(await getDataBackedRoutes(result))];

    for (const route of routes) {
      await page.goto(joinUrl(baseUrl, route), { waitUntil: "networkidle", timeout: SAFE_TIMEOUT_MS });
      await verifyNoCrash(page, route, result);
      await recordVisibleActions(page, route, result);
      await verifyRouteActions(page, route, result);
      await closeOverlayIfPresent(page);
      await verifyHeaderQuickAdd(page, result);
      await closeOverlayIfPresent(page);
    }
  }
} finally {
  await browser.close();
}

const summaryPath = path.join(artifactDir, `summary-${new Date().toISOString().replace(/[:.]/g, "-")}.json`);
await fs.writeFile(summaryPath, `${JSON.stringify(result, null, 2)}\n`);

console.log(
  JSON.stringify(
    {
      summaryPath,
      baseUrl: result.baseUrl,
      authenticated: result.authenticated,
      skippedAuthenticatedChecks: result.skippedAuthenticatedChecks || null,
      checkedPages: result.pages.length,
      checks: result.checks.length,
      warnings: result.warnings.length,
      failures: result.failures,
    },
    null,
    2
  )
);

if (result.failures.length > 0) {
  process.exitCode = 1;
}
