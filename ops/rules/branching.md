# Branching & Merge Rules

## Branch Naming

| Prefix | Purpose | Example |
| --- | --- | --- |
| `codex/*` | Implementation work | `codex/runtime-guard` |
| `fix/*` | Focused bug fix | `fix/install-regression` |
| `feat/*` | Product feature | `feat/new-provider` |
| `salvage/*` | Backup of risky local state | `salvage/pre-cleanup-20260331` |

`develop` is the private integration branch for release-facing work.
`main` is the stable release trunk. Never develop directly on it.

## Merge Rules

1. All work happens on `codex/*` or another approved implementation branch.
2. The promotion lane (codex/* → clean dev lane → `develop` →
   operator sign-off → `main`) is defined once in
   `ops/runbooks/dev-workflow.md` — follow it, don't improvise.
3. Use fast-forward merges when possible; if fast-forward fails, rebase onto
   the target branch first.

## Worktree Rules

1. Primary dev workspace: `/Users/sem/code/frontier-infra/stack-demo`
2. Clean integration workspace: `/Users/sem/code/frontier-infra/stack-demo-develop-clean`
3. Clean trunk workspace: `/Users/sem/code/frontier-infra/stack-demo-main-clean`
4. Never have two worktrees on the same branch.
5. Document every worktree in `ops/slices/REGISTRY.md`.
