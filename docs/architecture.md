# FoundrMap Architecture

## 1. System Overview

FoundrMap is designed as a **local-first, static single-page web application** with zero mandatory backend dependencies.

```
+-------------------------------------------------------------------+
| React 19 + TypeScript + Vite SPA (Desktop-First Workspace)        |
|                                                                   |
|  Landing Page (/)          Workspace Shell (/app/*)               |
|  - Live Dataset Preview    - Overview Dashboard (Recharts)        |
|  - Workflow & Privacy      - 5-Step Profile & Resume Onboarding   |
|                            - Discover & Founder Detail Views      |
|                            - Split-Panel Email Studio             |
|                            - Outreach Tracker (Table / Board)     |
|                            - Startup Database & CSV Import/Export |
|                            - Settings & Weight Controls           |
+---------------------------------+---------------------------------+
                                  |
         +------------------------+------------------------+
         |                        |                        |
         v                        v                        v
+-----------------+    +--------------------+    +------------------+
| Local Document  |    | Hybrid Matching    |    | Email Studio &   |
| Processing      |    | Engine             |    | Safety Layer     |
|                 |    |                    |    |                  |
| - PDF.js worker |    | - Transformers.js  |    | - Grounded       |
| - Mammoth.js    |    |   all-MiniLM-L6-v2 |    |   Templates      |
| - Section Regex |    | - TF-IDF Fallback  |    | - 10-Point       |
| - Provenance    |    | - 5-Component      |    |   Quality Checks |
|   Tagging       |    |   Weighted Scorer  |    | - Self-Test      |
+-----------------+    +--------------------+    +------------------+
         |                        |                        |
         +------------------------+------------------------+
                                  |
                                  v
+-------------------------------------------------------------------+
| Local Storage Layer: IndexedDB via Dexie.js (FoundrMapDB)         |
|  Tables: startups | founders | userProfiles | savedFounders |     |
|          emailDrafts | outreachRecords | embeddingCache | settings|
+-------------------------------------------------------------------+
```

## 2. Key Architectural Decisions

1. **Idempotent Seeding (`ensureDatabaseInitialised`)**:
   - Imports `data/startups.csv` and `data/founders.csv` via Vite raw imports on first launch.
   - Records `initial_seed_done: true` in `settings` so subsequent browser refreshes preserve all user edits, saved founders, drafts, and outreach logs.
2. **Lazy Semantic Embeddings with Deterministic Fallback**:
   - Embedding inference (`Xenova/all-MiniLM-L6-v2`) loads only when needed and caches vectors in `embeddingCache` keyed by text hash.
   - Any failure (offline environment, blocked CDN, WASM error) or explicit user toggle switches seamlessly to `computeTfIdfSimilarity`.
3. **Permanent Assignment Test Mode**:
   - Email generation and review are strictly decoupled from external delivery. `buildSafeSelfTestMailtoUri` only constructs `mailto:` links targeting the user's confirmed self-test address.
