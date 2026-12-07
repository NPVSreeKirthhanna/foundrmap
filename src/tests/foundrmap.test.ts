import { describe, expect, it } from 'vitest';
import fs from 'fs';
import path from 'path';
import {
  exportFoundersToCsv,
  exportStartupsToCsv,
  parseDomainValidationCsv,
  parseFoundersCsv,
  parseStartupsCsv,
} from '@/src/services/database/csvImporter';
import {
  escapeCsvFormula,
  sanitiseUrl,
  splitSemicolonField,
  unescapeCsvFormula,
} from '@/src/schemas/csvSchemas';
import { createEmptyUserProfile, validateAndSanitiseBackupPayload } from '@/src/database/db';
import { parseResumeText } from '@/src/services/resumeParser/resumeParser';
import { computeTfIdfSimilarity } from '@/src/services/embeddingEngine/embeddingEngine';
import {
  buildUserProfileText,
  generateFounderRecommendations,
  normaliseWeights,
} from '@/src/services/recommendationEngine/recommendationEngine';
import {
  evaluateEmailQuality,
  generateEvidenceGroundedEmail,
} from '@/src/services/emailComposer/emailComposer';
import { buildSafeSelfTestMailtoUri } from '@/src/services/contactValidation/contactValidation';
import type { OutreachRecord, RecommendationWeights, UserProfile } from '@/src/types';

const startupsCsv = fs.readFileSync(path.resolve(process.cwd(), 'data/startups.csv'), 'utf-8');
const foundersCsv = fs.readFileSync(path.resolve(process.cwd(), 'data/founders.csv'), 'utf-8');

const DEFAULT_WEIGHTS: RecommendationWeights = {
  skills_and_projects: 0.35,
  industry_and_interests: 0.25,
  career_goal: 0.2,
  background_connections: 0.1,
  location_preference: 0.1,
};

describe('FoundrMap CSV Dataset, Validation & Security', () => {
  it('loads all 18 startups and 32 founders with valid referential integrity', () => {
    const startupRes = parseStartupsCsv(startupsCsv);
    expect(startupRes.validationErrors).toHaveLength(0);
    expect(startupRes.validRecords).toHaveLength(18);

    const startupIds = new Set(startupRes.validRecords.map((s) => s.startup_id));
    const founderRes = parseFoundersCsv(foundersCsv, startupIds);
    expect(founderRes.validationErrors).toHaveLength(0);
    expect(founderRes.referentialErrors).toHaveLength(0);
    expect(founderRes.validRecords).toHaveLength(32);

    // Check missing values are preserved honestly without fabrication
    const hari = founderRes.validRecords.find((f) => f.founder_id === 'F001');
    expect(hari?.education).toEqual([]);
    expect(hari?.contact_email).toBe('');
    expect(hari?.verification_status).toBe('contact_unavailable');

    const prashant = founderRes.validRecords.find((f) => f.founder_id === 'F009');
    expect(prashant?.contact_email).toBe('careers@qure.ai');
    expect(prashant?.contact_type).toBe('recruiting');
  });

  it('prevents duplicate records during repeated imports and flags invalid startup_id references', () => {
    const startupRes = parseStartupsCsv(startupsCsv);
    const existingIds = new Set(startupRes.validRecords.map((s) => s.startup_id));
    const reimportStartups = parseStartupsCsv(startupsCsv, existingIds);
    expect(reimportStartups.validRecords).toHaveLength(0);
    expect(reimportStartups.duplicateInDb).toHaveLength(18);

    const badFounderCsv = [
      'founder_id,startup_id,founder_name,founder_role',
      'F999,S999,Test Founder,CEO',
    ].join('\n');
    const badRes = parseFoundersCsv(badFounderCsv, existingIds, new Set());
    expect(badRes.validRecords).toHaveLength(0);
    expect(badRes.referentialErrors).toHaveLength(1);
  });

  it('rejects CSV uploads with missing headers or zero data rows and validates domain CSV updates', () => {
    const wrongHeaderStartups = parseStartupsCsv('foo,bar\n1,2');
    expect(wrongHeaderStartups.validRecords).toHaveLength(0);
    expect(wrongHeaderStartups.validationErrors[0].message).toContain('Missing required Startups CSV column(s)');

    const headerOnlyFounders = parseFoundersCsv('founder_id,startup_id,founder_name,founder_role\n', new Set());
    expect(headerOnlyFounders.validationErrors[0].message).toContain('zero data rows');

    const domainCsv = [
      'founder_id,domain_check_status,domain_check_date,domain_check_notes',
      'F009,mx_configured_mailbox_unverified,2026-04-01,Verified MX record',
      'F999,no_mx_record,2026-04-01,Missing founder',
    ].join('\n');
    const domainRes = parseDomainValidationCsv(domainCsv, new Set(['F009']));
    expect(domainRes.updates).toHaveLength(1);
    expect(domainRes.updates[0].domain_check_status).toBe('mx_configured_mailbox_unverified');
    expect(domainRes.errors).toHaveLength(1);
  });

  it('exports CSVs cleanly, escapes formulas, and round-trips semicolon fields safely', () => {
    const dangerous = '=cmd|"/C calc"!A0';
    const escaped = escapeCsvFormula(dangerous);
    expect(escaped.startsWith("'=")).toBe(true);
    expect(unescapeCsvFormula(escaped)).toBe(dangerous);
    expect(splitSemicolonField("'=Alpha; Beta")).toEqual(['=Alpha', 'Beta']);

    expect(sanitiseUrl('javascript:alert(1)')).toBe('');
    expect(sanitiseUrl('https://qure.ai/careers')).toBe('https://qure.ai/careers');

    const sRes = parseStartupsCsv(startupsCsv);
    const fRes = parseFoundersCsv(
      foundersCsv,
      new Set(sRes.validRecords.map((s) => s.startup_id))
    );
    const exportedStartups = exportStartupsToCsv(sRes.validRecords);
    const exportedFounders = exportFoundersToCsv(fRes.validRecords);
    expect(parseStartupsCsv(exportedStartups).validRecords).toHaveLength(18);
    expect(
      parseFoundersCsv(exportedFounders, new Set(sRes.validRecords.map((s) => s.startup_id)))
        .validRecords
    ).toHaveLength(32);
  });

  it('validates backup JSON structure, referential integrity, and strips unsafe URLs', () => {
    expect(() => validateAndSanitiseBackupPayload('not json')).toThrow(/Invalid JSON/);
    expect(() => validateAndSanitiseBackupPayload('{}')).toThrow(/missing startups or founders/);
    expect(() =>
      validateAndSanitiseBackupPayload(
        JSON.stringify({
          startups: [{ startup_id: 'S1', company_name: 'Co', industry: 'AI' }],
          founders: [{ founder_id: 'F1', startup_id: 'S999', founder_name: 'A', founder_role: 'CEO' }],
        })
      )
    ).toThrow(/references missing startup/);

    const clean = validateAndSanitiseBackupPayload(
      JSON.stringify({
        startups: [
          {
            startup_id: 'S1',
            company_name: 'Co',
            industry: 'AI',
            website: 'javascript:alert(1)',
            careers_url: 'https://example.com/careers',
          },
        ],
        founders: [
          {
            founder_id: 'F1',
            startup_id: 'S1',
            founder_name: 'Founder One',
            founder_role: 'CEO',
            public_profile_url: 'data:text/html,<script>',
          },
        ],
      })
    );
    expect(clean.startups[0].website).toBe('');
    expect(clean.startups[0].careers_url).toBe('https://example.com/careers');
    expect(clean.founders[0].public_profile_url).toBe('');
  });
});

describe('Resume Extraction, Recommendation Engine & Email Studio', () => {
  it('extracts structured resume sections locally and skips header labels like Resume or CV', () => {
    const sampleResume = `
      Curriculum Vitae
      Ananya Rao
      Education
      IIT Madras, B.Tech Computer Science
      Skills
      Python, TypeScript, Computer Vision, PyTorch, Medical Imaging
      Experience
      ML Intern at Niramai Health Analytix
      - Evaluated thermal imaging models on clinical datasets.
      Projects
      Radiology Lung Segmentation
      - Built a UNet model in PyTorch for medical imaging segmentation.
    `;
    const parsed = parseResumeText(sampleResume, 'ananya_resume.txt', 'txt');
    expect(parsed.extractedProfile.name).toBe('Ananya Rao');
    expect(parsed.extractedProfile.institution).toBe('IIT Madras');
    expect(parsed.extractedProfile.programming_languages).toContain('Python');
    expect(parsed.extractedProfile.technologies).toContain('Computer Vision');
    expect(parsed.extractedProfile.previous_companies).toContain('Niramai Health Analytix');
    expect(parsed.extractedProfile.projects?.length).toBeGreaterThanOrEqual(1);
    expect(parsed.fieldProvenance.institution).toBe('extracted');
  });

  it('scores empty profiles honestly without fabricating skills and gives 0 background bonus for missing founder education', async () => {
    const sRes = parseStartupsCsv(startupsCsv);
    const fRes = parseFoundersCsv(
      foundersCsv,
      new Set(sRes.validRecords.map((s) => s.startup_id))
    );
    const emptyProfile = createEmptyUserProfile();
    expect(buildUserProfileText(emptyProfile)).toBe('Career goals: internship');

    const profileWithoutBg: UserProfile = {
      ...emptyProfile,
      technical_skills: [],
      opportunity_goals: [],
    };
    expect(buildUserProfileText(profileWithoutBg)).toBe('');

    const emptyRecs = await generateFounderRecommendations(
      profileWithoutBg,
      fRes.validRecords,
      sRes.validRecords,
      DEFAULT_WEIGHTS,
      'tfidf_only'
    );
    expect(emptyRecs.every((r) => r.component_scores.skills_and_projects === 0)).toBe(true);
    // Founder F001 has empty education and no connection: must be 0, never inflated
    const f001 = emptyRecs.find((r) => r.founder_id === 'F001')!;
    expect(f001.component_scores.background_connections).toBe(0);

    // Weight normalisation handles zero-sum gracefully and normalises custom weights
    const zeroNorm = normaliseWeights({
      skills_and_projects: 0,
      industry_and_interests: 0,
      career_goal: 0,
      background_connections: 0,
      location_preference: 0,
    });
    expect(zeroNorm.skills_and_projects).toBeCloseTo(0.35);
    const customNorm = normaliseWeights({
      skills_and_projects: 2,
      industry_and_interests: 2,
      career_goal: 0,
      background_connections: 0,
      location_preference: 0,
    });
    expect(customNorm.skills_and_projects).toBeCloseTo(0.5);
  });

  it('re-ranks recommendations sensitively when user profile, TF-IDF terms, and weights change', async () => {
    const sRes = parseStartupsCsv(startupsCsv);
    const fRes = parseFoundersCsv(
      foundersCsv,
      new Set(sRes.validRecords.map((s) => s.startup_id))
    );

    const tfidfScores = computeTfIdfSimilarity('medical imaging radiology deep learning', [
      { id: 'med', text: 'Radiology medical imaging deep learning diagnostics' },
      { id: 'fin', text: 'Payments UPI banking fintech APIs' },
    ]);
    expect((tfidfScores.get('med') || 0)).toBeGreaterThan(tfidfScores.get('fin') || 0);

    const medicalAiProfile: UserProfile = {
      ...createEmptyUserProfile(),
      name: 'Riya Verma',
      headline: 'Medical Imaging ML Researcher',
      summary: 'Deep learning engineer focused on radiology and computer vision.',
      education: 'IIT Madras',
      institution: 'IIT Madras',
      degree: 'B.Tech',
      technical_skills: ['Deep learning', 'Computer vision', 'Medical imaging'],
      programming_languages: ['Python'],
      technologies: ['Image segmentation', 'Radiology'],
      projects: [
        {
          id: 'p1',
          title: 'Chest X-Ray Segmentation',
          type: 'academic',
          description: 'Deep learning segmentation for medical imaging.',
          technologies: ['Deep learning', 'Medical imaging'],
        },
      ],
      research_interests: ['Medical imaging AI'],
      preferred_industries: ['HealthTech'],
      preferred_cities: ['Bengaluru', 'Mumbai'],
      preferred_roles: ['ML Engineer'],
      opportunity_goals: ['internship'],
    };

    const fintechProfile: UserProfile = {
      ...medicalAiProfile,
      summary: 'Backend engineer working on payments infrastructure and API platforms.',
      institution: 'IIT Roorkee',
      technical_skills: ['Payments', 'APIs', 'Financial technology'],
      technologies: ['Developer tooling', 'Software engineering'],
      projects: [
        {
          id: 'p2',
          title: 'UPI Payment Gateway Simulator',
          type: 'personal',
          description: 'Built resilient payment APIs.',
          technologies: ['APIs', 'Payments'],
        },
      ],
      research_interests: ['Payment infrastructure'],
      preferred_industries: ['FinTech'],
      preferred_cities: ['India'],
    };

    const medRecs = await generateFounderRecommendations(
      medicalAiProfile,
      fRes.validRecords,
      sRes.validRecords,
      DEFAULT_WEIGHTS,
      'tfidf_only'
    );
    const finRecs = await generateFounderRecommendations(
      fintechProfile,
      fRes.validRecords,
      sRes.validRecords,
      DEFAULT_WEIGHTS,
      'tfidf_only'
    );

    expect(medRecs[0].founder_id).not.toBe(finRecs[0].founder_id);
    const qureRankMed = medRecs.findIndex((r) => r.startup_id === 'S006');
    const razorRankFin = finRecs.findIndex((r) => r.startup_id === 'S009');
    expect(qureRankMed).toBeLessThan(5);
    expect(razorRankFin).toBeLessThan(4);

    // Changing weights shifts relative ordering / score
    const locationHeavyRecs = await generateFounderRecommendations(
      medicalAiProfile,
      fRes.validRecords,
      sRes.validRecords,
      {
        skills_and_projects: 0.05,
        industry_and_interests: 0.05,
        career_goal: 0.05,
        background_connections: 0.05,
        location_preference: 0.8,
      },
      'tfidf_only'
    );
    expect(locationHeavyRecs[0].overall_score).not.toBe(medRecs[0].overall_score);
  });

  it('generates grounded emails, checks quality without false positives, and builds strictly self-addressed mailto URIs', () => {
    const sRes = parseStartupsCsv(startupsCsv);
    const fRes = parseFoundersCsv(
      foundersCsv,
      new Set(sRes.validRecords.map((s) => s.startup_id))
    );
    const founder = fRes.validRecords.find((f) => f.founder_id === 'F009')!;
    const startup = sRes.validRecords.find((s) => s.startup_id === 'S006')!;

    const profile: UserProfile = {
      ...createEmptyUserProfile(),
      name: 'Kabir Sen',
      headline: 'CS Student',
      summary: 'Computer vision builder.',
      education: 'NIT Karnataka',
      institution: 'NIT Karnataka',
      degree: 'B.Tech CS',
      technical_skills: ['Deep learning', 'Computer vision'],
      programming_languages: ['Python'],
      technologies: ['Medical imaging'],
      projects: [
        { id: 'blank', title: '   ', type: 'personal', description: '', technologies: [] },
        {
          id: 'p1',
          title: 'Retinal Scan Classifier',
          type: 'academic',
          description: 'Trained CNN on clinical scan datasets.',
          technologies: ['Deep learning'],
        },
      ],
      preferred_industries: ['HealthTech'],
      preferred_cities: ['Mumbai'],
      preferred_roles: ['AI Intern'],
      opportunity_goals: ['internship'],
    };

    const generated = generateEvidenceGroundedEmail({
      profile,
      founder,
      startup,
      purpose: 'internship_enquiry',
      tone: 'professional',
    });

    expect(generated.body).toContain('Prashant');
    expect(generated.body).toContain('Qure.ai');
    expect(generated.body).toContain('Retinal Scan Classifier');
    expect(generated.body).not.toContain('""');
    expect(generated.evidence_used.length).toBeGreaterThan(0);

    const priorOutreach: OutreachRecord[] = [
      {
        id: 'out_1',
        founder_id: founder.founder_id,
        startup_id: startup.startup_id,
        subject: 'Earlier test',
        purpose: 'internship_enquiry',
        status: 'test_receipt_confirmed',
        notes: '',
        created_at: new Date().toISOString(),
        last_activity_at: new Date().toISOString(),
        history: [],
      },
    ];

    const goodQuality = evaluateEmailQuality({
      subject: generated.subject,
      body: generated.body,
      founder,
      startup,
      profile,
      existingOutreach: priorOutreach,
      allFounders: fRes.validRecords,
    });
    expect(goodQuality.issues.some((i) => i.severity === 'error')).toBe(false);
    expect(goodQuality.issues.some((i) => i.id === 'duplicate_outreach')).toBe(true);

    const badQuality = evaluateEmailQuality({
      subject: '',
      body: 'Hi [NAME], I am Your Name and we both attended IIT Bombay!',
      founder,
      startup,
      profile,
      existingOutreach: [],
      allFounders: fRes.validRecords,
    });
    expect(badQuality.score_label).toBe('Action required');
    expect(badQuality.issues.some((i) => i.id === 'missing_subject')).toBe(true);
    expect(badQuality.issues.some((i) => i.id === 'unresolved_placeholders')).toBe(true);
    expect(badQuality.issues.some((i) => i.id === 'unsupported_connection_claim')).toBe(true);

    const mailto = buildSafeSelfTestMailtoUri({
      selfTestEmail: 'student@example.edu',
      subject: generated.subject,
      body: generated.body,
      intendedFounder: founder,
      startup,
    });
    expect(mailto.startsWith('mailto:student%40example.edu?')).toBe(true);
    expect(mailto).not.toContain('mailto:careers%40qure.ai');

    expect(() =>
      buildSafeSelfTestMailtoUri({
        selfTestEmail: 'invalid-email',
        subject: 'Hi',
        body: 'Body',
        intendedFounder: founder,
        startup,
      })
    ).toThrow(/valid self-addressed email/);
  });

  it('has zero runtime dependencies on Gemini API, proprietary endpoints, or secret keys', () => {
    const pkgJson = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), 'package.json'), 'utf-8'));
    const allDeps = {
      ...(pkgJson.dependencies || {}),
      ...(pkgJson.devDependencies || {}),
    };
    expect(allDeps['@google/genai']).toBeUndefined();
    expect(allDeps['openai']).toBeUndefined();
    expect(allDeps['@anthropic-ai/sdk']).toBeUndefined();
    expect(allDeps['@huggingface/transformers']).toBeDefined();
  });
});

