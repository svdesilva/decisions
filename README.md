# Decisions

Non-sensitive **architecture and product decision records** I keep while leading platform and AI-adjacent work. If it is customer-specific, confidential, or legally privileged, it does not live here.

These documents are written so engineering partners can skim the **why**, not just the **what**.

---

## How to read this repository

- `adr/` — short decision records (context → decision → consequences).
- `templates/` — blank ADR template I reuse on new bets.

---

## Index

| ADR | Topic |
|-----|--------|
| [0001](adr/0001-managed-realtime-for-collaboration.md) | Managed realtime vs. self-hosting for collaboration surfaces |
| [0002](adr/0002-ai-shipping-eval-gates.md) | Minimum evaluation gates before customer-facing AI changes ship |
| [0003](adr/0003-api-versioning-and-deprecation-comms.md) | Public API versioning and deprecation communications |

---

## Related build work

Implementation notes and a runnable reference for realtime collaboration live alongside code in [**miro-clone**](https://github.com/svdesilva/miro-clone).
