import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const sourceRoot = path.join(repoRoot, "src");

const bannedPatterns = [
  {
    kind: "console-log",
    pattern: /\bconsole\.log\s*\(/g,
    detail: "Use intentional UI feedback or structured error handling instead of runtime console.log.",
  },
  {
    kind: "debugger",
    pattern: /\bdebugger\b/g,
    detail: "Debugger statements should not ship in launch runtime code.",
  },
  {
    kind: "work-note-marker",
    pattern: /\b(?:TODO|FIXME|XXX|HACK)\b/g,
    detail: "Launch runtime code should not carry unresolved work-note markers.",
  },
  {
    kind: "retired-quote-workspace-copy",
    pattern: /\b(?:quote worksheet|the worksheet|Scope \/ Notes|Click Edit before)\b/g,
    detail: "Use current quote workspace, split scope/note labels, and neutral edit-state copy.",
  },
  {
    kind: "retired-helper-copy",
    pattern: /\b(?:Choose labor, rip\/haul, furniture, prep, repair, and access lines|No installer work appears in the next 14 days|Choose an open balance to review current amounts)\b/g,
    detail: "Keep launch helper copy compact and operational.",
  },
  {
    kind: "browser-alert",
    pattern: /\balert\s*\(/g,
    detail: "Use portal modals/toasts instead of blocking browser alerts.",
  },
  {
    kind: "browser-confirm",
    pattern: /\bconfirm\s*\(/g,
    detail: "Use ConfirmationModal instead of blocking browser confirm prompts.",
  },
];

function walkFiles(dir) {
  if (!fs.existsSync(dir)) return [];

  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) return walkFiles(fullPath);
    return /\.(tsx?|jsx?)$/.test(entry.name) ? [fullPath] : [];
  });
}

function lineNumber(source, index) {
  return source.slice(0, index).split(/\r?\n/).length;
}

function relativePath(filePath) {
  return path.relative(repoRoot, filePath).replace(/\\/g, "/");
}

function scanFile(filePath) {
  const source = fs.readFileSync(filePath, "utf8");
  const findings = [];

  for (const banned of bannedPatterns) {
    for (const match of source.matchAll(banned.pattern)) {
      findings.push({
        kind: banned.kind,
        file: relativePath(filePath),
        line: lineNumber(source, match.index),
        detail: banned.detail,
      });
    }
  }

  return findings;
}

const findings = walkFiles(sourceRoot).flatMap(scanFile);

if (findings.length > 0) {
  console.error(JSON.stringify({ findings }, null, 2));
  process.exit(1);
}

console.log(
  JSON.stringify(
    {
      findings: [],
      scannedRoot: relativePath(sourceRoot),
    },
    null,
    2
  )
);
