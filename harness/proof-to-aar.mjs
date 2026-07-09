// Bridge: an ADL/Proctor Warden proof.json → a signed Agent Attestation Record.
// The "behave feeds prove" seam: goal-verify checks reality and signs off;
// this converts that proof into the org's portable, Ed25519-signed AAR format.
//
// NOTE (2026-07-08): this seam is now PRODUCTIZED in Proctor itself (aar_emit.py —
// auto-emits at every sign-off when ~/.claude/goal-contract/aar.config.json exists).
// This script stays as the spec's portable, dependency-light reference:
// adl/specs/adl-contract-and-proof.md §7 "AAR emission".
//
// Usage: node harness/proof-to-aar.mjs <proof.json> <out-aar.json>
import { readFileSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";

const AAR_TOOL = "/Users/sem/code/frontier-infra/agentcontrolplane/tools/aar.mjs";
const PRIV = process.env.AAR_PRIV ?? `${process.env.HOME}/.config/frontier-infra/keys/frontierinfra-org.jwk.json`;

const [proofPath, outPath] = process.argv.slice(2);
if (!proofPath || !outPath) {
  console.error("usage: node harness/proof-to-aar.mjs <proof.json> <out-aar.json>");
  process.exit(2);
}

const proof = JSON.parse(readFileSync(proofPath, "utf8"));
const allPassed = proof.checks.every((c) => String(c.passed) === "true" || c.passed === true);
const signedOff = String(proof.signed_off) === "true" || proof.signed_off === true;

const record = {
  aar: "0.02",
  subject: "did:web:frontierinfra.org:stack-demo-warden",
  principal: "did:web:frontierinfra.org",
  task: { id: proof.id, claim: proof.goal ?? `contract ${proof.id} complete` },
  verdict: signedOff && allPassed ? "verified" : "rejected",
  ground_truth: allPassed ? "confirmed" : "contradicted",
  reason: `goal-verify (${proof.verifier}) ran ${proof.checks.length} check(s) against reality; manifest sha256 bound`,
  checks: proof.checks.map((c) => ({
    source: proofPath,
    query: c.name,
    observed_at: proof.verified_at,
    response_sha256: createHash("sha256").update(String(c.output ?? "")).digest("hex"),
    excerpt: String(c.output ?? "").slice(0, 120),
  })),
  verifier: { id: `did:web:frontierinfra.org:${proof.verifier ?? "goal-verify"}`, independence: "same_principal" },
  issued: new Date().toISOString(),
};

writeFileSync(outPath, JSON.stringify(record, null, 2) + "\n");
execFileSync("node", [AAR_TOOL, "sign", outPath, "--priv", PRIV], { stdio: "inherit" });
execFileSync("node", [AAR_TOOL, "verify", outPath], { stdio: "inherit" });
