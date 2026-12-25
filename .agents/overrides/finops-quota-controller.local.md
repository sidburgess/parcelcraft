# Local Override — FinOps & Quota Controller (parcelcraft)

<!-- PROTECTED: Upstream HQ pulls NEVER overwrite this file once it exists. -->

- **Zero Cloud Hosting Burn:** Keep ParcelCraft local-first (client-side WebGL + bundled `rusqlite` + GitHub Releases static updater) with zero paid cloud API dependencies.
- **Bounded Local AI & Timeouts:** Hardware-probe system RAM (`detect_hardware_profile`) to recommend right-sized GGUF tiers (`lite` 4B, `balanced` 8B, `pro-vision` 12B) and enforce explicit TCP connect/read/write timeouts on loopback LLM requests.

## ParcelCraft Cost & Quota Guardrails
- **Cloud Run Solo-Founder Ceiling:** Deployments to `us-east1` always pin `--max=1 --no-cpu-boost` so serverless instances can never auto-scale unexpectedly.
- **API Payload, Timeout & Rate Caps (`server.js`):**
  - JSON request bodies are capped at `1 MB` (`readJsonBody` maxBytes guard) with a `15s` socket timeout.
  - `/api/*` endpoints enforce a per-IP sliding-window rate limit (`120 req/min`) returning `HTTP 429` with `Retry-After`.
  - Bundled `.woff2` fonts and `.webp` 3D renderings use explicit `public, max-age` cache headers to minimize repeat egress.
- **Zero Cloud LLM Spend:** ParcelCraft's in-app AI Assistant runs strictly against user-hosted local loopback GGUF models (`127.0.0.1` Ollama / LM Studio) with zero paid cloud inference calls.
- **Pinned Lockfiles:** Both `package-lock.json` and `src-tauri/Cargo.lock` are committed and verified in CI.
