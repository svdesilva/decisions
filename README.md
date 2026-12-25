# Decisions

Non-sensitive **architecture and product decision records** for platform and AI-adjacent work. Customer-specific, confidential, or legally privileged material does not belong here.

These documents are written so engineering partners can skim the **why**, not just the **what**.

---

## How to read this repository

- `adr/` — short decision records (context → decision → consequences).
- `templates/` — blank ADR template for new bets.
- `scripts/` — a zero-dependency check for the records.

## Adding a record

1. Copy [`templates/adr-template.md`](templates/adr-template.md) to `adr/NNNN-short-title.md`, using the next number.
2. Add a row for it to the index below.
3. Run the check (Node 20 or later, no install step):

   ```sh
   node scripts/check-adrs.mjs
   ```

The check fails if a record is misnumbered, is missing its `# ADR NNNN — Title` heading, a valid **Status** (Proposed, Accepted, Rejected, Deprecated, or Superseded by ADR NNNN) or a **Date**, or a `Context`, `Decision` or `Consequences` section; if it is missing from the index; or if any relative link is broken.

---

## Index

| ADR | Topic |
|-----|--------|
| [0001](adr/0001-managed-realtime-for-collaboration.md) | Managed realtime vs. self-hosting for collaboration surfaces |
| [0002](adr/0002-ai-shipping-eval-gates.md) | Minimum evaluation gates before customer-facing AI changes ship |
| [0003](adr/0003-api-versioning-and-deprecation-comms.md) | Public API versioning and deprecation communications |
| [0004](adr/0004-agent-tool-access-as-policy.md) | Agent tool access is enforced by a policy file, not the prompt |

---

## Related build work

Implementation notes and a runnable reference for realtime collaboration live alongside code in [**miro-clone**](https://github.com/svdesilva/miro-clone).
