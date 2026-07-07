import { test } from "node:test";
import assert from "node:assert/strict";
import { createApp } from "../app/server.mjs";

const withServer = async (fn) => {
  const srv = createApp();
  await new Promise((r) => srv.listen(0, r));
  const base = `http://localhost:${srv.address().port}`;
  try { await fn(base); } finally { srv.close(); }
};

test("board serves HTML with AVL discovery link", () =>
  withServer(async (base) => {
    const res = await fetch(base + "/");
    assert.equal(res.status, 200);
    assert.match(res.headers.get("link") || "", /agent-view/);
    const html = await res.text();
    assert.match(html, /The Workshop/);
    assert.match(html, /rel="agent-view"/);
  }));

test("agent view is valid text/agent-view with required blocks", () =>
  withServer(async (base) => {
    const res = await fetch(base + "/.agent");
    assert.equal(res.status, 200);
    assert.match(res.headers.get("content-type"), /text\/agent-view/);
    const body = await res.text();
    for (const block of ["@meta", "@intent", "@state", "@actions", "@context", "@nav"])
      assert.match(body, new RegExp(`^${block}$`, "m"), `${block} present`);
  }));

test("content negotiation: Accept text/agent-view on / returns the agent view", () =>
  withServer(async (base) => {
    const res = await fetch(base + "/", { headers: { accept: "text/agent-view" } });
    assert.match(res.headers.get("content-type"), /text\/agent-view/);
  }));

test("health and jobs endpoints answer JSON", () =>
  withServer(async (base) => {
    const health = await (await fetch(base + "/api/health")).json();
    assert.equal(health.ok, true);
    const jobs = await (await fetch(base + "/api/jobs")).json();
    assert.ok(Array.isArray(jobs));
  }));

test("receipts path traversal is rejected", () =>
  withServer(async (base) => {
    const res = await fetch(base + "/receipts/..%2Fpackage.json");
    assert.ok(res.status === 400 || res.status === 404);
  }));
