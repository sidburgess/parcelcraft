# GOLDEN_MODULES.md — Reusable Reference Modules

> Pulled from Foundry HQ (`kit-1.13.0-6h8`). Copy and adapt these blessed snippets inside each app repo instead of reinventing guards.

## Verified Owner Auth & Sign-Out Purge Module (`mandatory`)
Drop-in reference guard for single-owner private tools and dashboards. Verifies email_verified before mounting data listeners and purges all state immediately on sign-out or wrong account.

```js
onAuthStateChanged(auth, async (u) => {
  clearListeners();
  if (!u) return purgeState();
  if (u.email !== OWNER_EMAIL || !u.emailVerified) { await signOut(auth); return denyAccess(); }
  attachOwnerListeners(u.uid);
});
```

## Express Request Timeout & Payload Guard (`mandatory`)
Reference wrapper capping JSON body size, enforcing outbound fetch timeouts, and preventing unauthenticated data leakage on API routes.

```js
app.use(express.json({ limit: '64kb' }));
const resp = await fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(5000) });
```
