import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const scanRoots = ["src/app", "src/components"].map((entry) => path.join(repoRoot, entry));

function walkFiles(dir) {
  if (!fs.existsSync(dir)) return [];

  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) return walkFiles(fullPath);
    return /\.(tsx|jsx)$/.test(entry.name) ? [fullPath] : [];
  });
}

function lineNumber(source, index) {
  return source.slice(0, index).split(/\r?\n/).length;
}

function relativePath(filePath) {
  return path.relative(repoRoot, filePath).replace(/\\/g, "/");
}

function findOpeningTags(source, tagName) {
  const matches = [];
  const pattern = new RegExp(`<${tagName}\\b`, "g");

  for (const match of source.matchAll(pattern)) {
    let index = match.index + match[0].length;
    let braceDepth = 0;
    let quote = null;

    while (index < source.length) {
      const char = source[index];
      const previous = source[index - 1];

      if (quote) {
        if (char === quote && previous !== "\\") quote = null;
        index += 1;
        continue;
      }

      if (char === '"' || char === "'" || char === "`") {
        quote = char;
        index += 1;
        continue;
      }

      if (char === "{") braceDepth += 1;
      if (char === "}") braceDepth = Math.max(0, braceDepth - 1);

      if (char === ">" && braceDepth === 0) {
        matches.push({
          attrs: source.slice(match.index + match[0].length, index),
          index: match.index,
        });
        break;
      }

      index += 1;
    }
  }

  return matches;
}

function findAllOpeningTags(source) {
  const matches = [];
  const pattern = /<([A-Za-z][A-Za-z0-9.]*)\b/g;

  for (const match of source.matchAll(pattern)) {
    const tagName = match[1];
    let index = match.index + match[0].length;
    let braceDepth = 0;
    let quote = null;

    while (index < source.length) {
      const char = source[index];
      const previous = source[index - 1];

      if (quote) {
        if (char === quote && previous !== "\\") quote = null;
        index += 1;
        continue;
      }

      if (char === '"' || char === "'" || char === "`") {
        quote = char;
        index += 1;
        continue;
      }

      if (char === "{") braceDepth += 1;
      if (char === "}") braceDepth = Math.max(0, braceDepth - 1);

      if (char === ">" && braceDepth === 0) {
        matches.push({
          tagName,
          attrs: source.slice(match.index + match[0].length, index),
          index: match.index,
        });
        break;
      }

      index += 1;
    }
  }

  return matches;
}

function scanFile(filePath) {
  const source = fs.readFileSync(filePath, "utf8");
  const findings = [];

  for (const match of findOpeningTags(source, "button")) {
    const attrs = match.attrs;
    const line = lineNumber(source, match.index);

    if (!/\btype=/.test(attrs)) {
      findings.push({
        kind: "button-missing-type",
        file: relativePath(filePath),
        line,
        detail: "Visible button elements should declare type so forms do not submit accidentally.",
      });
    }

    if (/onClick=\{\s*(?:\(\)\s*=>\s*)?\{\s*\}\s*\}/.test(attrs)) {
      findings.push({
        kind: "button-empty-onclick",
        file: relativePath(filePath),
        line,
        detail: "Button has an empty click handler.",
      });
    }

    if (
      /\btype=\{?["']button["']\}?/.test(attrs) &&
      !/\bon(?:Click|MouseDown|PointerDown)=/.test(attrs)
    ) {
      findings.push({
        kind: "button-without-action",
        file: relativePath(filePath),
        line,
        detail: "Non-submit buttons should have an explicit click/pointer/mouse handler.",
      });
    }
  }

  for (const tag of ["Link", "a"]) {
    for (const match of findOpeningTags(source, tag)) {
      const attrs = match.attrs;
      if (!/href=\{?['"](?:#|javascript:|)['"]\}?/i.test(attrs)) continue;

      findings.push({
        kind: tag === "Link" ? "bad-link-href" : "bad-anchor-href",
        file: relativePath(filePath),
        line: lineNumber(source, match.index),
        detail: "Links should route somewhere intentional, not to empty/hash/javascript targets.",
      });
    }
  }

  for (const match of findAllOpeningTags(source)) {
    const attrs = match.attrs;
    if (!/\brole=\{?["']button["']\}?/.test(attrs) || match.tagName === "button") continue;

    const line = lineNumber(source, match.index);

    if (!/\bonClick=/.test(attrs)) {
      findings.push({
        kind: "role-button-without-click",
        file: relativePath(filePath),
        line,
        detail: "Elements with role=\"button\" should have an explicit click handler.",
      });
    }

    if (!/\btabIndex=/.test(attrs)) {
      findings.push({
        kind: "role-button-without-tabindex",
        file: relativePath(filePath),
        line,
        detail: "Elements with role=\"button\" should be keyboard focusable.",
      });
    }

    if (!/\bonKey(?:Down|Up|Press)=/.test(attrs)) {
      findings.push({
        kind: "role-button-without-keyboard-handler",
        file: relativePath(filePath),
        line,
        detail: "Elements with role=\"button\" should handle keyboard activation.",
      });
    }
  }

  return findings;
}

const findings = scanRoots.flatMap((root) => walkFiles(root).flatMap(scanFile));

if (findings.length > 0) {
  console.error(JSON.stringify({ findings }, null, 2));
  process.exit(1);
}

console.log(JSON.stringify({ findings: [], scannedRoots: scanRoots.map(relativePath) }, null, 2));
