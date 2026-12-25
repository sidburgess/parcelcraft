---
name: foundry-hq-sync
description: Sync upstream Foundry HQ personas, doctrine, and Golden Modules while preserving .local.md overrides, and generate a source-free QA check-in receipt.
---
# Foundry HQ Sync & Check-In (ParcelCraft)

Current pinned catalog: `kit-1.9.0-068` · Private hub: `sidburgess/foundry-hq` · Web HQ: `https://foundry-kit.cloud.run`

## Step 1 — Pull Upstream Standards (Pick First Available Channel)

1. **Local installed runner** (auto-checks attached `/home/antigravity/sidburgess/foundry-hq`, then `gh api`, then `$FOUNDRY_HQ_TOKEN`):
   ```bash
   node .agents/bin/foundry-sync.mjs pull --target . --app parcelcraft
   ```

2. **Refresh runner directly from private GitHub** (zero manual tokens whenever `gh` is connected):
   ```bash
   mkdir -p .agents/bin && gh api "repos/sidburgess/foundry-hq/contents/scripts/hq-bootstrap.mjs?ref=main" --jq .content | base64 -d > .agents/bin/foundry-sync.mjs && node .agents/bin/foundry-sync.mjs pull --target . --app parcelcraft
   ```

3. **Refresh runner via HTTPS + 1h Owner Token** (standalone unattached chats or Replit; pass token via env var only):
   ```bash
   mkdir -p .agents/bin && curl -fsSL -H "Authorization: Bearer $FOUNDRY_HQ_TOKEN" https://foundry-kit.cloud.run/api/hq/bootstrap.mjs -o .agents/bin/foundry-sync.mjs && node .agents/bin/foundry-sync.mjs pull --target . --app parcelcraft
   ```

## Step 2 — Emit a Source-Code-Free Check-In Receipt
Run the local runner to print a `foundry-hq-checkin-v1` JSON receipt containing only boolean signals and scores (zero source code), then paste it into **Role QA & Audits** in Foundry HQ:
```bash
node .agents/bin/foundry-sync.mjs checkin --target . --app parcelcraft
```

## Guardrails
- NEVER overwrite or delete `.agents/overrides/*.local.md`.
- NEVER commit `FOUNDRY_HQ_TOKEN` or any bearer ID token to git, docs, or `.env` files.
- Re-run `checkin` after fixing any Tier-1 auth/security or build findings.
