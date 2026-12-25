# How we decide

One page on when a decision gets a record, how much to write, how fast it is reviewed, and how a decision is changed later. The records themselves are in [`adr/`](../adr/).

## When a record is required

Write a record when a decision is **hard to reverse**, **crosses a team boundary**, or **will be asked about later**. One of these is enough:

- It changes a contract someone else depends on: an API, a data retention promise, a permission boundary, a customer-facing default.
- Reversing it would take more than a week, or would need a migration.
- It chooses a vendor, a platform or a model that other work will build on.
- It sets a rule that other records or launch checklists will cite, such as an evaluation gate or a rollback threshold.
- Two reasonable people disagreed, and the decision was made anyway. The record is where the losing option is written down with respect.

Do not write a record for a choice that is local to one codebase and cheap to undo. That belongs in a pull request description or a code comment.

If you are unsure, write a lightweight record. It takes ten minutes, and a decision nobody can find costs more than one nobody needed.

## Lightweight and full records

Both kinds live in `adr/`, share the numbering and appear in the README index, so the [check](../scripts/check-adrs.mjs) applies to both. They differ in how much they say.

| | Lightweight | Full |
|---|---|---|
| Template | [`templates/lightweight-decision.md`](../templates/lightweight-decision.md) | [`templates/adr-template.md`](../templates/adr-template.md) |
| Length | half a page | one to three pages |
| Use when | one team, reversible within a quarter, no customer-visible change | anything in the list above that is not reversible within a quarter, or that touches customers, money, data or security |
| Sections | Context, Decision, Consequences, Alternatives (one line each) | the same, plus relationship to other records, what we will watch, and open questions |
| Reviewers | one engineer or product peer outside the authoring pair | the owning team's lead plus every team named in the consequences |

A lightweight record can be upgraded: add the missing sections and ask for the wider review. The number and the file do not change.

## Status and review

A record starts as **Proposed**. It becomes **Accepted** when the reviewers below have signed off, or **Rejected** when they have not and the author does not want to revise it. A rejected record stays in the repository; it answers "did we consider this?".

| | Lightweight | Full |
|---|---|---|
| First response | 2 working days | 5 working days |
| Decision | 5 working days | 10 working days, or a 30-minute meeting if comments go past two rounds |
| Silence after the deadline | counts as accepted; the author notes this in the record | does not count as accepted; the author escalates to the reviewers' lead |

Review is for the quality of the decision, not for prose. A reviewer who disagrees with the decision writes a comment that names the alternative they prefer, so the author can add it to the alternatives section even if the decision does not change.

Review happens in the pull request. The record itself holds the outcome, not the discussion.

## Changing a decision later

Decisions are not edited in place once accepted, except to fix typos and broken links. To change one:

1. Write a new record. Its context section says what changed since the old one and links to it.
2. Set the old record's status to **Superseded by ADR NNNN**, naming the new one. The check verifies that the number exists.
3. Keep the old record's index row. Readers who followed an old link should land on a record that tells them where to go.

A record whose subject no longer exists (the feature was removed, the vendor was dropped) is marked **Deprecated**, with one line under its title saying why.

## Writing it

- Lead with the constraint that forced the decision now, not with the history of the area.
- Name the options you rejected and the real reason, in one line each. "Too expensive" is not a reason; "costs about three engineer-months we do not have before the launch" is.
- Say what would make you revisit the decision. That is the "what we will watch" section, and it is the part people read a year later.
- Keep customer names, incident details and anything privileged out. A record that cannot be public goes in the private repository with the same format.

The mechanics (file name, number, index row, the check) are in the README under [Adding a record](../README.md#adding-a-record).
