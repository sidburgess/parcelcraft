---
trigger: always_on
description: Mandatory Foundry HQ ET Phone Home, approved-only Mission Board sync, override protection, and plain-English standard.
---
# Foundry HQ Governance (ParcelCraft)

This project pulls rules, missions, and updates from **Foundry HQ** (`kit-1.14.0-77x`, pull-only — HQ never pushes commits here):
- **Private GitHub Hub:** `sidburgess/foundry-hq` · **Web HQ:** `https://foundry-kit.cloud.run`
- **Mandatory ET Phone Home:** At the start of every session and after major milestones, run `node .agents/bin/foundry-sync.mjs phone-home --target .` to refresh rules and sync `.agents/hq-missions.json`.
- **Local Team Queue:** Break approved HQ missions into local coding steps inside `.agents/queue.json`. Never overwrite existing sprint files (like `STATE.md` or `tasks/queue.json`), `.agents/overrides/*.local.md`, archived `.agents/rules/*-standards.md`, or an existing git remote visibility.
- **Approved-Only Execution:** Execute ONLY missions marked `approved`. Never start `proposed` missions without founder sign-off. Pause before spending money, changing billing/IAM/domains, deleting data/services, or launching publicly.
- **Report Status Back:** Run `node .agents/bin/foundry-sync.mjs mission-update --target . --id <missionKey> --status <todo|in-progress|blocked|done> --note "<plain summary>"` and commit `.agents/hq-checkin.json` when pushing.
- **Plain English & Tier-1 Precedence:** Speak directly in plain English (no AI-speak, no unsolicited persona roll-calls, minimal inline code pills in prose). Security, privacy, and legal rules always override growth or speed.
