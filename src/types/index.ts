export type ContactType =
  | 'founder_public'
  | 'recruiting'
  | 'general_company'
  | 'unavailable';

export type VerificationStatus =
  | 'publicly_documented_founder_contact'
  | 'publicly_listed_company_contact'
  | 'contact_unavailable';

export type DomainCheckStatus =
  | 'not_checked'
  | 'mx_configured_mailbox_unverified'
  | 'no_mx_record';

export type RelationshipStatus =
  | 'unknown'
  | 'new_contact'
  | 'company_level_connection'
  | 'existing_professional_connection';

export interface StartupRecord {
  startup_id: string;
  company_name: string;
  website: string;
  industry: string;
  subindustry: string;
  locations: string[];
  company_description: string;
  company_stage: string; // e.g., "Acquired / mature", "Mature startup-origin", or "" (unknown)
  technologies: string[];
  careers_url: string;
  why_i_selected: string;
  source_urls: string[];
  last_checked: string;
  user_edited?: boolean;
}

export interface FounderRecord {
  founder_id: string;
  startup_id: string;
  founder_name: string;
  founder_role: string;
  professional_bio: string;
  education: string[];
  previous_companies: string[];
  expertise: string[];
  professional_interests: string[];
  public_profile_url: string;
  contact_email: string;
  contact_type: ContactType;
  contact_source_url: string;
  verification_status: VerificationStatus;
  domain_check_status: DomainCheckStatus;
  domain_check_date?: string;
  domain_check_notes?: string;
  verification_date: string;
  source_urls: string[];
  relationship_status: RelationshipStatus;
  user_edited?: boolean;
}

export interface ProjectItem {
  id: string;
  title: string;
  type: 'academic' | 'personal' | 'work';
  description: string;
  technologies: string[];
}

export interface ExperienceItem {
  id: string;
  role: string;
  organization: string;
  type: 'work' | 'internship';
  duration: string;
  highlights: string;
}

export type OpportunityGoal =
  | 'internship'
  | 'full_time'
  | 'research_collaboration'
  | 'professional_networking';

export type ProvenanceSource = 'extracted' | 'user_confirmed' | 'manual';

export interface UserProfile {
  id: string;
  name: string;
  headline: string;
  summary: string;
  education: string;
  institution: string;
  degree: string;
  technical_skills: string[];
  programming_languages: string[];
  technologies: string[];
  previous_companies: string[];
  experiences: ExperienceItem[];
  projects: ProjectItem[];
  research_interests: string[];
  certifications: string[];
  achievements: string[];
  portfolio_links: string[];
  preferred_industries: string[];
  preferred_cities: string[];
  preferred_roles: string[];
  opportunity_goals: OpportunityGoal[];
  resume_file_name?: string;
  resume_raw_text?: string;
  field_provenance: Record<string, ProvenanceSource>;
  confirmed_at?: string;
  updated_at: string;
}

export interface RecommendationWeights {
  skills_and_projects: number; // default 0.35
  industry_and_interests: number; // default 0.25
  career_goal: number; // default 0.20
  background_connections: number; // default 0.10
  location_preference: number; // default 0.10
}

export interface ScoreBreakdown {
  skills_and_projects: number; // 0-100
  industry_and_interests: number; // 0-100
  career_goal: number; // 0-100
  background_connections: number; // 0-100
  location_preference: number; // 0-100
}

export interface FounderRecommendation {
  founder_id: string;
  startup_id: string;
  founder: FounderRecord;
  startup: StartupRecord;
  overall_score: number; // 0-100 relative relevance
  component_scores: ScoreBreakdown;
  semantic_similarity: number; // 0-1
  matching_mode: 'semantic_onnx' | 'tfidf_fallback';
  matched_skills: string[];
  relevant_projects: string[];
  industry_alignment: string;
  career_goal_alignment: string;
  background_connections: string[];
  supporting_sources: string[];
  evidence_coverage: number; // 0-100 percentage of documented fields available
  missing_information: string[];
  explanation: string;
  strongest_reason: string;
  personalisation_opportunities: string[];
}

export type EmailPurpose =
  | 'internship_enquiry'
  | 'full_time_enquiry'
  | 'research_collaboration'
  | 'professional_networking'
  | 'informational_conversation';

export type EmailTone = 'professional' | 'concise' | 'conversational';

export type EmailApprovalStatus =
  | 'draft_created'
  | 'reviewed'
  | 'approved'
  | 'email_client_opened'
  | 'test_send_attempted'
  | 'test_receipt_confirmed';

export interface DraftVersion {
  id: string;
  subject: string;
  body: string;
  purpose: EmailPurpose;
  tone: EmailTone;
  saved_at: string;
  source: 'template' | 'manual_edit';
}

export interface EmailEvidenceLink {
  claim: string;
  evidence_source: string;
}

export interface EmailQualityIssue {
  id: string;
  severity: 'error' | 'warning' | 'info';
  check: string;
  message: string;
  suggestion: string;
}

export interface EmailQualityReport {
  score_label: 'Ready for review' | 'Needs attention' | 'Action required';
  word_count: number;
  issues: EmailQualityIssue[];
  passed_checks: string[];
  evidence_used: EmailEvidenceLink[];
}

export interface EmailDraft {
  id: string;
  founder_id: string;
  startup_id: string;
  purpose: EmailPurpose;
  tone: EmailTone;
  subject: string;
  body: string;
  is_manually_edited: boolean;
  status: EmailApprovalStatus;
  self_test_email?: string;
  evidence_used: EmailEvidenceLink[];
  history: DraftVersion[];
  created_at: string;
  reviewed_at?: string;
  approved_at?: string;
  updated_at: string;
}

export type OutreachStatus =
  | 'saved'
  | 'draft_created'
  | 'reviewed'
  | 'approved'
  | 'test_attempted'
  | 'test_receipt_confirmed'
  | 'reply_manually_recorded'
  | 'follow_up_planned'
  | 'closed';

export interface OutreachActivityEvent {
  id: string;
  timestamp: string;
  actor: 'system' | 'user';
  event: string;
  details?: string;
}

export interface OutreachRecord {
  id: string;
  founder_id: string;
  startup_id: string;
  draft_id?: string;
  subject: string;
  purpose: EmailPurpose;
  status: OutreachStatus;
  notes: string;
  follow_up_date?: string;
  created_at: string;
  reviewed_at?: string;
  last_activity_at: string;
  history: OutreachActivityEvent[];
}

export interface EmbeddingCacheEntry {
  key: string;
  text_hash: string;
  vector: number[];
  model_id: string;
  updated_at: string;
}

export interface AppSettings {
  id: string;
  initial_seed_done: boolean;
  weights: RecommendationWeights;
  preferred_matching_mode: 'auto' | 'tfidf_only';
  default_self_test_email: string;
  updated_at: string;
}
