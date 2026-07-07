# Agent Coordination

> How multiple agents share `stack-demo` without stepping on each other:
> claim → work → sync.

## Core Rule

Before starting work, every agent must:

1. read `ops/slices/REGISTRY.md`
2. claim a slice
3. work only inside that slice
4. run the Sync Checklist below when done

## Slices

- Register the slice before creating a branch.
- One repo per slice. Implementation and public docs (``)
  are separate repos → separate slices and separate handoff packets.
- Implementation branch: `git checkout -b codex/<slice-name>`. If you need
  isolation from a dirty workspace:
  `git worktree add <path> -b codex/<slice-name>`
- Keep the claimed file surface narrow.
- When done, update the registry and write the journal entry before handoff.

### Planning-Only Slices

Research, comparison, architecture, and planning work uses planning statuses —
`researching`, `planning-complete`, `implementation-not-started` — and produces
an ops planning package (`ops/projects/<project>.md` + ACTIVE + REGISTRY +
JOURNAL updates), not code. Never quietly turn a planning branch into an
implementation branch, and never mark a planning slice `ready-to-merge` unless
the plan document itself is the intended merge output.

## Issue Tracker (GitHub Issues)

- Check for an existing issue before significant work; create one if the work
  is not tracked — including planning packages meant to drive future
  implementation, even when only `ops/` files change.
- Record the branch, worktree, and acceptance notes on the issue when relevant.
- If GitHub Issues is unavailable in-session, state that clearly in
  `ops/log/JOURNAL.md`.

## Sync Checklist

Run before every push, at session end, and after completing a slice:

```
[ ] ops/slices/REGISTRY.md   — slice status current, stale slices cleared
[ ] ops/projects/ACTIVE.md   — project status and blockers current
[ ] ops/log/JOURNAL.md       — entry (newest first): date, slice/branch, what
                               was done, what's next, blockers
[ ] Changelog                — bumped if the change is significant
                               (ops/runbooks/changelog.md)
[ ] GitHub Issues   — statuses updated, PRs linked
[ ] GitHub issues            — resolved issues closed with comments
```

Multi-station note: the Bug station updates bug slices and bug issue closures;
the Feature station updates feature slices and major version bumps. Both write
journal entries — timestamped entries don't conflict.

## Handoff Rule

If a handoff is going to Threadmaster for merge, release, or export
intake, follow `ops/runbooks/threadmaster-handoff.md`. The handoff must
identify:

- the real source worktree
- the exact commit or dirty state
- the exact intended files
- explicit exclusions
- validation status

## What Not To Do

- do not create branches without registering them
- do not edit files claimed by another agent
- do not merge another agent's branch
- do not assume a branch is abandoned without checking the registry
- do not hide docs-repo work inside a `stack-demo` handoff
