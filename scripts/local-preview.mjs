#!/usr/bin/env node
import { execFileSync, spawn, spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const DEFAULT_PORT = 3002;
const LOCAL_PORTS = [3000, 3001, 3002];
const args = process.argv.slice(2);

function hasArg(name) {
  return args.includes(name);
}

function readPort() {
  const inlinePort = args.find((arg) => arg.startsWith("--port="));
  if (inlinePort) return Number(inlinePort.split("=")[1]);

  const portIndex = args.indexOf("--port");
  if (portIndex >= 0 && args[portIndex + 1]) {
    return Number(args[portIndex + 1]);
  }

  return Number(process.env.PORT || DEFAULT_PORT);
}

function printHelp() {
  console.log([
    "Next Step Flooring local preview",
    "",
    "Usage:",
    "  npm run preview:local        Build and start a clean preview on port 3002",
    "  npm run dev:local            Start a clean hot-reload dev server on port 3002",
    "  npm run local:stop           Stop Next/Node servers on ports 3000, 3001, and 3002",
    "  node scripts/local-preview.mjs --port 3003",
    "",
    "Options:",
    "  --dev                       Use next dev instead of next start",
    "  --no-build                  Skip next build before next start",
    "  --keep-other-ports          Only free the selected port before starting",
    "  --stop                      Stop the selected port and exit",
    "  --stop-all                  Stop ports 3000, 3001, and 3002 and exit",
  ].join("\n"));
}

function getProjectRoot() {
  return path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
}

function getNextBin(projectRoot) {
  const binary = process.platform === "win32" ? "next.cmd" : "next";
  const localBin = path.join(projectRoot, "node_modules", ".bin", binary);
  return existsSync(localBin) ? localBin : binary;
}

function parseCsvLine(value) {
  const matches = value.match(/("([^"]|"")*"|[^,]+)/g) || [];
  return matches.map((entry) => entry.replace(/^"|"$/g, "").replace(/""/g, "\""));
}

function getWindowsListeningPids(port) {
  const output = execFileSync("netstat", ["-ano"], { encoding: "utf8" });
  const pids = new Set();

  output.split(/\r?\n/).forEach((line) => {
    if (!line.includes("LISTENING")) return;
    if (!line.match(new RegExp(`[:.]${port}\\s`))) return;
    const parts = line.trim().split(/\s+/);
    const pid = parts[parts.length - 1];
    if (/^\d+$/.test(pid)) pids.add(pid);
  });

  return Array.from(pids);
}

function getWindowsProcessName(pid) {
  try {
    const output = execFileSync(
      "tasklist",
      ["/FI", `PID eq ${pid}`, "/FO", "CSV", "/NH"],
      { encoding: "utf8" }
    ).trim();
    if (!output || output.includes("No tasks")) return "";
    return parseCsvLine(output.split(/\r?\n/)[0])[0]?.toLowerCase() || "";
  } catch {
    return "";
  }
}

function getPosixListeningPids(port) {
  try {
    const output = execFileSync("lsof", ["-ti", `tcp:${port}`], { encoding: "utf8" });
    return output.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  } catch {
    return [];
  }
}

function getPosixProcessName(pid) {
  try {
    return execFileSync("ps", ["-p", pid, "-o", "comm="], { encoding: "utf8" }).trim().toLowerCase();
  } catch {
    return "";
  }
}

function isSafeLocalServerProcess(processName) {
  return ["node", "node.exe", "bun", "bun.exe"].includes(processName);
}

function releasePort(port) {
  const pids = process.platform === "win32" ? getWindowsListeningPids(port) : getPosixListeningPids(port);
  if (pids.length === 0) return;

  for (const pid of pids) {
    const processName = process.platform === "win32" ? getWindowsProcessName(pid) : getPosixProcessName(pid);
    if (!isSafeLocalServerProcess(processName)) {
      console.warn(`Port ${port} is held by PID ${pid} (${processName || "unknown"}); leaving it alone.`);
      continue;
    }

    console.log(`Stopping ${processName} PID ${pid} on port ${port}...`);
    if (process.platform === "win32") {
      spawnSync("taskkill", ["/PID", pid, "/T", "/F"], { stdio: "inherit" });
    } else {
      spawnSync("kill", ["-TERM", pid], { stdio: "inherit" });
    }
  }
}

function runNext(nextBin, nextArgs, projectRoot) {
  const result = spawnSync(nextBin, nextArgs, {
    cwd: projectRoot,
    stdio: "inherit",
    shell: process.platform === "win32",
  });

  if (result.status !== 0) {
    process.exit(result.status || 1);
  }
}

function startNext(nextBin, nextArgs, projectRoot) {
  const child = spawn(nextBin, nextArgs, {
    cwd: projectRoot,
    stdio: "inherit",
    shell: process.platform === "win32",
  });

  child.on("exit", (code) => {
    process.exit(code || 0);
  });
}

if (hasArg("--help") || hasArg("-h")) {
  printHelp();
  process.exit(0);
}

const port = readPort();
if (!Number.isInteger(port) || port <= 0) {
  console.error("Choose a valid port number.");
  process.exit(1);
}

const projectRoot = getProjectRoot();
const nextBin = getNextBin(projectRoot);
const stopPorts = hasArg("--stop-all")
  ? LOCAL_PORTS
  : hasArg("--keep-other-ports")
    ? [port]
    : Array.from(new Set([...LOCAL_PORTS, port]));

stopPorts.forEach(releasePort);

if (hasArg("--stop") || hasArg("--stop-all")) {
  process.exit(0);
}

if (hasArg("--dev")) {
  console.log(`Starting hot-reload local dev server at http://127.0.0.1:${port}/login`);
  startNext(nextBin, ["dev", "-p", String(port)], projectRoot);
} else {
  if (!hasArg("--no-build")) {
    runNext(nextBin, ["build"], projectRoot);
  }

  console.log(`Starting production preview at http://127.0.0.1:${port}/login`);
  startNext(nextBin, ["start", "-p", String(port)], projectRoot);
}
