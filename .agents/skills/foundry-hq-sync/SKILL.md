---
name: foundry-hq-sync
description: Sync upstream Foundry HQ personas, doctrine, and Golden Modules cross-platform while preserving .local.md overrides and pre-existing AGENTS.md rules, and write UTF-8 .agents/hq-checkin.json.
---
# Foundry HQ Sync & Check-In (ParcelCraft)

Current pinned catalog: `kit-1.13.0-6h8` · Private hub: `sidburgess/foundry-hq` · Web HQ: `https://foundry-kit.cloud.run`

## Step 1 — Pull Upstream Standards (Cross-Platform: Windows / macOS / Linux)

1. **Local installed runner** (auto-checks attached HQ dir, `gh api`, plain `git clone --depth 1`, then `FOUNDRY_HQ_TOKEN`; writes `.agents/hq-checkin.json` automatically):
   ```text
   node .agents/bin/foundry-sync.mjs pull --target .
   ```

2. **Refresh directly from private GitHub via plain Git + Node** (zero manual tokens, zero `gh` required):
   ```text
   node -e "const fs=require('fs'),os=require('os'),p=require('path'),cp=require('child_process'),t=fs.mkdtempSync(p.join(os.tmpdir(),'fhq-'));try{cp.execFileSync('git',['clone','--depth','1','https://github.com/sidburgess/foundry-hq.git',t],{stdio:'inherit'});cp.execFileSync(process.execPath,[p.join(t,'scripts','hq-bootstrap.mjs'),'pull','--target','.'],{stdio:'inherit'});}finally{fs.rmSync(t,{recursive:true,force:true});}"
   ```

3. **Isolated cloud sandbox fallback via HTTPS + `FOUNDRY_HQ_TOKEN`** (never write the token to disk):
   ```text
   node -e "const fs=require('fs'),os=require('os'),p=require('path'),cp=require('child_process');(async()=>{const tok=process.env.FOUNDRY_HQ_TOKEN||'';if(!tok)throw new Error('Set FOUNDRY_HQ_TOKEN env var');const r=await fetch('https://foundry-kit.cloud.run/api/hq/bootstrap.mjs',{headers:{Authorization:'Bearer '+tok}});if(!r.ok)throw new Error('HTTP '+r.status);const dir=fs.mkdtempSync(p.join(os.tmpdir(),'fhq-')),f=p.join(dir,'hq-bootstrap.mjs');try{fs.writeFileSync(f,await r.text(),'utf8');cp.execFileSync(process.execPath,[f,'pull','--target','.'],{stdio:'inherit',env:{...process.env,FOUNDRY_HQ_TOKEN:tok}});}finally{fs.rmSync(dir,{recursive:true,force:true});}})().catch(e=>{console.error(e.message);process.exit(1);});"
   ```

## Step 2 — Commit & Push Directly to GitHub
- `pull` automatically writes UTF-8 `.agents/hq-checkin.json` containing only boolean signals and scores (zero source code).
- If a git `origin` remote already exists, keep its current repository and public/private visibility untouched and commit & push `AGENTS.md`, `CLAUDE.md`, `hq.upstream.json`, `kit.manifest.json`, `.agents/`, and `.cursor/` (excluding gitignored files or secrets).
- Only create a new **private** GitHub repository if no git remote exists yet.

## Guardrails
- Consult `.agents/skills/*/SKILL.md` before proposing architectures or multi-file workflows.
- NEVER overwrite or delete `.agents/overrides/*.local.md` or archived `.agents/rules/*-standards.md` files.
- NEVER commit `FOUNDRY_HQ_TOKEN` or any bearer ID token to git, docs, or `.env` files.
- Re-run `node .agents/bin/foundry-sync.mjs checkin --target . --write` after fixing any Tier-1 auth/security or build findings.
