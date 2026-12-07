import { z } from 'zod';

/**
 * Sanitise untrusted string data from CSV/document imports.
 * Strips control chars and neutralises spreadsheet formula injection prefixes on export.
 */
export function sanitiseText(value: unknown): string {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim();
}

export function sanitiseUrl(value: unknown): string {
  const raw = sanitiseText(value);
  if (!raw) return '';
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}

export function escapeCsvFormula(value: string): string {
  if (!value) return '';
  if (/^[=+\-@\t\r]/.test(value)) {
    return `'${value}`;
  }
  return value;
}

export function unescapeCsvFormula(value: unknown): string {
  const cleaned = sanitiseText(value);
  if (cleaned.startsWith("'") && /^'[=+\-@\t\r]/.test(cleaned)) {
    return cleaned.slice(1);
  }
  return cleaned;
}

export function splitSemicolonField(value: unknown): string[] {
  const cleaned = unescapeCsvFormula(value);
  if (!cleaned) return [];
  return cleaned
    .split(';')
    .map((item) => item.trim())
    .filter(Boolean);
}

export const StartupCsvRowSchema = z.object({
  startup_id: z.string().trim().min(1, 'startup_id is required'),
  company_name: z.string().trim().min(1, 'company_name is required'),
  website: z.string().optional().default(''),
  industry: z.string().trim().min(1, 'industry is required'),
  subindustry: z.string().optional().default(''),
  location: z.string().trim().min(1, 'location is required'),
  company_description: z.string().trim().min(1, 'company_description is required'),
  company_stage: z.string().optional().default(''),
  technologies: z.string().optional().default(''),
  careers_url: z.string().optional().default(''),
  why_i_selected: z.string().optional().default(''),
  source_urls: z.string().optional().default(''),
  last_checked: z.string().optional().default(''),
});

export const FounderCsvRowSchema = z.object({
  founder_id: z.string().trim().min(1, 'founder_id is required'),
  startup_id: z.string().trim().min(1, 'startup_id is required'),
  founder_name: z.string().trim().min(1, 'founder_name is required'),
  founder_role: z.string().trim().min(1, 'founder_role is required'),
  professional_bio: z.string().optional().default(''),
  education: z.string().optional().default(''),
  previous_companies: z.string().optional().default(''),
  expertise: z.string().optional().default(''),
  professional_interests: z.string().optional().default(''),
  public_profile_url: z.string().optional().default(''),
  contact_email: z.string().optional().default(''),
  contact_type: z.string().optional().default(''),
  contact_source_url: z.string().optional().default(''),
  verification_status: z.string().optional().default('contact_unavailable'),
  domain_check_status: z.string().optional().default('not_checked'),
  verification_date: z.string().optional().default(''),
  source_urls: z.string().optional().default(''),
});

export const DomainValidationRowSchema = z.object({
  founder_id: z.string().trim().min(1, 'founder_id is required'),
  domain_check_status: z.enum([
    'not_checked',
    'mx_configured_mailbox_unverified',
    'no_mx_record',
  ]),
  domain_check_date: z.string().optional().default(''),
  domain_check_notes: z.string().optional().default(''),
});
