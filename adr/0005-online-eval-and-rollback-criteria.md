# ADR 0005 — Online evaluation and rollback criteria for LLM features

- **Status:** Proposed
- **Date:** 2026-12-25

## Context

[ADR 0002](0002-ai-shipping-eval-gates.md) requires offline evaluation before an AI change ships, followed by a staged rollout "with monitoring and rollback". It does not say what is monitored, how large a regression triggers a rollback, or who makes the call. In practice that gap gets filled during an incident, by whoever is online, after customers have already seen the regression.

Offline evaluation also stops being enough once a feature is live:

- **Traffic drifts.** Real inputs get longer, arrive in new languages, and ask for things the eval set never covered.
- **Several things change independently.** Model version, prompt, retrieval index, tool policy and decoding settings each ship on their own schedule, and any one of them can move quality.
- **Providers change models.** A floating model alias can change behavior with no change on our side.
- **There is no ground truth at request time.** Explicit feedback is sparse and skewed toward unhappy users. LLM-judge scores are cheap, but the judge is itself a model that can drift.

We need criteria, agreed before launch, that turn production signals into one of three actions: keep ramping, pause, or roll back.

## Decision

Every customer-facing LLM feature ships with an **online evaluation spec**, versioned beside its offline evaluation plan and reviewed at launch readiness. The spec covers the five points below.

### 1. One release unit, rolled back as a whole

The pinned model version, prompt, tool policy ([ADR 0004](0004-agent-tool-access-as-policy.md)), retrieval configuration and decoding settings are versioned together as a single release unit. Rolling back means returning to the previous release unit, not editing a prompt in place. The previous unit stays deployable until the new one completes its final ramp stage.

Production uses pinned model versions, never floating aliases. A provider-side model change, including a forced migration off a deprecated version, is a new release unit and goes through ADR 0002 and this ramp like any other change.

### 2. Three tiers of signal, three different responses

| Tier | What it measures | Examples | Response on breach |
|------|------------------|----------|--------------------|
| **1. Hard failures** | Deterministic checks on every request | Errors and timeouts, structured-output parse failures, safety-classifier hits, tool calls denied by policy, p95 latency over budget | **Automatic rollback** to the previous release unit, and a page to the owner. No meeting. |
| **2. Quality** | Scoring of a sample of live traffic | LLM-judge score on the offline rubric, task completion, regenerate and heavy-edit rates, escalations to a human | **Automatic pause** at the current ramp stage. The owner decides to roll back or proceed within one business day; with no decision, it rolls back. |
| **3. Adoption and trust** | Slow, aggregate outcomes | Feature retention, opt-outs, support tickets tagged to the feature | **Reviewed** at the scheduled post-launch review. Feeds the next release, not the incident path. |

Thresholds are written as a margin against the control (for example, "parse-failure rate more than X points above control, sustained for Y minutes"), not as absolute numbers copied from another feature. Each spec records its own values and the reasoning behind them.

### 3. Compare against a concurrent control

Each ramp stage keeps a holdback on the previous release unit, scored the same way at the same sample rate. A quality change is then reported as a difference with a confidence interval, not as a before-and-after comparison across different weeks of traffic. A stage advances only when it has both a minimum dwell time and a minimum number of scored samples, both written in the spec.

The default ramp is internal → 1% → 10% → 50% → 100%. A high-risk feature may add a shadow stage before 1%: the new unit runs on live inputs and its outputs are scored but never shown, so Tier 1 and judge signals are checked with no customer exposure.

### 4. Keep the judge honest

The online LLM judge is the same one validated under ADR 0002. Its agreement with human graders is re-measured on a regular sample of labelled production cases. If agreement falls below the level agreed at launch, judge-based Tier 2 signals become informational until the judge is recalibrated, and the human-review sample increases in the meantime.

### 5. Production failures become offline cases

Every rollback and every Tier 2 pause adds the triggering cases, redacted, to the offline evaluation set. The next release is gated on them under ADR 0002, so the same regression cannot ship twice unnoticed.

## Relationship to other decisions

- **[ADR 0002](0002-ai-shipping-eval-gates.md)** is unchanged and still decides whether a change may start rolling out. This record defines what "monitoring and rollback" in its second gate means, and gives its "living artifacts" mitigation a concrete source of new cases.
- **[ADR 0004](0004-agent-tool-access-as-policy.md)** supplies a Tier 1 signal: a jump in calls refused by default or by a deny rule usually means the agent is attempting something new. The tool policy is part of the release unit, so a rollback reverts the policy together with the prompt and model. A policy change that widens what an agent may do ramps like any other release.

## Consequences

**Positive**

- Rollback decisions are made before launch, by the people who understand the feature, instead of during an incident.
- Deterministic failures are reverted in minutes without waiting for a human.
- Quality is measured against a live control, so a shift in traffic mix is not mistaken for a regression, or the reverse.
- Provider model changes stop being silent.

**Negative**

- Judge scoring of sampled traffic adds inference cost, and the holdback delays full rollout.
- Pinning versions and keeping the previous unit deployable adds release-engineering work.
- Sampling live traffic means storing and processing prompts and outputs. Customers with no-retention or regional terms must be excluded or handled in-region, which can bias the sample.

## What we will watch

- Automatic rollbacks per release: frequent Tier 1 rollbacks point at a gap in the offline gate; none at all over many releases may mean thresholds are too loose.
- Tier 2 pauses that end in "proceed": if most do, the quality thresholds are too tight or the judge is noisy.
- Time from pause to decision, and how often the default rollback fires because nobody decided.

## Alternatives considered

- **Dashboards and on-call judgment.** Cheapest, and the default today. Decisions are slow, inconsistent between features, and depend on who is on call.
- **Automatic rollback on every signal, including quality.** Fastest, but judge scores and behavioral signals are noisy enough to cause flapping, and teams respond to flapping by loosening thresholds until they mean nothing.
- **Refreshing the offline set more often, with no online criteria.** Useful, and point 5 does it, but it cannot see traffic drift or provider changes until after the next release.
- **Shadow traffic only.** No customer exposure, but it cannot measure user outcomes and doubles inference cost while it runs. Kept as an optional stage, not a replacement.

## Open questions

- Who owns the ramp controller and its rollback automation: each feature team, or a shared platform team?
- Default judge sample rate, and the cost budget it implies, by feature risk level.
- Whether low-traffic features need a different advancement rule, since they may never reach the minimum sample at 1%.
