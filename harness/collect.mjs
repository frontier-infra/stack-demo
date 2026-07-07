// Collect the workforce receipts into the board's data: read harness/goal.json
// task states + the driver's signed AARs, verify each AAR with the org's own
// verifier, copy them into receipts/, and write data/jobs.json.
import { readFileSync, writeFileSync, readdirSync, copyFileSync, existsSync, mkdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const AAR_TOOL = "/Users/sem/code/frontier-infra/agentcontrolplane/tools/aar.mjs";
const goal = JSON.parse(readFileSync(join(ROOT, "harness", "goal.json"), "utf8"));
const aarDir = join(ROOT, "harness", "aar");
mkdirSync(join(ROOT, "receipts"), { recursive: true });

const TITLES = { "job-001": "GET /api/uptime", "job-002": "GET /api/version" };

const jobs = goal.tasks.map((t) => {
  const job = {
    id: t.id,
    title: TITLES[t.id] ?? t.id,
    goal: t.goal,
    status: t.status,
  };
  const aarFile = join(aarDir, `${t.id}.json`);
  if (existsSync(aarFile)) {
    const rec = JSON.parse(readFileSync(aarFile, "utf8"));
    job.verdict = rec.verdict;
    job.ground_truth = rec.ground_truth;
    let verify = "";
    try {
      verify = execFileSync("node", [AAR_TOOL, "verify", aarFile], { encoding: "utf8" });
    } catch (e) {
      verify = String(e.stdout || e.message);
    }
    const level = verify.match(/conformance:\s*(L\d)/)?.[1];
    if (/Ed25519 signature valid/.test(verify) && level) {
      job.conformance = `AAR ${level} · sig valid`;
    } else {
      job.conformance = "SIGNATURE INVALID";
    }
    const dest = `aar-${t.id}.json`;
    copyFileSync(aarFile, join(ROOT, "receipts", dest));
    job.aar = dest;
  }
  return job;
});

writeFileSync(join(ROOT, "data", "jobs.json"), JSON.stringify(jobs, null, 2) + "\n");
console.log(`collected ${jobs.length} jobs → data/jobs.json`);
for (const j of jobs) console.log(`  ${j.id}: ${j.status} · ${j.ground_truth ?? "-"} · ${j.conformance ?? "no AAR"}`);
