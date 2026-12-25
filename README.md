# Decisions

Non-sensitive **architecture and product decision records** for platform and AI-adjacent work. Customer-specific, confidential, or legally privileged material does not belong here.

These documents are written so engineering partners can skim the **why**, not just the **what**.

---

## How to read this repository

- `adr/` — short decision records (context → decision → consequences).
- `templates/` — blank ADR template for new bets.

---

## Index

| ADR | Topic |
|-----|--------|
| [0001](adr/0001-managed-realtime-for-collaboration.md) | Managed realtime vs. self-hosting for collaboration surfaces |
| [0002](adr/0002-ai-shipping-eval-gates.md) | Minimum evaluation gates before customer-facing AI changes ship |
| [0003](adr/0003-api-versioning-and-deprecation-comms.md) | Public API versioning and deprecation communications |
| [0004](adr/0004-agent-tool-access-as-policy.md) | Agent tool access is enforced by a policy file, not the prompt |
| [0005](adr/0005-online-eval-and-rollback-criteria.md) | Online evaluation and rollback criteria for LLM features (proposed) |
| [0006](adr/0006-human-approval-for-agent-actions.md) | Human approval for agent actions: waiting, timeouts and audit (proposed) |

---

## Related build work

Implementation notes and a runnable reference for realtime collaboration live alongside code in [**miro-clone**](https://github.com/svdesilva/miro-clone).
