# ADR 0003 — Public API versioning and deprecation communications

- **Status:** Accepted
- **Date:** 2026-06-09
- **Owner:** Sandesh de Silva

## Context

Public APIs create implicit contracts. Customers build workflows, integrations, and revenue on stable behavior. Breaking changes without runway burn trust and create avoidable support load.

## Decision

- **Version explicitly** (URL or header strategy—pick one and document it).
- Publish **deprecation timelines** with dates, migration steps, and compatibility shims when feasible.
- Communicate breaking changes through **multiple channels** (changelog, in-product notices for admins, email for contract customers when applicable).

## Consequences

**Positive**

- Fewer surprise outages in downstream integrations.
- Sales and support can answer “what changed?” with a single link.

**Negative**

- More upfront design for versioning; more coordination for releases.

## Mitigations

- Automate compatibility checks where possible; keep examples in docs runnable against the latest stable version.
