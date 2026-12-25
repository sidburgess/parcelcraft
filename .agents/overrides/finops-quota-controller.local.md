# Local Override — FinOps & Quota Controller (parcelcraft)

<!-- PROTECTED: Upstream HQ pulls NEVER overwrite this file once it exists. -->

- **Zero Cloud Hosting Burn:** Keep ParcelCraft local-first (client-side WebGL + bundled `rusqlite` + GitHub Releases static updater) with zero paid cloud API dependencies.
- **Bounded Local AI & Timeouts:** Hardware-probe system RAM (`detect_hardware_profile`) to recommend right-sized GGUF tiers (`lite` 4B, `balanced` 8B, `pro-vision` 12B) and enforce explicit TCP connect/read/write timeouts on loopback LLM requests.
