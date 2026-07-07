#!/usr/bin/env node
// Generic PreToolUse gate: BLOCK destructive database commands aimed at production.
//
// This engine carries NO project values. Policy (which hosts are prod, which
// commands are destructive) is stamped from the manifest into
// ops/gates/gates.config.json. Reusable across repos: change the manifest, not this file.
//
// Wire-up: registered as a Claude Code PreToolUse hook on the Bash tool (see
// scripts/install-gate-hooks.mjs). On a destructive+prod match it exits 2, which
// blocks the tool call and returns the stderr message to the agent.
//
// ponytail: heuristic string/host match, not a SQL parser — tighten patterns per repo
// in gates.config.json; upgrade to real parsing only if a real bypass shows up.

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const configPath = join(here, "..", "ops", "gates", "gates.config.json");

const list = (s) => String(s ?? "").split(",").map((x) => x.trim()).filter(Boolean);

function loadConfig() {
  try {
    return JSON.parse(readFileSync(configPath, "utf8")).prodDb ?? {};
  } catch {
    return {};
  }
}

function readStdin() {
  try {
    return readFileSync(0, "utf8");
  } catch {
    return "";
  }
}

const cfg = loadConfig();
const destructive = list(cfg.destructivePatterns);
const hosts = list(cfg.hostPatterns);
const blockOnUnknown = String(cfg.blockOnUnknown).toLowerCase() === "true";

// Resolve the command being run: PreToolUse JSON on stdin, raw stdin, or argv (testing).
let command = "";
const stdin = readStdin();
if (stdin.trim()) {
  try {
    const ev = JSON.parse(stdin);
    command = ev?.tool_input?.command ?? ev?.toolInput?.command ?? ev?.command ?? "";
  } catch {
    command = stdin;
  }
}
if (process.argv[2]) command = process.argv[2];

if (!command.trim()) process.exit(0); // nothing to inspect → allow

const cmdLower = command.toLowerCase();
const isDestructive = destructive.some((p) => cmdLower.includes(p.toLowerCase()));
if (!isDestructive) process.exit(0); // not a destructive DB op → allow

// Prod-ness: the command embeds a prod host, OR the live DATABASE_URL points at one.
const dbUrl = process.env.DATABASE_URL ?? process.env.DIRECT_URL ?? "";
const haystack = `${command}\n${dbUrl}`.toLowerCase();
const matchedHost = hosts.find((h) => haystack.includes(h.toLowerCase()));
const prodKnown = Boolean(matchedHost);
const prodUnknown = !dbUrl && !hosts.some((h) => cmdLower.includes(h.toLowerCase()));

if (prodKnown || (blockOnUnknown && prodUnknown)) {
  const why = prodKnown
    ? `it targets a production database (matched "${matchedHost}")`
    : `the target database is not confirmed non-production (blockOnUnknown=true)`;
  console.error(
    `🛑 BLOCKED by prod-db gate: "${command.trim().slice(0, 140)}"\n` +
      `Reason: ${why}.\n` +
      `Production schema changes must go through a reviewed migration (migrate deploy), ` +
      `never a direct push/reset. See ops/runbooks/gates.md.`,
  );
  process.exit(2); // PreToolUse: exit 2 blocks the tool and surfaces stderr to the agent
}

process.exit(0); // destructive but dev-targeted → allow
