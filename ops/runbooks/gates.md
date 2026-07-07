# Deterministic Gates

Two **enforcement** gates that don't depend on the agent reading a runbook or following
a prompt footer. They are deterministic code: they run whether or not the agent cooperates.
This is the difference between "works when the agent follows it" and "works because the
harness makes it so."

The gate **engines** (`scripts/gate-*.mjs`) are generic and identical across every repo.
All project-specific policy lives in `ops/gates/gates.config.json`, stamped from this
repo's manifest. To change behavior, edit the config (or the manifest and re-stamp) — never
the engine.

These gates guard the repo. For the same doctrine at session level — an agent's "done"
claim verified against what its tools actually did — pair the blueprint with
[Proctor](https://github.com/frontier-infra/proctor).

## 1. Prod-DB gate (PreToolUse hook) — prevents destructive ops on production

Blocks destructive database commands (e.g. `prisma db push`, `migrate reset`,
`--accept-data-loss`) when the target is production — detected by the live `DATABASE_URL`
host or a prod host embedded in the command. On a match it **blocks the tool call** and
tells the agent to use a reviewed migration instead.

- Engine: `scripts/gate-prod-db.mjs`
- Policy: `gates.config.json → prodDb` (`hostPatterns`, `destructivePatterns`, `blockOnUnknown`)
- Wire it up (once, after install): `node scripts/install-gate-hooks.mjs`
  — idempotent; merges a `PreToolUse` → `Bash` hook into `.claude/settings.json` without
  clobbering existing settings.
- `blockOnUnknown: true` fails closed — blocks destructive ops when prod-ness can't be
  confirmed. Leave `false` to only block confirmed-prod targets.

Test it:
```bash
# embeds a prod host → BLOCK (exit 2)
echo '{"tool_input":{"command":"npx prisma db push"}}' | DATABASE_URL=postgres://u@db.prod.example.com:5432/db node scripts/gate-prod-db.mjs; echo "exit=$?"
# dev target → ALLOW (exit 0)
echo '{"tool_input":{"command":"npx prisma db push"}}' | DATABASE_URL=postgres://u@localhost:5432/db node scripts/gate-prod-db.mjs; echo "exit=$?"
```

## 2. Tenant-isolation gate (CI check) — prevents cross-tenant data leaks

For multi-tenant apps where isolation is enforced in app code (Postgres RLS off), an
unscoped data-access call is a live cross-tenant leak. This gate scans the configured
directories for data-access calls (`prisma.<model>.<op>(...)`) that don't carry the tenant
scope key, honoring an allowlist of intentionally-global paths.

- Engine: `scripts/gate-tenant-isolation.mjs`
- Policy: `gates.config.json → tenantIsolation` (`scopeKey`, `scanGlobs`, `allowlistGlobs`, `mode`)
- Runs in CI on pull requests (see `.github/workflows/ci.yml`).
- `mode: "report"` lists findings without failing (start here — heuristic, expect false
  positives). Switch to `mode: "fail"` once the allowlist is tuned and the codebase is clean.

Run read-only against any tree:
```bash
node scripts/gate-tenant-isolation.mjs --root /path/to/repo --config ops/gates/gates.config.json
```

> The tenant gate is a regex heuristic, not a type-checker. It is deliberately `report`-first:
> a gate that false-blocks legitimate work gets disabled, and a disabled gate is no gate.
> Tune the allowlist before flipping to `fail`.
