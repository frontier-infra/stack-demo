# The Workshop (stack-demo) Operations Hub

> Every agent session starts here. Read this file before touching code.

This is the operational source of truth for The Workshop (stack-demo) development. It
lives at `ops/` in the private `stack-demo` repo.

## How to Use This

1. New session? Read this file, then check `slices/REGISTRY.md` and `projects/ACTIVE.md`
2. Starting work? Claim your slice in `REGISTRY.md` before creating branches
   (`rules/agent-coordination.md` is the full claim → work → sync contract)
3. Finishing work? Run the Sync Checklist in `rules/agent-coordination.md`
4. Need a process? Check `runbooks/` before improvising
5. Handing work back to Threadmaster? Follow `runbooks/threadmaster-handoff.md`
6. Unsure about a rule? Check `rules/` because they override your instincts

Operator truth and evidence are explicit:

```bash
cat ops/rules/operator-truth-and-evidence.md
```

Threadmaster handoffs are machine-checkable:

```bash
node scripts/check-handoff.mjs path/to/handoff.md
```

## Directory Layout

```text
ops/
├── README.md
├── runbooks/
│   ├── patrol.md                  # Bug + Feature patrol loops (both stations)
│   ├── pr-workflow.md             # PR + quality gates + email
│   ├── incident-response.md       # Site down? Start here
│   ├── daily-digest.md            # Morning summary report
│   ├── loop-contract.md           # Phase 0 sync — all loops must follow
│   ├── changelog.md               # Version management
│   ├── dev-workflow.md            # Day-to-day development flow + release lane
│   ├── gates.md                   # Deterministic enforcement gates
│   ├── maintainer-gate.md         # Merge validation checklist
│   └── threadmaster-handoff.md    # Handoff packet structure
├── gates/
│   └── gates.config.json          # Policy for the deterministic gates
├── projects/
│   └── ACTIVE.md
├── rules/
│   ├── agent-coordination.md      # Claim → work → sync (slices, tracker, checklist)
│   ├── branching.md
│   ├── operator-truth-and-evidence.md
│   │                             # Truth, proof, and no-fabrication contract
│   └── never-do.md
├── handoffs/
│   └── README.md                  # Threadmaster handoff packets land here
├── slices/
│   └── REGISTRY.md
└── log/
    └── JOURNAL.md
```

## Patrol Cycle (Visual)

```mermaid
flowchart TD
    START[Patrol Cycle Starts<br/>Every 30 min] --> P0[Phase 0: Sync & Review<br/>git pull + re-read runbooks<br/>Check REGISTRY + ACTIVE]
    
    P0 --> SITE{Site Health}
    SITE -->|DOWN| ALERT[Send Alert Email]
    SITE -->|UP| CI{CI Health}
    CI -->|RED| CIISSUE[Auto-create Issue]
    CI -->|GREEN| ISSUES[Check GitHub Issues]
    CIISSUE --> ISSUES
    
    ISSUES -->|No issues| WAIT[Wait 30 min]
    ISSUES -->|Issues found| CLASSIFY{Classify}
    
    CLASSIFY -->|FEATURE| FR[Escalate]
    CLASSIFY -->|BUG| BATCH[ONE branch for cycle]
    
    FR --> NEXT{More?}
    BATCH --> FIX[Fix + commit]
    FIX --> NEXT
    NEXT -->|Yes| CLASSIFY
    NEXT -->|Done| BUILD{Build}
    
    BUILD -->|Fail| FIXB[Fix]
    FIXB --> BUILD
    BUILD -->|Pass| PR[ONE PR for batch]
    
    PR --> G1{CI} --> G2{Review} --> G3[Email] --> G4[MERGE]
    G4 --> CLOSE[Close all issues]
    CLOSE --> WAIT

    style ALERT fill:#ef4444,color:#fff
    style FR fill:#f59e0b,color:#000
    style P0 fill:#8b5cf6,color:#fff
    style G3 fill:#22c55e,color:#000
    style G4 fill:#22c55e,color:#000
    style WAIT fill:#64748b,color:#fff
    style BATCH fill:#0ea5e9,color:#fff
    style PR fill:#0ea5e9,color:#fff
```

## Patrol Stations

Two machines run continuous AI agent loops:

| Station | Machine | Session | Runbook | Role |
|---------|---------|---------|---------|------|
| **Bug Patrol** | M2 Mac Studio | `workshop-patrol` | `runbooks/patrol.md` (Bug station) | Auto-fix bugs, escalate features |
| **Feature Patrol** | M3 Studio Ultra | `workshop-dev` | `runbooks/patrol.md` (Feature station) | Build approved features, monitor |

Both follow the **loop contract** (`runbooks/loop-contract.md`) and share quality gates (`runbooks/pr-workflow.md`).

## Quality Gates

Every PR must pass these gates in order before merge:

```
Create branch → Build → Create PR → CI → Code Review → PR Email → Merge
```

See `runbooks/pr-workflow.md` for details.

## Operator Trust Contract

Whenever an operator-facing agent is reporting progress, claiming completion,
or escalating a blocker, it follows `ops/rules/operator-truth-and-evidence.md` —
the contract plus the blocker and completion packet templates.

## Issue Tracker

Check gh issue list --repo frontier-infra/stack-demo before significant work; create an issue if the work is untracked.

## The Three Rules

1. Check before you act.
2. Claim before you touch.
3. Log when you're done.
