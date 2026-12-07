import {
  computeTfIdfSimilarity,
  cosineSimilarity,
  getOrComputeEmbedding,
  loadEmbeddingPipeline,
  tokeniseText,
} from '@/src/services/embeddingEngine/embeddingEngine';
import type {
  FounderRecommendation,
  FounderRecord,
  RecommendationWeights,
  ScoreBreakdown,
  StartupRecord,
  UserProfile,
} from '@/src/types';

export function normaliseWeights(weights: RecommendationWeights): RecommendationWeights {
  const sum =
    weights.skills_and_projects +
    weights.industry_and_interests +
    weights.career_goal +
    weights.background_connections +
    weights.location_preference;

  if (sum <= 0) {
    return {
      skills_and_projects: 0.35,
      industry_and_interests: 0.25,
      career_goal: 0.2,
      background_connections: 0.1,
      location_preference: 0.1,
    };
  }

  return {
    skills_and_projects: weights.skills_and_projects / sum,
    industry_and_interests: weights.industry_and_interests / sum,
    career_goal: weights.career_goal / sum,
    background_connections: weights.background_connections / sum,
    location_preference: weights.location_preference / sum,
  };
}

export function buildUserProfileText(profile: UserProfile): string {
  const parts: string[] = [];
  if (profile.summary) parts.push(`Summary: ${profile.summary}`);
  if (profile.institution || profile.degree || profile.education) {
    parts.push(`Education: ${[profile.institution, profile.degree, profile.education].filter(Boolean).join(', ')}`);
  }
  const allSkills = Array.from(
    new Set([
      ...profile.technical_skills,
      ...profile.programming_languages,
      ...profile.technologies,
    ])
  );
  if (allSkills.length) parts.push(`Skills: ${allSkills.join(', ')}`);
  if (profile.projects.length) {
    parts.push(
      `Projects: ${profile.projects
        .map((p) => `${p.title} (${p.technologies.join(', ')}): ${p.description}`)
        .join('; ')}`
    );
  }
  if (profile.experiences.length) {
    parts.push(
      `Experience: ${profile.experiences
        .map((e) => `${e.role} at ${e.organization}: ${e.highlights}`)
        .join('; ')}`
    );
  }
  if (profile.research_interests.length) {
    parts.push(`Research interests: ${profile.research_interests.join(', ')}`);
  }
  if (profile.preferred_industries.length) {
    parts.push(`Preferred industries: ${profile.preferred_industries.join(', ')}`);
  }
  if (profile.preferred_roles.length) {
    parts.push(`Preferred roles: ${profile.preferred_roles.join(', ')}`);
  }
  if (profile.opportunity_goals.length) {
    parts.push(`Career goals: ${profile.opportunity_goals.join(', ')}`);
  }
  return parts.join('\n');
}

export function buildFounderStartupText(founder: FounderRecord, startup: StartupRecord): string {
  return [
    `${founder.founder_name}, ${founder.founder_role} at ${startup.company_name}`,
    `Industry: ${startup.industry} ${startup.subindustry ? `(${startup.subindustry})` : ''}`,
    `Location: ${startup.locations.join(', ')}`,
    `Company description: ${startup.company_description}`,
    startup.technologies.length ? `Technologies: ${startup.technologies.join(', ')}` : '',
    founder.expertise.length ? `Expertise: ${founder.expertise.join(', ')}` : '',
    founder.professional_interests.length
      ? `Interests: ${founder.professional_interests.join(', ')}`
      : '',
    founder.education.length ? `Education: ${founder.education.join(', ')}` : '',
    founder.previous_companies.length
      ? `Previous companies: ${founder.previous_companies.join(', ')}`
      : '',
    startup.why_i_selected ? `Context: ${startup.why_i_selected}` : '',
  ]
    .filter(Boolean)
    .join('\n');
}

function overlapMatches(userTerms: string[], targetText: string): string[] {
  const targetLower = targetText.toLowerCase();
  const targetTokens = new Set(tokeniseText(targetText));
  const matched: string[] = [];

  for (const term of userTerms) {
    const clean = term.trim();
    if (!clean) continue;
    const lower = clean.toLowerCase();
    if (targetLower.includes(lower)) {
      matched.push(clean);
      continue;
    }
    const termTokens = tokeniseText(clean);
    if (termTokens.length > 0 && termTokens.some((t) => t.length > 3 && targetTokens.has(t))) {
      matched.push(clean);
    }
  }
  return Array.from(new Set(matched));
}

function calculateEvidenceCoverage(founder: FounderRecord, startup: StartupRecord): {
  coverage: number;
  missing: string[];
} {
  const checks: Array<{ label: string; present: boolean }> = [
    { label: 'Founder biography', present: Boolean(founder.professional_bio) },
    { label: 'Founder education', present: founder.education.length > 0 },
    { label: 'Previous companies', present: founder.previous_companies.length > 0 },
    { label: 'Technical expertise', present: founder.expertise.length > 0 },
    { label: 'Company stage', present: Boolean(startup.company_stage) },
    { label: 'Careers page URL', present: Boolean(startup.careers_url) },
    {
      label: 'Public contact email',
      present: founder.verification_status !== 'contact_unavailable' && Boolean(founder.contact_email),
    },
  ];

  const presentCount = checks.filter((c) => c.present).length;
  const coverage = Math.round((presentCount / checks.length) * 100);
  const missing = checks.filter((c) => !c.present).map((c) => `${c.label} unavailable`);
  return { coverage, missing };
}

function computeComponentBreakdown(
  profile: UserProfile,
  founder: FounderRecord,
  startup: StartupRecord,
  semanticSim: number,
  matchingMode: 'semantic_onnx' | 'tfidf_fallback'
): {
  scores: ScoreBreakdown;
  matchedSkills: string[];
  relevantProjects: string[];
  industryAlignment: string;
  careerGoalAlignment: string;
  backgroundConnections: string[];
  personalisationOpportunities: string[];
} {
  const userSkills = Array.from(
    new Set([
      ...profile.technical_skills,
      ...profile.programming_languages,
      ...profile.technologies,
      ...profile.research_interests,
    ])
  );

  const founderTargetText = [
    startup.company_description,
    startup.technologies.join(' '),
    startup.why_i_selected,
    founder.expertise.join(' '),
    founder.professional_interests.join(' '),
    founder.professional_bio,
  ].join(' ');

  const matchedSkills = overlapMatches(userSkills, founderTargetText);

  const relevantProjects = profile.projects
    .filter((proj) => proj.title.trim())
    .filter((proj) => {
      const projText = `${proj.title} ${proj.description} ${proj.technologies.join(' ')}`;
      const projTokens = tokeniseText(projText);
      const targetTokens = new Set(tokeniseText(founderTargetText));
      const shared = projTokens.filter((t) => t.length > 3 && targetTokens.has(t));
      return shared.length >= 1;
    })
    .map((p) => p.title);

  const hasSubstantiveProfile = Boolean(
    userSkills.length ||
      profile.projects.some((p) => p.title.trim()) ||
      profile.experiences.some((e) => e.role.trim()) ||
      profile.summary.trim()
  );

  // 1. Technical skills & projects (0-100): blends semantic similarity and explicit overlap
  const skillCoverageRatio = userSkills.length
    ? Math.min(1, matchedSkills.length / Math.min(5, userSkills.length))
    : 0;
  const projectBonus = profile.projects.length
    ? Math.min(20, relevantProjects.length * 10)
    : 0;
  const semanticMultiplier = matchingMode === 'tfidf_fallback' ? 220 : 135;
  const semanticScaled = Math.min(100, Math.round(semanticSim * semanticMultiplier));
  const skillsScore = !hasSubstantiveProfile
    ? 0
    : userSkills.length || profile.projects.length
      ? Math.min(100, Math.round(semanticScaled * 0.55 + skillCoverageRatio * 45 + projectBonus * 0.5))
      : Math.min(100, semanticScaled);

  // 2. Industry & professional interests (0-100)
  const prefIndustries = profile.preferred_industries.map((i) => i.toLowerCase());
  const startupIndustryLower = startup.industry.toLowerCase();
  const startupSubLower = startup.subindustry.toLowerCase();
  const industryDirectMatch = prefIndustries.some(
    (pref) =>
      startupIndustryLower.includes(pref) ||
      pref.includes(startupIndustryLower) ||
      startupSubLower.includes(pref)
  );
  const interestOverlap = overlapMatches(
    [...profile.research_interests, ...profile.preferred_industries],
    `${startup.industry} ${startup.subindustry} ${startup.company_description} ${founder.expertise.join(' ')}`
  );
  let industryScore = 35; // neutral baseline when user hasn't picked industries yet
  let industryAlignment = `${startup.industry}${startup.subindustry ? ` · ${startup.subindustry}` : ''}`;

  if (prefIndustries.length > 0) {
    if (industryDirectMatch) {
      industryScore = 92;
      industryAlignment = `Direct match with your preferred industry (${startup.industry}${startup.subindustry ? ` / ${startup.subindustry}` : ''})`;
    } else if (interestOverlap.length > 0) {
      industryScore = 72;
      industryAlignment = `Adjacent domain overlap via ${interestOverlap.slice(0, 2).join(', ')}`;
    } else {
      industryScore = Math.min(40, Math.round(semanticSim * (matchingMode === 'tfidf_fallback' ? 85 : 50)));
      industryAlignment = `${startup.industry} (outside your currently selected industry filters)`;
    }
  } else if (interestOverlap.length > 0) {
    industryScore = 78;
    industryAlignment = `Aligns with your interests in ${interestOverlap.slice(0, 2).join(', ')}`;
  }

  // 3. Career goal & opportunity alignment (0-100)
  const goals = profile.opportunity_goals;
  let careerScore = 35;
  const goalReasons: string[] = [];
  if (goals.length > 0) {
    let matchedGoals = 0;
    if (goals.includes('internship') || goals.includes('full_time')) {
      if (startup.careers_url) {
        matchedGoals += 1;
        goalReasons.push('documented careers portal');
      } else {
        matchedGoals += 0.4;
      }
    }
    if (goals.includes('research_collaboration')) {
      const isResearchHeavy = /ai|imaging|deep learning|microscopy|remote sensing|diagnostic|multilingual/i.test(
        `${startup.technologies.join(' ')} ${founder.expertise.join(' ')}`
      );
      if (isResearchHeavy) {
        matchedGoals += 1;
        goalReasons.push('applied R&D engineering domain');
      }
    }
    if (goals.includes('professional_networking')) {
      matchedGoals += 0.7;
      goalReasons.push('relevant leadership profile');
    }
    const goalDenom =
      (goals.includes('internship') || goals.includes('full_time') ? 1 : 0) +
      (goals.includes('research_collaboration') ? 1 : 0) +
      (goals.includes('professional_networking') ? 1 : 0);
    const goalRatio = goalDenom > 0 ? Math.min(1, matchedGoals / goalDenom) : 0.5;
    careerScore = Math.round(35 + goalRatio * 50);
  }
  if (profile.preferred_roles.length) {
    const roleMatch = overlapMatches(
      profile.preferred_roles,
      `${founder.founder_role} ${startup.technologies.join(' ')} ${startup.why_i_selected}`
    );
    if (roleMatch.length) {
      careerScore = Math.min(100, careerScore + 15);
      goalReasons.push(`role alignment (${roleMatch[0]})`);
    }
  }
  careerScore = Math.min(100, careerScore);
  const careerGoalAlignment = goalReasons.length
    ? `Supports ${goals.map((g) => g.replace('_', ' ')).join(', ')} via ${goalReasons.join(' and ')}`
    : 'General early-career alignment based on profile goals';

  // 4. Background & academic connections (0-100)
  // Never invent connections; score strictly when genuinely documented or manually set
  const backgroundConnections: string[] = [];
  let bgScore = 0;

  if (profile.institution && founder.education.length) {
    const userInst = profile.institution.toLowerCase();
    const matchedEdu = founder.education.find(
      (ed) =>
        ed.toLowerCase().includes(userInst) ||
        userInst.includes(ed.toLowerCase().split(',')[0].trim())
    );
    if (matchedEdu) {
      bgScore = 100;
      backgroundConnections.push(`Shared academic institution: ${matchedEdu}`);
    }
  }

  if (profile.previous_companies.length && founder.previous_companies.length) {
    const userComps = profile.previous_companies.map((c) => c.toLowerCase());
    const matchedComp = founder.previous_companies.find((fc) =>
      userComps.some((uc) => fc.toLowerCase().includes(uc) || uc.includes(fc.toLowerCase()))
    );
    if (matchedComp) {
      bgScore = 100;
      backgroundConnections.push(`Shared prior organization: ${matchedComp}`);
    }
  }

  if (founder.relationship_status === 'existing_professional_connection') {
    bgScore = 100;
    backgroundConnections.push('Marked by you as an existing professional connection');
  } else if (founder.relationship_status === 'company_level_connection') {
    bgScore = Math.max(bgScore, 75);
    backgroundConnections.push('Marked by you as a company-level connection');
  }

  // 5. Location preference (0-100)
  const prefCities = profile.preferred_cities.map((c) => c.toLowerCase());
  const startupLocLower = startup.locations.join(' ').toLowerCase();
  let locationScore = 60; // neutral if user hasn't chosen cities
  if (prefCities.length > 0) {
    const exactCityMatch = prefCities.some((c) => startupLocLower.includes(c));
    const indiaWide = startupLocLower.includes('india');
    if (exactCityMatch) {
      locationScore = 100;
    } else if (indiaWide) {
      locationScore = 65;
    } else {
      locationScore = 15;
    }
  }

  const personalisationOpportunities: string[] = [];
  if (matchedSkills.length) {
    personalisationOpportunities.push(
      `Reference your hands-on experience with ${matchedSkills.slice(0, 3).join(', ')} alongside ${startup.company_name}'s focus on ${startup.technologies.slice(0, 2).join(' and ') || startup.industry}.`
    );
  }
  if (relevantProjects.length) {
    personalisationOpportunities.push(
      `Highlight your "${relevantProjects[0]}" project as concrete proof of applied work.`
    );
  }
  if (backgroundConnections.length) {
    personalisationOpportunities.push(
      `Mention the documented connection (${backgroundConnections[0]}).`
    );
  }
  if (startup.why_i_selected) {
    personalisationOpportunities.push(
      `Connect your outreach to their core work: ${startup.why_i_selected}`
    );
  }

  return {
    scores: {
      skills_and_projects: skillsScore,
      industry_and_interests: industryScore,
      career_goal: careerScore,
      background_connections: bgScore,
      location_preference: locationScore,
    },
    matchedSkills,
    relevantProjects,
    industryAlignment,
    careerGoalAlignment,
    backgroundConnections,
    personalisationOpportunities,
  };
}

export async function generateFounderRecommendations(
  profile: UserProfile,
  founders: FounderRecord[],
  startups: StartupRecord[],
  rawWeights: RecommendationWeights,
  preferredMode: 'auto' | 'tfidf_only' = 'auto'
): Promise<FounderRecommendation[]> {
  const weights = normaliseWeights(rawWeights);
  const startupMap = new Map(startups.map((s) => [s.startup_id, s]));
  const paired = founders
    .map((f) => ({ founder: f, startup: startupMap.get(f.startup_id) }))
    .filter((item): item is { founder: FounderRecord; startup: StartupRecord } => Boolean(item.startup));

  const userText = buildUserProfileText(profile);
  const docInputs = paired.map(({ founder, startup }) => ({
    id: founder.founder_id,
    text: buildFounderStartupText(founder, startup),
  }));

  let semanticScores = new Map<string, number>();
  let matchingMode: 'semantic_onnx' | 'tfidf_fallback' = 'tfidf_fallback';

  if (preferredMode !== 'tfidf_only' && userText.trim().length > 0) {
    try {
      const extractor = await loadEmbeddingPipeline();
      const userVec = await getOrComputeEmbedding('user_profile_primary', userText, extractor);
      for (const doc of docInputs) {
        const docVec = await getOrComputeEmbedding(`founder_${doc.id}`, doc.text, extractor);
        semanticScores.set(doc.id, cosineSimilarity(userVec, docVec));
      }
      matchingMode = 'semantic_onnx';
    } catch {
      semanticScores = computeTfIdfSimilarity(userText, docInputs);
      matchingMode = 'tfidf_fallback';
    }
  } else {
    semanticScores = userText.trim()
      ? computeTfIdfSimilarity(userText, docInputs)
      : new Map<string, number>();
    matchingMode = 'tfidf_fallback';
  }

  const recommendations: FounderRecommendation[] = paired.map(({ founder, startup }) => {
    const semSim = semanticScores.get(founder.founder_id) ?? 0;
    const detail = computeComponentBreakdown(profile, founder, startup, semSim, matchingMode);
    const { coverage, missing } = calculateEvidenceCoverage(founder, startup);

    const overall = Math.round(
      detail.scores.skills_and_projects * weights.skills_and_projects +
        detail.scores.industry_and_interests * weights.industry_and_interests +
        detail.scores.career_goal * weights.career_goal +
        detail.scores.background_connections * weights.background_connections +
        detail.scores.location_preference * weights.location_preference
    );

    const reasons: string[] = [];
    if (detail.matchedSkills.length) {
      reasons.push(`Skill overlap in ${detail.matchedSkills.slice(0, 3).join(', ')}`);
    }
    if (detail.scores.industry_and_interests >= 85) {
      reasons.push(`Direct industry fit in ${startup.industry}`);
    }
    if (detail.relevantProjects.length) {
      reasons.push(`Relevant project: ${detail.relevantProjects[0]}`);
    }
    if (detail.backgroundConnections.length) {
      reasons.push(detail.backgroundConnections[0]);
    }
    if (!reasons.length) {
      reasons.push(
        `Semantic alignment (${Math.round(semSim * 100)}%) with ${startup.company_name}'s work in ${startup.industry}`
      );
    }

    const strongestReason = reasons[0];
    const explanation = [
      `${founder.founder_name} (${founder.founder_role} at ${startup.company_name}) aligns with your profile primarily through ${strongestReason.toLowerCase()}.`,
      detail.matchedSkills.length
        ? `Matched technical skills: ${detail.matchedSkills.join(', ')}.`
        : 'No exact keyword overlap in listed skills; scored via semantic & domain alignment.',
      detail.backgroundConnections.length
        ? `Documented connection: ${detail.backgroundConnections.join('; ')}.`
        : 'No shared alma mater or employer documented in available records.',
    ].join(' ');

    const supportingSources = Array.from(
      new Set([...founder.source_urls, ...startup.source_urls].filter(Boolean))
    );

    return {
      founder_id: founder.founder_id,
      startup_id: startup.startup_id,
      founder,
      startup,
      overall_score: Math.max(0, Math.min(100, overall)),
      component_scores: detail.scores,
      semantic_similarity: semSim,
      matching_mode: matchingMode,
      matched_skills: detail.matchedSkills,
      relevant_projects: detail.relevantProjects,
      industry_alignment: detail.industryAlignment,
      career_goal_alignment: detail.careerGoalAlignment,
      background_connections: detail.backgroundConnections,
      supporting_sources: supportingSources,
      evidence_coverage: coverage,
      missing_information: missing,
      explanation,
      strongest_reason: strongestReason,
      personalisation_opportunities: detail.personalisationOpportunities,
    };
  });

  recommendations.sort((a, b) => b.overall_score - a.overall_score);
  return recommendations;
}
