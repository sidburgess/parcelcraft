---
trigger: always_on
description: Foundry HQ upstream pull-only governance, pre-decision persona gate, override protection, and Git-direct check-in protocol.
---
# Foundry HQ Governance (ParcelCraft)

This project pulls versioned persona rules, HQ doctrine, and Golden Modules from **Foundry HQ** (`kit-1.13.0-6h8`, pull-only — HQ never pushes commits here):
- **Private GitHub Hub (Primary, Cross-Platform via `git` or `gh`):** `sidburgess/foundry-hq`
- **Private Web Command Center (Token-Gated):** `https://foundry-kit.cloud.run`
- **Pre-Decision Persona Gate:** Before proposing architectures, workflows, or rollouts, consult the active Tier 1-4 persona skills in `.agents/skills/*/SKILL.md` and enforce Tier 1 precedence.
- **Startup Router & Precedence:** Follow `AGENTS.md`, `.agents/doctrine/HQ_DOCTRINE.md`, and `.agents/patterns/GOLDEN_MODULES.md`. Tier 1 (Security & Compliance) always wins conflicts.
- **Protected Local State:** NEVER overwrite `.agents/overrides/*.local.md`, pre-existing archived rule files in `.agents/rules/`, or an existing git `origin` visibility.
- **How to Sync or Check In:** Activate the `foundry-hq-sync` skill (`.agents/skills/foundry-hq-sync/SKILL.md`) and run `node .agents/bin/foundry-sync.mjs pull --target .` (writes UTF-8 `.agents/hq-checkin.json` ready to commit and push to GitHub).
