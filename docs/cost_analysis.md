# FoundrMap Cost & Effort Analysis

## 1. Software & Infrastructure Expenditure (Direct Runtime Cost)

FoundrMap is engineered for **$0 direct software/API runtime expenditure** at prototype and assignment scale:

| Component | Solution | Direct Cost | Notes |
| --- | --- | --- | --- |
| Frontend Hosting | Vercel / Cloudflare Pages (Free Tier) | $0 / month | Pure static SPA bundle (`dist/`). |
| Local Database | IndexedDB via Dexie.js | $0 / month | Stored locally in the user's browser. |
| Document Parsing | PDF.js & Mammoth.js (MIT/BSD) | $0 / month | Executed client-side; zero server OCR/API costs. |
| Semantic Embeddings | `@huggingface/transformers` + `Xenova/all-MiniLM-L6-v2` (Apache-2.0) | $0 / month | Runs via WASM/WebGPU in-browser; TF-IDF fallback is offline-ready. |
| Email Composition | Evidence-grounded local templates | $0 / month | Zero OpenAI / Gemini / Claude API token charges. |
| Test Delivery | Client-side `mailto:` handoff (or local Mailpit) | $0 / month | No paid transactional email API (SendGrid/Resend/SES). |

## 2. Human Research & Verification Effort (Separate from Software Cost)

While software runtime cost is zero, **building and maintaining a credible founder dataset requires human research and verification effort**. FoundrMap does not invent or estimate empirical research speeds without measurement. Instead, the cost of scaling research to $N = 1{,}000$ founders can be modeled transparently using observed unit parameters:

$$\text{Total Research Cost} = N \times \left(\frac{t_{\text{research}} + t_{\text{verify}}}{60}\right) \times r_{\text{hourly}} + C_{\text{tooling}}$$

Where:
- $N$: Target number of founders (e.g., $1{,}000$).
- $t_{\text{research}}$: Average minutes per founder to locate official company pages, leadership bios, education, and source URLs (measured during your team's pilot batch).
- $t_{\text{verify}}$: Average minutes per founder to check public contact documentation, verify domain mail records externally, and record `verification_date`.
- $r_{\text{hourly}}$: Hourly compensation rate of the researcher/analyst.
- $C_{\text{tooling}}$: Any optional external tooling or domain-lookup fees (if applicable; $0 for manual public web verification).

### Example Parameterisation Structure (Illustrative Placeholder Only)
To compute an actual budget, measure $t_{\text{research}}$ and $t_{\text{verify}}$ on a 25-founder sample first, then substitute observed averages into the formula above rather than assuming unmeasured verification rates.
