# Runbook: Patrol (Bug Station + Feature Station)

> Two machines run the same 30-minute loop with different mandates. The Bug
> station auto-fixes bugs and escalates features. The Feature station builds
> operator-approved features. Everything else — sync, health checks,
> triage, classification, quality gates — is identical and defined once here.

## Stations

| Station | Machine | Session | Mandate |
|---------|---------|---------|---------|
| **Bug Patrol** | M2 Mac Studio | `workshop-patrol` | Auto-fix bugs. Never builds features. |
| **Feature Patrol** | M3 Studio Ultra | `workshop-dev` | Build approved features. Fixes bugs only when found during patrol. |

## How to Enable

Bug station (M2 Mac Studio):

```
/loop 30m Bug Patrol: Check gh issue list --repo frontier-infra/stack-demo --state open for new issues. Classify as BUG or FEATURE REQUEST. Fix bugs on one batch branch, create ONE PR, pass CI + review, send PR email, merge. Escalate feature requests. Check site health: curl http://localhost:4600. Follow ops/runbooks/patrol.md (Bug station) and ops/runbooks/pr-workflow.md.
```

Feature station (M3 Studio Ultra):

```
/loop 30m Feature Patrol: Check gh issue list --repo frontier-infra/stack-demo --state open for approved features and new issues. Build approved features on feat/ branches through full quality gates. Escalate unapproved feature requests. Check site health: curl http://localhost:4600. Follow ops/runbooks/patrol.md (Feature station) and ops/runbooks/pr-workflow.md.
```

## Every Cycle (both stations)

### Phase 0: Sync and Review (MANDATORY)

Follow `ops/runbooks/loop-contract.md` — pull latest, re-read this runbook +
`ops/rules/never-do.md` + `ops/runbooks/pr-workflow.md`, check
`ops/slices/REGISTRY.md` and `ops/projects/ACTIVE.md`. Never run on stale
instructions.

### Phase 1: Health Checks

1. **Site**: `curl -s -o /dev/null -w "%{http_code}" http://localhost:4600` — non-200
   or timeout → follow `ops/runbooks/incident-response.md`
2. **CI**: `bash scripts/check-ci-health.sh --auto-issue` — red CI on
   `main` auto-creates a GitHub issue (CI-failure issues are bugs)

### Phase 2: Issue Triage

3. `gh issue list --repo frontier-infra/stack-demo --state open`
4. **Skip claimed issues**: an assignee, a "taken"/approval comment, or an
   existing branch (`git branch -r | grep issue-{number}`) means another
   agent owns it
5. **Classify** each remaining issue as BUG or FEATURE REQUEST
6. Bugs → Bug Fix Workflow below (both stations)
7. Feature requests → Escalation (Bug station) or Pickup if approved
   (Feature station)

## Classification

A **bug** is: a regression, something that doesn't work as designed, a crash /
error / data issue, a security vulnerability, or a usability issue that
prevents normal operation.

A **feature request** is: "can we add…", "it would be nice if…", a new
capability, a redesign, or a workflow change.

Gray areas: blocking a user's workflow → bug, fix it. Nice-to-have or
cosmetic → feature request. When in doubt, ask — don't build.

## Bug Fix Workflow (batched per cycle)

**All bugs found in one cycle go on ONE branch, in ONE PR, with ONE merge.**
Each merge triggers a deploy — batching prevents deploy spam. One bug in the
cycle? Same workflow: one branch, one PR, one merge.

### Fix (commit per bug, no PR yet)

1. One branch for the cycle: `git checkout -b auto/bugfix-batch-YYYY-MM-DD`
2. For each bug, in priority order (CRITICAL → HIGH → MEDIUM → LOW):
   a. **Identify**: `gh issue view <number> --repo frontier-infra/stack-demo`
   b. **Scout**: read the affected files, check git blame, reproduce if
      possible — root cause before code
   c. **Fix**: minimal change on the implicated path; no drive-by refactors;
      no new dependencies unless unavoidable
   d. **Commit** referencing the issue: `fix(GH #N): description`
3. After all fixes: `npm run build` must pass with the batch together

### Gate and Merge

4. **ONE PR** for the batch:
   ```bash
   gh pr create --repo frontier-infra/stack-demo \
     --title "fix: Batch bug fixes — GH #X, #Y, #Z" \
     --body "Fixes #X, #Y, #Z in a single batch."
   ```
5. Run the full gate sequence in `ops/runbooks/pr-workflow.md`:
   CI → code review (audit-trail comment on every correction push) →
   PR email → **merge immediately**. An unmerged green PR is an incomplete
   task.
6. **Close every issue** in the batch with a resolution comment
7. **Update the changelog** (patch bump — see `ops/runbooks/changelog.md`)
   and sync ops tracking (`ops/rules/agent-coordination.md`)

For a one-off manual bug fix outside a loop: same steps, minus the batching.

## Feature Escalation (Bug station — and Feature station for unapproved requests)

**Only bugs get auto-fixed. Features require operator approval.**

1. Do NOT implement
2. Comment on the issue: "This appears to be a feature request, not a bug.
   Escalating for approval."
3. `bash scripts/send-escalation-email.sh <issue-number>`
4. Stop. The operator reviews and, if approved, hands it to the
   Feature station.

## Feature Pickup (Feature station only)

When the operator approves a feature request:

1. **Claim it**: comment on the issue —
   `✅ Approved by [name]. Feature Patrol (M3 Studio Ultra) is building this. Branch and PR incoming.`
2. Branch: `feat/issue-{number}-short-description`
3. Build it following ops workflows (REGISTRY, ACTIVE, project rules)
4. Changelog: minor/major bump
5. Full gate sequence per `ops/runbooks/pr-workflow.md` — feature PRs wait
   for operator review before merge (the one exception to
   merge-immediately)
6. Close the issue with a resolution comment after merge

## Quick Reference

```bash
# Open issues
gh issue list --repo frontier-infra/stack-demo --state open

# Close with comment
gh issue close <number> --repo frontier-infra/stack-demo --comment "Fixed: ..."

# CI health (auto-files an issue when red)
bash scripts/check-ci-health.sh --auto-issue

# Escalate a feature request
bash scripts/send-escalation-email.sh <issue-number>

# PR notification (after CI + review gates)
bash scripts/send-pr-email.sh <pr-number>

# Site health
curl -s -o /dev/null -w "%{http_code}" http://localhost:4600
```
