# HQ_DOCTRINE.md — Personal App Dev HQ Standards

> Pulled from Foundry HQ (`kit-1.14.0-77x`). Global rules shared across all apps.

## Pull-Only HQ Governance (`architecture` · `mandatory`)
App repositories own their code and .agents/overrides/*.local.md nuance. Agents working inside each app pull updated base standards from HQ instead of HQ pushing blind commits.

```text
node .agents/bin/foundry-sync.mjs phone-home --target .
```

## Mandatory ET Phone Home & Mission Sync (`architecture` · `mandatory`)
Every app checks in with Foundry HQ at session start and after major milestones to refresh rules, pull .agents/hq-missions.json, and keep local steps in .agents/queue.json without overwriting existing sprint files. Execute only approved missions (never proposed), update status with mission-update, and commit .agents/hq-checkin.json.

```text
node .agents/bin/foundry-sync.mjs phone-home --target .
node .agents/bin/foundry-sync.mjs mission-update --target . --id <missionKey> --status <todo|in-progress|blocked|done> --note "<plain update>"
```

## Chief of Staff Independent Red-Team Gate (`architecture` · `mandatory`)
The HQ Coordinator automatically selects the relevant personas and spawns independent specialist sub-agents to red-team high-stakes security, privacy, legal, pricing, architecture, or multi-repo decisions before presenting recommendations.

```text
Pick relevant specialists -> spawn independent sub-agent review -> surface real disagreements plainly
```

## Plain English & Zero AI-Speak Standard (`ux-a11y` · `mandatory`)
Write founder briefings, UI copy, and error messages in direct plain English. Ban consultant jargon, hype filler, unsolicited persona roll-calls, and excessive inline code-pill clutter in prose.

```text
Lead with the action -> short plain sentences -> zero buzzwords -> minimal inline backticks
```

## Pre-Recommendation Persona Council Gate (`architecture` · `mandatory`)
Before recommending any architecture, workflow, or multi-repo rollout, actively consult the relevant Tier 1-4 persona skills via lookup_skills and verify cross-platform commands, non-destructive file/remote handling, zero stale placeholders, and 1-app canary testing.

```text
Consult Tier 1-4 SKILL.md -> check placeholders & OS portability -> test 1 canary first
```

## Authenticated Data Display Standard (`security-auth` · `mandatory`)
Any screen displaying or storing app/user data requires a verified authentication option (strict gate, deferred sign-in, or token-verified API) and full memory/DOM purge on sign-out.

```text
onAuthStateChanged(auth, (u) => { clearUnsubs(); if (!u) purgeState(); });
```

## Solo-Founder FinOps Ceiling (`finops-cost` · `mandatory`)
Cap serverless max-instances, throttle public and AI/LLM endpoints, and default to lightweight model tiers unless deep reasoning is explicitly required.

```text
--max=1 (starter) | explicit rate limit & request timeout on public routes
```

## Self-Service Account & Data Deletion (`privacy-policy` · `mandatory`)
Every app storing user profiles or personal records must expose an authenticated account and data deletion flow and keep PII separated from public discovery views.

```text
DELETE /api/account -> verify caller token -> purge owned records
```
