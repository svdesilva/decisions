# ADR 0004 — Agent tool access is enforced by a policy file, not the prompt

- **Status:** Accepted
- **Date:** 2026-12-11

## Context

Agents now call tools that change things: issue refunds, send email, write files, open pull requests. The first instinct is to describe the limits in the system prompt ("never refund more than 200"). A prompt is a request to the model, not a control. It can be ignored, talked around by injected text, or silently lost when someone edits the prompt for an unrelated reason, and nobody reviewing that edit sees that a permission changed.

We need limits that hold even when the model misbehaves, that a reviewer can read, and that change through the same review as code.

## Decision

Every agent that can call a tool with side effects runs behind a **policy file**, enforced in code before the tool executes:

1. **Default deny.** A tool nobody listed is refused.
2. **First matching rule wins**, with conditions on the tool's arguments and the caller (for example `args.amount: { lte: 200 }`), and one of three effects: allow, deny, or **approve**, which waits for a named human.
3. **Limits live in the policy too:** rate limits per session or user, and a cap on total calls per session.
4. **Policies are tested and diffed.** Each policy has test cases that pin decisions, and a change to a policy shows reviewers which real calls flip from deny to allow before it merges.
5. **Every decision is logged**, with sensitive arguments redacted.

The prompt still explains the rules to the model, so it plans sensibly; the policy is what makes them true.

A reference implementation is [agent-tool-policy](https://github.com/svdesilva/agent-tool-policy).

## Consequences

**Positive**

- Permissions survive prompt edits, model swaps and prompt injection.
- Security, legal and support can review a short YAML file instead of a prompt.
- Refusals come back to the model as readable results, so it can change course instead of failing.

**Negative**

- Policies need to know argument shapes, so tool schema changes need a policy change too.
- Approval flows add latency and need an owner who actually answers.

## What we will watch

- Calls refused by default (tools nobody listed): each is either a missing rule or an agent wandering.
- Approval wait time and approval rate: a rule approved 100% of the time is probably an allow; one rejected often needs a tighter deny.

## Alternatives considered

- **Prompt instructions only.** Cheapest, and the reason for this record: not enforceable.
- **Model-side refusals and safety tuning.** Useful, but probabilistic and outside our control.
- **Hard-coding checks in each tool.** Enforceable, but scattered, untestable as a whole, and invisible in review.
