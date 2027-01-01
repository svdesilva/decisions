# Backlog

Bigger upgrades, in the order they would add the most. Small fixes go straight to pull requests.

## Site and tooling

1. **Supersession links.** Let a record say `Superseded by ADR NNNN` and have the check verify the target exists; show both directions on the site.
2. **Tags and filters.** An optional `- **Tags:**` field (for example `ai`, `api`, `platform`) with filter chips on the index once there are more than about ten records.
3. **Feed.** An Atom feed of new and changed records, generated alongside the pages.
4. **Social card.** A generated Open Graph image per record (title and status on the site's paper), still with no third-party requests.
5. **Link check for outbound links.** A scheduled job that flags dead external links in records without blocking pull requests.

## Candidate topics to write

Ideas only. Each needs its own context and a real decision before it becomes a record.

- Feature flags: who can flip them in production, and how long a flag may live.
- Prompt and model versioning: what counts as a release for an AI feature.
- LLM judges in evaluation: when a judge's score can gate a launch.
- Data retention for AI interaction logs.
- Build versus buy for vector search.
- Internal tools versus customer-facing surfaces: which review bar applies where.
