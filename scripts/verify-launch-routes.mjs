import { readdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const defaultBaseUrl = process.env.NSF_PORTAL_BASE_URL || "http://127.0.0.1:3002";
const baseUrl = defaultBaseUrl.replace(/\/+$/, "");
const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const appRoot = path.join(repoRoot, "src", "app");

const activeRoutes = [
  "/",
  "/sales",
  "/customers",
  "/calls",
  "/schedule",
  "/dispatch",
  "/jobs",
  "/documents",
  "/installers",
  "/installer-pay",
  "/installer-pay/rates",
  "/financials",
  "/reports",
  "/admin",
  "/settings",
  "/purchase-orders",
  "/closeout",
  "/login",
];

const compatibilityRoutes = [
  { path: "/open-balances", finalPath: "/financials" },
  { path: "/work-tomorrow", finalPath: "/dispatch" },
  { path: "/installer-ops", finalPath: "/installers" },
  { path: "/awaiting-material", finalPath: "/jobs?view=awaiting-material" },
  { path: "/customer-to-call", finalPath: "/jobs?view=needs-contact" },
  { path: "/jobs-to-close-out", finalPath: "/jobs?view=closeout" },
  { path: "/work-orders", finalPath: "/dispatch" },
  { path: "/estimates", finalPath: "/sales" },
];

const retiredRoutes = [
  "/concepts/command-center",
  "/concepts/installer-profile",
  "/inventory",
  "/suppliers",
  "/job-templates",
  "/api/documents/packet-qa",
  "/api/work-orders/work-list",
];

const allowedPageRoutes = new Set([
  ...activeRoutes,
  "/customers/[id]",
  "/customers/new",
  "/installers/[id]",
  "/installers/new",
  "/jobs/[id]",
  "/jobs/new",
]);

const allowedApiRoutes = new Set([
  "/api/address-autocomplete",
  "/api/admin/team",
  "/api/auth/password-reset",
  "/api/documents/installer/[id]",
  "/api/documents/job/[id]",
  "/api/documents/office",
  "/api/documents/sales-lead/[id]",
  "/api/jobs/[id]/customer-documents-email",
  "/api/office-documents/customer-leave-behind",
  "/api/office-documents/subcontractor-agreement",
  "/api/sales/people",
  "/api/work-orders/[id]/packet",
  "/api/work-orders/batch-packets",
  "/api/work-orders/batch-packets/email",
  "/api/work-orders/batch-work-orders",
  "/api/work-orders/mark-dispatched",
]);

async function fetchStatus(path) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20_000);

  try {
    const response = await fetch(`${baseUrl}${path}`, {
      redirect: "follow",
      signal: controller.signal,
    });

    return {
      status: response.status,
      url: response.url,
    };
  } catch (error) {
    return {
      status: null,
      error: error instanceof Error ? error.message : String(error),
    };
  } finally {
    clearTimeout(timeout);
  }
}

function expectedStatusFor(kind) {
  return kind === "retired" ? 404 : 200;
}

async function checkRoute(kind, path) {
  const result = await fetchStatus(path);
  const expectedStatus = expectedStatusFor(kind);

  return {
    kind,
    path,
    expectedStatus,
    ...result,
    pass: result.status === expectedStatus,
  };
}

async function checkCompatibilityRoute({ path, finalPath }) {
  const result = await fetchStatus(path);
  const expectedStatus = expectedStatusFor("compatibility");
  const actualFinalPath = result.url ? `${new URL(result.url).pathname}${new URL(result.url).search}` : null;

  return {
    kind: "compatibility",
    path,
    finalPath,
    actualFinalPath,
    expectedStatus,
    ...result,
    pass: result.status === expectedStatus && actualFinalPath === finalPath,
  };
}

async function collectMatchingFiles(root, fileName) {
  const entries = await readdir(root, { withFileTypes: true });
  const results = [];

  for (const entry of entries) {
    const entryPath = path.join(root, entry.name);

    if (entry.isDirectory()) {
      results.push(...(await collectMatchingFiles(entryPath, fileName)));
      continue;
    }

    if (entry.isFile() && entry.name === fileName) {
      results.push(entryPath);
    }
  }

  return results;
}

function normalizeRouteParts(parts) {
  return parts.filter((part) => part && !(part.startsWith("(") && part.endsWith(")")));
}

function pageRouteFromFile(filePath) {
  const relative = path.relative(appRoot, path.dirname(filePath));
  const parts = normalizeRouteParts(relative.split(path.sep));
  return parts.length === 0 ? "/" : `/${parts.join("/")}`;
}

function apiRouteFromFile(filePath) {
  const relative = path.relative(appRoot, path.dirname(filePath));
  const parts = normalizeRouteParts(relative.split(path.sep));
  return `/${parts.join("/")}`;
}

async function collectRouteInventory() {
  const pageRoutes = (await collectMatchingFiles(appRoot, "page.tsx"))
    .map(pageRouteFromFile)
    .sort();
  const apiRoutes = (await collectMatchingFiles(path.join(appRoot, "api"), "route.ts"))
    .map(apiRouteFromFile)
    .sort();
  const unexpectedPages = pageRoutes.filter((route) => !allowedPageRoutes.has(route));
  const unexpectedApis = apiRoutes.filter((route) => !allowedApiRoutes.has(route));
  const retiredFilesPresent = retiredRoutes.filter((route) => {
    if (route.startsWith("/api/")) return apiRoutes.includes(route);
    return pageRoutes.includes(route);
  });

  return {
    pageRoutes,
    apiRoutes,
    unexpectedPages,
    unexpectedApis,
    retiredFilesPresent,
    pass: unexpectedPages.length === 0 && unexpectedApis.length === 0 && retiredFilesPresent.length === 0,
  };
}

const routeInventory = await collectRouteInventory();
const checks = [
  ...(await Promise.all(activeRoutes.map((path) => checkRoute("active", path)))),
  ...(await Promise.all(compatibilityRoutes.map(checkCompatibilityRoute))),
  ...(await Promise.all(retiredRoutes.map((path) => checkRoute("retired", path)))),
];

const failures = checks.filter((check) => !check.pass);
const routeInventoryFailures = routeInventory.pass
  ? []
  : [
      {
        kind: "route-inventory",
        unexpectedPages: routeInventory.unexpectedPages,
        unexpectedApis: routeInventory.unexpectedApis,
        retiredFilesPresent: routeInventory.retiredFilesPresent,
      },
    ];

const output = {
  baseUrl,
  checked: checks.length,
  failures: [...failures, ...routeInventoryFailures],
  routeInventory,
  checks,
};

if (output.failures.length > 0) {
  console.error(JSON.stringify(output, null, 2));
  process.exit(1);
}

console.log(JSON.stringify(output, null, 2));
