---
trigger: always_on
description: Foundry HQ upstream pull-only governance, local override protection, and check-in protocol.
---
# Foundry HQ Governance (ParcelCraft)

This project pulls versioned persona rules, HQ doctrine, and Golden Modules from **Foundry HQ** (`kit-1.9.0-068`, pull-only — HQ never pushes commits here):
- **Private GitHub Hub (Zero-Token via `gh` or attached Project Resource):** `sidburgess/foundry-hq`
- **Private Web Command Center (Token-Gated):** `https://foundry-kit.cloud.run`
- **Startup Router & Precedence:** Follow `AGENTS.md`, `.agents/doctrine/HQ_DOCTRINE.md`, and `.agents/patterns/GOLDEN_MODULES.md`. Tier 1 (Security & Compliance) always wins conflicts.
- **Protected Local Overrides:** NEVER overwrite `.agents/overrides/*.local.md` during an upstream pull.
- **How to Sync or Check In:** Activate the `foundry-hq-sync` skill (`.agents/skills/foundry-hq-sync/SKILL.md`) and run `node .agents/bin/foundry-sync.mjs pull --target . --app parcelcraft` or `checkin`.
