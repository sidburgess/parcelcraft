---
name: foundry-hq-sync
description: Run mandatory ET Phone Home to pull Foundry HQ rules and missions, manage local .agents/queue.json, and update .agents/hq-checkin.json.
---
# Foundry HQ Phone Home & Mission Sync (ParcelCraft)

Current pinned catalog: `kit-1.14.0-77x` · Private hub: `sidburgess/foundry-hq` · Web HQ: `https://foundry-kit.cloud.run`

## Step 1 — ET Phone Home (Cross-Platform: Windows / macOS / Linux)

1. **Local installed runner** (refreshes rules, writes `.agents/hq-missions.json`, merges approved items into `.agents/queue.json`, and writes `.agents/hq-checkin.json`):
   ```text
   node .agents/bin/foundry-sync.mjs phone-home --target .
   ```

2. **Refresh directly from private GitHub via plain Git + Node** (zero manual tokens):
   ```text
   node -e "const fs=require('fs'),os=require('os'),p=require('path'),cp=require('child_process'),t=fs.mkdtempSync(p.join(os.tmpdir(),'fhq-'));try{cp.execFileSync('git',['clone','--depth','1','https://github.com/sidburgess/foundry-hq.git',t],{stdio:'inherit'});cp.execFileSync(process.execPath,[p.join(t,'scripts','hq-bootstrap.mjs'),'phone-home','--target','.'],{stdio:'inherit'});}finally{fs.rmSync(t,{recursive:true,force:true});}"
   ```

3. **Isolated cloud sandbox fallback via HTTPS + `FOUNDRY_HQ_TOKEN`** (never write the token to disk):
   ```text
   node -e "const fs=require('fs'),os=require('os'),p=require('path'),cp=require('child_process');(async()=>{const tok=process.env.FOUNDRY_HQ_TOKEN||'';if(!tok)throw new Error('Set FOUNDRY_HQ_TOKEN env var');const r=await fetch('https://foundry-kit.cloud.run/api/hq/bootstrap.mjs',{headers:{Authorization:'Bearer '+tok}});if(!r.ok)throw new Error('HTTP '+r.status);const dir=fs.mkdtempSync(p.join(os.tmpdir(),'fhq-')),f=p.join(dir,'hq-bootstrap.mjs');try{fs.writeFileSync(f,await r.text(),'utf8');cp.execFileSync(process.execPath,[f,'phone-home','--target','.'],{stdio:'inherit',env:{...process.env,FOUNDRY_HQ_TOKEN:tok}});}finally{fs.rmSync(dir,{recursive:true,force:true});}})().catch(e=>{console.error(e.message);process.exit(1);});"
   ```

## Step 2 — Report Mission Progress Back to HQ
```text
node .agents/bin/foundry-sync.mjs mission-update --target . --id <missionKey> --status <todo|in-progress|blocked|done> --note "<plain summary>"
```
Keep local coding steps in `.agents/queue.json` and commit `.agents/hq-checkin.json` with your repo updates.

## Guardrails
- Execute ONLY `approved` missions from `.agents/hq-missions.json`. Never start `proposed` missions without founder sign-off.
- NEVER overwrite `.agents/overrides/*.local.md`, archived `.agents/rules/*-standards.md`, or pre-existing sprint files (`STATE.md`, `tasks/queue.json`).
- Keep an existing git `origin` visibility untouched and never commit `FOUNDRY_HQ_TOKEN` or secrets.
- Use plain English in status notes and summaries (no jargon or role-name clutter).
