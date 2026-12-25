# Authentication & Data-Display Guard — ParcelCraft

- **Displays App / User Data:** `true`
- **Configured Auth Option:** `deferred-signin` — Deferred Sign-In Guard (Public shell; require auth for all app/user data reads & writes)
- **Remediation Required:** `NO`

## Required Guardrails

### 1. Client View & Query Gating
- **strict-auth-gate:** Render the sign-in screen first and mount private data views only after verified auth state resolves.
- **deferred-signin:** Render only the public app shell/preview before sign-in; gate all private reads, real-time listeners, and writes behind verified auth.
- **session-token-api:** Never cache private API responses across users or render user data until the server returns verified session state.
- Never fall back to `localStorage`, session storage, or synthetic `guest` IDs for protected user/app records.

### 2. Cryptographic Backend & Storage Verification
- Verify caller identity cryptographically on every protected backend endpoint; never decode JWT payloads without signature validation.
- Enforce owner-scoped database security rules (`resource.data.ownerId == request.auth.uid`) with a default-deny fallback.

### 3. Sign-Out & 401 State Teardown
- On sign-out or HTTP `401`/`403`, immediately unsubscribe all active real-time listeners.
- Clear every in-memory list, selected record ID, draft form state, and rendered DOM table containing app/user data.

### 4. Accessible Sign-In Recovery
- Render blocked popup, unauthorized-domain, or expired-session errors inside a visible `role="alert"` banner with a clear retry action or standalone browser link fallback.
