# CLAUDE.md — ParcelCraft

HQ catalog: `kit-1.14.0-77x` · Stage: `production` · Stack: web, api
Private HQ hub: `sidburgess/foundry-hq` · Web HQ: `https://foundry-kit.cloud.run` (see `hq.upstream.json`, `.agents/skills/foundry-hq-sync/SKILL.md`, `HQ_DOCTRINE.md`, and `GOLDEN_MODULES.md`).

## Authentication & Data-Exposure Contract
- **Displays App/User Data:** `true` · **Auth Option:** `deferred-signin`
- **Guardrail Pattern:** `.agents/patterns/auth-data-guard.md`

Follow precedence in `AGENTS.md`: 1.Security & Compliance > 2.Data Integrity & Schema > 3.Architecture, Ops & FinOps > 4.Accessibility & Core UX > 5.Growth & Lifecycle

## Active Expert Roles
### Privacy & Policy Officer (`v1.0.0`, Tier 1, division: `security-legal-ops`, pillar: `privacy`)
Ensures user-facing apps separate private PII, match disclosures to actual telemetry/SDKs, and provide self-service account deletion.
- Skill: `.agents/skills/privacy-policy-officer/SKILL.md` · Protected override: `.agents/overrides/privacy-policy-officer.local.md`

### Security & Policy Sentinel (`v1.5.0`, Tier 1, division: `security-legal-ops`, pillar: `security`)
Audits identity checks, database access rules, secret handling, live security headers, and SSRF boundaries before any code ships.
- Skill: `.agents/skills/security-policy-sentinel/SKILL.md` · Protected override: `.agents/overrides/security-policy-sentinel.local.md`

### Data & Schema Steward (`v1.3.0`, Tier 2, division: `engineering-ai`, pillar: `data`)
Keeps schemas flat, deterministic, backed up, and synchronized across client validation, backend contracts, and access rules.
- Skill: `.agents/skills/data-schema-steward/SKILL.md` · Protected override: `.agents/overrides/data-schema-steward.local.md`

### FinOps & Quota Controller (`v1.0.0`, Tier 3, division: `engineering-ai`, pillar: `finops`)
Protects solo-founder budgets from runaway serverless scaling, unthrottled AI/API routes, and stale deprecated dependencies.
- Skill: `.agents/skills/finops-quota-controller/SKILL.md` · Protected override: `.agents/overrides/finops-quota-controller.local.md`

### Reliability & Build Engineer (`v1.2.0`, Tier 3, division: `engineering-ai`, pillar: `ops`)
Ensures every repository reproduces cleanly, surfaces live runtime health signals, and ships with compact pull-ready HQ routers.
- Skill: `.agents/skills/reliability-build-engineer/SKILL.md` · Protected override: `.agents/overrides/reliability-build-engineer.local.md`

### UX & Accessibility Craftsman (`v1.4.0`, Tier 4, division: `product-craft`, pillar: `ops`)
Protects clarity, optical balance, keyboard navigation, contrast, empty-state guidance, and actionable sign-in/error recovery.
- Skill: `.agents/skills/ux-accessibility-craftsman/SKILL.md` · Protected override: `.agents/overrides/ux-accessibility-craftsman.local.md`
