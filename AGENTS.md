# AGENTS.md — ParcelCraft

> Synced from Foundry HQ (`kit-1.14.0-77x`, stage: `production`). Pull-only private upstream (`sidburgess/foundry-hq`).
> Never overwrite `.agents/overrides/*.local.md`. Write in plain English (no jargon or role-name clutter).

## ET Phone Home & Mission Queue
- Phone home: `node .agents/bin/foundry-sync.mjs phone-home --target .`
- Missions: `.agents/hq-missions.json` (approved-only) · Queue: `.agents/queue.json`
- Check-in: `node .agents/bin/foundry-sync.mjs checkin --target . --write` · Rule: `.agents/rules/foundry-hq.md`
- Vault: `.agents/doctrine/HQ_DOCTRINE.md` · `.agents/patterns/GOLDEN_MODULES.md`

## Authentication & Data-Exposure Contract
- **Displays App/User Data:** `true` · **Auth Option:** `deferred-signin`
- **Guardrail Pattern:** `.agents/patterns/auth-data-guard.md`

## Conflict Arbitration (Highest Precedence Wins)
1. **Security & Compliance** — Auth boundaries, privacy/deletion rules, secrets hygiene, and data access controls always override lower tiers.
2. **Data Integrity & Schema** — Validated models, immutable ownership fields, backup/rollback safety, and persistence contracts.
3. **Architecture, Ops & FinOps** — Deterministic builds, live health checks, scaling/cost caps, rate limits, and dependency freshness.
4. **Accessibility & Core UX** — WCAG focus/contrast, visible error banners, responsive layouts, and plain-language copy.
5. **Growth & Lifecycle** — Onboarding clarity, activation loops, empty-state guidance, and retention polish.

## Persona Expert Router & Workflow Handoffs
| Tier | Pillar | Expert | Ver | Skill | Local Override |
| ---: | :--- | :--- | :--- | :--- | :--- |
| 1 | privacy | Privacy & Policy Officer | `v1.0.0` | `.agents/skills/privacy-policy-officer/SKILL.md` | `.agents/overrides/privacy-policy-officer.local.md` |
| 1 | security | Security & Policy Sentinel | `v1.5.0` | `.agents/skills/security-policy-sentinel/SKILL.md` | `.agents/overrides/security-policy-sentinel.local.md` |
| 2 | data | Data & Schema Steward | `v1.3.0` | `.agents/skills/data-schema-steward/SKILL.md` | `.agents/overrides/data-schema-steward.local.md` |
| 3 | finops | FinOps & Quota Controller | `v1.0.0` | `.agents/skills/finops-quota-controller/SKILL.md` | `.agents/overrides/finops-quota-controller.local.md` |
| 3 | ops | Reliability & Build Engineer | `v1.2.0` | `.agents/skills/reliability-build-engineer/SKILL.md` | `.agents/overrides/reliability-build-engineer.local.md` |
| 4 | ops | UX & Accessibility Craftsman | `v1.4.0` | `.agents/skills/ux-accessibility-craftsman/SKILL.md` | `.agents/overrides/ux-accessibility-craftsman.local.md` |

## ParcelCraft Domain & Design Router
- Design System: [docs/DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md) · Domain Guide: `.agents/rules/parcelcraft-guide.md`
- Workspace Skills: `.agents/skills/parcelcraft-scrum/SKILL.md` · `.agents/skills/parcelcraft-release/SKILL.md`
