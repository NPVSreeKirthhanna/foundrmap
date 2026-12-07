import Dexie, { type Table } from 'dexie';
import startupsCsvRaw from '@/data/startups.csv?raw';
import foundersCsvRaw from '@/data/founders.csv?raw';
import { parseFoundersCsv, parseStartupsCsv } from '@/src/services/database/csvImporter';
import { sanitiseText, sanitiseUrl } from '@/src/schemas/csvSchemas';
import type {
  AppSettings,
  EmailDraft,
  EmbeddingCacheEntry,
  FounderRecord,
  OutreachRecord,
  RecommendationWeights,
  StartupRecord,
  UserProfile,
} from '@/src/types';

export interface SavedFounderEntry {
  founder_id: string;
  startup_id: string;
  saved_at: string;
}

export const DEFAULT_WEIGHTS: RecommendationWeights = {
  skills_and_projects: 0.35,
  industry_and_interests: 0.25,
  career_goal: 0.20,
  background_connections: 0.10,
  location_preference: 0.10,
};

export const DEFAULT_SETTINGS: AppSettings = {
  id: 'app',
  initial_seed_done: false,
  weights: DEFAULT_WEIGHTS,
  preferred_matching_mode: 'auto',
  default_self_test_email: '',
  updated_at: new Date().toISOString(),
};

export function createEmptyUserProfile(): UserProfile {
  return {
    id: 'primary',
    name: '',
    headline: '',
    summary: '',
    education: '',
    institution: '',
    degree: '',
    technical_skills: [],
    programming_languages: [],
    technologies: [],
    previous_companies: [],
    experiences: [],
    projects: [],
    research_interests: [],
    certifications: [],
    achievements: [],
    portfolio_links: [],
    preferred_industries: [],
    preferred_cities: [],
    preferred_roles: [],
    opportunity_goals: ['internship'],
    field_provenance: {},
    updated_at: new Date().toISOString(),
  };
}

class FoundrMapDatabase extends Dexie {
  startups!: Table<StartupRecord, string>;
  founders!: Table<FounderRecord, string>;
  userProfiles!: Table<UserProfile, string>;
  savedFounders!: Table<SavedFounderEntry, string>;
  emailDrafts!: Table<EmailDraft, string>;
  outreachRecords!: Table<OutreachRecord, string>;
  embeddingCache!: Table<EmbeddingCacheEntry, string>;
  settings!: Table<AppSettings, string>;

  constructor() {
    super('FoundrMapDB');
    this.version(1).stores({
      startups: 'startup_id, company_name, industry',
      founders: 'founder_id, startup_id, founder_name, verification_status',
      userProfiles: 'id',
      savedFounders: 'founder_id, startup_id, saved_at',
      emailDrafts: 'id, founder_id, startup_id, status, updated_at',
      outreachRecords: 'id, founder_id, startup_id, status, last_activity_at',
      embeddingCache: 'key, text_hash, model_id',
      settings: 'id',
    });
  }
}

export const db = new FoundrMapDatabase();

let initPromise: Promise<void> | null = null;

/**
 * Idempotent initialisation of the curated Indian startup and founder database.
 * Only seeds on first launch (or if tables are completely empty before seed flag is set).
 * Preserves user edits on all subsequent page refreshes.
 */
export async function ensureDatabaseInitialised(): Promise<void> {
  if (initPromise) return initPromise;
  initPromise = (async () => {
    const existingSettings = await db.settings.get('app');
    const startupCount = await db.startups.count();
    const founderCount = await db.founders.count();

    if (existingSettings?.initial_seed_done && startupCount > 0 && founderCount > 0) {
      return;
    }

    await db.transaction(
      'rw',
      [db.startups, db.founders, db.settings, db.userProfiles],
      async () => {
        const currentStartups = await db.startups.toArray();
        const currentStartupIds = new Set(currentStartups.map((s) => s.startup_id));

        const startupResult = parseStartupsCsv(startupsCsvRaw, currentStartupIds);
        if (startupResult.validRecords.length > 0) {
          await db.startups.bulkPut(startupResult.validRecords);
          startupResult.validRecords.forEach((s) => currentStartupIds.add(s.startup_id));
        }

        const currentFounders = await db.founders.toArray();
        const currentFounderIds = new Set(currentFounders.map((f) => f.founder_id));
        const founderResult = parseFoundersCsv(
          foundersCsvRaw,
          currentStartupIds,
          currentFounderIds
        );
        if (founderResult.validRecords.length > 0) {
          await db.founders.bulkPut(founderResult.validRecords);
        }

        const existingProfile = await db.userProfiles.get('primary');
        if (!existingProfile) {
          await db.userProfiles.put(createEmptyUserProfile());
        }

        await db.settings.put({
          ...(existingSettings ?? DEFAULT_SETTINGS),
          id: 'app',
          initial_seed_done: true,
          updated_at: new Date().toISOString(),
        });
      }
    );
  })();

  try {
    await initPromise;
  } catch (err) {
    initPromise = null;
    throw err;
  }
}

export async function resetDatabaseToSeed(): Promise<void> {
  await db.transaction(
    'rw',
    [
      db.startups,
      db.founders,
      db.userProfiles,
      db.savedFounders,
      db.emailDrafts,
      db.outreachRecords,
      db.embeddingCache,
      db.settings,
    ],
    async () => {
      await db.startups.clear();
      await db.founders.clear();
      await db.userProfiles.clear();
      await db.savedFounders.clear();
      await db.emailDrafts.clear();
      await db.outreachRecords.clear();
      await db.embeddingCache.clear();
      await db.settings.clear();
    }
  );
  initPromise = null;
  await ensureDatabaseInitialised();
}

export async function exportWorkspaceBackupJson(): Promise<string> {
  const [startups, founders, userProfiles, savedFounders, emailDrafts, outreachRecords, settings] =
    await Promise.all([
      db.startups.toArray(),
      db.founders.toArray(),
      db.userProfiles.toArray(),
      db.savedFounders.toArray(),
      db.emailDrafts.toArray(),
      db.outreachRecords.toArray(),
      db.settings.toArray(),
    ]);

  return JSON.stringify(
    {
      schema_version: 1,
      exported_at: new Date().toISOString(),
      startups,
      founders,
      userProfiles,
      savedFounders,
      emailDrafts,
      outreachRecords,
      settings,
    },
    null,
    2
  );
}

export function validateAndSanitiseBackupPayload(jsonText: string): {
  startups: StartupRecord[];
  founders: FounderRecord[];
  userProfiles: UserProfile[];
  savedFounders: SavedFounderEntry[];
  emailDrafts: EmailDraft[];
  outreachRecords: OutreachRecord[];
  settings: AppSettings[];
} {
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    throw new Error('Invalid JSON file: could not parse backup payload.');
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Invalid backup JSON format: expected an object.');
  }

  const obj = parsed as Record<string, unknown>;
  if (!Array.isArray(obj.startups) || !Array.isArray(obj.founders)) {
    throw new Error('Invalid backup JSON format: missing startups or founders arrays.');
  }

  const startups: StartupRecord[] = obj.startups.map((item, i) => {
    const s = item as Partial<StartupRecord>;
    if (!s?.startup_id || !s?.company_name || !s?.industry) {
      throw new Error(`Invalid startup entry at index ${i}: missing startup_id, company_name, or industry.`);
    }
    return {
      startup_id: sanitiseText(s.startup_id),
      company_name: sanitiseText(s.company_name),
      website: sanitiseUrl(s.website),
      industry: sanitiseText(s.industry),
      subindustry: sanitiseText(s.subindustry),
      locations: Array.isArray(s.locations) ? s.locations.map(sanitiseText).filter(Boolean) : [],
      company_description: sanitiseText(s.company_description),
      company_stage: sanitiseText(s.company_stage),
      technologies: Array.isArray(s.technologies) ? s.technologies.map(sanitiseText).filter(Boolean) : [],
      careers_url: sanitiseUrl(s.careers_url),
      why_i_selected: sanitiseText(s.why_i_selected),
      source_urls: Array.isArray(s.source_urls) ? s.source_urls.map(sanitiseUrl).filter(Boolean) : [],
      last_checked: sanitiseText(s.last_checked),
      user_edited: Boolean(s.user_edited),
    };
  });

  const startupIds = new Set(startups.map((s) => s.startup_id));
  const founders: FounderRecord[] = obj.founders.map((item, i) => {
    const f = item as Partial<FounderRecord>;
    if (!f?.founder_id || !f?.startup_id || !f?.founder_name || !f?.founder_role) {
      throw new Error(`Invalid founder entry at index ${i}: missing required fields.`);
    }
    if (!startupIds.has(sanitiseText(f.startup_id))) {
      throw new Error(`Backup integrity error: founder "${f.founder_id}" references missing startup "${f.startup_id}".`);
    }
    return {
      founder_id: sanitiseText(f.founder_id),
      startup_id: sanitiseText(f.startup_id),
      founder_name: sanitiseText(f.founder_name),
      founder_role: sanitiseText(f.founder_role),
      professional_bio: sanitiseText(f.professional_bio),
      education: Array.isArray(f.education) ? f.education.map(sanitiseText).filter(Boolean) : [],
      previous_companies: Array.isArray(f.previous_companies)
        ? f.previous_companies.map(sanitiseText).filter(Boolean)
        : [],
      expertise: Array.isArray(f.expertise) ? f.expertise.map(sanitiseText).filter(Boolean) : [],
      professional_interests: Array.isArray(f.professional_interests)
        ? f.professional_interests.map(sanitiseText).filter(Boolean)
        : [],
      public_profile_url: sanitiseUrl(f.public_profile_url),
      contact_email: sanitiseText(f.contact_email),
      contact_type: f.contact_type || 'unavailable',
      contact_source_url: sanitiseUrl(f.contact_source_url),
      verification_status: f.verification_status || 'contact_unavailable',
      domain_check_status: f.domain_check_status || 'not_checked',
      domain_check_date: f.domain_check_date ? sanitiseText(f.domain_check_date) : undefined,
      domain_check_notes: f.domain_check_notes ? sanitiseText(f.domain_check_notes) : undefined,
      verification_date: sanitiseText(f.verification_date),
      source_urls: Array.isArray(f.source_urls) ? f.source_urls.map(sanitiseUrl).filter(Boolean) : [],
      relationship_status: f.relationship_status || 'unknown',
      user_edited: Boolean(f.user_edited),
    };
  });

  const userProfiles: UserProfile[] =
    Array.isArray(obj.userProfiles) && obj.userProfiles.length > 0
      ? obj.userProfiles.map((p) => ({
          ...createEmptyUserProfile(),
          ...(p as Partial<UserProfile>),
          id: 'primary',
          portfolio_links: Array.isArray((p as Partial<UserProfile>)?.portfolio_links)
            ? ((p as Partial<UserProfile>).portfolio_links || []).map(sanitiseUrl).filter(Boolean)
            : [],
        }))
      : [createEmptyUserProfile()];

  const savedFounders: SavedFounderEntry[] = Array.isArray(obj.savedFounders)
    ? obj.savedFounders.filter(
        (s): s is SavedFounderEntry =>
          Boolean(s && typeof s === 'object' && 'founder_id' in s && 'startup_id' in s)
      )
    : [];

  const emailDrafts: EmailDraft[] = Array.isArray(obj.emailDrafts)
    ? obj.emailDrafts.filter(
        (d): d is EmailDraft =>
          Boolean(d && typeof d === 'object' && 'id' in d && 'founder_id' in d)
      )
    : [];

  const outreachRecords: OutreachRecord[] = Array.isArray(obj.outreachRecords)
    ? obj.outreachRecords.filter(
        (r): r is OutreachRecord =>
          Boolean(r && typeof r === 'object' && 'id' in r && 'founder_id' in r)
      )
    : [];

  const settings: AppSettings[] =
    Array.isArray(obj.settings) && obj.settings.length > 0
      ? obj.settings.map((s) => ({
          ...DEFAULT_SETTINGS,
          ...(s as Partial<AppSettings>),
          id: 'app',
          initial_seed_done: true,
        }))
      : [{ ...DEFAULT_SETTINGS, initial_seed_done: true }];

  return {
    startups,
    founders,
    userProfiles,
    savedFounders,
    emailDrafts,
    outreachRecords,
    settings,
  };
}

export async function restoreWorkspaceBackupJson(jsonText: string): Promise<{
  startupsRestored: number;
  foundersRestored: number;
}> {
  const validated = validateAndSanitiseBackupPayload(jsonText);

  await db.transaction(
    'rw',
    [db.startups, db.founders, db.userProfiles, db.savedFounders, db.emailDrafts, db.outreachRecords, db.embeddingCache, db.settings],
    async () => {
      await db.startups.clear();
      await db.founders.clear();
      await db.userProfiles.clear();
      await db.savedFounders.clear();
      await db.emailDrafts.clear();
      await db.outreachRecords.clear();
      await db.embeddingCache.clear();

      if (validated.startups.length) await db.startups.bulkPut(validated.startups);
      if (validated.founders.length) await db.founders.bulkPut(validated.founders);
      await db.userProfiles.bulkPut(validated.userProfiles);
      if (validated.savedFounders.length) await db.savedFounders.bulkPut(validated.savedFounders);
      if (validated.emailDrafts.length) await db.emailDrafts.bulkPut(validated.emailDrafts);
      if (validated.outreachRecords.length) await db.outreachRecords.bulkPut(validated.outreachRecords);
      await db.settings.bulkPut(validated.settings);
    }
  );

  return {
    startupsRestored: validated.startups.length,
    foundersRestored: validated.founders.length,
  };
}
