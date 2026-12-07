import type {
  EmailEvidenceLink,
  EmailPurpose,
  EmailQualityIssue,
  EmailQualityReport,
  EmailTone,
  FounderRecommendation,
  FounderRecord,
  OutreachRecord,
  StartupRecord,
  UserProfile,
} from '@/src/types';

export interface GeneratedEmailResult {
  subject: string;
  body: string;
  evidence_used: EmailEvidenceLink[];
}

export const EMAIL_PURPOSE_LABELS: Record<EmailPurpose, string> = {
  internship_enquiry: 'Internship enquiry',
  full_time_enquiry: 'Full-time opportunity enquiry',
  research_collaboration: 'Research collaboration',
  professional_networking: 'Professional networking',
  informational_conversation: 'Informational conversation',
};

export const EMAIL_TONE_LABELS: Record<EmailTone, string> = {
  professional: 'Professional',
  concise: 'Concise',
  conversational: 'Conversational',
};

export function generateEvidenceGroundedEmail(params: {
  profile: UserProfile;
  founder: FounderRecord;
  startup: StartupRecord;
  recommendation?: FounderRecommendation;
  purpose: EmailPurpose;
  tone: EmailTone;
}): GeneratedEmailResult {
  const { profile, founder, startup, recommendation, purpose, tone } = params;
  const firstName = founder.founder_name.split(/\s+/)[0] || founder.founder_name;
  const senderName = profile.name.trim() || 'Your Name';
  const evidence: EmailEvidenceLink[] = [];

  const matchedSkills = recommendation?.matched_skills?.length
    ? recommendation.matched_skills.slice(0, 3)
    : profile.technical_skills.slice(0, 3);

  const primaryTech =
    startup.technologies[0] || founder.expertise[0] || startup.industry;

  const nonEmptyProjects = profile.projects.filter((p) => p.title.trim());
  const projectTitle =
    recommendation?.relevant_projects?.[0] || nonEmptyProjects[0]?.title || '';
  const projectDesc = nonEmptyProjects.find((p) => p.title === projectTitle)?.description || '';

  const introDetails = [profile.degree, profile.institution].filter(Boolean).join(' at ');
  const introLine = introDetails
    ? `I am ${senderName}, pursuing ${introDetails}.`
    : profile.summary
      ? `I am ${senderName} (${profile.summary.split('.')[0]}).`
      : `I am ${senderName}, reaching out regarding your work at ${startup.company_name}.`;

  if (introDetails) {
    evidence.push({
      claim: `Academic background: ${introDetails}`,
      evidence_source: 'Confirmed User Profile (degree & institution)',
    });
  }

  evidence.push({
    claim: `${startup.company_name} focus on ${primaryTech}`,
    evidence_source: `Startups Database (${startup.startup_id}: technologies / industry)`,
  });

  const sharedConnection = recommendation?.background_connections?.[0];
  if (sharedConnection) {
    evidence.push({
      claim: sharedConnection,
      evidence_source: `Verified overlap between User Profile and ${founder.founder_id}`,
    });
  }

  if (matchedSkills.length) {
    evidence.push({
      claim: `Skill alignment: ${matchedSkills.join(', ')}`,
      evidence_source: 'Confirmed User Profile skills matched against company technologies',
    });
  }

  if (projectTitle) {
    evidence.push({
      claim: `Project cited: ${projectTitle}`,
      evidence_source: 'Confirmed User Profile projects',
    });
  }

  // Greeting
  const greeting = tone === 'professional' ? `Dear ${firstName},` : `Hi ${firstName},`;

  // Reason / connection sentence
  let hookSentence = '';
  if (sharedConnection && !sharedConnection.startsWith('Marked by you')) {
    hookSentence = `I noticed our shared background (${sharedConnection.replace('Shared academic institution: ', '')}) and have been following ${startup.company_name}'s work in ${primaryTech}.`;
  } else {
    hookSentence = `I have been following ${startup.company_name}'s work in ${primaryTech} and your perspective as ${founder.founder_role}.`;
  }

  // Evidence sentence
  let proofSentence = '';
  const validExperiences = profile.experiences.filter((e) => e.role.trim());
  if (projectTitle && matchedSkills.length) {
    proofSentence = `Recently, I built "${projectTitle}" using ${matchedSkills.join(', ')}${projectDesc ? `—${projectDesc.split('.')[0].charAt(0).toLowerCase() + projectDesc.split('.')[0].slice(1)}` : ''}.`;
  } else if (matchedSkills.length) {
    proofSentence = `My recent hands-on work focuses on ${matchedSkills.join(', ')}, which closely connects with ${startup.company_name}'s technical direction.`;
  } else if (validExperiences[0]) {
    const exp = validExperiences[0];
    proofSentence = `Previously, I worked as ${exp.role}${exp.organization ? ` at ${exp.organization}` : ''}.`;
  } else {
    proofSentence = `I am keen to apply my engineering foundation to practical problems in ${startup.industry}.`;
  }

  // Purpose-specific CTA
  let ctaSentence = '';
  let subject = '';

  switch (purpose) {
    case 'internship_enquiry':
      subject = `${startup.company_name} — Internship enquiry (${matchedSkills[0] || startup.industry})`;
      ctaSentence =
        tone === 'concise'
          ? `Could we connect briefly about potential internship opportunities on your ${primaryTech} team?`
          : `I would be grateful for a brief conversation on whether there may be an internship opportunity to contribute to ${startup.company_name}'s ${primaryTech} initiatives.`;
      break;
    case 'full_time_enquiry':
      subject = `Full-time engineering interest — ${startup.company_name}`;
      ctaSentence =
        tone === 'concise'
          ? `Are there upcoming full-time roles in ${primaryTech} where my background could add value?`
          : `If your team is considering early-career engineers for upcoming roles in ${primaryTech}, I would welcome the chance to share my work and learn more.`;
      break;
    case 'research_collaboration':
      subject = `Applied research collaboration — ${primaryTech} at ${startup.company_name}`;
      ctaSentence = `Would you be open to a short exchange on applied research problems or collaborative projects in ${primaryTech}?`;
      break;
    case 'professional_networking':
      subject = `Connecting regarding ${primaryTech} at ${startup.company_name}`;
      ctaSentence = `I would value connecting briefly to learn from your experience scaling ${startup.company_name} in ${startup.industry}.`;
      break;
    case 'informational_conversation':
      subject = `Quick question on ${startup.company_name}'s ${primaryTech} work`;
      ctaSentence = `If you have 10 minutes in the coming weeks, I would appreciate learning how your team approaches ${primaryTech} challenges.`;
      break;
  }

  const signOff = tone === 'conversational' ? `Best,\n${senderName}` : `Sincerely,\n${senderName}`;

  let bodyParagraphs: string[];
  if (tone === 'concise') {
    bodyParagraphs = [
      greeting,
      `${introLine} ${hookSentence}`,
      `${proofSentence} ${ctaSentence}`,
      signOff,
    ];
  } else {
    bodyParagraphs = [
      greeting,
      `${introLine} ${hookSentence}`,
      proofSentence,
      ctaSentence,
      signOff,
    ];
  }

  return {
    subject,
    body: bodyParagraphs.join('\n\n'),
    evidence_used: evidence,
  };
}

export function evaluateEmailQuality(params: {
  subject: string;
  body: string;
  founder: FounderRecord;
  startup: StartupRecord;
  profile: UserProfile;
  recommendation?: FounderRecommendation;
  existingOutreach: OutreachRecord[];
  allFounders?: FounderRecord[];
}): EmailQualityReport {
  const {
    subject,
    body,
    founder,
    startup,
    profile,
    recommendation,
    existingOutreach,
    allFounders = [],
  } = params;

  const issues: EmailQualityIssue[] = [];
  const passed: string[] = [];

  const trimmedSubject = subject.trim();
  const trimmedBody = body.trim();
  const words = trimmedBody.split(/\s+/).filter(Boolean);
  const wordCount = words.length;

  // 1. Missing subject
  if (!trimmedSubject) {
    issues.push({
      id: 'missing_subject',
      severity: 'error',
      check: 'Subject line',
      message: 'Subject line is empty.',
      suggestion: `Add a clear, specific subject referencing ${startup.company_name} and your purpose.`,
    });
  } else {
    passed.push('Subject line present');
  }

  // 2. Recipient name accuracy
  const firstName = founder.founder_name.split(/\s+/)[0]?.toLowerCase() || '';
  const bodyLower = trimmedBody.toLowerCase();
  const wrongFounderMentioned = allFounders.find((other) => {
    if (other.founder_id === founder.founder_id || other.founder_name.length <= 4) return false;
    const escaped = other.founder_name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`\\b${escaped}\\b`, 'i').test(trimmedBody);
  });

  if (wrongFounderMentioned) {
    issues.push({
      id: 'wrong_recipient',
      severity: 'error',
      check: 'Recipient name',
      message: `Body appears to mention another founder (${wrongFounderMentioned.founder_name}) instead of ${founder.founder_name}.`,
      suggestion: `Update the greeting to address ${founder.founder_name}.`,
    });
  } else if (
    firstName &&
    !new RegExp(`\\b${firstName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(trimmedBody)
  ) {
    issues.push({
      id: 'missing_recipient_name',
      severity: 'warning',
      check: 'Recipient name',
      message: `Founder's first name (${founder.founder_name.split(/\s+/)[0]}) does not appear in the email body.`,
      suggestion: `Begin with a personalised greeting such as "Hi ${founder.founder_name.split(/\s+/)[0]},".`,
    });
  } else {
    passed.push('Recipient name verified');
  }

  // 3. Length check (target 70-120 words)
  if (wordCount > 150) {
    issues.push({
      id: 'excessive_length',
      severity: 'warning',
      check: 'Word count',
      message: `Draft is ${wordCount} words (recommended target: 70–120 words).`,
      suggestion: 'Trim background details to keep the founder outreach concise and scannable.',
    });
  } else if (wordCount < 35) {
    issues.push({
      id: 'too_short',
      severity: 'warning',
      check: 'Word count',
      message: `Draft is only ${wordCount} words, which may lack enough context.`,
      suggestion: 'Include a brief introduction and one concrete project or skill alignment.',
    });
  } else {
    passed.push(`Concise length (${wordCount} words)`);
  }

  // 4. Introduction check
  const hasIntro =
    /\b(i am|i'm|my name is|pursuing|studying|graduated|engineer|student|developer|researcher)\b/i.test(
      trimmedBody
    ) || (profile.name && bodyLower.includes(profile.name.toLowerCase()));
  if (!hasIntro) {
    issues.push({
      id: 'missing_intro',
      severity: 'warning',
      check: 'Introduction',
      message: 'No clear self-introduction detected.',
      suggestion: 'Briefly state who you are (name, academic background, or current focus).',
    });
  } else {
    passed.push('Clear sender introduction');
  }

  // 5. Personalisation check
  const companyMentioned = bodyLower.includes(startup.company_name.toLowerCase());
  const techMentioned = [...startup.technologies, ...founder.expertise, startup.industry].some(
    (term) => term && bodyLower.includes(term.toLowerCase())
  );
  if (!companyMentioned && !techMentioned) {
    issues.push({
      id: 'missing_personalisation',
      severity: 'warning',
      check: 'Personalisation',
      message: `Draft does not reference ${startup.company_name} or its domain (${startup.industry}).`,
      suggestion: `Mention ${startup.company_name} and at least one documented technology (${startup.technologies[0] || startup.industry}).`,
    });
  } else {
    passed.push('Company & domain personalisation present');
  }

  // 6. Call to action check
  const hasCta =
    /\?/.test(trimmedBody) ||
    /\b(connect|chat|call|conversation|discuss|opportunity|open to|minutes|grateful|welcome)\b/i.test(
      trimmedBody
    );
  if (!hasCta) {
    issues.push({
      id: 'missing_cta',
      severity: 'warning',
      check: 'Call to action',
      message: 'No clear next step or call to action detected.',
      suggestion: 'End with one polite, low-friction ask (e.g. a 10-minute chat or enquiry about opportunities).',
    });
  } else {
    passed.push('Clear call to action');
  }

  // 7. Unresolved placeholders
  const placeholderMatches = trimmedBody.match(/(\{\{[^}]+\}\}|\[[A-Z\s_]{2,}\]|<[^>]+>|\bTBD\b|\bTODO\b|Your Name)/g);
  const subjectPlaceholders = trimmedSubject.match(/(\{\{[^}]+\}\}|\[[A-Z\s_]{2,}\]|<[^>]+>|\bTBD\b)/g);
  if (placeholderMatches || subjectPlaceholders) {
    issues.push({
      id: 'unresolved_placeholders',
      severity: 'error',
      check: 'Unresolved placeholders',
      message: `Found placeholder text: ${[...(placeholderMatches || []), ...(subjectPlaceholders || [])].join(', ')}.`,
      suggestion: 'Replace all placeholder tokens with confirmed facts before approving.',
    });
  } else {
    passed.push('No unresolved placeholders');
  }

  // 8. Unsupported factual claims check
  const claimsSharedBg = /\b(fellow alumnus|same college|mutual connection|our shared background|both attended)\b/i.test(
    trimmedBody
  );
  if (claimsSharedBg && !(recommendation?.background_connections?.length)) {
    issues.push({
      id: 'unsupported_connection_claim',
      severity: 'error',
      check: 'Evidence grounding',
      message: 'Draft claims a shared academic or professional connection not supported by the database.',
      suggestion: 'Remove unsupported connection claims and personalise on technical relevance instead.',
    });
  } else {
    passed.push('No unsupported connection claims');
  }

  // 9. Duplicate outreach check
  const priorForFounder = existingOutreach.filter(
    (r) =>
      r.founder_id === founder.founder_id &&
      ['test_attempted', 'test_receipt_confirmed', 'reply_manually_recorded', 'follow_up_planned'].includes(
        r.status
      )
  );
  if (priorForFounder.length > 0) {
    issues.push({
      id: 'duplicate_outreach',
      severity: 'info',
      check: 'Outreach history',
      message: `You already have ${priorForFounder.length} logged outreach record(s) for ${founder.founder_name}.`,
      suggestion: 'Check Outreach Tracker before creating another follow-up.',
    });
  }

  // 10. Contact availability transparency
  if (founder.verification_status === 'contact_unavailable' || !founder.contact_email) {
    issues.push({
      id: 'contact_unavailable',
      severity: 'info',
      check: 'Contact evidence',
      message: `No direct email is publicly documented for ${founder.founder_name}.`,
      suggestion: startup.careers_url
        ? `In real-world outreach, use the official careers portal (${startup.careers_url}). For this assignment, proceed with safe self-addressed test mode.`
        : 'In assignment test mode, you can still approve and send a safe self-addressed test email to your own address.',
    });
  } else {
    passed.push(`Public ${founder.contact_type.replace('_', ' ')} contact documented`);
  }

  const hasError = issues.some((i) => i.severity === 'error');
  const hasWarning = issues.some((i) => i.severity === 'warning');

  return {
    score_label: hasError ? 'Action required' : hasWarning ? 'Needs attention' : 'Ready for review',
    word_count: wordCount,
    issues,
    passed_checks: passed,
    evidence_used: recommendation?.personalisation_opportunities
      ? [
          {
            claim: `Target domain: ${startup.industry}${startup.subindustry ? ` / ${startup.subindustry}` : ''}`,
            evidence_source: `${startup.startup_id} (${startup.company_name})`,
          },
          ...(recommendation.matched_skills.length
            ? [
                {
                  claim: `Matched skills: ${recommendation.matched_skills.join(', ')}`,
                  evidence_source: 'Confirmed User Profile',
                },
              ]
            : []),
        ]
      : [],
  };
}
