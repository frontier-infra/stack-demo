// The Workshop — a board whose content is the Frontier Infra stack's own receipts.
// Zero-dep Node http server. Every job row is real agent work done under contract,
// linking its signed AAR. Serves AVL (text/agent-view) companions so agents read
// the board directly instead of scraping it.
import { createServer } from "node:http";
import { readFileSync, existsSync } from "node:fs";
import { join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(fileURLToPath(import.meta.url), "..", "..");
const AGENT_CONTENT_TYPE = "text/agent-view; version=1; charset=utf-8";
const STARTED = Date.now();

const jobs = () => {
  try { return JSON.parse(readFileSync(join(ROOT, "data", "jobs.json"), "utf8")); }
  catch { return []; }
};

// ── AVL agent views ──────────────────────────────────────────────────────────
function agentView() {
  const rows = jobs();
  const state = [
    `  jobs[${rows.length}]{id,title,status,verdict,ground_truth,aar}:`,
    ...rows.map((j) =>
      `    ${j.id},${j.title},${j.status},${j.verdict ?? "-"},${j.ground_truth ?? "-"},${j.aar ?? "-"}`),
  ].join("\n");
  return [
    "@meta", "  v: 1", "  route: /", `  generated: ${new Date().toISOString()}`, "  ttl: 5m", "",
    "@intent",
    "  purpose: The Workshop — live board of agent jobs run under the full Frontier Infra stack; every completed job links a signed Agent Attestation Record (AAR) proving what was actually done.",
    "  audience: ai-agent, developer, auditor",
    "  capability: read, verify", "",
    "@state", state, "",
    "@actions",
    "  - id: jobs_json", "    method: GET", "    href: /api/jobs",
    "  - id: health", "    method: GET", "    href: /api/health",
    "  - id: receipt", "    method: GET", "    href: /receipts/{file}",
    "  - id: run_meta_aar", "    method: GET", "    href: /receipts/aar-workshop-run-001.json",
    "  - id: case_study", "    method: GET", "    href: https://frontierinfra.org/workshop",
    "  - id: repo", "    method: GET", "    href: https://github.com/frontier-infra/stack-demo", "",
    "@context",
    "  > This repo is the Frontier Infra full-stack demo: governed by the Maintainer Gate Blueprint, disciplined by ADL, enforced by Proctor, driven by machine-driver (fresh claude -p worker per task, verified by tests, never self-graded), proven by Ed25519-signed AARs, declared via AVL (this very view). Verify any AAR with agentcontrolplane's tools/aar.mjs.", "",
    "@nav", "  self: /.agent",
  ].join("\n") + "\n";
}

const MANIFEST = `# AVL Manifest

version: 1
content-type: text/agent-view; version=1
producer: stack-demo (node)

discovery:
  - suffix
  - html-link
  - link-header

routes:
  - GET /.agent

related:
  llms: /llms.txt

spec: https://github.com/frontier-infra/avl/blob/main/specs/avl-agent-view-layer.md
`;

const LLMS = `# The Workshop — Frontier Infra stack demo

> A live board of agent jobs run under the full Frontier Infra stack. Every completed job links an Ed25519-signed Agent Attestation Record.

## Agent and AI discovery

- AVL manifest: /agent.txt
- Site agent view: /.agent

## Key pages

- [The Workshop board](/)
- [Jobs JSON](/api/jobs)

## Organization

- GitHub: https://github.com/frontier-infra/stack-demo
`;

// ── Human board ──────────────────────────────────────────────────────────────
function boardHtml() {
  const rows = jobs();
  const badge = (j) =>
    j.ground_truth === "confirmed" ? `<span class="ok">verified</span>` :
    j.ground_truth === "contradicted" ? `<span class="bad">contradicted</span>` :
    `<span class="wait">${j.status}</span>`;
  const cards = rows.map((j) => `
    <article class="card">
      <div class="head"><span class="mono id">${j.id}</span>${badge(j)}</div>
      <h3>${j.title}</h3>
      <p class="goal">${j.goal}</p>
      <p class="links mono">
        ${j.aar ? `<a href="/receipts/${j.aar}">signed AAR →</a>` : ""}
        ${j.conformance ? `<span class="lvl">${j.conformance}</span>` : ""}
      </p>
    </article>`).join("\n");
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1"/>
<title>The Workshop — Frontier Infra stack demo</title>
<link rel="agent-view" type="text/agent-view" href="/.agent"/>
<style>
  :root{--bg:#0b0f0c;--panel:#10160f;--line:#223021;--ink:#e7f0e7;--muted:#90a690;
    --green:#3ddc7e;--green2:#0e7c2e;--purple:#7c3aed;
    --mono:ui-monospace,SFMono-Regular,Menlo,monospace}
  *{box-sizing:border-box}
  body{margin:0;background:var(--bg);color:var(--ink);font:15px/1.6 Inter,ui-sans-serif,system-ui,sans-serif}
  a{color:var(--green);text-decoration:none}a:hover{text-decoration:underline}
  .wrap{max-width:860px;margin:0 auto;padding:2.5rem 1.2rem}
  .badge{display:inline-block;border:1px solid var(--green2);color:var(--green);border-radius:1rem;padding:.15rem .7rem;font-size:.72rem}
  h1{margin:.6rem 0 .2rem}
  .lede{color:var(--muted);max-width:42rem}
  .card{background:var(--panel);border:1px solid var(--line);border-radius:.7rem;padding:1rem 1.2rem;margin:1rem 0}
  .head{display:flex;justify-content:space-between;align-items:baseline}
  .mono{font-family:var(--mono)} .id{color:var(--muted);font-size:.78rem}
  h3{margin:.3rem 0}
  .goal{color:var(--muted);font-size:.9rem;margin:.2rem 0 .6rem}
  .ok{color:var(--green);border:1px solid var(--green2);border-radius:1rem;padding:.1rem .6rem;font-size:.72rem}
  .bad{color:#ff6b6b;border:1px solid #5c2323;border-radius:1rem;padding:.1rem .6rem;font-size:.72rem}
  .wait{color:var(--muted);border:1px solid var(--line);border-radius:1rem;padding:.1rem .6rem;font-size:.72rem}
  .lvl{color:var(--purple);font-size:.72rem;margin-left:.6rem}
  .card.meta{border-color:var(--green2)}
  .card.meta{border-color:var(--green2)}
  .links{font-size:.82rem}
  footer{color:var(--muted);font-size:.8rem;border-top:1px solid var(--line);margin-top:2.5rem;padding-top:1rem}
</style></head><body><div class="wrap">
  <span class="badge">frontier infra · full-stack demo</span>
  <h1>The Workshop</h1>
  <p class="lede">Every card below is real work done by an AI agent workforce under the full
  <a href="https://frontierinfra.org">Frontier Infra</a> stack — governed
  (Maintainer Gate Blueprint), disciplined (ADL), enforced (Proctor), driven
  (machine-driver), and proven (signed AARs). Nothing here is asserted; everything links its receipt.</p>
  ${cards || "<p class='goal'>No jobs yet — the workforce hasn't run.</p>"}
  <article class="card meta">
    <div class="head"><span class="mono id">workshop-run-001</span><span class="ok">verified</span></div>
    <h3>The run itself, attested</h3>
    <p class="goal">Proctor's own verifier ran the run's meta-contract — all tests green AND both
    task attestations valid — and signed the proof (3/3 checks), which was bridged into a signed
    meta-AAR. The demo attesting the demo.</p>
    <p class="links mono">
      <a href="/receipts/aar-workshop-run-001.json">meta-AAR →</a>
      <a href="/receipts/meta-manifest.proof.json">Proctor proof →</a>
      <span class="lvl">AAR L2 · sig valid</span>
    </p>
  </article>
  <p class="goal">New here? The full story of this run — who built what, what broke honestly, and
  how to verify it yourself — is the case study:
  <a href="https://frontierinfra.org/workshop">frontierinfra.org/workshop</a>.</p>
  <footer>Agents: read this board directly at <a href="/.agent" class="mono">/.agent</a> (AVL) ·
  verify any AAR with <span class="mono">aar.mjs verify</span> ·
  <a href="https://github.com/frontier-infra/stack-demo">source</a></footer>
</div></body></html>`;
}

// ── Server ───────────────────────────────────────────────────────────────────
export function createApp() {
  return createServer((req, res) => {
    const url = new URL(req.url, "http://localhost");
    const path = url.pathname;
    const send = (code, type, body, extra = {}) => {
      res.writeHead(code, { "content-type": type, ...extra });
      res.end(body);
    };
    const wantsAgent = (req.headers.accept || "").includes("text/agent-view");
    const linkHeader = { link: '</.agent>; rel="agent-view"; type="text/agent-view"' };

    if (path === "/" && wantsAgent) return send(200, AGENT_CONTENT_TYPE, agentView(), linkHeader);
    if (path === "/") return send(200, "text/html; charset=utf-8", boardHtml(), linkHeader);
    if (path === "/.agent") return send(200, AGENT_CONTENT_TYPE, agentView());
    if (path === "/agent.txt") return send(200, "text/plain; charset=utf-8", MANIFEST);
    if (path === "/llms.txt") return send(200, "text/plain; charset=utf-8", LLMS);
    if (path === "/api/jobs") return send(200, "application/json", JSON.stringify(jobs(), null, 2));
    if (path === "/api/health")
      return send(200, "application/json", JSON.stringify({ ok: true, uptimeSeconds: Math.floor((Date.now() - STARTED) / 1000) }));
    if (path === "/api/version")
      return send(200, "application/json", JSON.stringify({ version: JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8")).version }));
    if (path === "/api/uptime")
      return send(200, "application/json", JSON.stringify({ up: true, uptimeSeconds: Math.floor((Date.now() - STARTED) / 1000) }));
    if (path.startsWith("/receipts/")) {
      const name = normalize(path.slice("/receipts/".length));
      if (name.includes("..") || name.includes("/")) return send(400, "text/plain", "bad path");
      const file = join(ROOT, "receipts", name);
      if (!existsSync(file)) return send(404, "text/plain", "not found");
      const type = name.endsWith(".json") ? "application/json" : "text/plain; charset=utf-8";
      return send(200, type, readFileSync(file));
    }
    send(404, "text/plain", "not found");
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT || 4600);
  createApp().listen(port, () => console.log(`The Workshop → http://localhost:${port}`));
}
