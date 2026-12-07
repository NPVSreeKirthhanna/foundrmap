# FoundrMap Data Dictionary

## 1. `startups.csv` (18 Records)

| Column | Type | Multi-value | Required | Description |
| --- | --- | --- | --- | --- |
| `startup_id` | string | No | Yes | Primary identifier (`S001`–`S018`). |
| `company_name` | string | No | Yes | Official company name. |
| `website` | URL | No | No | Official company website (`http`/`https`). |
| `industry` | string | No | Yes | Primary sector (e.g., `AI`, `HealthTech`, `FinTech`). |
| `subindustry` | string | No | No | Specific sub-sector (e.g., `Medical imaging AI`). |
| `location` | string[] | Semicolon (`;`) | Yes | Operating cities or `India` / `India-origin; global operations`. |
| `company_description` | string | No | Yes | Concise factual company summary. |
| `company_stage` | string | No | No | Preserves mature/listed/acquired/series distinction; blank when unknown. |
| `technologies` | string[] | Semicolon (`;`) | No | Documented technical areas or product focus. |
| `careers_url` | URL | No | No | Official careers portal where documented. |
| `why_i_selected` | string | No | No | Research selection rationale. |
| `source_urls` | URL[] | Semicolon (`;`) | No | Supporting public source URLs. |
| `last_checked` | ISO date | No | No | Date the company record was last verified. |

## 2. `founders.csv` (32 Records)

| Column | Type | Multi-value | Required | Description |
| --- | --- | --- | --- | --- |
| `founder_id` | string | No | Yes | Primary founder identifier (`F001`–`F032`). |
| `startup_id` | string | No | Yes | Foreign key referencing `startups.startup_id`. |
| `founder_name` | string | No | Yes | Founder's full name. |
| `founder_role` | string | No | Yes | Documented role or historical designation. |
| `professional_bio` | string | No | No | Factual summary derived from verified sources. |
| `education` | string[] | Semicolon (`;`) | No | Publicly documented institutions/degrees. |
| `previous_companies` | string[] | Semicolon (`;`) | No | Publicly documented prior employers. |
| `expertise` | string[] | Semicolon (`;`) | No | Domain and technical focus areas. |
| `professional_interests` | string[] | Semicolon (`;`) | No | Publicly documented professional interests. |
| `public_profile_url` | URL | No | No | Primary public profile/reference page. |
| `contact_email` | string | No | No | Only publicly listed recruiting/company/founder email; empty if unavailable. |
| `contact_type` | enum | No | No | `founder_public`, `recruiting`, `general_company`, or `unavailable`. |
| `contact_source_url` | URL | No | No | Source URL where contact address was publicly observed. |
| `verification_status` | enum | No | No | `publicly_documented_founder_contact`, `publicly_listed_company_contact`, `contact_unavailable`. |
| `domain_check_status` | enum | No | No | `not_checked`, `mx_configured_mailbox_unverified`, `no_mx_record`. |
| `verification_date` | ISO date | No | No | Date contact evidence was checked. |
| `source_urls` | URL[] | Semicolon (`;`) | No | Supporting public source URLs. |
