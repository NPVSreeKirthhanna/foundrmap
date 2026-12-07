import Papa from 'papaparse';
import {
  DomainValidationRowSchema,
  escapeCsvFormula,
  FounderCsvRowSchema,
  sanitiseText,
  sanitiseUrl,
  splitSemicolonField,
  StartupCsvRowSchema,
} from '@/src/schemas/csvSchemas';
import type {
  ContactType,
  DomainCheckStatus,
  FounderRecord,
  StartupRecord,
  VerificationStatus,
} from '@/src/types';

export interface CsvImportError {
  row: number;
  id?: string;
  message: string;
}

export interface CsvPreviewResult<T> {
  totalRows: number;
  validRecords: T[];
  duplicateInFile: string[];
  duplicateInDb: string[];
  referentialErrors: CsvImportError[];
  validationErrors: CsvImportError[];
}

function normaliseContactType(raw: string, hasEmail: boolean): ContactType {
  const v = sanitiseText(raw).toLowerCase();
  if (v === 'founder_public' || v === 'founder' || v === 'direct') return 'founder_public';
  if (v === 'recruiting' || v === 'careers') return 'recruiting';
  if (v === 'general_company' || v === 'general' || v === 'company') return 'general_company';
  if (hasEmail) return 'general_company';
  return 'unavailable';
}

function normaliseVerificationStatus(
  raw: string,
  contactType: ContactType,
  hasEmail: boolean
): VerificationStatus {
  const v = sanitiseText(raw).toLowerCase();
  if (v === 'publicly_documented_founder_contact') return 'publicly_documented_founder_contact';
  if (v === 'publicly_listed_company_contact') return 'publicly_listed_company_contact';
  if (v === 'contact_unavailable') return 'contact_unavailable';
  if (hasEmail) {
    return contactType === 'founder_public'
      ? 'publicly_documented_founder_contact'
      : 'publicly_listed_company_contact';
  }
  return 'contact_unavailable';
}

function normaliseDomainCheckStatus(raw: string): DomainCheckStatus {
  const v = sanitiseText(raw).toLowerCase();
  if (v === 'mx_configured_mailbox_unverified') return 'mx_configured_mailbox_unverified';
  if (v === 'no_mx_record') return 'no_mx_record';
  return 'not_checked';
}

const REQUIRED_STARTUP_HEADERS = [
  'startup_id',
  'company_name',
  'industry',
  'location',
  'company_description',
];

const REQUIRED_FOUNDER_HEADERS = [
  'founder_id',
  'startup_id',
  'founder_name',
  'founder_role',
];

const REQUIRED_DOMAIN_HEADERS = ['founder_id', 'domain_check_status'];

function validateCsvHeaders(
  fields: string[] | undefined,
  required: string[],
  datasetLabel: string
): CsvImportError[] {
  if (!fields || fields.length === 0) {
    return [{ row: 1, message: `No CSV header row found for ${datasetLabel}.` }];
  }
  const missing = required.filter((col) => !fields.includes(col));
  if (missing.length > 0) {
    return [
      {
        row: 1,
        message: `Missing required ${datasetLabel} column(s): ${missing.join(', ')}.`,
      },
    ];
  }
  return [];
}

export function parseStartupsCsv(
  csvText: string,
  existingStartupIds: Set<string> = new Set()
): CsvPreviewResult<StartupRecord> {
  const parsed = Papa.parse<Record<string, unknown>>(csvText, {
    header: true,
    skipEmptyLines: true,
  });

  const headerErrors = validateCsvHeaders(
    parsed.meta.fields,
    REQUIRED_STARTUP_HEADERS,
    'Startups CSV'
  );
  if (headerErrors.length > 0) {
    return {
      totalRows: 0,
      validRecords: [],
      duplicateInFile: [],
      duplicateInDb: [],
      referentialErrors: [],
      validationErrors: headerErrors,
    };
  }

  const validRecords: StartupRecord[] = [];
  const duplicateInFile: string[] = [];
  const duplicateInDb: string[] = [];
  const validationErrors: CsvImportError[] = [];
  const seenInFile = new Set<string>();

  if (parsed.data.length === 0) {
    validationErrors.push({
      row: 2,
      message: 'Startups CSV contains headers but zero data rows.',
    });
  }

  parsed.data.forEach((rawRow, idx) => {
    const rowNumber = idx + 2; // 1-indexed + header
    const result = StartupCsvRowSchema.safeParse(rawRow);
    if (!result.success) {
      validationErrors.push({
        row: rowNumber,
        id: sanitiseText(rawRow?.startup_id),
        message: result.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '),
      });
      return;
    }

    const row = result.data;
    const id = sanitiseText(row.startup_id);

    if (seenInFile.has(id)) {
      duplicateInFile.push(id);
      return;
    }
    seenInFile.add(id);

    if (existingStartupIds.has(id)) {
      duplicateInDb.push(id);
      return;
    }

    const sourceUrls = splitSemicolonField(row.source_urls)
      .map(sanitiseUrl)
      .filter(Boolean);

    validRecords.push({
      startup_id: id,
      company_name: sanitiseText(row.company_name),
      website: sanitiseUrl(row.website),
      industry: sanitiseText(row.industry),
      subindustry: sanitiseText(row.subindustry),
      locations: splitSemicolonField(row.location),
      company_description: sanitiseText(row.company_description),
      company_stage: sanitiseText(row.company_stage),
      technologies: splitSemicolonField(row.technologies),
      careers_url: sanitiseUrl(row.careers_url),
      why_i_selected: sanitiseText(row.why_i_selected),
      source_urls: sourceUrls,
      last_checked: sanitiseText(row.last_checked),
    });
  });

  return {
    totalRows: parsed.data.length,
    validRecords,
    duplicateInFile,
    duplicateInDb,
    referentialErrors: [],
    validationErrors,
  };
}

export function parseFoundersCsv(
  csvText: string,
  validStartupIds: Set<string>,
  existingFounderIds: Set<string> = new Set()
): CsvPreviewResult<FounderRecord> {
  const parsed = Papa.parse<Record<string, unknown>>(csvText, {
    header: true,
    skipEmptyLines: true,
  });

  const headerErrors = validateCsvHeaders(
    parsed.meta.fields,
    REQUIRED_FOUNDER_HEADERS,
    'Founders CSV'
  );
  if (headerErrors.length > 0) {
    return {
      totalRows: 0,
      validRecords: [],
      duplicateInFile: [],
      duplicateInDb: [],
      referentialErrors: [],
      validationErrors: headerErrors,
    };
  }

  const validRecords: FounderRecord[] = [];
  const duplicateInFile: string[] = [];
  const duplicateInDb: string[] = [];
  const referentialErrors: CsvImportError[] = [];
  const validationErrors: CsvImportError[] = [];
  const seenInFile = new Set<string>();

  if (parsed.data.length === 0) {
    validationErrors.push({
      row: 2,
      message: 'Founders CSV contains headers but zero data rows.',
    });
  }

  parsed.data.forEach((rawRow, idx) => {
    const rowNumber = idx + 2;
    const result = FounderCsvRowSchema.safeParse(rawRow);
    if (!result.success) {
      validationErrors.push({
        row: rowNumber,
        id: sanitiseText(rawRow?.founder_id),
        message: result.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '),
      });
      return;
    }

    const row = result.data;
    const id = sanitiseText(row.founder_id);
    const startupId = sanitiseText(row.startup_id);

    if (seenInFile.has(id)) {
      duplicateInFile.push(id);
      return;
    }
    seenInFile.add(id);

    if (existingFounderIds.has(id)) {
      duplicateInDb.push(id);
      return;
    }

    if (!validStartupIds.has(startupId)) {
      referentialErrors.push({
        row: rowNumber,
        id,
        message: `Referenced startup_id "${startupId}" does not exist in startups dataset.`,
      });
      return;
    }

    const contactEmail = sanitiseText(row.contact_email);
    const contactType = normaliseContactType(row.contact_type, Boolean(contactEmail));
    const verificationStatus = normaliseVerificationStatus(
      row.verification_status,
      contactType,
      Boolean(contactEmail)
    );

    validRecords.push({
      founder_id: id,
      startup_id: startupId,
      founder_name: sanitiseText(row.founder_name),
      founder_role: sanitiseText(row.founder_role),
      professional_bio: sanitiseText(row.professional_bio),
      education: splitSemicolonField(row.education),
      previous_companies: splitSemicolonField(row.previous_companies),
      expertise: splitSemicolonField(row.expertise),
      professional_interests: splitSemicolonField(row.professional_interests),
      public_profile_url: sanitiseUrl(row.public_profile_url),
      contact_email: contactEmail,
      contact_type: contactType,
      contact_source_url: sanitiseUrl(row.contact_source_url),
      verification_status: verificationStatus,
      domain_check_status: normaliseDomainCheckStatus(row.domain_check_status),
      verification_date: sanitiseText(row.verification_date),
      source_urls: splitSemicolonField(row.source_urls).map(sanitiseUrl).filter(Boolean),
      relationship_status: 'unknown',
    });
  });

  return {
    totalRows: parsed.data.length,
    validRecords,
    duplicateInFile,
    duplicateInDb,
    referentialErrors,
    validationErrors,
  };
}

export interface DomainValidationImportResult {
  totalRows: number;
  updates: Array<{
    founder_id: string;
    domain_check_status: DomainCheckStatus;
    domain_check_date: string;
    domain_check_notes: string;
  }>;
  errors: CsvImportError[];
}

export function parseDomainValidationCsv(
  csvText: string,
  existingFounderIds: Set<string>
): DomainValidationImportResult {
  const parsed = Papa.parse<Record<string, unknown>>(csvText, {
    header: true,
    skipEmptyLines: true,
  });

  const headerErrors = validateCsvHeaders(
    parsed.meta.fields,
    REQUIRED_DOMAIN_HEADERS,
    'Domain Validation CSV'
  );
  if (headerErrors.length > 0) {
    return {
      totalRows: 0,
      updates: [],
      errors: headerErrors,
    };
  }

  const updates: DomainValidationImportResult['updates'] = [];
  const errors: CsvImportError[] = [];

  if (parsed.data.length === 0) {
    errors.push({
      row: 2,
      message: 'Domain validation CSV contains headers but zero data rows.',
    });
  }

  parsed.data.forEach((rawRow, idx) => {
    const rowNumber = idx + 2;
    const result = DomainValidationRowSchema.safeParse(rawRow);
    if (!result.success) {
      errors.push({
        row: rowNumber,
        id: sanitiseText(rawRow?.founder_id),
        message: result.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '),
      });
      return;
    }

    const row = result.data;
    if (!existingFounderIds.has(row.founder_id)) {
      errors.push({
        row: rowNumber,
        id: row.founder_id,
        message: `Founder ID "${row.founder_id}" not found in local database.`,
      });
      return;
    }

    updates.push({
      founder_id: row.founder_id,
      domain_check_status: row.domain_check_status,
      domain_check_date: sanitiseText(row.domain_check_date) || new Date().toISOString().slice(0, 10),
      domain_check_notes: sanitiseText(row.domain_check_notes),
    });
  });

  return {
    totalRows: parsed.data.length,
    updates,
    errors,
  };
}

export function exportStartupsToCsv(startups: StartupRecord[]): string {
  const rows = startups.map((s) => ({
    startup_id: escapeCsvFormula(s.startup_id),
    company_name: escapeCsvFormula(s.company_name),
    website: escapeCsvFormula(s.website),
    industry: escapeCsvFormula(s.industry),
    subindustry: escapeCsvFormula(s.subindustry),
    location: escapeCsvFormula(s.locations.join('; ')),
    company_description: escapeCsvFormula(s.company_description),
    company_stage: escapeCsvFormula(s.company_stage),
    technologies: escapeCsvFormula(s.technologies.join('; ')),
    careers_url: escapeCsvFormula(s.careers_url),
    why_i_selected: escapeCsvFormula(s.why_i_selected),
    source_urls: escapeCsvFormula(s.source_urls.join(';')),
    last_checked: escapeCsvFormula(s.last_checked),
  }));
  return Papa.unparse(rows);
}

export function exportFoundersToCsv(founders: FounderRecord[]): string {
  const rows = founders.map((f) => ({
    founder_id: escapeCsvFormula(f.founder_id),
    startup_id: escapeCsvFormula(f.startup_id),
    founder_name: escapeCsvFormula(f.founder_name),
    founder_role: escapeCsvFormula(f.founder_role),
    professional_bio: escapeCsvFormula(f.professional_bio),
    education: escapeCsvFormula(f.education.join('; ')),
    previous_companies: escapeCsvFormula(f.previous_companies.join('; ')),
    expertise: escapeCsvFormula(f.expertise.join('; ')),
    professional_interests: escapeCsvFormula(f.professional_interests.join('; ')),
    public_profile_url: escapeCsvFormula(f.public_profile_url),
    contact_email: escapeCsvFormula(f.contact_email),
    contact_type: escapeCsvFormula(f.contact_type === 'unavailable' ? '' : f.contact_type),
    contact_source_url: escapeCsvFormula(f.contact_source_url),
    verification_status: escapeCsvFormula(f.verification_status),
    domain_check_status: escapeCsvFormula(f.domain_check_status),
    verification_date: escapeCsvFormula(f.verification_date),
    source_urls: escapeCsvFormula(f.source_urls.join(';')),
  }));
  return Papa.unparse(rows);
}
