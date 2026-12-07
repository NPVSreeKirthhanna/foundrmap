import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  FileText,
  Plus,
  RefreshCw,
  Trash2,
  Upload,
} from 'lucide-react';
import { useWorkspace } from '@/src/hooks/useWorkspaceData';
import { sanitiseUrl } from '@/src/schemas/csvSchemas';
import {
  extractTextFromFile,
  parseResumeText,
} from '@/src/services/resumeParser/resumeParser';
import type {
  ExperienceItem,
  OpportunityGoal,
  ProjectItem,
  ProvenanceSource,
  UserProfile,
} from '@/src/types';

const STEPS = [
  { id: 1, label: '1. Upload Resume' },
  { id: 2, label: '2. Extracted Text' },
  { id: 3, label: '3. Confirm Facts' },
  { id: 4, label: '4. Career Preferences' },
  { id: 5, label: '5. Recommendations' },
];

const INDUSTRY_OPTIONS = [
  'AI',
  'HealthTech',
  'DeepTech',
  'FinTech',
  'Developer Tools',
  'E-commerce',
  'Logistics',
  'Mobility',
  'Retail',
];

const CITY_OPTIONS = ['Bengaluru', 'Mumbai', 'India', 'India-origin; global operations'];

const ROLE_OPTIONS = [
  'ML / AI Intern',
  'Software Engineering Intern',
  'Computer Vision Engineer',
  'Full-Stack Developer',
  'Data Science / Analytics',
  'Product Engineering',
  'Research Collaborator',
];

const GOAL_OPTIONS: Array<{ value: OpportunityGoal; label: string; desc: string }> = [
  { value: 'internship', label: 'Internship opportunities', desc: 'Summer, winter, or semester internships' },
  { value: 'full_time', label: 'Full-time opportunities', desc: 'New grad or early-career full-time roles' },
  { value: 'research_collaboration', label: 'Research collaborations', desc: 'Applied R&D, thesis, or lab projects' },
  { value: 'professional_networking', label: 'Professional networking', desc: 'Informational conversations with founders' },
];

function provenanceLabel(source?: ProvenanceSource): string {
  if (source === 'extracted') return 'Extracted from resume';
  if (source === 'user_confirmed') return 'User confirmed';
  if (source === 'manual') return 'Manually entered';
  return 'Not set';
}

function splitCommaInput(val: string): string[] {
  return val
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

export default function ProfilePage() {
  const navigate = useNavigate();
  const {
    profile,
    updateProfile,
    refreshRecommendations,
    embeddingProgress,
    isScoring,
  } = useWorkspace();

  const [step, setStep] = useState<number>(1);
  const hasInitializedStepRef = useRef(false);
  const [draft, setDraft] = useState<UserProfile>(profile);
  const [manualText, setManualText] = useState<string>(profile.resume_raw_text || '');
  const [extractWarnings, setExtractWarnings] = useState<string[]>([]);
  const [isExtracting, setIsExtracting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState<string>('');

  // Local text inputs for comma-separated tag arrays so typing feels natural
  const [skillsText, setSkillsText] = useState(profile.technical_skills.join(', '));
  const [langsText, setLangsText] = useState(profile.programming_languages.join(', '));
  const [techsText, setTechsText] = useState(profile.technologies.join(', '));
  const [prevCompaniesText, setPrevCompaniesText] = useState(profile.previous_companies.join(', '));
  const [researchText, setResearchText] = useState(profile.research_interests.join(', '));
  const [certsText, setCertsText] = useState(profile.certifications.join(', '));
  const [achievementsText, setAchievementsText] = useState(profile.achievements.join(', '));
  const [linksText, setLinksText] = useState(profile.portfolio_links.join(', '));

  useEffect(() => {
    setDraft(profile);
    setManualText(profile.resume_raw_text || '');
    setSkillsText(profile.technical_skills.join(', '));
    setLangsText(profile.programming_languages.join(', '));
    setTechsText(profile.technologies.join(', '));
    setPrevCompaniesText(profile.previous_companies.join(', '));
    setResearchText(profile.research_interests.join(', '));
    setCertsText(profile.certifications.join(', '));
    setAchievementsText(profile.achievements.join(', '));
    setLinksText(profile.portfolio_links.join(', '));
    if (!hasInitializedStepRef.current && (profile.confirmed_at || profile.name.trim())) {
      hasInitializedStepRef.current = true;
      setStep(3);
    }
  }, [profile]);

  const applyExtractedResult = async (
    rawText: string,
    fileName: string,
    fileType: 'pdf' | 'docx' | 'txt' | 'manual',
    isLikelyScanned = false,
    warnings: string[] = []
  ) => {
    const parsed = parseResumeText(rawText, fileName, fileType, isLikelyScanned, warnings);
    setExtractWarnings(parsed.warnings);
    setManualText(rawText);

    const next: UserProfile = {
      ...draft,
      name: parsed.extractedProfile.name || draft.name,
      summary: parsed.extractedProfile.summary || draft.summary,
      education: parsed.extractedProfile.education || draft.education,
      institution: parsed.extractedProfile.institution || draft.institution,
      degree: parsed.extractedProfile.degree || draft.degree,
      technical_skills: parsed.extractedProfile.technical_skills?.length
        ? parsed.extractedProfile.technical_skills
        : draft.technical_skills,
      programming_languages: parsed.extractedProfile.programming_languages?.length
        ? parsed.extractedProfile.programming_languages
        : draft.programming_languages,
      technologies: parsed.extractedProfile.technologies?.length
        ? parsed.extractedProfile.technologies
        : draft.technologies,
      previous_companies: parsed.extractedProfile.previous_companies?.length
        ? parsed.extractedProfile.previous_companies
        : draft.previous_companies,
      experiences: parsed.extractedProfile.experiences?.length
        ? parsed.extractedProfile.experiences
        : draft.experiences,
      projects: parsed.extractedProfile.projects?.length
        ? parsed.extractedProfile.projects
        : draft.projects,
      research_interests: parsed.extractedProfile.research_interests?.length
        ? parsed.extractedProfile.research_interests
        : draft.research_interests,
      certifications: parsed.extractedProfile.certifications?.length
        ? parsed.extractedProfile.certifications
        : draft.certifications,
      achievements: parsed.extractedProfile.achievements?.length
        ? parsed.extractedProfile.achievements
        : draft.achievements,
      portfolio_links: parsed.extractedProfile.portfolio_links?.length
        ? parsed.extractedProfile.portfolio_links
        : draft.portfolio_links,
      resume_file_name: fileName,
      resume_raw_text: rawText,
      field_provenance: {
        ...draft.field_provenance,
        ...parsed.fieldProvenance,
      },
    };

    setDraft(next);
    setSkillsText(next.technical_skills.join(', '));
    setLangsText(next.programming_languages.join(', '));
    setTechsText(next.technologies.join(', '));
    setPrevCompaniesText(next.previous_companies.join(', '));
    setResearchText(next.research_interests.join(', '));
    setCertsText(next.certifications.join(', '));
    setAchievementsText(next.achievements.join(', '));
    setLinksText(next.portfolio_links.join(', '));

    await updateProfile(next);
    setStep(2);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setErrorMessage('');
    setStatusMessage('');
    setIsExtracting(true);
    try {
      const result = await extractTextFromFile(file);
      await applyExtractedResult(
        result.text,
        file.name,
        result.fileType,
        result.isLikelyScanned,
        result.warnings
      );
      setStatusMessage(`Processed "${file.name}" locally in your browser.`);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to parse the selected document.'
      );
    } finally {
      setIsExtracting(false);
    }
  };

  const handleParseManualText = async () => {
    if (!manualText.trim()) {
      setErrorMessage('Paste resume text or upload a PDF/DOCX/TXT file first.');
      return;
    }
    setErrorMessage('');
    setStatusMessage('');
    setIsExtracting(true);
    try {
      await applyExtractedResult(manualText, draft.resume_file_name || 'Manual paste', 'manual');
      setStatusMessage('Extracted structured fields from your pasted text.');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to extract text.');
    } finally {
      setIsExtracting(false);
    }
  };

  const buildSyncedProfile = (markConfirmed: boolean): UserProfile => {
    const technical_skills = splitCommaInput(skillsText);
    const programming_languages = splitCommaInput(langsText);
    const technologies = splitCommaInput(techsText);
    const previous_companies = splitCommaInput(prevCompaniesText);
    const research_interests = splitCommaInput(researchText);
    const certifications = splitCommaInput(certsText);
    const achievements = splitCommaInput(achievementsText);
    const rawLinks = splitCommaInput(linksText);
    const portfolio_links = rawLinks.map(sanitiseUrl).filter(Boolean);

    const updatedProvenance = { ...draft.field_provenance };
    const populated: Record<string, boolean> = {
      name: Boolean(draft.name.trim()),
      summary: Boolean(draft.summary.trim()),
      education: Boolean(draft.education.trim()),
      institution: Boolean(draft.institution.trim()),
      degree: Boolean(draft.degree.trim()),
      technical_skills: technical_skills.length > 0,
      programming_languages: programming_languages.length > 0,
      technologies: technologies.length > 0,
      previous_companies: previous_companies.length > 0,
      experiences: draft.experiences.some((e) => Boolean(e.role.trim())),
      projects: draft.projects.some((p) => Boolean(p.title.trim())),
      research_interests: research_interests.length > 0,
      certifications: certifications.length > 0,
      achievements: achievements.length > 0,
      portfolio_links: portfolio_links.length > 0,
    };

    Object.entries(populated).forEach(([k, hasVal]) => {
      if (!hasVal) {
        delete updatedProvenance[k];
      } else if (markConfirmed) {
        updatedProvenance[k] = 'user_confirmed';
      } else if (!updatedProvenance[k]) {
        updatedProvenance[k] = 'manual';
      }
    });

    return {
      ...draft,
      technical_skills,
      programming_languages,
      technologies,
      previous_companies,
      research_interests,
      certifications,
      achievements,
      portfolio_links,
      field_provenance: updatedProvenance,
      confirmed_at: markConfirmed ? new Date().toISOString() : draft.confirmed_at,
    };
  };

  const handleSaveProfile = async (markConfirmed: boolean, nextStep?: number) => {
    setErrorMessage('');
    setStatusMessage('');
    try {
      const next = buildSyncedProfile(markConfirmed);
      setDraft(next);
      setLinksText(next.portfolio_links.join(', '));
      await updateProfile(next);
      setStatusMessage(
        markConfirmed ? 'Profile facts confirmed and saved locally.' : 'Profile draft saved locally.'
      );
      if (nextStep) setStep(nextStep);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to save profile to IndexedDB.');
    }
  };

  const handleGenerateRecommendations = async () => {
    setErrorMessage('');
    try {
      const next = buildSyncedProfile(true);
      setDraft(next);
      await updateProfile(next);
      await refreshRecommendations(next);
      navigate('/app/discover');
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Failed to compute recommendations.'
      );
    }
  };

  const toggleMulti = <T extends string>(arr: T[], value: T): T[] =>
    arr.includes(value) ? arr.filter((v) => v !== value) : [...arr, value];

  const addProject = () => {
    const item: ProjectItem = {
      id: `proj_${Date.now()}`,
      title: '',
      type: 'academic',
      description: '',
      technologies: [],
    };
    setDraft({
      ...draft,
      projects: [...draft.projects, item],
      field_provenance: { ...draft.field_provenance, projects: 'manual' },
    });
  };

  const addExperience = () => {
    const item: ExperienceItem = {
      id: `exp_${Date.now()}`,
      role: '',
      organization: '',
      type: 'internship',
      duration: '',
      highlights: '',
    };
    setDraft({
      ...draft,
      experiences: [...draft.experiences, item],
      field_provenance: { ...draft.field_provenance, experiences: 'manual' },
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#181A18]">
            Profile & Resume Onboarding
          </h1>
          <p className="mt-1 text-sm text-[#5C615D]">
            Resumes are parsed locally in your browser using PDF.js and Mammoth.js. Nothing leaves
            your device.
          </p>
        </div>
        <button
          type="button"
          onClick={() => handleSaveProfile(true)}
          className="rounded-lg bg-[#14452F] px-4 py-2 text-xs font-medium text-white hover:bg-[#0F3524] whitespace-nowrap shrink-0"
        >
          Save Confirmed Profile
        </button>
      </div>

      {/* 5-Step Progress Navigation */}
      <div className="flex flex-wrap gap-1.5 rounded-xl border border-[#E5E4DF] bg-white p-1.5">
        {STEPS.map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => setStep(s.id)}
            className={`flex-1 min-w-[140px] rounded-lg px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
              step === s.id
                ? 'bg-[#14452F] text-white'
                : 'text-[#5C615D] hover:bg-[#F3F2EE] hover:text-[#181A18]'
            }`}
          >
            {s.label}
          </button>
        ))}
      </div>

      {errorMessage && (
        <div className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-800">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {statusMessage && (
        <div className="flex items-start gap-2.5 rounded-xl border border-[#CFE0D5] bg-[#E8F0EB] p-4 text-xs text-[#14452F]">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{statusMessage}</span>
        </div>
      )}

      {/* STEP 1: Upload or Manual Input */}
      {step === 1 && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-5 rounded-xl border border-[#E5E4DF] bg-white p-6 space-y-4">
            <h2 className="text-base font-semibold text-[#181A18]">
              Upload PDF, DOCX, or TXT Resume
            </h2>
            <p className="text-xs leading-relaxed text-[#5C615D]">
              Select a resume file from your computer. Text extraction happens strictly inside
              your browser; if your PDF is a scanned image, you can paste plain text on the right.
            </p>

            <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-[#CFCFC7] bg-[#FAF9F6] px-6 py-10 text-center hover:border-[#14452F] transition-colors">
              <Upload className="h-7 w-7 text-[#14452F]" />
              <span className="mt-3 text-sm font-medium text-[#181A18]">
                {isExtracting ? 'Extracting text locally...' : 'Choose PDF, DOCX, or TXT file'}
              </span>
              <span className="mt-1 text-xs text-[#5C615D]">
                {draft.resume_file_name
                  ? `Last loaded: ${draft.resume_file_name}`
                  : 'No file uploaded yet'}
              </span>
              <input
                type="file"
                accept=".pdf,.docx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain"
                onChange={handleFileUpload}
                className="sr-only"
              />
            </label>

            <div className="border-t border-[#E5E4DF] pt-4 flex items-center justify-between text-xs">
              <span className="text-[#5C615D]">Prefer to type directly?</span>
              <button
                type="button"
                onClick={() => setStep(3)}
                className="font-medium text-[#14452F] hover:underline"
              >
                Skip to Manual Editor
              </button>
            </div>
          </div>

          <div className="lg:col-span-7 rounded-xl border border-[#E5E4DF] bg-white p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-[#181A18]">
                Manual Text Input Fallback
              </h2>
              <span className="text-xs text-[#5C615D]">Zero external transmission</span>
            </div>
            <textarea
              rows={11}
              value={manualText}
              onChange={(e) => setManualText(e.target.value)}
              placeholder="Paste your resume text here (Name, Education, Skills, Projects, Experience)..."
              className="w-full rounded-lg border border-[#E5E4DF] bg-[#FAF9F6] p-3.5 text-xs leading-relaxed text-[#181A18] focus:border-[#14452F] focus:outline-none"
            />
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={handleParseManualText}
                disabled={isExtracting}
                className="inline-flex items-center gap-2 rounded-lg bg-[#14452F] px-4 py-2 text-xs font-medium text-white hover:bg-[#0F3524] disabled:opacity-50"
              >
                <FileText className="h-3.5 w-3.5" />
                Extract Structured Facts
              </button>
            </div>
          </div>
        </div>
      )}

      {/* STEP 2: Extracted Text Review */}
      {step === 2 && (
        <div className="rounded-xl border border-[#E5E4DF] bg-white p-6 space-y-4">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-base font-semibold text-[#181A18]">
                Extracted Document Preview
              </h2>
              <p className="text-xs text-[#5C615D]">
                Source: {draft.resume_file_name || 'Manual input'} — verify before editing fields.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setStep(3)}
              className="inline-flex items-center gap-2 rounded-lg bg-[#14452F] px-4 py-2 text-xs font-medium text-white hover:bg-[#0F3524] whitespace-nowrap"
            >
              Review & Confirm Extracted Facts
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {extractWarnings.length > 0 && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900 space-y-1">
              {extractWarnings.map((w, i) => (
                <p key={i}>{w}</p>
              ))}
            </div>
          )}

          <pre className="max-h-96 overflow-auto rounded-lg border border-[#E5E4DF] bg-[#FAF9F6] p-4 font-mono text-xs leading-relaxed text-[#181A18] whitespace-pre-wrap">
            {manualText || 'No raw text extracted yet. Return to Step 1 to upload or paste text.'}
          </pre>
        </div>
      )}

      {/* STEP 3: Edit & Confirm Extracted Facts */}
      {step === 3 && (
        <div className="rounded-xl border border-[#E5E4DF] bg-white p-6 space-y-6">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between border-b border-[#E5E4DF] pb-4">
            <div>
              <h2 className="text-base font-semibold text-[#181A18]">
                Confirm & Edit Professional Profile
              </h2>
              <p className="text-xs text-[#5C615D]">
                Provenance tags distinguish automatically extracted values from confirmed edits.
                Leave fields empty rather than inventing details.
              </p>
            </div>
            <button
              type="button"
              onClick={() => handleSaveProfile(true, 4)}
              className="inline-flex items-center gap-2 rounded-lg bg-[#14452F] px-4 py-2 text-xs font-medium text-white hover:bg-[#0F3524] whitespace-nowrap"
            >
              Confirm Facts & Next
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <div>
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="prof-name" className="font-medium text-[#181A18]">
                  Full Name
                </label>
                <span className="text-[#5C615D]">
                  {provenanceLabel(draft.field_provenance.name)}
                </span>
              </div>
              <input
                id="prof-name"
                type="text"
                value={draft.name}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    name: e.target.value,
                    field_provenance: { ...draft.field_provenance, name: 'manual' },
                  })
                }
                placeholder="e.g. Ananya Sharma"
                className="mt-1.5 w-full rounded-lg border border-[#E5E4DF] bg-white px-3 py-2 text-sm text-[#181A18]"
              />
            </div>

            <div>
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="prof-inst" className="font-medium text-[#181A18]">
                  Institution
                </label>
                <span className="text-[#5C615D]">
                  {provenanceLabel(draft.field_provenance.institution)}
                </span>
              </div>
              <input
                id="prof-inst"
                type="text"
                value={draft.institution}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    institution: e.target.value,
                    field_provenance: { ...draft.field_provenance, institution: 'manual' },
                  })
                }
                placeholder="e.g. IIT Madras, BITS Pilani, NIT Surathkal"
                className="mt-1.5 w-full rounded-lg border border-[#E5E4DF] bg-white px-3 py-2 text-sm text-[#181A18]"
              />
            </div>

            <div>
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="prof-degree" className="font-medium text-[#181A18]">
                  Degree & Major
                </label>
                <span className="text-[#5C615D]">
                  {provenanceLabel(draft.field_provenance.degree)}
                </span>
              </div>
              <input
                id="prof-degree"
                type="text"
                value={draft.degree}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    degree: e.target.value,
                    field_provenance: { ...draft.field_provenance, degree: 'manual' },
                  })
                }
                placeholder="e.g. B.Tech Computer Science"
                className="mt-1.5 w-full rounded-lg border border-[#E5E4DF] bg-white px-3 py-2 text-sm text-[#181A18]"
              />
            </div>

            <div>
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="prof-edu" className="font-medium text-[#181A18]">
                  Full Education Note
                </label>
                <span className="text-[#5C615D]">
                  {provenanceLabel(draft.field_provenance.education)}
                </span>
              </div>
              <input
                id="prof-edu"
                type="text"
                value={draft.education}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    education: e.target.value,
                    field_provenance: { ...draft.field_provenance, education: 'manual' },
                  })
                }
                placeholder="Graduation year, coursework, CGPA (optional)"
                className="mt-1.5 w-full rounded-lg border border-[#E5E4DF] bg-white px-3 py-2 text-sm text-[#181A18]"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="prof-summary" className="font-medium text-[#181A18]">
                Professional Summary
              </label>
              <span className="text-[#5C615D]">
                {provenanceLabel(draft.field_provenance.summary)}
              </span>
            </div>
            <textarea
              id="prof-summary"
              rows={3}
              value={draft.summary}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  summary: e.target.value,
                  field_provenance: { ...draft.field_provenance, summary: 'manual' },
                })
              }
              placeholder="Brief grounded summary of your background and engineering focus..."
              className="mt-1.5 w-full rounded-lg border border-[#E5E4DF] bg-white px-3 py-2 text-sm text-[#181A18]"
            />
          </div>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <div>
              <label htmlFor="prof-skills" className="block text-xs font-medium text-[#181A18]">
                Technical Skills (comma-separated)
              </label>
              <input
                id="prof-skills"
                type="text"
                value={skillsText}
                onChange={(e) => setSkillsText(e.target.value)}
                placeholder="Computer Vision, NLP, REST APIs, Demand Forecasting"
                className="mt-1.5 w-full rounded-lg border border-[#E5E4DF] bg-white px-3 py-2 text-sm text-[#181A18]"
              />
            </div>

            <div>
              <label htmlFor="prof-langs" className="block text-xs font-medium text-[#181A18]">
                Programming Languages (comma-separated)
              </label>
              <input
                id="prof-langs"
                type="text"
                value={langsText}
                onChange={(e) => setLangsText(e.target.value)}
                placeholder="Python, TypeScript, C++, SQL"
                className="mt-1.5 w-full rounded-lg border border-[#E5E4DF] bg-white px-3 py-2 text-sm text-[#181A18]"
              />
            </div>

            <div>
              <label htmlFor="prof-tech" className="block text-xs font-medium text-[#181A18]">
                Technologies & Frameworks (comma-separated)
              </label>
              <input
                id="prof-tech"
                type="text"
                value={techsText}
                onChange={(e) => setTechsText(e.target.value)}
                placeholder="PyTorch, React, FastAPI, Docker"
                className="mt-1.5 w-full rounded-lg border border-[#E5E4DF] bg-white px-3 py-2 text-sm text-[#181A18]"
              />
            </div>

            <div>
              <label htmlFor="prof-prev" className="block text-xs font-medium text-[#181A18]">
                Previous Companies / Organizations (comma-separated)
              </label>
              <input
                id="prof-prev"
                type="text"
                value={prevCompaniesText}
                onChange={(e) => setPrevCompaniesText(e.target.value)}
                placeholder="e.g. Amazon, Yahoo, Research Lab"
                className="mt-1.5 w-full rounded-lg border border-[#E5E4DF] bg-white px-3 py-2 text-sm text-[#181A18]"
              />
            </div>

            <div>
              <label htmlFor="prof-research" className="block text-xs font-medium text-[#181A18]">
                Research Interests (comma-separated)
              </label>
              <input
                id="prof-research"
                type="text"
                value={researchText}
                onChange={(e) => setResearchText(e.target.value)}
                placeholder="Multilingual LLMs, Medical Image Segmentation, Remote Sensing"
                className="mt-1.5 w-full rounded-lg border border-[#E5E4DF] bg-white px-3 py-2 text-sm text-[#181A18]"
              />
            </div>

            <div>
              <label htmlFor="prof-links" className="block text-xs font-medium text-[#181A18]">
                Portfolio / GitHub / Paper URLs (comma-separated)
              </label>
              <input
                id="prof-links"
                type="text"
                value={linksText}
                onChange={(e) => setLinksText(e.target.value)}
                placeholder="https://github.com/username"
                className="mt-1.5 w-full rounded-lg border border-[#E5E4DF] bg-white px-3 py-2 text-sm text-[#181A18]"
              />
            </div>

            <div>
              <label htmlFor="prof-certs" className="block text-xs font-medium text-[#181A18]">
                Certifications (comma-separated)
              </label>
              <input
                id="prof-certs"
                type="text"
                value={certsText}
                onChange={(e) => setCertsText(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-[#E5E4DF] bg-white px-3 py-2 text-sm text-[#181A18]"
              />
            </div>

            <div>
              <label htmlFor="prof-ach" className="block text-xs font-medium text-[#181A18]">
                Achievements (comma-separated)
              </label>
              <input
                id="prof-ach"
                type="text"
                value={achievementsText}
                onChange={(e) => setAchievementsText(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-[#E5E4DF] bg-white px-3 py-2 text-sm text-[#181A18]"
              />
            </div>
          </div>

          {/* Projects Editor */}
          <div className="border-t border-[#E5E4DF] pt-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[#181A18]">
                Academic & Personal Projects ({draft.projects.length})
              </h3>
              <button
                type="button"
                onClick={addProject}
                className="inline-flex items-center gap-1 rounded-lg border border-[#E5E4DF] px-3 py-1.5 text-xs font-medium text-[#181A18] hover:bg-[#F3F2EE]"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Project
              </button>
            </div>
            {draft.projects.map((proj, idx) => (
              <div
                key={proj.id}
                className="rounded-lg border border-[#E5E4DF] bg-[#FAF9F6] p-4 grid grid-cols-1 gap-3 md:grid-cols-12"
              >
                <div className="md:col-span-3">
                  <input
                    type="text"
                    value={proj.title}
                    onChange={(e) => {
                      const next = [...draft.projects];
                      next[idx] = { ...proj, title: e.target.value };
                      setDraft({
                        ...draft,
                        projects: next,
                        field_provenance: { ...draft.field_provenance, projects: 'manual' },
                      });
                    }}
                    placeholder="Project title"
                    className="w-full rounded-lg border border-[#E5E4DF] bg-white px-3 py-1.5 text-xs"
                  />
                </div>
                <div className="md:col-span-2">
                  <select
                    value={proj.type}
                    onChange={(e) => {
                      const next = [...draft.projects];
                      next[idx] = { ...proj, type: e.target.value as ProjectItem['type'] };
                      setDraft({ ...draft, projects: next });
                    }}
                    className="w-full rounded-lg border border-[#E5E4DF] bg-white px-2.5 py-1.5 text-xs"
                  >
                    <option value="academic">Academic</option>
                    <option value="personal">Personal</option>
                    <option value="work">Work</option>
                  </select>
                </div>
                <div className="md:col-span-3">
                  <input
                    type="text"
                    value={proj.technologies.join(', ')}
                    onChange={(e) => {
                      const next = [...draft.projects];
                      next[idx] = { ...proj, technologies: splitCommaInput(e.target.value) };
                      setDraft({
                        ...draft,
                        projects: next,
                        field_provenance: { ...draft.field_provenance, projects: 'manual' },
                      });
                    }}
                    placeholder="Technologies (e.g. PyTorch, Python)"
                    className="w-full rounded-lg border border-[#E5E4DF] bg-white px-3 py-1.5 text-xs"
                  />
                </div>
                <div className="md:col-span-3">
                  <input
                    type="text"
                    value={proj.description}
                    onChange={(e) => {
                      const next = [...draft.projects];
                      next[idx] = { ...proj, description: e.target.value };
                      setDraft({
                        ...draft,
                        projects: next,
                        field_provenance: { ...draft.field_provenance, projects: 'manual' },
                      });
                    }}
                    placeholder="Concise description and outcome"
                    className="w-full rounded-lg border border-[#E5E4DF] bg-white px-3 py-1.5 text-xs"
                  />
                </div>
                <div className="md:col-span-1 flex justify-end">
                  <button
                    type="button"
                    onClick={() =>
                      setDraft({
                        ...draft,
                        projects: draft.projects.filter((p) => p.id !== proj.id),
                      })
                    }
                    className="rounded-md p-1.5 text-[#5C615D] hover:bg-red-50 hover:text-red-700"
                    aria-label="Remove project"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Work & Internship Experiences */}
          <div className="border-t border-[#E5E4DF] pt-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[#181A18]">
                Work & Internship Experience ({draft.experiences.length})
              </h3>
              <button
                type="button"
                onClick={addExperience}
                className="inline-flex items-center gap-1 rounded-lg border border-[#E5E4DF] px-3 py-1.5 text-xs font-medium text-[#181A18] hover:bg-[#F3F2EE]"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Experience
              </button>
            </div>
            {draft.experiences.map((exp, idx) => (
              <div
                key={exp.id}
                className="rounded-lg border border-[#E5E4DF] bg-[#FAF9F6] p-4 grid grid-cols-1 gap-3 md:grid-cols-12"
              >
                <div className="md:col-span-3">
                  <input
                    type="text"
                    value={exp.role}
                    onChange={(e) => {
                      const next = [...draft.experiences];
                      next[idx] = { ...exp, role: e.target.value };
                      setDraft({
                        ...draft,
                        experiences: next,
                        field_provenance: { ...draft.field_provenance, experiences: 'manual' },
                      });
                    }}
                    placeholder="Role title"
                    className="w-full rounded-lg border border-[#E5E4DF] bg-white px-3 py-1.5 text-xs"
                  />
                </div>
                <div className="md:col-span-2">
                  <input
                    type="text"
                    value={exp.organization}
                    onChange={(e) => {
                      const next = [...draft.experiences];
                      next[idx] = { ...exp, organization: e.target.value };
                      setDraft({
                        ...draft,
                        experiences: next,
                        field_provenance: { ...draft.field_provenance, experiences: 'manual' },
                      });
                    }}
                    placeholder="Company / Lab"
                    className="w-full rounded-lg border border-[#E5E4DF] bg-white px-3 py-1.5 text-xs"
                  />
                </div>
                <div className="md:col-span-2">
                  <select
                    value={exp.type}
                    onChange={(e) => {
                      const next = [...draft.experiences];
                      next[idx] = { ...exp, type: e.target.value as ExperienceItem['type'] };
                      setDraft({ ...draft, experiences: next });
                    }}
                    className="w-full rounded-lg border border-[#E5E4DF] bg-white px-2.5 py-1.5 text-xs"
                  >
                    <option value="internship">Internship</option>
                    <option value="work">Full-time / Work</option>
                  </select>
                </div>
                <div className="md:col-span-2">
                  <input
                    type="text"
                    value={exp.duration}
                    onChange={(e) => {
                      const next = [...draft.experiences];
                      next[idx] = { ...exp, duration: e.target.value };
                      setDraft({ ...draft, experiences: next });
                    }}
                    placeholder="Duration (e.g. May–Jul 2025)"
                    className="w-full rounded-lg border border-[#E5E4DF] bg-white px-3 py-1.5 text-xs"
                  />
                </div>
                <div className="md:col-span-2">
                  <input
                    type="text"
                    value={exp.highlights}
                    onChange={(e) => {
                      const next = [...draft.experiences];
                      next[idx] = { ...exp, highlights: e.target.value };
                      setDraft({ ...draft, experiences: next });
                    }}
                    placeholder="Key highlights"
                    className="w-full rounded-lg border border-[#E5E4DF] bg-white px-3 py-1.5 text-xs"
                  />
                </div>
                <div className="md:col-span-1 flex justify-end">
                  <button
                    type="button"
                    onClick={() =>
                      setDraft({
                        ...draft,
                        experiences: draft.experiences.filter((x) => x.id !== exp.id),
                      })
                    }
                    className="rounded-md p-1.5 text-[#5C615D] hover:bg-red-50 hover:text-red-700"
                    aria-label="Remove experience"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* STEP 4: Career Preferences */}
      {step === 4 && (
        <div className="rounded-xl border border-[#E5E4DF] bg-white p-6 space-y-6">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between border-b border-[#E5E4DF] pb-4">
            <div>
              <h2 className="text-base font-semibold text-[#181A18]">
                Professional Interests & Career Preferences
              </h2>
              <p className="text-xs text-[#5C615D]">
                Used directly in the Industry (25%), Career Goal (20%), and Location (10%) scoring
                components.
              </p>
            </div>
            <button
              type="button"
              onClick={() => handleSaveProfile(true, 5)}
              className="inline-flex items-center gap-2 rounded-lg bg-[#14452F] px-4 py-2 text-xs font-medium text-white hover:bg-[#0F3524] whitespace-nowrap"
            >
              Save Preferences & Continue
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div>
            <h3 className="text-xs font-semibold text-[#181A18]">Preferred Industries</h3>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {INDUSTRY_OPTIONS.map((ind) => {
                const active = draft.preferred_industries.includes(ind);
                return (
                  <button
                    key={ind}
                    type="button"
                    onClick={() =>
                      setDraft({
                        ...draft,
                        preferred_industries: toggleMulti(draft.preferred_industries, ind),
                      })
                    }
                    className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                      active
                        ? 'border-[#14452F] bg-[#E8F0EB] text-[#14452F]'
                        : 'border-[#E5E4DF] bg-white text-[#5C615D] hover:bg-[#F3F2EE]'
                    }`}
                  >
                    {ind}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <h3 className="text-xs font-semibold text-[#181A18]">Preferred Cities / Scope</h3>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {CITY_OPTIONS.map((city) => {
                const active = draft.preferred_cities.includes(city);
                return (
                  <button
                    key={city}
                    type="button"
                    onClick={() =>
                      setDraft({
                        ...draft,
                        preferred_cities: toggleMulti(draft.preferred_cities, city),
                      })
                    }
                    className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                      active
                        ? 'border-[#14452F] bg-[#E8F0EB] text-[#14452F]'
                        : 'border-[#E5E4DF] bg-white text-[#5C615D] hover:bg-[#F3F2EE]'
                    }`}
                  >
                    {city}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <h3 className="text-xs font-semibold text-[#181A18]">Preferred Roles</h3>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {ROLE_OPTIONS.map((role) => {
                const active = draft.preferred_roles.includes(role);
                return (
                  <button
                    key={role}
                    type="button"
                    onClick={() =>
                      setDraft({
                        ...draft,
                        preferred_roles: toggleMulti(draft.preferred_roles, role),
                      })
                    }
                    className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                      active
                        ? 'border-[#14452F] bg-[#E8F0EB] text-[#14452F]'
                        : 'border-[#E5E4DF] bg-white text-[#5C615D] hover:bg-[#F3F2EE]'
                    }`}
                  >
                    {role}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <h3 className="text-xs font-semibold text-[#181A18]">Opportunity Goals</h3>
            <div className="mt-2.5 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {GOAL_OPTIONS.map((goal) => {
                const active = draft.opportunity_goals.includes(goal.value);
                return (
                  <button
                    key={goal.value}
                    type="button"
                    onClick={() =>
                      setDraft({
                        ...draft,
                        opportunity_goals: toggleMulti(draft.opportunity_goals, goal.value),
                      })
                    }
                    className={`rounded-xl border p-4 text-left transition-colors ${
                      active
                        ? 'border-[#14452F] bg-[#E8F0EB]/60'
                        : 'border-[#E5E4DF] bg-white hover:bg-[#FAF9F6]'
                    }`}
                  >
                    <div className="text-xs font-semibold text-[#181A18]">{goal.label}</div>
                    <div className="mt-1 text-xs text-[#5C615D]">{goal.desc}</div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* STEP 5: Generate Recommendations */}
      {step === 5 && (
        <div className="rounded-xl border border-[#E5E4DF] bg-white p-6 space-y-5">
          <div>
            <h2 className="text-base font-semibold text-[#181A18]">
              Generate Explainable Founder Recommendations
            </h2>
            <p className="mt-1 text-sm text-[#5C615D]">
              FoundrMap lazily loads the open-source <span className="font-mono">all-MiniLM-L6-v2</span>{' '}
              ONNX sentence embedding model in your browser and automatically falls back to
              deterministic TF-IDF similarity if model weights cannot be loaded.
            </p>
          </div>

          <div className="rounded-lg border border-[#E5E4DF] bg-[#FAF9F6] p-4 space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-medium text-[#181A18]">Matching Engine Status</span>
              <span className="font-mono text-[#14452F]">{embeddingProgress.status.toUpperCase()}</span>
            </div>
            <p className="text-[#5C615D]">{embeddingProgress.message}</p>
            {embeddingProgress.status === 'loading' && (
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#E5E4DF]">
                <div
                  className="h-full bg-[#14452F] transition-all"
                  style={{ width: `${embeddingProgress.progressPercent}%` }}
                />
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleGenerateRecommendations}
              disabled={isScoring}
              className="inline-flex items-center gap-2 rounded-lg bg-[#14452F] px-5 py-2.5 text-xs font-medium text-white hover:bg-[#0F3524] disabled:opacity-50"
            >
              <RefreshCw className={`h-4 w-4 ${isScoring ? 'animate-spin' : ''}`} />
              {isScoring ? 'Scoring Founders...' : 'Generate & Open Discover'}
            </button>
            <button
              type="button"
              onClick={() => setStep(3)}
              className="rounded-lg border border-[#E5E4DF] bg-white px-4 py-2.5 text-xs font-medium text-[#181A18] hover:bg-[#F3F2EE]"
            >
              Back to Edit Facts
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
