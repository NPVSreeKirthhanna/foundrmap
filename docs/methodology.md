# FoundrMap Methodology

## 1. Hybrid Recommendation Formula

Each founder-company pair is evaluated against the user's confirmed profile across five components (each scored 0–100):

$$\text{FitScore} = \text{round}\left(\sum_{k=1}^{5} w_k \cdot S_k\right)$$

Default configurable weights (normalised so $\sum w_k = 1.0$):
- $w_1 = 0.35$: **Technical Skills & Projects ($S_{\text{skills}}$)** — blends cosine similarity (from `all-MiniLM-L6-v2` embeddings or TF-IDF fallback) with explicit overlap of skills, programming languages, technologies, and project keywords.
- $w_2 = 0.25$: **Industry & Professional Interests ($S_{\text{industry}}$)** — compares preferred industries and research interests against company industry, subindustry, and description.
- $w_3 = 0.20$: **Career Goal Alignment ($S_{\text{goal}}$)** — evaluates internship/full-time/research/networking goals against careers portal availability, R&D domain signals, and preferred role keywords.
- $w_4 = 0.10$: **Background Connections ($S_{\text{background}}$)** — checks strictly for genuinely documented shared institutions (e.g., IIT Madras, BITS Pilani, NIT Karnataka), shared prior companies, or user-marked relationship status.
- $w_5 = 0.10$: **Location Preference ($S_{\text{location}}$)** — matches preferred cities against company locations (`Bengaluru`, `Mumbai`, `India`, etc.).

**Important Interpretation Note:** Fit scores represent *relative relevance* within the curated dataset, not a probability of receiving a reply or job offer.

## 2. Handling Missing Information

- Missing database fields (e.g., undocumented education, prior companies, company stage, or unavailable contact email) are **never fabricated**.
- Missing founder background fields do not trigger hard mismatch penalties.
- **Evidence Coverage (%)** is calculated separately across 7 core fields (`professional_bio`, `education`, `previous_companies`, `expertise`, `company_stage`, `careers_url`, `contact_email`) and displayed alongside missing-field notices.

## 3. Evidence-Grounded Email Construction & Quality Checks

Drafts are constructed using deterministic templates populated solely by verified user profile values and database fields. Every draft passes through a 10-check rule-based Email Quality Assistant:
1. Subject presence
2. Recipient name verification (and cross-founder name collision detection)
3. Word count check (70–120 word target)
4. Sender self-introduction presence
5. Company/domain personalisation check
6. Call-to-action check
7. Unresolved placeholder detection (`[NAME]`, `{{...}}`, `TBD`, `Your Name`)
8. Unsupported factual connection claim detection
9. Duplicate outreach warning
10. Contact availability transparency notice
