import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const srcRoot = path.join(repoRoot, "src");
const scriptsRoot = path.join(repoRoot, "scripts");
const sourceRoots = ["components", "lib"].map((entry) => path.join(srcRoot, entry));
const extensions = [".ts", ".tsx", ".js", ".jsx"];
const allowedTopLevelMaintenanceScripts = new Set([
  "audit-launch-actions.mjs",
  "audit-qa-test-data.mjs",
  "audit-runtime-hygiene.mjs",
  "apply-qa-workflow-mutations.mjs",
  "audit-source-inventory.mjs",
  "build-customer-leave-behind.mjs",
  "clean-qa-seed-notes.mjs",
  "create-disposable-lost-quote-lead.mjs",
  "import-xero-financial-records.mjs",
  "local-preview.mjs",
  "reset-qa-workflow-mutation-targets.mjs",
  "seed-installer-pay-starter-rates.mjs",
  "seed-installers-from-contacts.mjs",
  "seed-qa-workflow-jobs.mjs",
  "verify-launch-clickthrough.mjs",
  "verify-launch-routes.mjs",
  "verify-launch-schema.mjs",
  "verify-local-export-files.mjs",
  "verify-qa-workflow-jobs.mjs",
  "verify-qa-workflow-mutations.mjs",
]);

function walkFiles(dir) {
  if (!fs.existsSync(dir)) return [];

  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) return walkFiles(fullPath);
    return /\.(tsx?|jsx?)$/.test(entry.name) ? [fullPath] : [];
  });
}

function relativePath(filePath) {
  return path.relative(repoRoot, filePath).replace(/\\/g, "/");
}

function resolveImport(specifier, importerPath) {
  let basePath = null;

  if (specifier.startsWith("@/")) {
    basePath = path.join(srcRoot, specifier.slice(2));
  } else if (specifier.startsWith(".")) {
    basePath = path.resolve(path.dirname(importerPath), specifier);
  }

  if (!basePath) return null;

  const candidates = [];
  if (path.extname(basePath)) {
    candidates.push(basePath);
  } else {
    for (const extension of extensions) candidates.push(`${basePath}${extension}`);
    for (const extension of extensions) candidates.push(path.join(basePath, `index${extension}`));
  }

  return candidates.find((candidate) => fs.existsSync(candidate)) ?? null;
}

function collectImports(filePath) {
  const source = fs.readFileSync(filePath, "utf8");
  const imported = [];
  const patterns = [
    /(?:import|export)\s+(?:[\s\S]*?\s+from\s+)?["']([^"']+)["']/g,
    /import\(\s*["']([^"']+)["']\s*\)/g,
  ];

  for (const pattern of patterns) {
    for (const match of source.matchAll(pattern)) {
      const resolved = resolveImport(match[1], filePath);
      if (resolved) imported.push(path.normalize(resolved));
    }
  }

  return imported;
}

const allSourceFiles = walkFiles(srcRoot);
const sharedFiles = allSourceFiles.filter((filePath) =>
  sourceRoots.some((root) => filePath.startsWith(`${root}${path.sep}`))
);
const importedFiles = new Set(allSourceFiles.flatMap(collectImports));
const topLevelMaintenanceScripts = fs
  .readdirSync(scriptsRoot, { withFileTypes: true })
  .filter((entry) => entry.isFile() && entry.name.endsWith(".mjs"))
  .map((entry) => entry.name)
  .sort();
const unexpectedTopLevelMaintenanceScripts = topLevelMaintenanceScripts.filter(
  (fileName) => !allowedTopLevelMaintenanceScripts.has(fileName)
);
const packageJson = JSON.parse(fs.readFileSync(path.join(repoRoot, "package.json"), "utf8"));
const packageScriptEntries = Object.entries(packageJson.scripts ?? {});
const packageScriptsUsingHistoricalCleanup = packageScriptEntries
  .filter(([, command]) => /\bscripts[\\/]historical-cleanup[\\/]/.test(String(command)))
  .map(([name, command]) => ({ name, command }));

const unusedSharedFiles = sharedFiles
  .filter((filePath) => !importedFiles.has(path.normalize(filePath)))
  .map(relativePath)
  .sort();

if (unusedSharedFiles.length > 0) {
  console.error(
    JSON.stringify(
      {
        unusedSharedFiles,
        detail: "Shared src/components and src/lib files should be imported by launch code or removed.",
      },
      null,
      2
    )
  );
  process.exit(1);
}

if (unexpectedTopLevelMaintenanceScripts.length > 0 || packageScriptsUsingHistoricalCleanup.length > 0) {
  console.error(
    JSON.stringify(
      {
        unexpectedTopLevelMaintenanceScripts,
        packageScriptsUsingHistoricalCleanup,
        detail:
          "Top-level scripts should be launch/runtime tools only. Historical cleanup scripts must stay under scripts/historical-cleanup and out of package scripts.",
      },
      null,
      2
    )
  );
  process.exit(1);
}

console.log(
  JSON.stringify(
    {
      unusedSharedFiles: [],
      checkedSharedFiles: sharedFiles.length,
      checkedTopLevelMaintenanceScripts: topLevelMaintenanceScripts.length,
    },
    null,
    2
  )
);
