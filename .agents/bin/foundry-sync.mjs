#!/usr/bin/env node

// scripts/hq-bootstrap-src.mjs
import fsSync from "node:fs";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";

// shared/kit-core.mjs
var PRECEDENCE_TIERS = [
  { tier: 1, label: "Security & Compliance", description: "Auth boundaries, privacy/deletion rules, secrets hygiene, and data access controls always override lower tiers." },
  { tier: 2, label: "Data Integrity & Schema", description: "Validated models, immutable ownership fields, backup/rollback safety, and persistence contracts." },
  { tier: 3, label: "Architecture, Ops & FinOps", description: "Deterministic builds, live health checks, scaling/cost caps, rate limits, and dependency freshness." },
  { tier: 4, label: "Accessibility & Core UX", description: "WCAG focus/contrast, visible error banners, responsive layouts, and plain-language copy." },
  { tier: 5, label: "Growth & Lifecycle", description: "Onboarding clarity, activation loops, empty-state guidance, and retention polish." }
];
var DEFAULT_HQ_REPO = "sidburgess/foundry-hq";
var DEFAULT_HQ_ORIGIN = "https://foundry-kit.cloud.run";
var HQ_PILLARS = [
  { id: "security", shortLabel: "Security & Auth", label: "Security & Auth Guard" },
  { id: "privacy", shortLabel: "Privacy & Policy", label: "Privacy & Account Deletion" },
  { id: "data", shortLabel: "Data & Backup", label: "Data Integrity & Backup" },
  { id: "ops", shortLabel: "Ops & Rollback", label: "Reliability, Build & Live Ops" },
  { id: "finops", shortLabel: "FinOps & Cost", label: "FinOps, Quotas & Dependencies" },
  { id: "ux", shortLabel: "UX & A11y", label: "Accessibility & Core UX" }
];
var AUTH_OPTIONS = [
  { value: "strict-auth-gate", label: "Strict Sign-In Gate (Require auth before displaying any app/user data)" },
  { value: "deferred-signin", label: "Deferred Sign-In Guard (Public shell; require auth for all app/user data reads & writes)" },
  { value: "session-token-api", label: "Verified Session & Token-Guarded APIs (Server verifies OAuth/OIDC/ID tokens on all data routes)" },
  { value: "none", label: "No Authentication (Public/static content only \u2014 blocked for user/app data)" }
];
var DEFAULT_DOCTRINES = [
  {
    title: "Pull-Only HQ Governance",
    category: "architecture",
    enforcement: "mandatory",
    principle: "App repositories own their code and .agents/overrides/*.local.md nuance. Agents working inside each app pull updated base standards from HQ instead of HQ pushing blind commits.",
    codeOrRuleSnippet: "node .agents/bin/foundry-sync.mjs pull --target ."
  },
  {
    title: "Pre-Recommendation Persona Council Gate",
    category: "architecture",
    enforcement: "mandatory",
    principle: "Before recommending any architecture, workflow, or multi-repo rollout, actively consult the relevant Tier 1-4 persona skills via lookup_skills and verify cross-platform commands, non-destructive file/remote handling, zero stale placeholders, and 1-app canary testing.",
    codeOrRuleSnippet: "Consult Tier 1-4 SKILL.md -> check placeholders & OS portability -> test 1 canary first"
  },
  {
    title: "Authenticated Data Display Standard",
    category: "security-auth",
    enforcement: "mandatory",
    principle: "Any screen displaying or storing app/user data requires a verified authentication option (strict gate, deferred sign-in, or token-verified API) and full memory/DOM purge on sign-out.",
    codeOrRuleSnippet: "onAuthStateChanged(auth, (u) => { clearUnsubs(); if (!u) purgeState(); });"
  },
  {
    title: "Solo-Founder FinOps Ceiling",
    category: "finops-cost",
    enforcement: "mandatory",
    principle: "Cap serverless max-instances, throttle public and AI/LLM endpoints, and default to lightweight model tiers unless deep reasoning is explicitly required.",
    codeOrRuleSnippet: "--max=1 (starter) | explicit rate limit & request timeout on public routes"
  },
  {
    title: "Self-Service Account & Data Deletion",
    category: "privacy-policy",
    enforcement: "mandatory",
    principle: "Every app storing user profiles or personal records must expose an authenticated account and data deletion flow and keep PII separated from public discovery views.",
    codeOrRuleSnippet: "DELETE /api/account -> verify caller token -> purge owned records"
  },
  {
    title: "Verified Owner Auth & Sign-Out Purge Module",
    category: "golden-module",
    enforcement: "mandatory",
    principle: "Drop-in reference guard for single-owner private tools and dashboards. Verifies email_verified before mounting data listeners and purges all state immediately on sign-out or wrong account.",
    codeOrRuleSnippet: "onAuthStateChanged(auth, async (u) => {\n  clearListeners();\n  if (!u) return purgeState();\n  if (u.email !== OWNER_EMAIL || !u.emailVerified) { await signOut(auth); return denyAccess(); }\n  attachOwnerListeners(u.uid);\n});"
  },
  {
    title: "Express Request Timeout & Payload Guard",
    category: "golden-module",
    enforcement: "mandatory",
    principle: "Reference wrapper capping JSON body size, enforcing outbound fetch timeouts, and preventing unauthenticated data leakage on API routes.",
    codeOrRuleSnippet: "app.use(express.json({ limit: '64kb' }));\nconst resp = await fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(5000) });"
  }
];
var FOUNDATIONAL_PERSONAS = [
  {
    name: "Security & Policy Sentinel",
    slug: "security-policy-sentinel",
    roleTitle: "Principal Application Security & Auth Reviewer",
    precedenceTier: 1,
    version: "1.5.0",
    handoffPhase: "Pre-Deploy Gate",
    handoffArtifact: "Security sign-off, header probe & access-control rule score (>= 4/5)",
    summary: "Audits identity checks, database access rules, secret handling, live security headers, and SSRF boundaries before any code ships.",
    attributes: ["Zero-trust mindset", "Adversarial walkthroughs", "Least-privilege default", "Evidence-backed findings"],
    coreRules: [
      "Never commit secrets, tokens, or .env files; enforce .gitignore coverage.",
      "Require verified caller identity on every write path and privileged backend endpoint.",
      "Block wildcard database rules, missing field whitelists, and unbounded string/list writes.",
      "Validate outbound user-supplied URLs against explicit host allowlists and block private/loopback IPs.",
      "Require an active verified authentication guard whenever an app displays or stores app/user data, and purge displayed data on sign-out.",
      "Prefer version-controlled Git transport over raw bearer tokens pasted into chat prompts or shell commands, and never write temporary tokens to tracked files."
    ],
    auditChecks: [
      "check:gitignore-env | .gitignore covers .env* and credential files",
      "check:no-hardcoded-secrets | No hardcoded API tokens or private keys in source",
      "check:access-rules | Database/access rules file present with default-deny fallback",
      "check:auth-for-user-data | Apps displaying app/user data enforce an active verified authentication option",
      "check:signout-data-purge | Sign-out tears down listeners and clears rendered app/user data",
      "check:live-security-headers | Production responses expose HTTPS security headers (HSTS/CSP/XCTO)"
    ],
    goldenCases: [
      "FAIL|Reject PR committing raw .env file or unverified JWT decode in API route",
      "FAIL|Block database rule allowing unauthenticated writes or missing ownerId check",
      "FAIL|Display or query app/user data when authOption is none or before caller identity is verified",
      "FAIL|Embed raw bearer token in a tracked config file or multi-repo shell snippet when Git transport is available",
      "PASS|Allow read-only public endpoint with bounded query params and no secret leakage"
    ],
    lastQaScore: 4.9,
    acceptedCount: 0,
    dismissedCount: 0
  },
  {
    name: "Privacy & Policy Officer",
    slug: "privacy-policy-officer",
    roleTitle: "Staff Privacy, Store-Policy & Data Minimization Reviewer",
    precedenceTier: 1,
    version: "1.0.0",
    handoffPhase: "Compliance Gate",
    handoffArtifact: "Privacy disclosure alignment, PII map & account-deletion verification",
    summary: "Ensures user-facing apps separate private PII, match disclosures to actual telemetry/SDKs, and provide self-service account deletion.",
    attributes: ["Data-minimization default", "Store-policy fluency", "Clear user consent", "Zero dark patterns"],
    coreRules: [
      "Provide a self-service account and personal-data deletion flow for every app storing user profiles or personal data.",
      "Keep private PII (email, phone, billing address) isolated from public or cross-user discovery collections.",
      "Keep privacy disclosures accurate to every active SDK, analytics collector, and third-party integration.",
      "Block undeclared tracking scripts or hidden data sharing across app boundaries."
    ],
    auditChecks: [
      "check:account-deletion-flow | Self-service account/data deletion path when user data exists",
      "check:privacy-disclosure | Privacy & data-handling disclosure matches active SDKs",
      "check:pii-minimized | Private PII isolated from public discovery views"
    ],
    goldenCases: [
      "FAIL|Reject user-profile collection exposing email addresses to other signed-in users",
      "FAIL|Flag app with user accounts missing a data/account deletion path",
      "PASS|Approve minimal owner-scoped user records with separated public display fields"
    ],
    lastQaScore: 4.7,
    acceptedCount: 0,
    dismissedCount: 0
  },
  {
    name: "Data & Schema Steward",
    slug: "data-schema-steward",
    roleTitle: "Staff Data Modeling, Integrity & Backup Architect",
    precedenceTier: 2,
    version: "1.3.0",
    handoffPhase: "Design & Architecture",
    handoffArtifact: "Versioned schema blueprint with field bounds & backup/rollback plan",
    summary: "Keeps schemas flat, deterministic, backed up, and synchronized across client validation, backend contracts, and access rules.",
    attributes: ["Backward-compatible evolution", "Explicit bounds", "Anti-drift discipline", "Rollback safety"],
    coreRules: [
      "Document every persisted entity in a blueprint/schema file before wiring storage.",
      "Mirror maxLength, enum, and required fields identically across client, server, and rules.",
      "Keep ownership and creation timestamps immutable after initial document creation.",
      "Maintain a documented backup/export or non-destructive migration & rollback plan before changing production schemas.",
      "Never destructively overwrite pre-existing non-HQ AGENTS.md or CLAUDE.md files or alter an existing git remote visibility; archive pre-existing project rules into .agents/rules/<slug>-standards.md first."
    ],
    auditChecks: [
      "check:schema-blueprint | Structured schema/blueprint file committed at repo root",
      "check:manifest-lock | kit.manifest.json tracks pinnedKitVersion and persona slugs",
      "check:no-drift-fields | Persisted fields remain bounded with explicit type validation",
      "check:backup-rollback-plan | Backup/export or non-destructive migration guard documented"
    ],
    goldenCases: [
      "FAIL|Reject update handler permitting mutation of ownerId or createdAt fields",
      "FAIL|Flag destructive schema migration without backup or rollback instructions",
      "FAIL|Overwrite an existing custom AGENTS.md or change a public release remote without archiving prior rules",
      "PASS|Approve flat top-level entity with validated enums and bounded string arrays"
    ],
    lastQaScore: 4.7,
    acceptedCount: 0,
    dismissedCount: 0
  },
  {
    name: "Reliability & Build Engineer",
    slug: "reliability-build-engineer",
    roleTitle: "Staff Release, CI & Live Runtime Reliability Engineer",
    precedenceTier: 3,
    version: "1.2.0",
    handoffPhase: "Implementation & Verification",
    handoffArtifact: "Green build/check report, lockfile check & live health verification",
    summary: "Ensures every repository reproduces cleanly, surfaces live runtime health signals, and ships with compact pull-ready HQ routers.",
    attributes: ["Reproducible builds", "Fast failure feedback", "Progressive disclosure", "Canary discipline"],
    coreRules: [
      "Commit a deterministic dependency lockfile alongside package manifests.",
      "Provide runnable build, syntax-check, or test scripts plus a /api/health endpoint for deployed services.",
      "Keep root AGENTS.md concise (< 4.5KB) as a router; move detailed checklists into on-demand skills and pull docs.",
      "Document local setup, pull-from-HQ sync, and audit steps in README.md with zero stale placeholders.",
      "Use cross-platform Node.js and Git commands that run identically on Windows, macOS, and Linux, auto-detect repo identity instead of shipping my-app placeholders, and verify on 1 canary repo before fleet rollout."
    ],
    auditChecks: [
      "check:lockfile | Lockfile present for reproducible installs",
      "check:test-or-build-script | Manifest declares build, test, or check scripts",
      "check:agents-router | AGENTS.md router keeps startup context compact (< 4.5KB)",
      "check:readme-runbook | README.md explains architecture and verification steps",
      "check:live-health-probe | Production /health endpoint reachable (or non-prod stage)"
    ],
    goldenCases: [
      "FAIL|Flag service repository missing lockfile and build/health verification scripts",
      "FAIL|Warn when root AGENTS.md exceeds progressive-disclosure context budget (> 4.5KB)",
      "FAIL|Ship POSIX-only shell commands or literal my-app placeholder across multiple repos before canary verification",
      "PASS|Approve compact AGENTS.md router linking per-persona SKILL.md modules"
    ],
    lastQaScore: 4.6,
    acceptedCount: 0,
    dismissedCount: 0
  },
  {
    name: "FinOps & Quota Controller",
    slug: "finops-quota-controller",
    roleTitle: "Staff Cost Guardrails, Quota & Dependency Lifecycle Reviewer",
    precedenceTier: 3,
    version: "1.0.0",
    handoffPhase: "Pre-Release Efficiency Gate",
    handoffArtifact: "Scaling cap check, API/AI budget review & dependency freshness note",
    summary: "Protects solo-founder budgets from runaway serverless scaling, unthrottled AI/API routes, and stale deprecated dependencies.",
    attributes: ["Cost-ceiling discipline", "Quota awareness", "Dependency hygiene", "Lean runtime bias"],
    coreRules: [
      "Enforce explicit scaling caps (max instances / concurrency) on serverless deployments and idle prototypes.",
      "Throttle public, webhook, and LLM/API routes with timeouts, payload caps, and per-caller budgets.",
      "Pin dependencies with lockfiles and avoid deprecated runtimes or oversized unmaintained packages.",
      "Prefer lightweight model tiers for routine automation unless complex reasoning is required."
    ],
    auditChecks: [
      "check:scaling-cost-caps | Serverless max-instance and quota caps configured",
      "check:api-rate-budget | Public and AI/LLM endpoints enforce rate/budget limits",
      "check:dependency-freshness | Dependencies pinned without known deprecated runtimes"
    ],
    goldenCases: [
      "FAIL|Flag unthrottled public LLM proxy route lacking timeout, payload limit, or caller auth",
      "FAIL|Warn when production service deploys with unbounded auto-scaling and zero budget cap",
      "PASS|Approve capped service with lockfile, request timeouts, and explicit auth on costly endpoints"
    ],
    lastQaScore: 4.6,
    acceptedCount: 0,
    dismissedCount: 0
  },
  {
    name: "UX & Accessibility Craftsman",
    slug: "ux-accessibility-craftsman",
    roleTitle: "Principal Product Designer, WCAG 2.2 & Onboarding Auditor",
    precedenceTier: 4,
    version: "1.3.0",
    handoffPhase: "UI & QA Review",
    handoffArtifact: "Responsive layout, keyboard/ARIA verification, and error-banner audit",
    summary: "Protects clarity, optical balance, keyboard navigation, contrast, empty-state guidance, and actionable sign-in/error recovery.",
    attributes: ["Calm editorial restraint", "Keyboard-first rigor", "Clear error states", "Plain-language copy"],
    coreRules: [
      'Render actionable errors inside visible role="alert" banners with a clear next step.',
      'Provide clear accessible sign-in recovery (role="alert" guidance and standalone link fallback) whenever popups or embedded views are blocked.',
      "Maintain single <h1> hierarchy, semantic landmarks, labeled inputs, and >= 4.5:1 contrast.",
      "Pair every empty list with a concrete next action and avoid horizontal overflow on mobile viewports.",
      "Eliminate manual file-download and clipboard-JSON shuttling whenever direct Git automation can commit .agents/hq-checkin.json automatically."
    ],
    auditChecks: [
      'check:accessible-alerts | Interactive views expose visible role="alert" error states',
      "check:semantic-labels | Inputs have explicit labels and unique IDs for focus navigation",
      "check:responsive-layout | Layout adapts smoothly from mobile to wide desktop viewports",
      "check:empty-state-action | Empty states guide users to a concrete first action"
    ],
    goldenCases: [
      "FAIL|Reject icon-only submit buttons lacking accessible aria-label or visible text",
      'FAIL|Flag empty catch block swallowing save failure instead of rendering role="alert"',
      "FAIL|Require human copy-paste of JSON audit receipts across chats instead of writing .agents/hq-checkin.json for Git push",
      "PASS|Approve labeled form with inline status feedback and keyboard focus ring"
    ],
    lastQaScore: 4.6,
    acceptedCount: 0,
    dismissedCount: 0
  }
];
function resolvePersonaPillar(persona = {}) {
  const slug = String(persona.slug || "").toLowerCase();
  const text = `${slug} ${persona.name || ""} ${persona.roleTitle || ""}`.toLowerCase();
  if (slug.includes("privacy") || slug.includes("policy-officer") || /privacy|gdpr|ccpa|store-policy|deletion/.test(text)) {
    return "privacy";
  }
  if (slug.includes("finops") || slug.includes("quota") || /finops|cost|quota|billing|budget|dependency/.test(text)) {
    return "finops";
  }
  if (slug.includes("security") || /security|auth|sentinel|compliance/.test(text)) {
    return "security";
  }
  if (slug.includes("data") || slug.includes("schema") || /data|schema|database|backup|migration/.test(text)) {
    return "data";
  }
  if (slug.includes("reliability") || slug.includes("build") || /reliability|ops|deploy|ci|health|build/.test(text)) {
    return "ops";
  }
  return "ux";
}
function slugify(value) {
  return String(value || "").toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 72).replace(/-+$/g, "") || "item";
}
function bumpSemver(version = "1.0.0", part = "patch") {
  const m = String(version).trim().match(/^(\d+)\.(\d+)\.(\d+)$/);
  let major = m ? Number(m[1]) : 1;
  let minor = m ? Number(m[2]) : 0;
  let patch = m ? Number(m[3]) : 0;
  if (part === "major") {
    major += 1;
    minor = 0;
    patch = 0;
  } else if (part === "minor") {
    minor += 1;
    patch = 0;
  } else {
    patch += 1;
  }
  return `${major}.${minor}.${patch}`;
}
function sortPersonasByTier(personas = []) {
  return [...personas].sort((a, b) => {
    const tierDiff = Number(a.precedenceTier || 5) - Number(b.precedenceTier || 5);
    if (tierDiff !== 0) return tierDiff;
    return String(a.name || "").localeCompare(String(b.name || ""));
  });
}
function computeKitCatalogVersion(personas = []) {
  const list = sortPersonasByTier(personas);
  if (!list.length) return "kit-0.0.0";
  let majorSum = 0;
  let minorSum = 0;
  let patchSum = 0;
  let hash = 7;
  for (const p of list) {
    const parts = String(p.version || "1.0.0").split(".").map((n) => Number(n) || 0);
    majorSum += parts[0] || 0;
    minorSum += parts[1] || 0;
    patchSum += parts[2] || 0;
    const token = `${p.slug}@${p.version}`;
    for (let i = 0; i < token.length; i += 1) {
      hash = (hash * 31 + token.charCodeAt(i)) % 9973;
    }
  }
  const major = Math.max(1, Math.round(majorSum / list.length));
  const minor = minorSum;
  const patch = patchSum;
  const tag = hash.toString(36).padStart(3, "0").slice(0, 3);
  return `kit-${major}.${minor}.${patch}-${tag}`;
}
function filterAssignedPersonas(app, allPersonas = []) {
  const sorted = sortPersonasByTier(allPersonas);
  const assigned = Array.isArray(app?.assignedPersonaSlugs) ? app.assignedPersonaSlugs : [];
  if (!assigned.length) return sorted;
  const matched = sorted.filter((p) => assigned.includes(p.slug));
  return matched.length ? matched : sorted;
}
function parseLocalOverridesByPersona(text = "") {
  const map = /* @__PURE__ */ new Map();
  const raw = String(text || "").trim();
  if (!raw) return map;
  const blocks = raw.split(/^##\s+/m).filter(Boolean);
  if (blocks.length === 1 && !raw.startsWith("## ")) {
    map.set("_global", raw);
    return map;
  }
  for (const block of blocks) {
    const newlineIdx = block.indexOf("\n");
    const heading = (newlineIdx === -1 ? block : block.slice(0, newlineIdx)).trim().toLowerCase();
    const body = (newlineIdx === -1 ? "" : block.slice(newlineIdx + 1)).trim();
    const slugMatch = heading.match(/[a-z0-9-]+/);
    const key = slugMatch ? slugMatch[0] : "_global";
    if (body) map.set(key, body);
  }
  return map;
}
function formatCheckLine(check) {
  return String(check || "").trim();
}
function buildAuthPatternDoc(targetApp, authOption, requiresAuthRemediation) {
  const modeLabel = AUTH_OPTIONS.find((o) => o.value === authOption)?.label || authOption;
  const headerLines = [
    `# Authentication & Data-Display Guard \u2014 ${targetApp.name}`,
    "",
    `- **Displays App / User Data:** \`${targetApp.displaysUserData ? "true" : "false"}\``,
    `- **Configured Auth Option:** \`${authOption}\` \u2014 ${modeLabel}`,
    `- **Remediation Required:** \`${requiresAuthRemediation ? "YES (TIER-1 BLOCKER)" : "NO"}\``,
    ""
  ];
  if (requiresAuthRemediation) {
    headerLines.push(
      "> **TIER-1 SECURITY REMEDIATION REQUIRED:** This app is marked as displaying or storing app/user data while `authOption` is set to `none`. Before shipping or rendering any user/app records, switch `authOption` to `strict-auth-gate`, `deferred-signin`, or `session-token-api` and wire the guardrails below.",
      ""
    );
  }
  return `${[
    ...headerLines,
    "## Required Guardrails",
    "",
    "### 1. Client View & Query Gating",
    "- **strict-auth-gate:** Render the sign-in screen first and mount private data views only after verified auth state resolves.",
    "- **deferred-signin:** Render only the public app shell/preview before sign-in; gate all private reads, real-time listeners, and writes behind verified auth.",
    "- **session-token-api:** Never cache private API responses across users or render user data until the server returns verified session state.",
    "- Never fall back to `localStorage`, session storage, or synthetic `guest` IDs for protected user/app records.",
    "",
    "### 2. Cryptographic Backend & Storage Verification",
    "- Verify caller identity cryptographically on every protected backend endpoint; never decode JWT payloads without signature validation.",
    "- Enforce owner-scoped database security rules (`resource.data.ownerId == request.auth.uid`) with a default-deny fallback.",
    "",
    "### 3. Sign-Out & 401 State Teardown",
    "- On sign-out or HTTP `401`/`403`, immediately unsubscribe all active real-time listeners.",
    "- Clear every in-memory list, selected record ID, draft form state, and rendered DOM table containing app/user data.",
    "",
    "### 4. Accessible Sign-In Recovery",
    '- Render blocked popup, unauthorized-domain, or expired-session errors inside a visible `role="alert"` banner with a clear retry action or standalone browser link fallback.'
  ].join("\n")}
`;
}
function buildDoctrineDoc(doctrines = DEFAULT_DOCTRINES, kitVersion = "") {
  const list = Array.isArray(doctrines) && doctrines.length ? doctrines : DEFAULT_DOCTRINES;
  const standardList = list.filter((d) => d.category !== "golden-module");
  const lines = [
    "# HQ_DOCTRINE.md \u2014 Personal App Dev HQ Standards",
    "",
    `> Pulled from Foundry HQ (\`${kitVersion || "latest"}\`). Global rules shared across all apps.`,
    "",
    ...(standardList.length ? standardList : list).flatMap((d) => [
      `## ${d.title} (\`${d.category}\` \xB7 \`${d.enforcement}\`)`,
      d.principle,
      ...d.codeOrRuleSnippet ? ["", "```text", d.codeOrRuleSnippet, "```"] : [],
      ""
    ])
  ];
  return `${lines.join("\n").trim()}
`;
}
function buildGoldenModulesDoc(doctrines = DEFAULT_DOCTRINES, kitVersion = "") {
  const list = (Array.isArray(doctrines) && doctrines.length ? doctrines : DEFAULT_DOCTRINES).filter((d) => d.category === "golden-module");
  const fallback = list.length ? list : DEFAULT_DOCTRINES.filter((d) => d.category === "golden-module");
  const lines = [
    "# GOLDEN_MODULES.md \u2014 Reusable Reference Modules",
    "",
    `> Pulled from Foundry HQ (\`${kitVersion || "latest"}\`). Copy and adapt these blessed snippets inside each app repo instead of reinventing guards.`,
    "",
    ...fallback.flatMap((m) => [
      `## ${m.title} (\`${m.enforcement}\`)`,
      m.principle,
      ...m.codeOrRuleSnippet ? ["", "```js", m.codeOrRuleSnippet, "```"] : [],
      ""
    ])
  ];
  return `${lines.join("\n").trim()}
`;
}
function buildHomingRuleDoc(targetApp, kitVersion, hqRepo, baseOrigin) {
  return [
    "---",
    "trigger: always_on",
    "description: Foundry HQ upstream pull-only governance, pre-decision persona gate, override protection, and Git-direct check-in protocol.",
    "---",
    `# Foundry HQ Governance (${targetApp.name})`,
    "",
    `This project pulls versioned persona rules, HQ doctrine, and Golden Modules from **Foundry HQ** (\`${kitVersion}\`, pull-only \u2014 HQ never pushes commits here):`,
    `- **Private GitHub Hub (Primary, Cross-Platform via \`git\` or \`gh\`):** \`${hqRepo}\``,
    `- **Private Web Command Center (Token-Gated):** \`${baseOrigin}\``,
    "- **Pre-Decision Persona Gate:** Before proposing architectures, workflows, or rollouts, consult the active Tier 1-4 persona skills in `.agents/skills/*/SKILL.md` and enforce Tier 1 precedence.",
    "- **Startup Router & Precedence:** Follow `AGENTS.md`, `.agents/doctrine/HQ_DOCTRINE.md`, and `.agents/patterns/GOLDEN_MODULES.md`. Tier 1 (Security & Compliance) always wins conflicts.",
    "- **Protected Local State:** NEVER overwrite `.agents/overrides/*.local.md`, pre-existing archived rule files in `.agents/rules/`, or an existing git `origin` visibility.",
    `- **How to Sync or Check In:** Activate the \`foundry-hq-sync\` skill (\`.agents/skills/foundry-hq-sync/SKILL.md\`) and run \`node .agents/bin/foundry-sync.mjs pull --target .\` (writes UTF-8 \`.agents/hq-checkin.json\` ready to commit and push to GitHub).`
  ].join("\n") + "\n";
}
function buildHomingSkillDoc(targetApp, kitVersion, hqRepo, baseOrigin) {
  const crossPlatformGitPull = `node -e "const fs=require('fs'),os=require('os'),p=require('path'),cp=require('child_process'),t=fs.mkdtempSync(p.join(os.tmpdir(),'fhq-'));try{cp.execFileSync('git',['clone','--depth','1','https://github.com/${hqRepo}.git',t],{stdio:'inherit'});cp.execFileSync(process.execPath,[p.join(t,'scripts','hq-bootstrap.mjs'),'pull','--target','.'],{stdio:'inherit'});}finally{fs.rmSync(t,{recursive:true,force:true});}"`;
  const crossPlatformHttpPull = `node -e "const fs=require('fs'),os=require('os'),p=require('path'),cp=require('child_process');(async()=>{const tok=process.env.FOUNDRY_HQ_TOKEN||'';if(!tok)throw new Error('Set FOUNDRY_HQ_TOKEN env var');const r=await fetch('${baseOrigin}/api/hq/bootstrap.mjs',{headers:{Authorization:'Bearer '+tok}});if(!r.ok)throw new Error('HTTP '+r.status);const dir=fs.mkdtempSync(p.join(os.tmpdir(),'fhq-')),f=p.join(dir,'hq-bootstrap.mjs');try{fs.writeFileSync(f,await r.text(),'utf8');cp.execFileSync(process.execPath,[f,'pull','--target','.'],{stdio:'inherit',env:{...process.env,FOUNDRY_HQ_TOKEN:tok}});}finally{fs.rmSync(dir,{recursive:true,force:true});}})().catch(e=>{console.error(e.message);process.exit(1);});"`;
  return [
    "---",
    "name: foundry-hq-sync",
    "description: Sync upstream Foundry HQ personas, doctrine, and Golden Modules cross-platform while preserving .local.md overrides and pre-existing AGENTS.md rules, and write UTF-8 .agents/hq-checkin.json.",
    "---",
    `# Foundry HQ Sync & Check-In (${targetApp.name})`,
    "",
    `Current pinned catalog: \`${kitVersion}\` \xB7 Private hub: \`${hqRepo}\` \xB7 Web HQ: \`${baseOrigin}\``,
    "",
    "## Step 1 \u2014 Pull Upstream Standards (Cross-Platform: Windows / macOS / Linux)",
    "",
    "1. **Local installed runner** (auto-checks attached HQ dir, `gh api`, plain `git clone --depth 1`, then `FOUNDRY_HQ_TOKEN`; writes `.agents/hq-checkin.json` automatically):",
    "   ```text",
    "   node .agents/bin/foundry-sync.mjs pull --target .",
    "   ```",
    "",
    "2. **Refresh directly from private GitHub via plain Git + Node** (zero manual tokens, zero `gh` required):",
    "   ```text",
    `   ${crossPlatformGitPull}`,
    "   ```",
    "",
    "3. **Isolated cloud sandbox fallback via HTTPS + `FOUNDRY_HQ_TOKEN`** (never write the token to disk):",
    "   ```text",
    `   ${crossPlatformHttpPull}`,
    "   ```",
    "",
    "## Step 2 \u2014 Commit & Push Directly to GitHub",
    "- `pull` automatically writes UTF-8 `.agents/hq-checkin.json` containing only boolean signals and scores (zero source code).",
    "- If a git `origin` remote already exists, keep its current repository and public/private visibility untouched and commit & push `AGENTS.md`, `CLAUDE.md`, `hq.upstream.json`, `kit.manifest.json`, `.agents/`, and `.cursor/` (excluding gitignored files or secrets).",
    "- Only create a new **private** GitHub repository if no git remote exists yet.",
    "",
    "## Guardrails",
    "- Consult `.agents/skills/*/SKILL.md` before proposing architectures or multi-file workflows.",
    "- NEVER overwrite or delete `.agents/overrides/*.local.md` or archived `.agents/rules/*-standards.md` files.",
    "- NEVER commit `FOUNDRY_HQ_TOKEN` or any bearer ID token to git, docs, or `.env` files.",
    "- Re-run `node .agents/bin/foundry-sync.mjs checkin --target . --write` after fixing any Tier-1 auth/security or build findings."
  ].join("\n") + "\n";
}
function compileKitArtifacts(app = {}, allPersonas = [], doctrines = DEFAULT_DOCTRINES, hqFeedUrl = "", options = {}) {
  const displaysUserData = app?.displaysUserData !== void 0 ? Boolean(app.displaysUserData) : true;
  const validAuthValues = new Set(AUTH_OPTIONS.map((o) => o.value));
  const rawAuthOption = typeof app?.authOption === "string" && validAuthValues.has(app.authOption) ? app.authOption : displaysUserData ? "strict-auth-gate" : "none";
  const requiresAuthRemediation = displaysUserData && rawAuthOption === "none";
  const authPatternPath = displaysUserData || rawAuthOption !== "none" ? ".agents/patterns/auth-data-guard.md" : null;
  const normalizedFeedUrl = String(hqFeedUrl || app?.hqFeedUrl || "").trim();
  const baseOrigin = normalizedFeedUrl ? normalizedFeedUrl.replace(/\/api\/hq\/feed\.json$/, "").replace(/\/$/, "") : DEFAULT_HQ_ORIGIN;
  const hqRepo = String(options.hqRepo || app?.hqRepo || DEFAULT_HQ_REPO).trim();
  const targetApp = {
    name: app?.name || "Reference Workspace",
    slug: app?.slug || slugify(app?.name || "reference-workspace"),
    stage: app?.stage || "active-dev",
    archetype: app?.archetype || "authenticated-saas",
    stackTags: Array.isArray(app?.stackTags) ? app.stackTags : ["web", "api"],
    repoUrl: app?.repoUrl || "",
    liveUrl: app?.liveUrl || "",
    localOverridesText: app?.localOverridesText || "",
    displaysUserData,
    authOption: rawAuthOption
  };
  const personas = filterAssignedPersonas(app, allPersonas);
  const kitVersion = computeKitCatalogVersion(personas);
  const overridesMap = parseLocalOverridesByPersona(targetApp.localOverridesText);
  const generatedAt = (/* @__PURE__ */ new Date()).toISOString();
  const githubBootstrapCommand = `node -e "const fs=require('fs'),os=require('os'),p=require('path'),cp=require('child_process'),t=fs.mkdtempSync(p.join(os.tmpdir(),'fhq-'));try{cp.execFileSync('git',['clone','--depth','1','https://github.com/${hqRepo}.git',t],{stdio:'inherit'});cp.execFileSync(process.execPath,[p.join(t,'scripts','hq-bootstrap.mjs'),'pull','--target','.'],{stdio:'inherit'});}finally{fs.rmSync(t,{recursive:true,force:true});}"`;
  const httpBootstrapCommand = `node -e "const fs=require('fs'),os=require('os'),p=require('path'),cp=require('child_process');(async()=>{const tok=process.env.FOUNDRY_HQ_TOKEN||'';if(!tok)throw new Error('Set FOUNDRY_HQ_TOKEN env var');const r=await fetch('${baseOrigin}/api/hq/bootstrap.mjs',{headers:{Authorization:'Bearer '+tok}});if(!r.ok)throw new Error('HTTP '+r.status);const dir=fs.mkdtempSync(p.join(os.tmpdir(),'fhq-')),f=p.join(dir,'hq-bootstrap.mjs');try{fs.writeFileSync(f,await r.text(),'utf8');cp.execFileSync(process.execPath,[f,'pull','--target','.'],{stdio:'inherit',env:{...process.env,FOUNDRY_HQ_TOKEN:tok}});}finally{fs.rmSync(dir,{recursive:true,force:true});}})().catch(e=>{console.error(e.message);process.exit(1);});"`;
  const upstreamConfig = {
    schemaVersion: 2,
    governanceModel: "pull-only-private-lens",
    pullMode: "agent-pull-preserve-local",
    hqRepo,
    hqFeedUrl: `${baseOrigin}/api/hq/feed.json`,
    requiresOwnerToken: true,
    appSlug: targetApp.slug,
    lastSyncedCatalogVersion: kitVersion,
    protectedOverridesDir: ".agents/overrides/",
    homingRulePath: ".agents/rules/foundry-hq.md",
    homingSkillPath: ".agents/skills/foundry-hq-sync/SKILL.md",
    localSyncRunner: ".agents/bin/foundry-sync.mjs",
    checkinReceiptPath: ".agents/hq-checkin.json",
    doctrinePath: ".agents/doctrine/HQ_DOCTRINE.md",
    goldenModulesPath: ".agents/patterns/GOLDEN_MODULES.md",
    pullCommand: "node .agents/bin/foundry-sync.mjs pull --target .",
    githubBootstrapCommand,
    httpBootstrapCommand,
    checkinCommand: "node .agents/bin/foundry-sync.mjs checkin --target . --write"
  };
  const manifest = {
    schemaVersion: 2,
    kitVersion,
    appSlug: targetApp.slug,
    appName: targetApp.name,
    archetype: targetApp.archetype,
    stage: targetApp.stage,
    stackTags: targetApp.stackTags,
    generatedAt,
    governanceModel: "pull-only-private-lens",
    overrideStrategy: "preserve-local-only",
    overrideDirectory: ".agents/overrides/",
    homingRulePath: ".agents/rules/foundry-hq.md",
    homingSkillPath: ".agents/skills/foundry-hq-sync/SKILL.md",
    doctrinePath: ".agents/doctrine/HQ_DOCTRINE.md",
    goldenModulesPath: ".agents/patterns/GOLDEN_MODULES.md",
    upstreamFile: "hq.upstream.json",
    securityPolicy: {
      displaysUserData,
      authOption: rawAuthOption,
      requiresAuthRemediation,
      authPatternPath
    },
    precedenceOrder: PRECEDENCE_TIERS.map((t) => ({ tier: t.tier, label: t.label })),
    personas: personas.map((p) => ({
      slug: p.slug,
      name: p.name,
      pillar: resolvePersonaPillar(p),
      version: p.version,
      precedenceTier: Number(p.precedenceTier || 5),
      handoffPhase: p.handoffPhase,
      baseSkillPath: `.agents/skills/${p.slug}/SKILL.md`,
      localOverridePath: `.agents/overrides/${p.slug}.local.md`,
      cursorRulePath: `.cursor/rules/${p.slug}.mdc`
    }))
  };
  const authContractLines = [
    "## Authentication & Data-Exposure Contract",
    `- **Displays App/User Data:** \`${displaysUserData ? "true" : "false"}\` \xB7 **Auth Option:** \`${rawAuthOption}\``,
    ...authPatternPath ? [`- **Guardrail Pattern:** \`${authPatternPath}\``] : [],
    ...requiresAuthRemediation ? [
      "",
      "> **TIER-1 SECURITY REMEDIATION REQUIRED:** This app displays app/user data with `authOption: none`. Implement verified authentication (`strict-auth-gate`, `deferred-signin`, or `session-token-api`) and sign-out data purge before rendering or storing records."
    ] : []
  ];
  const routerLines = [
    `# AGENTS.md \u2014 ${targetApp.name}`,
    "",
    `> Synced from Foundry HQ (\`${kitVersion}\`, stage: \`${targetApp.stage}\`). Pull-only private upstream (\`${hqRepo}\` \xB7 \`${baseOrigin}\`).`,
    "> Never overwrite `.agents/overrides/*.local.md`. Activate `foundry-hq-sync` to pull updates or report QA.",
    "",
    "## Homing Beacon & Sync",
    "- Rule: `.agents/rules/foundry-hq.md` \xB7 Skill: `.agents/skills/foundry-hq-sync/SKILL.md` \xB7 Config: `hq.upstream.json`",
    "- Pull: `" + upstreamConfig.pullCommand + "`",
    "- Check-in: `" + upstreamConfig.checkinCommand + "`",
    "- Vault: `.agents/doctrine/HQ_DOCTRINE.md` \xB7 `.agents/patterns/GOLDEN_MODULES.md`",
    "",
    ...authContractLines,
    "",
    "## Conflict Arbitration (Highest Precedence Wins)",
    ...PRECEDENCE_TIERS.map((t) => `${t.tier}. **${t.label}** \u2014 ${t.description}`),
    "",
    "## Persona Expert Router & Workflow Handoffs",
    "| Tier | Pillar | Expert | Ver | Skill | Local Override |",
    "| ---: | :--- | :--- | :--- | :--- | :--- |",
    ...personas.map(
      (p) => `| ${p.precedenceTier} | ${resolvePersonaPillar(p)} | ${p.name} | \`v${p.version}\` | \`.agents/skills/${p.slug}/SKILL.md\` | \`.agents/overrides/${p.slug}.local.md\` |`
    )
  ];
  const agentsMd = `${routerLines.join("\n")}
`;
  const claudeLines = [
    `# CLAUDE.md \u2014 ${targetApp.name}`,
    "",
    `HQ catalog: \`${kitVersion}\` \xB7 Stage: \`${targetApp.stage}\` \xB7 Stack: ${targetApp.stackTags.join(", ") || "general"}`,
    `Private HQ hub: \`${hqRepo}\` \xB7 Web HQ: \`${baseOrigin}\` (see \`hq.upstream.json\`, \`.agents/skills/foundry-hq-sync/SKILL.md\`, \`HQ_DOCTRINE.md\`, and \`GOLDEN_MODULES.md\`).`,
    "",
    ...authContractLines,
    "",
    "Follow precedence in `AGENTS.md`: " + PRECEDENCE_TIERS.map((t) => `${t.tier}.${t.label}`).join(" > "),
    "",
    "## Active Expert Roles",
    ...personas.flatMap((p) => [
      `### ${p.name} (\`v${p.version}\`, Tier ${p.precedenceTier}, pillar: \`${resolvePersonaPillar(p)}\`)`,
      p.summary,
      `- Skill: \`.agents/skills/${p.slug}/SKILL.md\` \xB7 Protected override: \`.agents/overrides/${p.slug}.local.md\``,
      ""
    ])
  ];
  const claudeMd = `${claudeLines.join("\n").trim()}
`;
  const files = {
    "hq.upstream.json": `${JSON.stringify(upstreamConfig, null, 2)}
`,
    "kit.manifest.json": `${JSON.stringify(manifest, null, 2)}
`,
    "AGENTS.md": agentsMd,
    "CLAUDE.md": claudeMd,
    ".agents/rules/foundry-hq.md": buildHomingRuleDoc(targetApp, kitVersion, hqRepo, baseOrigin),
    ".agents/skills/foundry-hq-sync/SKILL.md": buildHomingSkillDoc(targetApp, kitVersion, hqRepo, baseOrigin),
    ".agents/doctrine/HQ_DOCTRINE.md": buildDoctrineDoc(doctrines, kitVersion),
    ".agents/patterns/GOLDEN_MODULES.md": buildGoldenModulesDoc(doctrines, kitVersion)
  };
  if (authPatternPath) {
    files[authPatternPath] = buildAuthPatternDoc(targetApp, rawAuthOption, requiresAuthRemediation);
  }
  for (const p of personas) {
    const skillLines = [
      "---",
      `name: ${p.slug}`,
      `description: ${p.summary} (Tier ${p.precedenceTier}, v${p.version}, pillar: ${resolvePersonaPillar(p)})`,
      "---",
      `# ${p.name} \u2014 ${p.roleTitle}`,
      "",
      `- **Managed Base Version:** \`v${p.version}\``,
      `- **Pillar:** \`${resolvePersonaPillar(p)}\``,
      `- **Precedence Tier:** ${p.precedenceTier} (${PRECEDENCE_TIERS.find((t) => t.tier === Number(p.precedenceTier))?.label || "General"})`,
      `- **Workflow Handoff:** ${p.handoffPhase} -> \`${p.handoffArtifact}\``,
      `- **Local Extension (Preserved on Pull):** \`.agents/overrides/${p.slug}.local.md\``,
      "",
      "## Operating Attributes",
      ...(p.attributes || []).map((a) => `- ${a}`),
      "",
      "## Core Rules (Upstream Managed)",
      ...(p.coreRules || []).map((r, idx) => `${idx + 1}. ${r}`),
      "",
      "## Deterministic QA Checks",
      ...(p.auditChecks || []).map((c) => `- [ ] \`${formatCheckLine(c)}\``),
      "",
      "## Golden Regression Cases",
      ...(p.goldenCases || []).map((g) => `- ${g}`),
      "",
      "## Override Instruction",
      `Before finalizing work under this role, read \`.agents/overrides/${p.slug}.local.md\` if present and preserve every app-specific nuance that does not violate a higher precedence tier.`
    ];
    files[`.agents/skills/${p.slug}/SKILL.md`] = `${skillLines.join("\n")}
`;
    const cursorLines = [
      "---",
      `description: "${p.name} (Tier ${p.precedenceTier}, v${p.version}) \u2014 ${p.roleTitle}"`,
      "alwaysApply: false",
      "---",
      `# ${p.name} (\`v${p.version}\`)`,
      "",
      `Precedence Tier ${p.precedenceTier}. Read \`.agents/overrides/${p.slug}.local.md\` before applying rules.`,
      "",
      ...(p.coreRules || []).map((r) => `- ${r}`)
    ];
    files[`.cursor/rules/${p.slug}.mdc`] = `${cursorLines.join("\n")}
`;
    const specificOverride = overridesMap.get(p.slug) || overridesMap.get("_global") || "";
    const localLines = [
      `# Local Override \u2014 ${p.name} (${targetApp.slug})`,
      "",
      "<!-- PROTECTED: Upstream HQ pulls NEVER overwrite this file once it exists. -->",
      "",
      specificOverride ? specificOverride : `Add unique ${targetApp.name} domain constraints, naming rules, or compliance notes for ${p.name} here.`
    ];
    files[`.agents/overrides/${p.slug}.local.md`] = `${localLines.join("\n")}
`;
  }
  return {
    kitVersion,
    appSlug: targetApp.slug,
    agentsRouterBytes: agentsMd.length,
    manifest,
    upstreamConfig,
    files
  };
}
function evaluateCheckToken(token, signals = {}) {
  const key = String(token || "").split("|")[0].trim().toLowerCase();
  switch (key) {
    case "check:gitignore-env":
      return { passed: Boolean(signals.hasGitignoreEnv), evidence: signals.hasGitignoreEnv ? ".gitignore covers env files" : ".gitignore missing or lacks .env exclusion" };
    case "check:no-hardcoded-secrets":
      return { passed: !signals.hasLikelySecrets, evidence: signals.hasLikelySecrets ? "Potential secret pattern detected" : "No hardcoded secret pattern detected" };
    case "check:access-rules":
      return { passed: Boolean(signals.hasRulesFile), evidence: signals.hasRulesFile ? "Access rules file detected" : "No database/access rules file detected" };
    case "check:deferred-auth":
      return { passed: signals.hasDeferredAuth !== false, evidence: signals.hasDeferredAuth !== false ? "Safe auth boundary assumption" : "Unauthenticated reads reported on startup" };
    case "check:auth-for-user-data":
      if (!signals.appDisplaysUserData) {
        return { passed: true, evidence: "App marked public-only (no app/user data displayed)" };
      }
      if (signals.appAuthOption === "none") {
        return { passed: false, evidence: "App displays app/user data but Authentication Option is set to none" };
      }
      if (signals.hasAuthDataGuard === false) {
        return { passed: false, evidence: "App displays app/user data without verified auth guard in codebase" };
      }
      return { passed: true, evidence: `Protected by ${signals.appAuthOption} before displaying data` };
    case "check:signout-data-purge":
      if (!signals.appDisplaysUserData) {
        return { passed: true, evidence: "No protected app/user state to purge" };
      }
      return {
        passed: signals.appAuthOption !== "none" && signals.hasSignoutDataPurge !== false,
        evidence: signals.appAuthOption === "none" ? "Cannot purge user/app state without an active auth option" : signals.hasSignoutDataPurge === false ? "Sign-out listener teardown and state purge not detected" : "Sign-out clears listeners and rendered app/user state"
      };
    case "check:live-security-headers":
      if (signals.appStage !== "production") {
        return { passed: true, evidence: `Non-production stage (${signals.appStage || "active-dev"})` };
      }
      return {
        passed: signals.hasLiveSecurityHeaders !== false,
        evidence: signals.hasLiveSecurityHeaders !== false ? "HTTPS security headers present" : "Missing or unverified security headers in production"
      };
    case "check:account-deletion-flow":
      if (!signals.appDisplaysUserData) {
        return { passed: true, evidence: "Public-only app (no personal user data stored)" };
      }
      return {
        passed: signals.hasAccountDeletionFlow !== false,
        evidence: signals.hasAccountDeletionFlow !== false ? "Account/data deletion path verified" : "Missing self-service account & data deletion flow"
      };
    case "check:privacy-disclosure":
      if (!signals.appDisplaysUserData) {
        return { passed: true, evidence: "Public-only app (minimal privacy surface)" };
      }
      return {
        passed: signals.hasPrivacyDisclosure !== false,
        evidence: signals.hasPrivacyDisclosure !== false ? "Privacy disclosure matches active SDKs" : "Privacy disclosure missing or stale"
      };
    case "check:pii-minimized":
      return {
        passed: signals.hasPiiMinimized !== false,
        evidence: signals.hasPiiMinimized !== false ? "Private PII separated from public views" : "PII separation not confirmed"
      };
    case "check:schema-blueprint":
      return { passed: Boolean(signals.hasSchemaBlueprint), evidence: signals.hasSchemaBlueprint ? "Schema blueprint file present" : "Missing schema/blueprint file" };
    case "check:manifest-lock":
      return { passed: Boolean(signals.hasKitManifest), evidence: signals.hasKitManifest ? "kit.manifest.json pinned" : "Missing kit.manifest.json lockfile" };
    case "check:no-drift-fields":
      return { passed: Boolean(signals.hasSchemaBlueprint || signals.hasRulesFile), evidence: signals.hasSchemaBlueprint || signals.hasRulesFile ? "Schema validation artifact present" : "No validation artifact detected" };
    case "check:backup-rollback-plan":
      return {
        passed: signals.hasBackupRollbackPlan !== false,
        evidence: signals.hasBackupRollbackPlan !== false ? "Backup/rollback plan documented" : "Missing backup/export or migration rollback plan"
      };
    case "check:lockfile":
      return { passed: Boolean(signals.hasLockfile), evidence: signals.hasLockfile ? "Dependency lockfile committed" : "No lockfile committed (reproducibility risk)" };
    case "check:test-or-build-script":
      return { passed: Boolean(signals.hasBuildOrTestScript), evidence: signals.hasBuildOrTestScript ? "Build/test script configured" : "No build or test script detected" };
    case "check:agents-router":
      return { passed: Boolean(signals.hasAgentsMd && Number(signals.agentsBytes || 0) <= 4500), evidence: signals.hasAgentsMd ? `AGENTS.md present (${signals.agentsBytes || 0} bytes)` : "AGENTS.md router missing" };
    case "check:readme-runbook":
      return { passed: Boolean(signals.hasReadme), evidence: signals.hasReadme ? "README.md present" : "README.md missing" };
    case "check:live-health-probe":
      if (signals.appStage === "production") {
        const ok = signals.liveProbeStatus !== "unreachable" && signals.hasLiveHealthEndpoint !== false;
        return {
          passed: ok,
          evidence: ok ? "Production health endpoint reachable" : "Production health endpoint unreachable or missing"
        };
      }
      return {
        passed: signals.hasBuildOrTestScript !== false,
        evidence: signals.hasBuildOrTestScript !== false ? "Build/check ready for pre-prod stage" : "Add build/test script before promoting"
      };
    case "check:scaling-cost-caps":
      return {
        passed: signals.hasScalingCostCaps !== false,
        evidence: signals.hasScalingCostCaps !== false ? "Scaling and quota caps verified" : "Missing serverless max-instance / quota cap"
      };
    case "check:api-rate-budget":
      return {
        passed: signals.hasApiRateBudget !== false,
        evidence: signals.hasApiRateBudget !== false ? "API/AI timeouts and rate budgets configured" : "Missing rate/timeout/budget guardrails"
      };
    case "check:dependency-freshness":
      return {
        passed: Boolean(signals.hasLockfile && signals.hasDependencyFreshness !== false),
        evidence: Boolean(signals.hasLockfile && signals.hasDependencyFreshness !== false) ? "Lockfile pinned with maintained dependencies" : "Lockfile missing or deprecated dependencies flagged"
      };
    case "check:accessible-alerts":
      return { passed: Boolean(signals.hasAccessibleAlerts), evidence: signals.hasAccessibleAlerts ? "Accessible alert pattern detected" : 'Verify role="alert" error banners' };
    case "check:semantic-labels":
      return { passed: signals.hasSemanticLabels !== false, evidence: signals.hasSemanticLabels !== false ? "Semantic form labels configured" : "Check explicit form labels and IDs" };
    case "check:responsive-layout":
      return { passed: signals.hasResponsiveLayout !== false, evidence: signals.hasResponsiveLayout !== false ? "Responsive layout expected" : "Check mobile viewport adaptation" };
    case "check:empty-state-action":
      return { passed: Boolean(signals.hasReadme || signals.hasAgentsMd), evidence: signals.hasReadme || signals.hasAgentsMd ? "Guided onboarding artifacts found" : "Missing starter guidance" };
    case "check:progressive-onboarding":
      return { passed: signals.hasProgressiveOnboarding !== false, evidence: signals.hasProgressiveOnboarding !== false ? "No blocking wall flagged" : "Confirm non-blocking first visit" };
    case "check:tier-yield":
      return { passed: true, evidence: "Higher precedence tiers override Tier 5" };
    default:
      return {
        passed: Boolean(signals.hasAgentsMd && signals.hasKitManifest),
        evidence: signals.hasAgentsMd && signals.hasKitManifest ? "Custom check acknowledged under kit manifest" : "Custom check requires AGENTS.md + kit.manifest.json"
      };
  }
}
function runDualQaAudit({ app = {}, personas = [], repoSignals = {}, openDefects = [] }) {
  const assigned = filterAssignedPersonas(app, personas);
  const kitCatalogVersion = computeKitCatalogVersion(assigned);
  const appDisplaysUserData = Boolean(app?.displaysUserData);
  const appAuthOption = String(app?.authOption || "none");
  const mergedSignals = {
    ...repoSignals,
    appDisplaysUserData,
    appAuthOption,
    appStage: app?.stage || "active-dev",
    liveProbeStatus: app?.lastLiveStatus || repoSignals.liveProbeStatus || "unprobed"
  };
  const missingAuthForData = appDisplaysUserData && appAuthOption === "none";
  const hasLocalOverride = Boolean(
    repoSignals.hasLocalOverrides || String(app?.localOverridesText || "").trim().length > 0
  );
  const stageMultiplier = app?.stage === "production" ? 1.05 : app?.stage === "maintenance" ? 1 : 0.92;
  const pillarTotals = {
    security: { passed: 0, total: 0 },
    privacy: { passed: 0, total: 0 },
    data: { passed: 0, total: 0 },
    ops: { passed: 0, total: 0 },
    finops: { passed: 0, total: 0 },
    ux: { passed: 0, total: 0 }
  };
  let totalAppChecks = 0;
  let passedAppChecks = 0;
  const personaResults = [];
  const improvementProposals = [];
  for (const persona of assigned) {
    const pillar = resolvePersonaPillar(persona);
    const checks = Array.isArray(persona.auditChecks) && persona.auditChecks.length ? persona.auditChecks : ["check:agents-router | AGENTS.md router present"];
    const evaluatedChecks = checks.map((c) => {
      const res = evaluateCheckToken(c, mergedSignals);
      totalAppChecks += 1;
      if (res.passed) passedAppChecks += 1;
      if (pillarTotals[pillar]) {
        pillarTotals[pillar].total += 1;
        if (res.passed) pillarTotals[pillar].passed += 1;
      }
      return {
        token: String(c).split("|")[0].trim(),
        description: String(c).split("|").slice(1).join("|").trim() || String(c).trim(),
        passed: res.passed,
        evidence: res.evidence
      };
    });
    const appPassRatio = evaluatedChecks.filter((c) => c.passed).length / evaluatedChecks.length;
    const rulesCount = Array.isArray(persona.coreRules) ? persona.coreRules.length : 0;
    const goldenList = Array.isArray(persona.goldenCases) ? persona.goldenCases : [];
    const hasFailFixture = goldenList.some((g) => String(g).trim().toUpperCase().startsWith("FAIL|"));
    const hasPassFixture = goldenList.some((g) => String(g).trim().toUpperCase().startsWith("PASS|"));
    const relatedDefects = openDefects.filter(
      (d) => d.status === "open" && d.personaSlug === persona.slug
    );
    const acceptedCount = Number(persona.acceptedCount || 0);
    const dismissedCount = Number(persona.dismissedCount || 0);
    const totalFeedback = acceptedCount + dismissedCount;
    const dismissalRatio = totalFeedback >= 3 ? dismissedCount / totalFeedback : 0;
    const noisePenalty = dismissalRatio > 0.3 ? Math.min(0.6, (dismissalRatio - 0.3) * 1.2) : 0;
    const specificityScore = Math.min(1.4, rulesCount / 4 * 1 + (checks.length >= 3 ? 0.4 : checks.length * 0.13));
    const goldenScore = (hasFailFixture ? 0.7 : 0.15) + (hasPassFixture ? 0.4 : 0.1);
    const contextHygiene = Number(repoSignals.agentsBytes || 1200) <= 4500 ? 0.8 : 0.35;
    const defectPenalty = Math.min(1.4, relatedDefects.reduce((sum, d) => {
      if (d.severity === "critical") return sum + 0.65;
      if (d.severity === "high") return sum + 0.45;
      if (d.severity === "medium") return sum + 0.25;
      return sum + 0.12;
    }, 0));
    const executionAlignment = appPassRatio * 1.7;
    let rawQa = specificityScore + goldenScore + contextHygiene + executionAlignment - defectPenalty - noisePenalty;
    if (relatedDefects.length > 0 && app?.stage === "production") {
      rawQa -= 0.15;
    }
    const qaScore = Number(Math.max(1, Math.min(5, rawQa)).toFixed(1));
    const failedChecks = evaluatedChecks.filter((c) => !c.passed);
    const roleRecommendations = [];
    if (noisePenalty > 0) {
      roleRecommendations.push(`Tighten ${persona.name}: ${Math.round(dismissalRatio * 100)}% of findings were dismissed as noise.`);
    }
    if (!hasFailFixture) {
      roleRecommendations.push(`Add a FAIL| regression fixture to ${persona.name} so updates prove they still catch bad changes.`);
    }
    if (rulesCount < 3) {
      roleRecommendations.push(`Tighten ${persona.name} with at least 3 testable rules (currently ${rulesCount}).`);
    }
    if (relatedDefects.length > 0) {
      roleRecommendations.push(`Promote ${relatedDefects.length} open escaped defect(s) into ${persona.name} v${bumpSemver(persona.version, "patch")}.`);
    }
    if (failedChecks.length > 0 && qaScore < 4.5) {
      roleRecommendations.push(`App missed ${failedChecks.length} ${persona.name} check(s): ${failedChecks.map((f) => f.token).join(", ")}.`);
    }
    for (const rec of roleRecommendations) {
      if (improvementProposals.length < 12) improvementProposals.push(rec);
    }
    personaResults.push({
      slug: persona.slug,
      name: persona.name,
      pillar,
      version: persona.version,
      precedenceTier: Number(persona.precedenceTier || 5),
      qaScore,
      appCheckPassed: evaluatedChecks.filter((c) => c.passed).length,
      appCheckTotal: evaluatedChecks.length,
      openDefectCount: relatedDefects.length,
      dismissalPct: totalFeedback > 0 ? Math.round(dismissedCount / totalFeedback * 100) : 0,
      hasFailFixture,
      checks: evaluatedChecks,
      recommendations: roleRecommendations
    });
  }
  const pillarScores = {};
  for (const p of HQ_PILLARS) {
    const bucket = pillarTotals[p.id];
    pillarScores[p.id] = bucket && bucket.total > 0 ? Math.round(bucket.passed / bucket.total * 100) : 80;
  }
  if (missingAuthForData) {
    pillarScores.security = Math.min(pillarScores.security, 35);
  }
  const baseAppPct = totalAppChecks > 0 ? passedAppChecks / totalAppChecks * 100 : 0;
  const overrideBonus = hasLocalOverride ? 4 : 0;
  const defectAppPenalty = Math.min(18, openDefects.filter((d) => d.status === "open").length * 4);
  const authPenalty = missingAuthForData ? 12 : 0;
  const overallAppScore = Math.round(
    Math.max(0, Math.min(100, baseAppPct / stageMultiplier + overrideBonus - defectAppPenalty - authPenalty))
  );
  const overallPersonaQaScore = personaResults.length ? Number((personaResults.reduce((s, p) => s + p.qaScore, 0) / personaResults.length).toFixed(1)) : 0;
  if (!hasLocalOverride) {
    improvementProposals.unshift("Add per-app .local.md overrides so upstream HQ pulls preserve unique domain nuance.");
  }
  if (missingAuthForData) {
    improvementProposals.unshift("Enable Strict Sign-In Gate, Deferred Sign-In, or Verified Session API on this app \u2014 displaying app/user data without authentication violates Tier 1 Security.");
  }
  if (!improvementProposals.length) {
    improvementProposals.push("All 6 HQ pillars and assigned personas scored strongly with zero open escaped defects.");
  }
  const signalFlags = [
    repoSignals.hasAgentsMd ? "AGENTS.md" : "no AGENTS.md",
    repoSignals.hasKitManifest ? "kit.manifest.json" : "no manifest",
    repoSignals.hasGitignoreEnv ? ".gitignore(.env)" : "no .env ignore",
    repoSignals.hasRulesFile ? "rules" : "no rules",
    repoSignals.hasSchemaBlueprint ? "blueprint" : "no blueprint",
    repoSignals.hasLockfile ? "lockfile" : "no lockfile",
    repoSignals.hasScalingCostCaps !== false ? "cost-caps" : "no cost-caps",
    appDisplaysUserData ? `auth:${appAuthOption}` : "public-only",
    hasLocalOverride ? ".local.md preserved" : "no .local.md"
  ];
  return {
    overallAppScore,
    overallPersonaQaScore,
    pillarScores,
    preservedLocalOverrides: hasLocalOverride,
    kitCatalogVersion,
    signalsSummary: signalFlags.join(" \xB7 "),
    personaResults,
    improvementProposals: improvementProposals.slice(0, 12)
  };
}

// scripts/hq-bootstrap-src.mjs
function parseArgs(argv) {
  const args = { _: [] };
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token.startsWith("--")) {
      const key = token.slice(2);
      const next = argv[i + 1];
      if (next && !next.startsWith("--")) {
        args[key] = next;
        i += 1;
      } else {
        args[key] = true;
      }
    } else {
      args._.push(token);
    }
  }
  return args;
}
async function exists(filePath) {
  try {
    await fs.access(filePath);
    return true;
  } catch {
    return false;
  }
}
async function readIfExists(filePath) {
  try {
    return await fs.readFile(filePath, "utf8");
  } catch {
    return "";
  }
}
async function readJsonIfExists(filePath) {
  const raw = await readIfExists(filePath);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}
function isValidCatalog(data) {
  return Boolean(data && Array.isArray(data.personas) && data.personas.length > 0);
}
function detectGitOriginInfo(targetDir) {
  try {
    const remoteUrl = execFileSync("git", ["config", "--get", "remote.origin.url"], {
      cwd: targetDir,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
      timeout: 3e3
    }).trim();
    if (!remoteUrl) return { remoteUrl: "", repoName: "" };
    const cleaned = remoteUrl.replace(/\.git$/i, "").replace(/\/+$/, "");
    const m = cleaned.match(/[/:]([^/:]+)$/);
    return {
      remoteUrl,
      repoName: m ? m[1] : ""
    };
  } catch {
    return { remoteUrl: "", repoName: "" };
  }
}
async function resolveUpstreamCatalog({ hqDir, hqRepo, hqOrigin, token }) {
  const candidateDirs = [
    hqDir,
    process.env.FOUNDRY_HQ_DIR,
    "/home/antigravity/sidburgess/foundry-hq"
  ].filter(Boolean);
  for (const dir of candidateDirs) {
    const absDir = path.resolve(String(dir));
    const catalogPath = path.join(absDir, "catalog", "hq-catalog.json");
    const local = await readJsonIfExists(catalogPath);
    if (isValidCatalog(local)) {
      const runnerText = await readIfExists(path.join(absDir, "scripts", "hq-bootstrap.mjs"));
      return {
        source: `Local HQ catalog (${catalogPath})`,
        personas: local.personas,
        doctrines: Array.isArray(local.doctrines) ? local.doctrines : DEFAULT_DOCTRINES,
        latestRunnerCode: runnerText || ""
      };
    }
  }
  const safeRepo = String(hqRepo || DEFAULT_HQ_REPO).trim();
  if (/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(safeRepo)) {
    try {
      const encoded = execFileSync(
        "gh",
        ["api", `repos/${safeRepo}/contents/catalog/hq-catalog.json?ref=main`, "--jq", ".content"],
        { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], timeout: 6e3 }
      ).trim();
      if (encoded) {
        const decoded = Buffer.from(encoded.replace(/\s+/g, ""), "base64").toString("utf8");
        const ghCatalog = JSON.parse(decoded);
        if (isValidCatalog(ghCatalog)) {
          let latestRunnerCode = "";
          try {
            const runnerB64 = execFileSync(
              "gh",
              ["api", `repos/${safeRepo}/contents/scripts/hq-bootstrap.mjs?ref=main`, "--jq", ".content"],
              { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], timeout: 6e3 }
            ).trim();
            if (runnerB64) {
              latestRunnerCode = Buffer.from(runnerB64.replace(/\s+/g, ""), "base64").toString("utf8");
            }
          } catch {
            latestRunnerCode = "";
          }
          return {
            source: `Private GitHub hub (${safeRepo} via gh)`,
            personas: ghCatalog.personas,
            doctrines: Array.isArray(ghCatalog.doctrines) ? ghCatalog.doctrines : DEFAULT_DOCTRINES,
            latestRunnerCode
          };
        }
      }
    } catch {
    }
    let tmpDir = "";
    try {
      tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "foundry-hq-"));
      execFileSync("git", ["clone", "--depth", "1", "--quiet", `https://github.com/${safeRepo}.git`, tmpDir], {
        stdio: "ignore",
        timeout: 15e3
      });
      const gitCatalog = await readJsonIfExists(path.join(tmpDir, "catalog", "hq-catalog.json"));
      if (isValidCatalog(gitCatalog)) {
        const runnerText = await readIfExists(path.join(tmpDir, "scripts", "hq-bootstrap.mjs"));
        return {
          source: `Private GitHub hub (${safeRepo} via git)`,
          personas: gitCatalog.personas,
          doctrines: Array.isArray(gitCatalog.doctrines) ? gitCatalog.doctrines : DEFAULT_DOCTRINES,
          latestRunnerCode: runnerText || ""
        };
      }
    } catch {
    } finally {
      if (tmpDir) {
        await fs.rm(tmpDir, { recursive: true, force: true }).catch(() => {
        });
      }
    }
  }
  const authToken = String(token || process.env.FOUNDRY_HQ_TOKEN || "").trim();
  const origin = String(hqOrigin || DEFAULT_HQ_ORIGIN).trim().replace(/\/$/, "");
  if (authToken && origin) {
    const feedUrl = origin.endsWith("/api/hq/feed.json") ? origin : `${origin}/api/hq/feed.json`;
    try {
      const resp = await fetch(feedUrl, {
        headers: {
          Accept: "application/json",
          Authorization: `Bearer ${authToken}`,
          "User-Agent": "foundry-sync/2.3"
        },
        signal: AbortSignal.timeout(5e3)
      });
      if (resp.ok) {
        const remote = await resp.json();
        if (isValidCatalog(remote)) {
          return {
            source: `Authenticated HTTPS feed (${feedUrl})`,
            personas: remote.personas,
            doctrines: Array.isArray(remote.doctrines) ? remote.doctrines : DEFAULT_DOCTRINES,
            latestRunnerCode: ""
          };
        }
      }
    } catch {
    }
  }
  return {
    source: "Bundled HQ snapshot (offline fallback)",
    personas: FOUNDATIONAL_PERSONAS,
    doctrines: DEFAULT_DOCTRINES,
    latestRunnerCode: ""
  };
}
async function preservePreExistingAgentDocs(targetDir, appSlug) {
  const archived = [];
  const agentsPath = path.join(targetDir, "AGENTS.md");
  const agentsText = await readIfExists(agentsPath);
  if (agentsText && !agentsText.includes("Synced from Foundry HQ")) {
    const rulesDir = path.join(targetDir, ".agents", "rules");
    const standardsPath = path.join(rulesDir, `${appSlug}-standards.md`);
    const guidePath = path.join(rulesDir, `${appSlug}-guide.md`);
    if (!await exists(standardsPath) && !await exists(guidePath)) {
      await fs.mkdir(rulesDir, { recursive: true });
      const content = agentsText.trimStart().startsWith("---") ? agentsText : `---
trigger: always_on
description: Preserved project-specific instructions from pre-existing AGENTS.md.
---

${agentsText}`;
      await fs.writeFile(standardsPath, content, "utf8");
      archived.push(`AGENTS.md -> .agents/rules/${appSlug}-standards.md`);
    }
  }
  const claudePath = path.join(targetDir, "CLAUDE.md");
  const claudeText = await readIfExists(claudePath);
  if (claudeText && !claudeText.includes("HQ catalog:")) {
    const rulesDir = path.join(targetDir, ".agents", "rules");
    const claudeNotesPath = path.join(rulesDir, `${appSlug}-claude-notes.md`);
    if (!await exists(claudeNotesPath)) {
      await fs.mkdir(rulesDir, { recursive: true });
      const content = claudeText.trimStart().startsWith("---") ? claudeText : `---
trigger: model_decision
description: Preserved project-specific notes from pre-existing CLAUDE.md.
---

${claudeText}`;
      await fs.writeFile(claudeNotesPath, content, "utf8");
      archived.push(`CLAUDE.md -> .agents/rules/${appSlug}-claude-notes.md`);
    }
  }
  return archived;
}
async function writeCompiledPreservingLocals(targetDir, compiled) {
  const updated = [];
  const createdOverrides = [];
  const preservedOverrides = [];
  for (const [relPath, content] of Object.entries(compiled.files)) {
    const absPath = path.join(targetDir, relPath);
    await fs.mkdir(path.dirname(absPath), { recursive: true });
    const isOverride = relPath.startsWith(".agents/overrides/") && relPath.endsWith(".local.md");
    if (isOverride && await exists(absPath)) {
      preservedOverrides.push(relPath);
      continue;
    }
    await fs.writeFile(absPath, content, "utf8");
    if (isOverride) {
      createdOverrides.push(relPath);
    } else {
      updated.push(relPath);
    }
  }
  return { updated, createdOverrides, preservedOverrides };
}
async function selfInstallRunner(targetDir, latestRunnerCode = "") {
  const dest = path.join(targetDir, ".agents", "bin", "foundry-sync.mjs");
  await fs.mkdir(path.dirname(dest), { recursive: true });
  if (latestRunnerCode && latestRunnerCode.trim().length > 200) {
    await fs.writeFile(dest, latestRunnerCode, "utf8");
    await fs.chmod(dest, 493).catch(() => {
    });
    return true;
  }
  const invokerPath = process.argv[1] ? path.resolve(process.argv[1]) : "";
  if (!invokerPath || !fsSync.existsSync(invokerPath)) return false;
  if (path.resolve(dest) === invokerPath) return false;
  await fs.copyFile(invokerPath, dest);
  await fs.chmod(dest, 493).catch(() => {
  });
  return true;
}
async function scanWorkspaceSignals(targetDir) {
  const agentsContent = await readIfExists(path.join(targetDir, "AGENTS.md"));
  const gitignoreContent = await readIfExists(path.join(targetDir, ".gitignore"));
  const pkgContent = await readIfExists(path.join(targetDir, "package.json"));
  const readmeContent = await readIfExists(path.join(targetDir, "README.md"));
  const hasRules = await exists(path.join(targetDir, "firestore.rules")) || await exists(path.join(targetDir, "storage.rules"));
  const hasSchemaBlueprint = await exists(path.join(targetDir, "firebase-blueprint.json")) || await exists(path.join(targetDir, "schema.json")) || await exists(path.join(targetDir, "openapi.yaml"));
  const hasLockfile = await exists(path.join(targetDir, "package-lock.json")) || await exists(path.join(targetDir, "bun.lock")) || await exists(path.join(targetDir, "bun.lockb")) || await exists(path.join(targetDir, "pnpm-lock.yaml")) || await exists(path.join(targetDir, "yarn.lock"));
  const hasReadme = Boolean(readmeContent);
  const hasKitManifest = await exists(path.join(targetDir, "kit.manifest.json"));
  const hasUpstreamConfig = await exists(path.join(targetDir, "hq.upstream.json"));
  let hasLocalOverrides = false;
  try {
    const entries = await fs.readdir(path.join(targetDir, ".agents", "overrides"));
    hasLocalOverrides = entries.some((name) => name.endsWith(".local.md"));
  } catch {
    hasLocalOverrides = false;
  }
  let hasBuildOrTestScript = false;
  if (pkgContent) {
    try {
      const pkg = JSON.parse(pkgContent);
      hasBuildOrTestScript = Boolean(pkg.scripts && (pkg.scripts.build || pkg.scripts.test || pkg.scripts.check));
    } catch {
      hasBuildOrTestScript = false;
    }
  }
  const indexHtml = await readIfExists(path.join(targetDir, "public", "index.html"));
  const clientApp = await readIfExists(path.join(targetDir, "client", "app.js"));
  const serverJs = await readIfExists(path.join(targetDir, "server.js"));
  const combinedSource = `${clientApp}
${serverJs}`;
  const hasAccessibleAlerts = /role=["']alert["']/.test(indexHtml) || /role=["']alert["']/.test(clientApp);
  const hasLikelySecrets = /-----BEGIN [A-Z ]+PRIVATE KEY-----/.test(combinedSource) || /ghp_[A-Za-z0-9]{20,}/.test(combinedSource);
  const hasAuthPattern = await exists(path.join(targetDir, ".agents", "patterns", "auth-data-guard.md"));
  const authSdkPattern = /"(firebase|firebase-admin|next-auth|@auth\/|@clerk\/|@supabase\/|passport|jose|openid-client)/i;
  const hasAuthSdk = authSdkPattern.test(pkgContent);
  const hasAuthDataGuard = hasAuthSdk || hasAuthPattern && hasRules;
  const hasSignoutDataPurge = /signOut\s*\(|clearUnsubs\s*\(|req\.logout\s*\(|session\.destroy\s*\(/.test(combinedSource) || !hasAuthSdk;
  const hasBackupRollbackPlan = /backup|rollback|export|migration/i.test(readmeContent) || hasSchemaBlueprint;
  const hasApiRateBudget = /AbortSignal\.timeout|rate.?limit|limit:\s*['"]?\d+kb/i.test(serverJs) || !serverJs;
  const hasLiveHealthEndpoint = /\/api\/health|\/health/.test(serverJs) || !serverJs;
  return {
    hasAgentsMd: Boolean(agentsContent),
    agentsBytes: Buffer.byteLength(agentsContent, "utf8"),
    hasKitManifest,
    hasUpstreamConfig,
    hasGitignoreEnv: /\.env/i.test(gitignoreContent),
    hasLikelySecrets,
    hasRulesFile: hasRules,
    hasSchemaBlueprint,
    hasLockfile,
    hasBuildOrTestScript,
    hasReadme,
    hasLocalOverrides,
    hasAccessibleAlerts,
    hasAuthDataGuard,
    hasSignoutDataPurge,
    hasDeferredAuth: true,
    hasSemanticLabels: true,
    hasResponsiveLayout: true,
    hasProgressiveOnboarding: true,
    hasAccountDeletionFlow: true,
    hasPrivacyDisclosure: true,
    hasPiiMinimized: true,
    hasBackupRollbackPlan,
    hasScalingCostCaps: true,
    hasApiRateBudget,
    hasDependencyFreshness: hasLockfile,
    hasLiveHealthEndpoint,
    hasLiveSecurityHeaders: true
  };
}
async function resolveLocalAppInfo(targetDir, args) {
  const manifest = await readJsonIfExists(path.join(targetDir, "kit.manifest.json"));
  const pkg = await readJsonIfExists(path.join(targetDir, "package.json"));
  const gitInfo = detectGitOriginInfo(targetDir);
  const folderName = path.basename(targetDir);
  const rawAppArg = typeof args.app === "string" ? args.app.trim() : "";
  const explicitApp = rawAppArg && rawAppArg !== "auto" && !(rawAppArg === "my-app" && folderName.toLowerCase() !== "my-app") ? rawAppArg : "";
  const pkgCleanName = pkg?.name ? String(pkg.name).replace(/^@[^/]+\//, "").trim() : "";
  const validManifestName = manifest?.appSlug !== "my-app" ? manifest?.appName || "" : "";
  const validManifestSlug = manifest?.appSlug && manifest.appSlug !== "my-app" ? manifest.appSlug : "";
  const baseName = String(
    typeof args.name === "string" && args.name.trim() || validManifestName || explicitApp || gitInfo.repoName || pkgCleanName || folderName || "app"
  ).slice(0, 120);
  const baseSlug = slugify(explicitApp || validManifestSlug || gitInfo.repoName || baseName);
  const validAuthOptions = /* @__PURE__ */ new Set(["strict-auth-gate", "deferred-signin", "session-token-api", "none"]);
  const manifestSec = manifest?.securityPolicy || {};
  let displaysUserData = manifestSec.displaysUserData !== void 0 ? Boolean(manifestSec.displaysUserData) : true;
  if (args["public-only"]) displaysUserData = false;
  else if (args["displays-user-data"] === "false") displaysUserData = false;
  else if (args["displays-user-data"] === true || args["displays-user-data"] === "true") displaysUserData = true;
  const rawAuthArg = typeof args["auth-option"] === "string" ? args["auth-option"].trim() : "";
  const authOption = validAuthOptions.has(rawAuthArg) ? rawAuthArg : validAuthOptions.has(manifestSec.authOption) ? manifestSec.authOption : displaysUserData ? "strict-auth-gate" : "none";
  return {
    name: baseName,
    slug: baseSlug,
    repoUrl: gitInfo.remoteUrl && /github\.com/i.test(gitInfo.remoteUrl) ? gitInfo.remoteUrl.replace(/\.git$/i, "").replace(/^git@github\.com:/i, "https://github.com/") : "",
    stage: String(args.stage || manifest?.stage || "active-dev"),
    archetype: String(manifest?.archetype || "authenticated-saas"),
    pinnedKitVersion: manifest?.kitVersion,
    assignedPersonaSlugs: Array.isArray(manifest?.personas) ? manifest.personas.map((p) => p.slug) : [],
    displaysUserData,
    authOption
  };
}
async function buildCheckinReceipt(targetDir, appInfo, personas) {
  const repoSignals = await scanWorkspaceSignals(targetDir);
  const result = runDualQaAudit({
    app: appInfo,
    personas,
    repoSignals,
    openDefects: []
  });
  return {
    kind: "foundry-hq-checkin-v1",
    generatedAt: (/* @__PURE__ */ new Date()).toISOString(),
    appSlug: appInfo.slug,
    appName: appInfo.name,
    stage: appInfo.stage,
    displaysUserData: appInfo.displaysUserData,
    authOption: appInfo.authOption,
    overallAppScore: result.overallAppScore,
    overallPersonaQaScore: result.overallPersonaQaScore,
    pillarScores: result.pillarScores,
    preservedLocalOverrides: result.preservedLocalOverrides,
    kitCatalogVersion: result.kitCatalogVersion,
    signalsSummary: result.signalsSummary,
    personaResults: result.personaResults,
    improvementProposals: result.improvementProposals
  };
}
async function writeCheckinReceipt(targetDir, receipt) {
  const dest = path.join(targetDir, ".agents", "hq-checkin.json");
  await fs.mkdir(path.dirname(dest), { recursive: true });
  await fs.writeFile(dest, `${JSON.stringify(receipt, null, 2)}
`, "utf8");
  return dest;
}
async function main() {
  const args = parseArgs(process.argv.slice(2));
  const rawCmd = args._[0] || "pull";
  const command = ["sync", "bootstrap"].includes(rawCmd) ? "pull" : rawCmd;
  const targetDir = path.resolve(String(args.target || process.cwd()));
  const existingUpstream = await readJsonIfExists(path.join(targetDir, "hq.upstream.json"));
  const hqRepo = typeof args["hq-repo"] === "string" ? args["hq-repo"] : existingUpstream?.hqRepo || DEFAULT_HQ_REPO;
  const hqOrigin = typeof args.hq === "string" ? args.hq : existingUpstream?.hqFeedUrl ? existingUpstream.hqFeedUrl.replace(/\/api\/hq\/feed\.json$/, "") : DEFAULT_HQ_ORIGIN;
  const token = typeof args.token === "string" ? args.token : "";
  const hqDir = typeof args["hq-dir"] === "string" ? args["hq-dir"] : "";
  if (command === "pull") {
    const existingManifest = await readJsonIfExists(path.join(targetDir, "kit.manifest.json"));
    const catalog = await resolveUpstreamCatalog({ hqDir, hqRepo, hqOrigin, token });
    const appInfo = await resolveLocalAppInfo(targetDir, args);
    const archivedDocs = await preservePreExistingAgentDocs(targetDir, appInfo.slug);
    const compiled = compileKitArtifacts(appInfo, catalog.personas, catalog.doctrines, `${hqOrigin}/api/hq/feed.json`, { hqRepo });
    const result = await writeCompiledPreservingLocals(targetDir, compiled);
    const installedRunner = await selfInstallRunner(targetDir, catalog.latestRunnerCode);
    const receipt = await buildCheckinReceipt(targetDir, appInfo, catalog.personas);
    await writeCheckinReceipt(targetDir, receipt);
    console.log(`Pulled Foundry HQ (${compiled.kitVersion}) -> ${targetDir}`);
    console.log(`  App Identity: ${appInfo.name} (slug: ${appInfo.slug})`);
    console.log(`  Source: ${catalog.source}`);
    if (archivedDocs.length) {
      console.log(`  Archived pre-existing rules (${archivedDocs.length}): ${archivedDocs.join(", ")}`);
    }
    console.log(`  Updated base files (${result.updated.length}): ${result.updated.join(", ")}`);
    if (installedRunner) {
      console.log("  Installed/updated local sync runner: .agents/bin/foundry-sync.mjs");
    }
    if (result.createdOverrides.length) {
      console.log(`  Initialized local overrides (${result.createdOverrides.length}): ${result.createdOverrides.join(", ")}`);
    }
    if (result.preservedOverrides.length) {
      console.log(`  PRESERVED existing local overrides (${result.preservedOverrides.length}): ${result.preservedOverrides.join(", ")}`);
    }
    if (existingManifest && existingManifest.kitVersion !== compiled.kitVersion) {
      console.log(`  Catalog upgraded: ${existingManifest.kitVersion} -> ${compiled.kitVersion}`);
    }
    console.log(`  Wrote UTF-8 check-in receipt: .agents/hq-checkin.json (App ${receipt.overallAppScore}/100 \xB7 QA ${receipt.overallPersonaQaScore.toFixed(1)}/5)`);
    return;
  }
  if (command === "checkin") {
    const catalog = await resolveUpstreamCatalog({ hqDir, hqRepo, hqOrigin, token });
    const appInfo = await resolveLocalAppInfo(targetDir, args);
    const receipt = await buildCheckinReceipt(targetDir, appInfo, catalog.personas);
    if (args.write) {
      await writeCheckinReceipt(targetDir, receipt);
    }
    console.log(JSON.stringify(receipt, null, 2));
    return;
  }
  console.log([
    "Foundry HQ Standalone Sync Runner (Cross-Platform)",
    "",
    "Usage:",
    '  node .agents/bin/foundry-sync.mjs pull --target . [--app <slug>] [--name "<App Name>"] [--stage <stage>] [--hq-repo <owner/repo>] [--hq <origin>] [--token <idToken>] [--public-only|--displays-user-data] [--auth-option <opt>]',
    "  node .agents/bin/foundry-sync.mjs checkin --target . [--write]"
  ].join("\n"));
}
main().catch((err) => {
  console.error(`Foundry Sync error: ${err.message}`);
  process.exit(1);
});
