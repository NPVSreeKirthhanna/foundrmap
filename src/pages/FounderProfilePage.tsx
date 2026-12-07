import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Bookmark,
  BookmarkCheck,
  Building2,
  ExternalLink,
  Globe,
  GraduationCap,
  Info,
  Mail,
  ShieldAlert,
} from 'lucide-react';
import { db } from '@/src/database/db';
import { useWorkspace } from '@/src/hooks/useWorkspaceData';
import { InitialsAvatar } from '@/src/components/InitialsAvatar';
import { getContactEvidenceSummary } from '@/src/services/contactValidation/contactValidation';
import { sanitiseUrl } from '@/src/schemas/csvSchemas';
import type { RelationshipStatus } from '@/src/types';

export default function FounderProfilePage() {
  const { founderId } = useParams<{ founderId: string }>();
  const navigate = useNavigate();
  const {
    recommendations,
    savedFounderIds,
    toggleSaveFounder,
    refreshRecommendations,
  } = useWorkspace();

  const [relationshipMsg, setRelationshipMsg] = useState('');

  const rec = recommendations.find((r) => r.founder_id === founderId);

  if (!rec) {
    return (
      <div className="rounded-xl border border-[#E5E4DF] bg-white p-8 text-center">
        <h1 className="text-lg font-semibold text-[#181A18]">Founder record not found</h1>
        <p className="mt-1 text-sm text-[#5C615D]">
          The requested founder ID ({founderId}) could not be found in the local database.
        </p>
        <Link
          to="/app/discover"
          className="mt-4 inline-flex items-center gap-2 rounded-lg bg-[#14452F] px-4 py-2 text-xs font-medium text-white"
        >
          Back to Discover
        </Link>
      </div>
    );
  }

  const { founder, startup } = rec;
  const isSaved = savedFounderIds.has(founder.founder_id);
  const contact = getContactEvidenceSummary(founder, startup);
  const safeWebsite = sanitiseUrl(startup.website);
  const safeCareersUrl = sanitiseUrl(startup.careers_url);
  const safeContactSource = sanitiseUrl(contact.sourceUrl);
  const safeSupportingSources = rec.supporting_sources.map(sanitiseUrl).filter(Boolean);

  const handleRelationshipChange = async (nextStatus: RelationshipStatus) => {
    setRelationshipMsg('');
    try {
      await db.founders.update(founder.founder_id, {
        relationship_status: nextStatus,
        user_edited: true,
      });
      await refreshRecommendations();
      setRelationshipMsg('Saved relationship status locally.');
    } catch {
      setRelationshipMsg('Could not update relationship status.');
    }
  };

  const componentRows = [
    { label: 'Technical skills & projects (35%)', score: rec.component_scores.skills_and_projects },
    { label: 'Industry & interests (25%)', score: rec.component_scores.industry_and_interests },
    { label: 'Career goal alignment (20%)', score: rec.component_scores.career_goal },
    { label: 'Background connections (10%)', score: rec.component_scores.background_connections },
    { label: 'Location preference (10%)', score: rec.component_scores.location_preference },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={() => (window.history.length > 1 ? navigate(-1) : navigate('/app/discover'))}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5C615D] hover:text-[#181A18]"
        >
          <ArrowLeft className="h-4 w-4" />
          Back
        </button>
      </div>

      {/* Header Card */}
      <div className="rounded-xl border border-[#E5E4DF] bg-white p-6 flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-start gap-4 min-w-0">
          <InitialsAvatar name={founder.founder_name} size="lg" />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-2xl font-bold tracking-tight text-[#181A18]">
                {founder.founder_name}
              </h1>
              <span className="font-mono text-xs text-[#5C615D]">
                {founder.founder_id} · {startup.startup_id}
              </span>
            </div>
            <p className="mt-1 text-sm text-[#5C615D]">
              {founder.founder_role} at{' '}
              <span className="font-medium text-[#181A18]">{startup.company_name}</span>
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-[#5C615D]">
              <span>{startup.industry}</span>
              {startup.subindustry && (
                <>
                  <span>·</span>
                  <span>{startup.subindustry}</span>
                </>
              )}
              <span>·</span>
              <span>{startup.locations.join(', ') || 'Location unavailable'}</span>
              {startup.company_stage && (
                <>
                  <span>·</span>
                  <span className="font-medium text-[#181A18]">{startup.company_stage}</span>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <div className="rounded-lg border border-[#E5E4DF] bg-[#FAF9F6] px-4 py-2 text-center">
            <div className="font-mono text-xl font-bold text-[#14452F] tabular-nums">
              {rec.overall_score}/100
            </div>
            <div className="text-[11px] text-[#5C615D]">Relative fit</div>
          </div>

          <button
            type="button"
            onClick={() => toggleSaveFounder(founder.founder_id, startup.startup_id)}
            className={`inline-flex items-center gap-2 rounded-lg border px-4 py-2.5 text-xs font-medium whitespace-nowrap ${
              isSaved
                ? 'border-[#14452F] bg-[#E8F0EB] text-[#14452F]'
                : 'border-[#E5E4DF] bg-white text-[#181A18] hover:bg-[#F3F2EE]'
            }`}
          >
            {isSaved ? <BookmarkCheck className="h-4 w-4" /> : <Bookmark className="h-4 w-4" />}
            {isSaved ? 'Saved' : 'Save Founder'}
          </button>

          <Link
            to={`/app/email/${founder.founder_id}`}
            className="inline-flex items-center gap-2 rounded-lg bg-[#14452F] px-4 py-2.5 text-xs font-medium text-white hover:bg-[#0F3524] whitespace-nowrap"
          >
            <Mail className="h-4 w-4" />
            Generate Email
          </Link>
        </div>
      </div>

      {/* Main Two-Column Profile Layout */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left 7 columns: Founder & Company Provenance */}
        <div className="lg:col-span-7 space-y-6">
          <section className="rounded-xl border border-[#E5E4DF] bg-white p-6 space-y-4">
            <h2 className="text-base font-semibold text-[#181A18]">
              Documented Founder Background
            </h2>
            <p className="text-sm leading-relaxed text-[#5C615D]">
              {founder.professional_bio || 'Professional biography unavailable in source records.'}
            </p>

            <div className="grid grid-cols-1 gap-4 border-t border-[#E5E4DF] pt-4 sm:grid-cols-2 text-sm">
              <div>
                <div className="flex items-center gap-1.5 text-xs font-medium text-[#181A18]">
                  <GraduationCap className="h-3.5 w-3.5 text-[#14452F]" />
                  Education (publicly documented)
                </div>
                <p className="mt-1 text-xs text-[#5C615D]">
                  {founder.education.length
                    ? founder.education.join('; ')
                    : 'Unavailable in source records'}
                </p>
              </div>
              <div>
                <div className="flex items-center gap-1.5 text-xs font-medium text-[#181A18]">
                  <Building2 className="h-3.5 w-3.5 text-[#14452F]" />
                  Previous companies
                </div>
                <p className="mt-1 text-xs text-[#5C615D]">
                  {founder.previous_companies.length
                    ? founder.previous_companies.join('; ')
                    : 'Unavailable in source records'}
                </p>
              </div>
              <div>
                <div className="text-xs font-medium text-[#181A18]">Technical expertise</div>
                <p className="mt-1 text-xs text-[#5C615D]">
                  {founder.expertise.length ? founder.expertise.join('; ') : 'Unavailable'}
                </p>
              </div>
              <div>
                <div className="text-xs font-medium text-[#181A18]">Professional interests</div>
                <p className="mt-1 text-xs text-[#5C615D]">
                  {founder.professional_interests.length
                    ? founder.professional_interests.join('; ')
                    : 'Not separately listed'}
                </p>
              </div>
            </div>
          </section>

          <section className="rounded-xl border border-[#E5E4DF] bg-white p-6 space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-base font-semibold text-[#181A18]">
                  Company Profile — {startup.company_name}
                </h2>
                <p className="mt-1 text-xs text-[#5C615D]">
                  {startup.company_stage
                    ? `Stage / Classification: ${startup.company_stage}`
                    : 'Company stage not specified in dataset'}
                </p>
              </div>
              <div className="flex items-center gap-2">
                {safeWebsite && (
                  <a
                    href={safeWebsite}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="inline-flex items-center gap-1 rounded-lg border border-[#E5E4DF] px-3 py-1.5 text-xs font-medium text-[#181A18] hover:bg-[#F3F2EE]"
                  >
                    <Globe className="h-3.5 w-3.5" />
                    Website
                  </a>
                )}
                {safeCareersUrl && (
                  <a
                    href={safeCareersUrl}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="inline-flex items-center gap-1 rounded-lg border border-[#E5E4DF] px-3 py-1.5 text-xs font-medium text-[#14452F] hover:bg-[#E8F0EB]/60"
                  >
                    Careers
                    <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>
            </div>

            <p className="text-sm leading-relaxed text-[#5C615D]">{startup.company_description}</p>

            <div className="grid grid-cols-1 gap-4 border-t border-[#E5E4DF] pt-4 sm:grid-cols-2 text-xs">
              <div>
                <div className="font-medium text-[#181A18]">Technologies & Focus</div>
                <p className="mt-1 text-[#5C615D]">
                  {startup.technologies.length ? startup.technologies.join(' · ') : 'Unavailable'}
                </p>
              </div>
              <div>
                <div className="font-medium text-[#181A18]">Curation rationale</div>
                <p className="mt-1 text-[#5C615D]">
                  {startup.why_i_selected || 'Not recorded'}
                </p>
              </div>
            </div>

            <div className="border-t border-[#E5E4DF] pt-4">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-[#181A18]">Supporting Source URLs</span>
                <span className="font-mono text-[#5C615D]">
                  Checked {startup.last_checked || 'Unavailable'}
                </span>
              </div>
              <ul className="mt-2 space-y-1.5">
                {safeSupportingSources.map((url) => (
                  <li key={url} className="truncate text-xs">
                    <a
                      href={url}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="inline-flex items-center gap-1 text-[#14452F] hover:underline"
                    >
                      <ExternalLink className="h-3 w-3 shrink-0" />
                      <span className="truncate">{url}</span>
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        </div>

        {/* Right 5 columns: Explainability, Contact Evidence, Relationship Status */}
        <div className="lg:col-span-5 space-y-6">
          <section className="rounded-xl border border-[#E5E4DF] bg-white p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-[#181A18]">
                Recommendation Breakdown
              </h2>
              <span className="font-mono text-xs text-[#5C615D]">
                {rec.matching_mode === 'semantic_onnx' ? 'MiniLM-L6-v2' : 'TF-IDF fallback'}
              </span>
            </div>

            <p className="text-xs leading-relaxed text-[#5C615D]">{rec.explanation}</p>

            <div className="space-y-3 pt-1">
              {componentRows.map((row) => (
                <div key={row.label}>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#181A18]">{row.label}</span>
                    <span className="font-mono font-medium text-[#181A18] tabular-nums">
                      {row.score}/100
                    </span>
                  </div>
                  <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[#E5E4DF]">
                    <div
                      className="h-full bg-[#14452F]"
                      style={{ width: `${row.score}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="border-t border-[#E5E4DF] pt-4 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-medium text-[#181A18]">Evidence coverage</span>
                <span className="font-mono text-[#181A18] tabular-nums">
                  {rec.evidence_coverage}%
                </span>
              </div>
              {rec.missing_information.length > 0 && (
                <p className="text-[#5C615D]">
                  Missing fields (not penalised as mismatches):{' '}
                  {rec.missing_information.join('; ')}.
                </p>
              )}
            </div>

            {rec.personalisation_opportunities.length > 0 && (
              <div className="border-t border-[#E5E4DF] pt-4">
                <div className="text-xs font-medium text-[#181A18]">
                  Personalisation Opportunities
                </div>
                <ul className="mt-2 space-y-1.5 text-xs text-[#5C615D] list-disc pl-4">
                  {rec.personalisation_opportunities.map((opp, idx) => (
                    <li key={idx}>{opp}</li>
                  ))}
                </ul>
              </div>
            )}
          </section>

          {/* Contact Evidence Panel */}
          <section className="rounded-xl border border-[#E5E4DF] bg-white p-6 space-y-3">
            <div className="flex items-center gap-2">
              <ShieldAlert className="h-4 w-4 text-[#14452F]" />
              <h2 className="text-base font-semibold text-[#181A18]">Contact Evidence</h2>
            </div>

            <div className="rounded-lg border border-[#E5E4DF] bg-[#FAF9F6] p-3.5 space-y-2 text-xs">
              <div>
                <span className="font-medium text-[#181A18]">Classification: </span>
                <span className="text-[#14452F] font-medium">{contact.classification}</span>
              </div>
              <div>
                <span className="font-medium text-[#181A18]">Address: </span>
                <span className="font-mono text-[#181A18]">{contact.emailDisplay}</span>
              </div>
              <div>
                <span className="font-medium text-[#181A18]">Domain check: </span>
                <span className="text-[#5C615D]">{contact.domainStatusLabel}</span>
              </div>
              <div>
                <span className="font-medium text-[#181A18]">Verification date: </span>
                <span className="font-mono text-[#5C615D]">{contact.verificationDate}</span>
              </div>
              {safeContactSource && (
                <div className="truncate">
                  <span className="font-medium text-[#181A18]">Source: </span>
                  <a
                    href={safeContactSource}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="text-[#14452F] hover:underline"
                  >
                    {safeContactSource}
                  </a>
                </div>
              )}
            </div>

            <p className="flex items-start gap-2 text-xs leading-relaxed text-[#5C615D]">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#5C615D]" />
              <span>{contact.limitationNote}</span>
            </p>
          </section>

          {/* Manual Relationship Status */}
          <section className="rounded-xl border border-[#E5E4DF] bg-white p-6 space-y-3">
            <h2 className="text-sm font-semibold text-[#181A18]">
              Manual Relationship Status
            </h2>
            <p className="text-xs text-[#5C615D]">
              Self-maintained classification stored locally. FoundrMap does not integrate with
              LinkedIn or inspect private contact networks.
            </p>
            <select
              value={founder.relationship_status}
              onChange={(e) => handleRelationshipChange(e.target.value as RelationshipStatus)}
              aria-label="Relationship status"
              className="w-full rounded-lg border border-[#E5E4DF] bg-white px-3 py-2 text-xs text-[#181A18] focus:border-[#14452F] focus:outline-none"
            >
              <option value="unknown">Unknown</option>
              <option value="new_contact">New contact</option>
              <option value="company_level_connection">Company-level connection</option>
              <option value="existing_professional_connection">
                Existing professional connection
              </option>
            </select>
            {relationshipMsg && (
              <p className="text-xs text-[#14452F]">{relationshipMsg}</p>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
