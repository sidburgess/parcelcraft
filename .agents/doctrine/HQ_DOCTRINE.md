# HQ_DOCTRINE.md — Personal App Dev HQ Standards

> Pulled from Foundry HQ (`kit-1.13.0-6h8`). Global rules shared across all apps.

## Pull-Only HQ Governance (`architecture` · `mandatory`)
App repositories own their code and .agents/overrides/*.local.md nuance. Agents working inside each app pull updated base standards from HQ instead of HQ pushing blind commits.

```text
node .agents/bin/foundry-sync.mjs pull --target .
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
