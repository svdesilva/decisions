# ADR 0001 — Managed realtime for collaboration surfaces

- **Status:** Accepted
- **Date:** 2026-06-09
- **Owner:** Sandesh de Silva

## Context

Collaboration products need low-latency presence, consistent shared state, and predictable failure behavior. Teams can implement this with self-hosted protocols and infrastructure, or adopt a managed provider that owns protocol edge cases and scale.

## Decision

For customer-facing collaboration surfaces where time-to-trust matters more than maximal control day one, **default to a managed realtime provider** with explicit contracts for data handling, retention, and regional deployment.

## Consequences

**Positive**

- Faster path to reliable presence and conflict handling for small teams.
- Clear vendor boundary for operational incidents in the realtime path.

**Negative**

- Ongoing cost and potential lock-in; migration requires deliberate planning.
- Data residency and enterprise procurement reviews become part of the launch checklist.

## Mitigations

- Keep the domain model and authorization boundary **outside** the realtime vendor where possible.
- Document rollback posture: what degrades gracefully when realtime is unavailable.
