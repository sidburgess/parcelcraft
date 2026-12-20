---
name: parcelcraft-scrum
description: Use when triaging Enhancement Requests (ERs), pulling sprint stories, updating the private ParcelCraft backlog, or marking shipped items after a release.
---

# ParcelCraft Private Scrum Workflow

## Locate Private Admin Hub
Read `.agents/rules/local-admin-path.md` (gitignored) to locate `ParcelCraft-Admin`. Never commit anything from that folder into the public ParcelCraft repository.

## Steps
1. **Check ER Inbox:** List `er-inbox/*.json` and read any new `ER-XXXX.json` files submitted by property-data threads.
2. **Privacy Scrub Check:** Verify each ER contains ZERO street addresses, counties, towns, owner names, vendor names, parcel IDs, or legacy alias terms. If anything sensitive appears, sanitize it into generic user-story language before promoting.
3. **Triage & Promote:** Update `backlog.json` (or ask the user if priority/scope is a personal preference). Move processed inbox JSON files into `er-inbox/processed/`.
4. **Pull Active Sprint:** Read `sprints/` and `items` matching the active `sprintId`. Verify acceptance criteria before writing code.
5. **Close on Ship:** After releasing a version (using `parcelcraft-release`), set completed item statuses to `"shipped"`, set `targetRelease` and `meta.currentVersion`, and prepend a concise entry to `releases` in `backlog.json`.
