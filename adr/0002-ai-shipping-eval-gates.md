# ADR 0002 — Minimum evaluation gates for customer-facing AI changes

- **Status:** Accepted
- **Date:** 2026-06-09
- **Owner:** Sandesh de Silva

## Context

AI features fail in ways that differ from traditional software: regressions can be subjective, safety issues can be rare-but-severe, and “it worked in the demo” is not an evaluation strategy.

## Decision

No customer-facing AI behavior ships without:

1. **A written evaluation plan** — datasets or rubrics, baseline, and acceptance thresholds tied to user-visible outcomes.
2. **Offline checks before online expansion** — staged rollout with monitoring and rollback.
3. **Human escalation paths** for abuse, policy violations, and low-confidence outputs.

## Consequences

**Positive**

- Teams catch failure modes before they become brand incidents.
- Product, design, and legal can review the same artifact set.

**Negative**

- Slower shipping for early experiments; requires discipline to keep evaluations maintained.

## Mitigations

- Treat evaluation assets as **living** artifacts: version them alongside model and prompt changes.
- Prefer narrow launches that reduce blast radius over broad silent changes.
