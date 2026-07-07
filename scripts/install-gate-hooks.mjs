#!/usr/bin/env node
// One-time wiring: register the prod-db PreToolUse gate in <repo>/.claude/settings.json.
// Idempotent and merge-safe — it never clobbers existing settings, and re-running is a
// no-op. The blueprint installer cannot safely overwrite a repo's settings.json, so this
// runs as an explicit operator step after `apply-blueprint.mjs`.
//
//   node scripts/install-gate-hooks.mjs

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = join(here, "..");
const settingsPath = join(repoRoot, ".claude", "settings.json");
const command = "node scripts/gate-prod-db.mjs";

let settings = {};
if (existsSync(settingsPath)) {
  try {
    settings = JSON.parse(readFileSync(settingsPath, "utf8"));
  } catch (err) {
    console.error(`Could not parse ${settingsPath}: ${err.message}`);
    console.error("Fix or remove the file, then re-run. Refusing to overwrite invalid settings.");
    process.exit(1);
  }
}

settings.hooks ??= {};
settings.hooks.PreToolUse ??= [];

if (JSON.stringify(settings.hooks.PreToolUse).includes("gate-prod-db.mjs")) {
  console.log("prod-db gate already wired in .claude/settings.json — nothing to do.");
  process.exit(0);
}

settings.hooks.PreToolUse.push({
  matcher: "Bash",
  hooks: [{ type: "command", command }],
});

mkdirSync(dirname(settingsPath), { recursive: true });
writeFileSync(settingsPath, `${JSON.stringify(settings, null, 2)}\n`);
console.log(`Wired prod-db gate: ${settingsPath}  (PreToolUse → Bash → ${command})`);
