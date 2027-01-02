# ADR 0006 — Human approval for agent actions: waiting, timeouts and audit

- **Status:** Proposed
- **Date:** 2026-12-25

## Context

[ADR 0004](0004-agent-tool-access-as-policy.md) gave policy rules an **approve** effect: the call waits for a named human before the tool runs. It did not say how the wait works, and the first implementations each answered differently. One blocks the agent's turn until a chat message gets a reaction. One writes the request to a queue and tells the user "we will get back to you". One waits sixty seconds and then runs the call anyway.

The problems that followed are the reason for this record:

- **Silence became consent.** A timeout that ends in "allow" is a rule that widens access and that nobody wrote down or reviewed.
- **Approvers rubber-stamped.** The request said "approve refund?" with no amount, order or reason. People approved everything, which is the 100% approval rate ADR 0004 warns about, caused by the request and not by the rule.
- **Approvals outlived their context.** A refund approved forty minutes after it was requested ran against an order that had changed in the meantime. In another case the agent's session had ended, so the approved action never ran and nobody noticed.
- **Users waited on a spinner.** A blocked turn holds the model context, a connection and the user's attention for as long as the approver takes.
- **The audit trail was incomplete.** The log recorded that the tool ran, not who approved it, what they saw, or whether what ran was what they approved.

We need one answer to five questions: what the approver sees, how long the agent waits, what silence means, who may approve, and what is recorded.

## Decision

Every rule with an **approve** effect follows the rules below, enforced by the same code that enforces the policy. A feature cannot opt out by writing its own approval flow.

### 1. The approver sees the call, not a paraphrase

An approval request carries the tool name, the complete arguments with sensitive paths redacted, the policy rule that required approval, the agent's stated reason, who the end user is, and when the request expires. The approver's decision is bound to a hash of the arguments. If the agent changes a single argument, the approval is void and a new request is made.

The agent's reason is shown as text the agent produced, labelled as such. The reason helps an approver decide quickly; it is not evidence, and the request layout keeps the arguments above it.

### 2. Wait synchronously up to a budget, then switch to asynchronous

Each approve rule declares a **wait budget**, defaulting to two minutes. Within the budget the agent's turn stays open and the user sees who is being asked. When the budget runs out, the request converts to asynchronous: the agent tells the user the action is pending and ends its turn. An approval that arrives later runs the action from the stored request, keyed by its id, without replaying the conversation.

A rule may set the budget to zero (always asynchronous, for actions where a wait is not useful) or to a long value for internal tools where an approver is already at the keyboard. It may not disable the switch.

### 3. Silence is a denial

Every request expires, by default after 24 hours for asynchronous requests, configurable per rule. Expiry has the same effect as an approver saying no: the agent and the user get a readable reason, and the agent must not retry the same call in the same session. The engine enforces this by denying a repeat request with the same argument hash.

### 4. Approvers are roles, and never the party that benefits

A rule names a role with a rota, such as `support-lead`, not a person, so a holiday does not become an outage. One approver is enough unless the rule asks for two, which rules for large amounts do. The end user who triggered the action cannot approve it, and an agent cannot approve a request, including its own, since the approval tool is denied to agents by default under ADR 0004.

An approver may approve, deny with a reason, or deny with a suggested change. They cannot edit the arguments in the approval surface. If the suggestion is useful, the agent proposes a new call and a new request is made, so what ran is always exactly what someone approved.

### 5. One audit record per request

Each request produces an immutable record with: request id, rule id, argument hash and redacted arguments, requester, approver, decision, the time it was requested, decided and executed, the channel used, and the rendered text the approver saw. The ADR 0004 call log links to it. Wait time, approval rate and expiry rate per rule are reported from these records, not from the chat tool's history.

A reference implementation attaches at the `onApprove` hook of [agent-tool-policy](https://github.com/svdesilva/agent-tool-policy).

## Relationship to other decisions

- **[ADR 0004](0004-agent-tool-access-as-policy.md)** decides *whether* a call needs a human. This record decides what happens next. Its "what we will watch" section already lists approval wait time and approval rate; point 5 is where those numbers come from.
- **[ADR 0005](0005-online-eval-and-rollback-criteria.md)** treats the tool policy as part of the release unit, so wait budgets and expiry times roll back with the prompt and model. A rise in expired requests is a Tier 2 quality signal: either the approver rota is broken or the agent is asking for things people will not grant.
- **[ADR 0002](0002-ai-shipping-eval-gates.md)** requires human escalation paths. An approve rule is one such path, and it is now specified well enough to be evaluated.

## Consequences

**Positive**

- No path turns silence into an action. The only ways a side-effecting call runs are an allow rule or a human saying yes to those exact arguments.
- Approvers get the same request layout for every agent and can decide from it alone.
- Users are never stuck on an open turn longer than the budget.
- An auditor can reconstruct who approved what, and what they were looking at, from one record.

**Negative**

- Asynchronous resumption needs durable request storage and a job that runs approved actions outside a conversation, which most agent frameworks do not provide.
- Role-based approvers need a rota and an on-call tool for people who have never been on call.
- Argument binding makes "approve this and the next three like it" impossible by design; approvers who want batch approval will push for an allow rule instead, which is the right conversation to have.
- Storing the rendered request text means storing redacted customer data in a second place, with its own retention rules.

## What we will watch

- Share of requests that switch from synchronous to asynchronous: if most do, the budget or the rota is wrong for that rule.
- Expiry rate per rule: expiries should be rare; a rule that expires often is either unstaffed or asking for things nobody would approve.
- Time from approval to execution for asynchronous requests, and how often execution fails because the world changed in between.
- Approval rate per rule, read together with ADR 0004: near 100% suggests an allow rule; near 0% suggests a deny rule.

## Alternatives considered

- **Always synchronous.** Simplest to build. Ties user wait time to approver response time, and gives teams a reason to set short timeouts that fall through to allow.
- **Always asynchronous.** Never blocks a user, but turns a two-second "yes" from an approver at their desk into a round trip through a queue, and makes the agent's reply useless for the common case.
- **Timeout means allow, for low-risk rules.** Rejected. If an action is low-risk enough to run unapproved, write an allow rule with the conditions that make it low-risk, so the widening is visible in review.
- **Approver edits the arguments.** Faster when a request is nearly right, but the approved call and the executed call diverge, and the approver becomes an unaudited author of agent actions.
- **Ask the end user in the chat.** The user is often the beneficiary of the action, and a request in the chat can be shaped by injected text. Confirmation from the user is a reasonable UX step; it is not an approval under ADR 0004.

## Open questions

- Whether a request may cover a small, explicitly listed batch of calls with one approval, bound to the hash of the whole batch.
- Escalation when the role's rota is empty: a second role, or immediate expiry with a page.
- Whether to show the agent's reason to approvers at all, given that it can be persuasive without being true. The current decision shows it, labelled; the alternative is to show only the arguments.
- Retention for the rendered request text under customer contracts that forbid storing prompts, which [ADR 0005](0005-online-eval-and-rollback-criteria.md) raises for sampled traffic.
