# Decisions

Non-sensitive **architecture and product decision records** for platform and AI-adjacent work. Customer-specific, confidential, or legally privileged material does not belong here.

These documents are written so engineering partners can skim the **why**, not just the **what**.

**Read them on the web:** [trydecisions.netlify.app](https://trydecisions.netlify.app/).

---

## How to read this repository

- `adr/` — short decision records (context → decision → consequences).
- `templates/` — blank ADR template for new bets.

## Writing a new record

1. Copy [`templates/adr-template.md`](templates/adr-template.md) to `adr/NNNN-short-title.md`, using the next number.
2. Fill in **Status**, **Date**, and the **Context**, **Decision** and **Consequences** sections (in that order). **Alternatives considered** is recommended.
3. Add a row to the index below.
4. Run `npm run check`. CI runs the same check on every pull request.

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

## Website

The site is generated from the Markdown in `adr/` and `templates/` by a small, dependency-free Node script (Node 20 or later):

```sh
npm run site:build            # writes site/
python3 -m http.server -d site 8000
npm test                      # renderer, checker and build tests
```

Netlify builds and deploys it using [`netlify.toml`](netlify.toml) (build command `node scripts/build-site.mjs`, publish directory `site`). `site/` is generated, so it is not committed. The address above is the suggested Netlify site name and may differ if that name is taken.

---

## Related build work

Implementation notes and a runnable reference for realtime collaboration live alongside code in [**miro-clone**](https://github.com/svdesilva/miro-clone).
