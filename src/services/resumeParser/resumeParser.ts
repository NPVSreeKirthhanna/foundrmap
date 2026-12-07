import * as pdfjsLib from 'pdfjs-dist';
import mammoth from 'mammoth';
import type { ExperienceItem, ProjectItem, ProvenanceSource, UserProfile } from '@/src/types';

// Configure PDF.js worker using Vite asset URL so PDFs parse 100% locally in-browser
pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url
).toString();

export interface ResumeExtractionResult {
  rawText: string;
  fileName: string;
  fileType: 'pdf' | 'docx' | 'txt' | 'manual';
  isLikelyScanned: boolean;
  warnings: string[];
  extractedProfile: Partial<UserProfile>;
  fieldProvenance: Record<string, ProvenanceSource>;
}

const KNOWN_LANGUAGES = [
  'Python', 'TypeScript', 'JavaScript', 'Java', 'C++', 'C', 'Go', 'Rust',
  'SQL', 'R', 'MATLAB', 'Scala', 'Kotlin', 'Swift', 'PHP', 'Ruby', 'Bash',
];

const KNOWN_TECHNOLOGIES = [
  'React', 'Next.js', 'Node.js', 'Express', 'FastAPI', 'Django', 'Flask',
  'PyTorch', 'TensorFlow', 'Scikit-learn', 'Hugging Face', 'Transformers',
  'LangChain', 'OpenCV', 'Computer Vision', 'NLP', 'LLMs', 'Deep Learning',
  'Machine Learning', 'Generative AI', 'Speech AI', 'Multilingual AI',
  'Medical Imaging', 'Image Segmentation', 'Remote Sensing', 'Thermal Imaging',
  'Docker', 'Kubernetes', 'PostgreSQL', 'MongoDB', 'Redis', 'IndexedDB',
  'Tailwind CSS', 'Vite', 'GraphQL', 'REST APIs', 'Embedded Systems',
  'ROS', 'Data Pipelines', 'Spark', 'Kafka', 'AWS', 'GCP', 'Azure',
  'Recommender Systems', 'Demand Forecasting', 'Optimisation', 'Risk Modelling',
];

const KNOWN_INSTITUTIONS = [
  'IIT Bombay', 'IIT Delhi', 'IIT Madras', 'IIT Kharagpur', 'IIT Kanpur',
  'IIT Roorkee', 'IIT Guwahati', 'IIT Hyderabad', 'IIT BHU', 'IIT Indore',
  'BITS Pilani', 'BITS Goa', 'BITS Hyderabad',
  'NIT Karnataka', 'NIT Surathkal', 'NIT Tiruchirappalli', 'NIT Trichy',
  'NIT Warangal', 'NIT Rourkela', 'NIT Calicut', 'IIIT Hyderabad', 'IIIT Bangalore',
  'IIM Bangalore', 'IIM Ahmedabad', 'IIM Calcutta', 'IISc Bangalore',
  'Delhi Technological University', 'DTU', 'NSUT', 'Jadavpur University',
  'Anna University', 'VIT', 'SRM', 'Manipal Institute of Technology',
];

const SECTION_PATTERNS: Array<{ key: string; regex: RegExp }> = [
  { key: 'summary', regex: /^(summary|objective|profile|about me|career summary)\b/i },
  { key: 'education', regex: /^(education|academic background|academics|qualifications)\b/i },
  { key: 'skills', regex: /^(skills|technical skills|core competencies|technologies|tech stack)\b/i },
  { key: 'experience', regex: /^(experience|work experience|employment|internships|professional experience)\b/i },
  { key: 'projects', regex: /^(projects|academic projects|personal projects|key projects)\b/i },
  { key: 'research', regex: /^(research|research interests|publications)\b/i },
  { key: 'certifications', regex: /^(certifications|certificates|licenses)\b/i },
  { key: 'achievements', regex: /^(achievements|awards|honors|honours|accomplishments)\b/i },
  { key: 'links', regex: /^(links|portfolio|profiles)\b/i },
];

export async function extractTextFromFile(file: File): Promise<{
  text: string;
  fileType: 'pdf' | 'docx' | 'txt';
  isLikelyScanned: boolean;
  warnings: string[];
}> {
  const lower = file.name.toLowerCase();
  const warnings: string[] = [];

  if (file.size === 0) {
    throw new Error('The selected file is empty. Please choose a non-empty PDF, DOCX, or TXT resume.');
  }

  if (lower.endsWith('.pdf') || file.type === 'application/pdf') {
    try {
      const buffer = await file.arrayBuffer();
      const loadingTask = pdfjsLib.getDocument({ data: buffer });
      const pdf = await loadingTask.promise;
      const pages: string[] = [];

      for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
        const page = await pdf.getPage(pageNum);
        const content = await page.getTextContent();
        const lines: string[] = [];
        let lastY: number | null = null;
        let currentLine = '';

        for (const item of content.items) {
          if ('str' in item) {
            const y = Array.isArray(item.transform) ? item.transform[5] : null;
            if (lastY !== null && y !== null && Math.abs(y - lastY) > 4) {
              if (currentLine.trim()) lines.push(currentLine.trim());
              currentLine = item.str;
            } else {
              currentLine += (currentLine && item.str ? ' ' : '') + item.str;
            }
            lastY = y;
          }
        }
        if (currentLine.trim()) lines.push(currentLine.trim());
        pages.push(lines.join('\n'));
      }

      const fullText = pages.join('\n\n').trim();
      const isLikelyScanned = fullText.replace(/\s+/g, '').length < 40;
      if (isLikelyScanned) {
        warnings.push(
          'Very little selectable text was found in this PDF. It may be a scanned image-based resume; please review or paste your resume text manually.'
        );
      }

      return { text: fullText, fileType: 'pdf', isLikelyScanned, warnings };
    } catch {
      throw new Error(
        'Could not read this PDF locally (it may be corrupted or password-protected). Please paste your resume text manually.'
      );
    }
  }

  if (
    lower.endsWith('.docx') ||
    file.type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ) {
    try {
      const buffer = await file.arrayBuffer();
      const result = await mammoth.extractRawText({ arrayBuffer: buffer });
      const fullText = (result.value || '').trim();
      const isLikelyScanned = fullText.replace(/\s+/g, '').length < 25;
      if (result.messages?.length) {
        warnings.push('Some formatting notes were skipped during plain-text DOCX extraction.');
      }
      if (isLikelyScanned) {
        warnings.push('The DOCX file contained very little readable text. Please use manual entry if needed.');
      }
      return { text: fullText, fileType: 'docx', isLikelyScanned, warnings };
    } catch {
      throw new Error(
        'Could not parse this DOCX document locally. Please verify the file is a valid .docx or paste your resume text manually.'
      );
    }
  }

  if (lower.endsWith('.txt') || file.type.startsWith('text/')) {
    const fullText = (await file.text()).trim();
    const isLikelyScanned = fullText.replace(/\s+/g, '').length < 25;
    if (isLikelyScanned) {
      warnings.push('The text file is very short; please review or complete fields manually.');
    }
    return { text: fullText, fileType: 'txt', isLikelyScanned, warnings };
  }

  throw new Error('Unsupported file type. Please upload a PDF, DOCX, or TXT file, or paste resume text manually.');
}

function splitSections(rawText: string): Record<string, string[]> {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const sections: Record<string, string[]> = { header: [] };
  let currentKey = 'header';

  for (const line of lines) {
    const cleanedHeading = line.replace(/[:\-–|]+$/, '').trim();
    const matched = SECTION_PATTERNS.find(
      (p) => cleanedHeading.length < 42 && p.regex.test(cleanedHeading)
    );
    if (matched) {
      currentKey = matched.key;
      if (!sections[currentKey]) sections[currentKey] = [];
      continue;
    }
    if (!sections[currentKey]) sections[currentKey] = [];
    sections[currentKey].push(line);
  }

  return sections;
}

function matchKeywordList(text: string, dictionary: string[]): string[] {
  const found: string[] = [];
  for (const item of dictionary) {
    const escaped = item.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`(^|[^a-zA-Z0-9])${escaped}($|[^a-zA-Z0-9])`, 'i');
    if (regex.test(text)) {
      found.push(item);
    }
  }
  return Array.from(new Set(found));
}

function extractUrls(text: string): string[] {
  const matches = text.match(/https?:\/\/[^\s),;>]+/gi) || [];
  return Array.from(
    new Set(
      matches
        .map((u) => u.replace(/[.,;]+$/, ''))
        .filter((u) => {
          try {
            const parsed = new URL(u);
            return parsed.protocol === 'http:' || parsed.protocol === 'https:';
          } catch {
            return false;
          }
        })
    )
  );
}

const NON_NAME_HEADER_LINES = /^(curriculum vitae|resume|cv|portfolio|contact details|personal details|b\.?tech|m\.?tech|b\.?e\.?|bengaluru|mumbai|delhi|hyderabad|chennai|pune|india)$/i;

function extractNameCandidate(headerLines: string[]): string {
  for (const line of headerLines.slice(0, 5)) {
    const withoutContact = line
      .replace(/\S+@\S+\.\S+/g, '')
      .replace(/https?:\/\/\S+/g, '')
      .replace(/[\+\d][\d\s\-()]{6,}/g, '')
      .replace(/[|•·]/g, ' ')
      .trim();
    if (!withoutContact || NON_NAME_HEADER_LINES.test(withoutContact)) continue;
    const words = withoutContact.split(/\s+/).filter(Boolean);
    if (
      words.length >= 2 &&
      words.length <= 4 &&
      words.every((w) => /^[A-Za-z][A-Za-z.'-]*$/.test(w))
    ) {
      return words.join(' ');
    }
  }
  return '';
}

function extractProjects(projectLines: string[]): ProjectItem[] {
  if (!projectLines.length) return [];
  const items: ProjectItem[] = [];
  let currentTitle = '';
  let currentDesc: string[] = [];

  const flush = () => {
    if (!currentTitle) return;
    const combined = `${currentTitle} ${currentDesc.join(' ')}`;
    items.push({
      id: `proj_${items.length + 1}`,
      title: currentTitle.replace(/^[•\-*]\s*/, '').slice(0, 90),
      type: /thesis|research|paper|course|lab/i.test(combined) ? 'academic' : 'personal',
      description: currentDesc.join(' ').slice(0, 320),
      technologies: matchKeywordList(combined, [...KNOWN_LANGUAGES, ...KNOWN_TECHNOLOGIES]),
    });
  };

  for (const line of projectLines) {
    const isBullet = /^[•\-*]/.test(line);
    if (!isBullet && line.length < 85 && currentTitle && currentDesc.length > 0) {
      flush();
      currentTitle = line;
      currentDesc = [];
    } else if (!currentTitle) {
      currentTitle = line;
    } else if (isBullet && !currentDesc.length && currentTitle.length > 60) {
      currentDesc.push(line.replace(/^[•\-*]\s*/, ''));
    } else {
      currentDesc.push(line.replace(/^[•\-*]\s*/, ''));
    }
  }
  flush();
  return items.slice(0, 6);
}

function extractExperiences(expLines: string[]): {
  experiences: ExperienceItem[];
  companies: string[];
} {
  if (!expLines.length) return { experiences: [], companies: [] };
  const experiences: ExperienceItem[] = [];
  const companies: string[] = [];

  for (let i = 0; i < expLines.length; i++) {
    const line = expLines[i];
    if (/^[•\-*]/.test(line)) continue;
    if (line.length > 100) continue;
    const isIntern = /intern/i.test(line);
    const parts = line.split(/\s+at\s+|\s*[|@–—,-]\s*/i).map((p) => p.trim()).filter(Boolean);
    if (parts.length >= 2 || isIntern) {
      const role = parts[0] || line;
      const organization = parts[1] || '';
      if (organization && organization.length < 60 && !/\d{4}/.test(organization)) {
        companies.push(organization);
      }
      const nextLine = expLines[i + 1] && /^[•\-*]/.test(expLines[i + 1])
        ? expLines[i + 1].replace(/^[•\-*]\s*/, '')
        : '';

      experiences.push({
        id: `exp_${experiences.length + 1}`,
        role: role.slice(0, 80),
        organization: organization.slice(0, 80),
        type: isIntern ? 'internship' : 'work',
        duration: '',
        highlights: nextLine.slice(0, 240),
      });
    }
  }

  return {
    experiences: experiences.slice(0, 6),
    companies: Array.from(new Set(companies)).slice(0, 8),
  };
}

export function parseResumeText(
  rawText: string,
  fileName: string,
  fileType: 'pdf' | 'docx' | 'txt' | 'manual',
  isLikelyScanned = false,
  warnings: string[] = []
): ResumeExtractionResult {
  const sections = splitSections(rawText);
  const provenance: Record<string, ProvenanceSource> = {};

  const name = extractNameCandidate(sections.header || []);
  if (name) provenance.name = 'extracted';

  const summary = (sections.summary || []).join(' ').slice(0, 450);
  if (summary) provenance.summary = 'extracted';

  const educationLines = sections.education || [];
  const education = educationLines.join('; ').slice(0, 300);
  if (education) provenance.education = 'extracted';

  const matchedInstitutions = matchKeywordList(rawText, KNOWN_INSTITUTIONS);
  const institution = matchedInstitutions[0] || '';
  if (institution) provenance.institution = 'extracted';

  const degreeMatch = rawText.match(
    /\b(B\.?Tech|B\.?E\.?|M\.?Tech|M\.?S\.?|B\.?Sc|M\.?Sc|MBA|Ph\.?D|Bachelor(?:'s)? of [A-Za-z\s]+|Master(?:'s)? of [A-Za-z\s]+)\b[^;\n]*/i
  );
  const degree = degreeMatch ? degreeMatch[0].trim().slice(0, 90) : '';
  if (degree) provenance.degree = 'extracted';

  const programming_languages = matchKeywordList(rawText, KNOWN_LANGUAGES);
  if (programming_languages.length) provenance.programming_languages = 'extracted';

  const technologies = matchKeywordList(rawText, KNOWN_TECHNOLOGIES);
  if (technologies.length) provenance.technologies = 'extracted';

  const skillSectionTokens = (sections.skills || [])
    .join(', ')
    .split(/[,;|•]/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 2 && s.length <= 40);

  const technical_skills = Array.from(
    new Set([...technologies, ...skillSectionTokens])
  ).slice(0, 25);
  if (technical_skills.length) provenance.technical_skills = 'extracted';

  const { experiences, companies } = extractExperiences(sections.experience || []);
  if (experiences.length) provenance.experiences = 'extracted';
  if (companies.length) provenance.previous_companies = 'extracted';

  const projects = extractProjects(sections.projects || []);
  if (projects.length) provenance.projects = 'extracted';

  const research_interests = (sections.research || [])
    .join(', ')
    .split(/[,;|•]/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 3 && s.length <= 60)
    .slice(0, 10);
  if (research_interests.length) provenance.research_interests = 'extracted';

  const certifications = (sections.certifications || [])
    .map((s) => s.replace(/^[•\-*]\s*/, '').trim())
    .filter(Boolean)
    .slice(0, 8);
  if (certifications.length) provenance.certifications = 'extracted';

  const achievements = (sections.achievements || [])
    .map((s) => s.replace(/^[•\-*]\s*/, '').trim())
    .filter(Boolean)
    .slice(0, 8);
  if (achievements.length) provenance.achievements = 'extracted';

  const portfolio_links = extractUrls(rawText).slice(0, 6);
  if (portfolio_links.length) provenance.portfolio_links = 'extracted';

  return {
    rawText,
    fileName,
    fileType,
    isLikelyScanned,
    warnings,
    extractedProfile: {
      name,
      summary,
      education,
      institution,
      degree,
      technical_skills,
      programming_languages,
      technologies,
      previous_companies: companies,
      experiences,
      projects,
      research_interests,
      certifications,
      achievements,
      portfolio_links,
      resume_file_name: fileName,
      resume_raw_text: rawText,
    },
    fieldProvenance: provenance,
  };
}
