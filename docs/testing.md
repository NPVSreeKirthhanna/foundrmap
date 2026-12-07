# FoundrMap Testing & Walkthrough Guide

## 1. Automated Unit Tests (Vitest)

Automated tests in `src/tests/foundrmap.test.ts` verify:
- Parsing and validation of all 18 startups and 32 founders from `data/startups.csv` and `data/founders.csv`.
- Referential integrity checks (rejecting founders with invalid `startup_id`).
- Duplicate detection during repeated CSV imports.
- Preservation of missing fields without fabrication.
- Resume section extraction on sample text.
- Recommendation sensitivity to profile and weight changes.
- Evidence-grounded email generation and rule-based quality checks (unresolved placeholders, wrong recipient name, unsupported connection claims).
- Safe self-addressed `mailto:` URI construction (never targeting real founder addresses).

Run with:
```bash
npm run test
```

## 2. End-to-End Manual Walkthrough Test Cases

| ID | Feature / Screen | Steps | Expected Result |
| --- | --- | --- | --- |
| TC-01 | Landing Page | Open `/`, click founder rows in preview, click `Get Started`. | Preview updates from real dataset; `Get Started` navigates to `/app`. |
| TC-02 | First-Launch Seeding | Open `/app/database` on fresh browser storage. | Exactly 18 startups and 32 founders displayed; counts match CSVs. |
| TC-03 | Resume Upload (PDF/DOCX/TXT) | Go to `/app/profile`, upload a PDF or DOCX resume (or paste text). | Local extraction populates editable fields with `Extracted from resume` provenance; no external API calls. |
| TC-04 | Scanned PDF Handling | Upload an image-only/empty PDF. | Displays honest warning about missing selectable text and points to manual paste fallback. |
| TC-05 | Edit & Confirm Profile | Edit skills/projects/institution, select industries/cities, click `Confirm Facts & Next`, then `Generate & Open Discover`. | Profile saves to IndexedDB; recommendations re-rank in `/app/discover`. |
| TC-06 | Discover Filters & Views | Filter by industry (`AI`), contact status, min score, and toggle Grid/List view. | Results update live; counts match visible items. |
| TC-07 | Founder Profile & Relationship | Click any founder -> change Manual Relationship Status -> navigate back. | Score breakdown, source URLs, contact evidence, and missing-field indicators display accurately; relationship change persists on refresh. |
| TC-08 | Email Generation & Editing | Open `/app/email/F004`, switch purpose/tone, edit body manually, save draft. | Draft saves with version history; manual edits remain preserved across refresh. |
| TC-09 | Quality Assistant | Insert `[COMPANY]` or `Your Name` into body, or clear subject. | Quality Assistant flags `error` and disables approval until fixed. |
| TC-10 | Safe Self-Test Send | Fix issues -> `Approve Email` -> enter own email + tick confirmation -> `Open Email Client (Self-Test)` -> manually click `Confirm Test Receipt in Inbox`. | Opens `mailto:` addressed strictly to user's own email; status progresses distinctly and syncs to Outreach Tracker. |
| TC-11 | Outreach Tracker | Open `/app/outreach`, switch Table/Board, add note & follow-up date, refresh page. | All records, notes, and timestamped events persist after refresh. |
| TC-12 | CSV Import & Duplicate Prevention | Open `/app/database` -> `CSV Import & Backup` -> re-upload `startups.csv`. | Preview reports 18 duplicates skipped and 0 new records added. |
| TC-13 | Settings & Weight Controls | Open `/app/settings`, adjust weights, switch to TF-IDF mode, apply. | Discover scores update according to new weights and indicate TF-IDF mode. |
