#!/usr/bin/env node
// Generic tenant-isolation gate: flag data-access calls that don't carry the tenant
// scope key (e.g. `organizationId`). For multi-tenant apps where isolation is enforced
// in app code (RLS off), an unscoped query is a cross-tenant data leak.
//
// This engine carries NO project values. Policy (scope key, dirs to scan, allowlist,
// report-vs-fail) is stamped from the manifest into ops/gates/gates.config.json.
// Reusable across repos: change the manifest, not this file.
//
// Run in CI on PRs:  node scripts/gate-tenant-isolation.mjs
// Run read-only anywhere:  node scripts/gate-tenant-isolation.mjs --root <dir> --config <path>
//
// ponytail: regex heuristic over Prisma-style calls, NOT a type-checker — it will have
// false positives (defaults to "report", not "fail", for that reason). Tune the allowlist
// per repo; upgrade to AST/LSP only if false-positive fatigue actually bites.

import { readFileSync, readdirSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const args = process.argv.slice(2);
const arg = (name, def) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : def;
};

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = arg("--root", join(here, ".."));
const configPath = arg("--config", join(here, "..", "ops", "gates", "gates.config.json"));

const list = (s) => String(s ?? "").split(",").map((x) => x.trim()).filter(Boolean);
const cfg = JSON.parse(readFileSync(configPath, "utf8")).tenantIsolation ?? {};
const scopeKey = cfg.scopeKey || "organizationId";
const scanDirs = list(cfg.scanGlobs);
const allowlist = list(cfg.allowlistGlobs);
const mode = (cfg.mode || "report").toLowerCase();

const OPS = "findMany|findFirst|findUnique|update|updateMany|delete|deleteMany|aggregate|count|groupBy|upsert";
const callRe = new RegExp(`\\b(?:prisma|tx|db)\\.([a-zA-Z0-9_]+)\\.(${OPS})\\b`, "g");
const SKIP_DIRS = new Set(["node_modules", ".next", ".git", "dist", "build", "coverage"]);

function walk(dir, acc) {
  let entries;
  try {
    entries = readdirSync(dir, { withFileTypes: true });
  } catch {
    return acc;
  }
  for (const e of entries) {
    const p = join(dir, e.name);
    if (e.isDirectory()) {
      if (!SKIP_DIRS.has(e.name)) walk(p, acc);
    } else if (/\.(ts|tsx|js|mjs)$/.test(e.name) && !/\.d\.ts$/.test(e.name)) {
      acc.push(p);
    }
  }
  return acc;
}

const files = [];
for (const d of scanDirs) walk(join(repoRoot, d), files);

const findings = [];
for (const file of files) {
  const rel = relative(repoRoot, file).split("\\").join("/");
  if (allowlist.some((a) => rel.startsWith(a))) continue;
  const src = readFileSync(file, "utf8");
  callRe.lastIndex = 0;
  let m;
  while ((m = callRe.exec(src))) {
    // Cheap arg-window heuristic: from the call site to the first ')' (capped).
    const window = src.slice(m.index, m.index + 600);
    const close = window.indexOf(")");
    const argText = close > 0 ? window.slice(0, close + 1) : window;
    if (!argText.includes(scopeKey)) {
      const line = src.slice(0, m.index).split("\n").length;
      findings.push({ rel, line, model: m[1], op: m[2] });
    }
  }
}

if (findings.length === 0) {
  console.log(
    `TENANT-ISOLATION GATE: PASS — no unscoped data-access calls (scanned ${files.length} files for "${scopeKey}").`,
  );
  process.exit(0);
}

const label = mode === "fail" ? "FAIL" : "REPORT";
console.log(
  `TENANT-ISOLATION GATE: ${label} — ${findings.length} data-access call(s) lack "${scopeKey}" (scanned ${files.length} files):`,
);
for (const f of findings.slice(0, 200)) {
  console.log(`  ${f.rel}:${f.line}  ${f.model}.${f.op}() — no "${scopeKey}" in call args`);
}
if (findings.length > 200) console.log(`  … and ${findings.length - 200} more`);
console.log(
  `\nFor each: add a "${scopeKey}" filter, or allowlist the path in ops/gates/gates.config.json if intentionally global.`,
);
process.exit(mode === "fail" ? 1 : 0);
