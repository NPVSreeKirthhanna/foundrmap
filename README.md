# FoundrMap

**Tagline:** Discover. Connect. Grow.

An intelligent, evidence-based Indian startup discovery and personalised professional outreach platform built as a local-first, desktop-oriented React web application.

---

## Project Overview

FoundrMap helps students, job seekers, and early-career professionals discover relevant Indian and India-origin startup founders, understand *why* each founder aligns with their confirmed background, and craft concise, evidence-grounded outreach emails reviewed by a human before safe self-addressed testing.

## Problem Statement

Early-career builders conducting cold outreach often run into three structural problems:
1. **Opaque matching:** Directories rarely explain why a company fits a candidate's actual projects or technical skills.
2. **Fabricated personalisation:** Hosted generative tools frequently invent shared connections, unconfirmed openings, or unverifiable claims.
3. **Unverified contact guessing:** Scraping or guessing personal emails creates privacy, spam, and credibility risks.

FoundrMap solves this with explainable local matching, strict provenance tracking, transparent contact evidence classification, and an Assignment Test Mode that prevents accidental emails to real founders.

## Features

- **Landing Page & Live Preview:** Desktop SaaS introduction inspired by streamlined workflows (such as [Mapped](https://mpped.com/)), backed directly by the real 18-startup, 32-founder dataset. *(Note: public marketing copy and workflow structure were studied; gated video/paid features were not accessed.)*
- **5-Step Local Resume Onboarding:** Parses PDF (`pdfjs-dist`), DOCX (`mammoth`), and plain text locally in-browser. Flags likely scanned PDFs honestly and supports manual editing with field-level provenance (`extracted`, `user_confirmed`, `manual`).
- **Explainable Hybrid Recommendation Engine:** Combines local `Xenova/all-MiniLM-L6-v2` semantic embeddings (with IndexedDB vector caching) and structured feature matching, plus an automatic deterministic TF-IDF fallback.
- **Founder Discovery & Detailed Profiles:** Search, filter by industry/location/career goal/contact availability/minimum score, switch between grid and table views, inspect score breakdowns, and track manual relationship status.
- **Evidence-Grounded Email Studio & Quality Assistant:** Generates 70–120 word drafts from verified user and database facts, runs a 10-point rule-based quality check, maintains draft version history, and enforces explicit human approval before self-addressed testing.
- **Outreach Tracker:** Persistent table and board views with manual status updates, notes, follow-up dates, and timestamped activity history distinguishing system vs. user events.
- **Startup Database Management:** Searchable/sortable tables, inline record editing, CSV import with Zod validation and duplicate/referential integrity previews, CSV/JSON export, and workspace backup/restore.

## Architecture

FoundrMap runs as a 100% static client-side Single Page Application (SPA) with zero mandatory backend, zero API keys, and zero external LLM calls:

- **UI Layer:** React 19, TypeScript, Tailwind CSS v4, React Router DOM, Lucide React, Recharts
- **Local Persistence:** IndexedDB via Dexie.js (`FoundrMapDB`)
- **Document Processing:** PDF.js (`pdfjs-dist`) and Mammoth.js (`mammoth`)
- **Validation & CSV:** Zod and Papa Parse (`papaparse`)
- **Matching Engine:** `@huggingface/transformers` (`Xenova/all-MiniLM-L6-v2`) + TF-IDF cosine similarity fallback

See [`docs/architecture.md`](docs/architecture.md) for the complete architecture diagram and module breakdown.

## Technical Stack

| Layer | Technology |
| --- | --- |
| Framework | React 19, TypeScript, Vite |
| Styling | Tailwind CSS v4, Plus Jakarta Sans, DM Sans, JetBrains Mono |
| Local Database | IndexedDB via Dexie.js + `dexie-react-hooks` |
| Resume Extraction | `pdfjs-dist`, `mammoth` |
| Semantic AI | `@huggingface/transformers` (`Xenova/all-MiniLM-L6-v2`) |
| CSV & Validation | `papaparse`, `zod` |
| Charts | `recharts` |
| Testing | `vitest` |

## Local Setup

Use Node.js `^20.19.0` or `>=22.12.0` and npm.

```bash
npm install
npm run dev
```

Open `http://localhost:3000` in a desktop browser.

To run unit tests and production build verification:

```bash
npm run test
npm run lint
npm run build
```

## Database Schema & Data Sources

On first launch, FoundrMap automatically seeds IndexedDB from:
- `data/startups.csv` — **18 Indian and India-origin companies** (BigBasket, Ola, Sarvam AI, HyperVerge, SNITCH, Qure.ai, Ather Energy, Pixxel, Razorpay, Postman, NIRAMAI, Observe.AI, Yellow.ai, SigTuple, Practo, Delhivery, HackerRank, Meesho)
- `data/founders.csv` — **32 founders and co-founders**, linked via `startup_id` and uniquely identified by `founder_id`.

Subsequent refreshes do not overwrite user edits. See [`docs/data_dictionary.md`](docs/data_dictionary.md) for full column definitions.

## Recommendation Methodology & Formula

The overall relative relevance score (0–100) is a weighted linear combination of five explainable components (weights are user-configurable in Settings and normalised to sum to 1.0):

$$\text{Score} = 0.35 \cdot S_{\text{skills}} + 0.25 \cdot S_{\text{industry}} + 0.20 \cdot S_{\text{goal}} + 0.10 \cdot S_{\text{background}} + 0.10 \cdot S_{\text{location}}$$

Missing fields are tracked separately via `evidence_coverage` and `missing_information` rather than fabricating facts or penalising unknown attributes as hard mismatches. See [`docs/methodology.md`](docs/methodology.md).

## Open-Source Model Details & Licence

- **Model:** `Xenova/all-MiniLM-L6-v2` (ONNX export of `sentence-transformers/all-MiniLM-L6-v2`)
- **Licence:** Apache License 2.0
- **Runtime:** Executed locally in-browser via `@huggingface/transformers` (ONNX Runtime Web / WASM) with lazy loading and IndexedDB embedding caching.
- **Fallback:** If model weights cannot be fetched or initialised, FoundrMap automatically activates a deterministic local TF-IDF cosine similarity engine.

## Email Generation Methodology

Drafts are generated deterministically using an **evidence-grounded template engine** (no external generative LLM APIs). Every personalised statement maps directly to a confirmed user profile field or a documented startup/founder attribute, and is checked by the rule-based Email Quality Assistant prior to approval.

## Contact Validation Limitations

- FoundrMap preserves only publicly documented contact classifications (`publicly_documented_founder_contact`, `publicly_listed_company_contact`, `contact_unavailable`).
- General company addresses (`contact@niramai.com`) and recruiting addresses (`careers@qure.ai`) are explicitly labeled as company/recruiting contacts—not direct founder mailboxes.
- External domain MX checks (`mx_configured_mailbox_unverified`) confirm only domain mail configuration, never individual mailbox existence.
- FoundrMap does not guess unpublished addresses or automatically probe third-party mail servers.

## Safe Test-Send Instructions

FoundrMap operates permanently in **Assignment Test Mode**:
1. Generate or edit a draft in **Email Studio**.
2. Review quality checks and click **Approve Email**.
3. Enter and confirm **your own email address** in the Safe Self-Addressed Test panel.
4. Click **Open Email Client (Self-Test)** (`mailto:` handoff addressed strictly to your own test address).
5. Send manually from your email client, then manually record **Test Send Attempted** or **Confirm Test Receipt in Inbox** in FoundrMap.

*Optional local Mailpit SMTP testing:* If evaluating SMTP handoff locally, you can run `mailpit` (`localhost:1025` SMTP / `localhost:8025` web UI) and configure your desktop mail client to point to Mailpit; the web app itself requires no mail server.

## Privacy Considerations

- Resumes never leave the browser; no backend server or third-party AI inference API receives profile text.
- CSV imports and backup JSON files are validated with Zod and sanitised against spreadsheet formula injection and unsafe URL schemes (`javascript:` blocked).

## Deployment Instructions

FoundrMap builds to static assets in `dist/` and deploys directly to **Vercel** or **Cloudflare Pages**:
- **Build command:** `npm run build`
- **Output directory:** `dist`
- **SPA fallback:** Route all paths to `index.html` (handled automatically or via standard Vercel/Cloudflare Pages SPA configuration).
- **Environment variables:** None required.

## Known Limitations

- The curated dataset covers 18 companies and 32 founders; broader coverage requires importing additional verified CSV records.
- Scanned image-only PDFs contain no selectable text layer and require manual text paste fallback.
- Browser-based `mailto:` handoff relies on the user's configured OS/browser mail handler.
- Initial `all-MiniLM-L6-v2` loading requires fetching open-source ONNX weights (~23 MB) unless running in TF-IDF fallback mode.
