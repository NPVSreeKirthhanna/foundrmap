import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Bookmark,
  BookmarkCheck,
  ExternalLink,
  LayoutGrid,
  List,
  Mail,
  RefreshCw,
  Search,
} from 'lucide-react';
import { useWorkspace } from '@/src/hooks/useWorkspaceData';
import { InitialsAvatar } from '@/src/components/InitialsAvatar';
import { getContactEvidenceSummary } from '@/src/services/contactValidation/contactValidation';

type SortOption = 'score_desc' | 'coverage_desc' | 'company_asc' | 'founder_asc';

export default function DiscoverPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    recommendations,
    savedFounderIds,
    toggleSaveFounder,
    isScoring,
    embeddingProgress,
    refreshRecommendations,
    profileCompleteness,
    startups,
  } = useWorkspace();

  const [query, setQuery] = useState(searchParams.get('q') || '');
  const [industryFilter, setIndustryFilter] = useState('all');
  const [locationFilter, setLocationFilter] = useState('all');
  const [goalFilter, setGoalFilter] = useState('all');
  const [contactFilter, setContactFilter] = useState('all');
  const [minScore, setMinScore] = useState(0);
  const [savedOnly, setSavedOnly] = useState(false);
  const [sortBy, setSortBy] = useState<SortOption>('score_desc');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');

  useEffect(() => {
    const qParam = searchParams.get('q');
    if (qParam !== null && qParam !== query) {
      setQuery(qParam);
    }
  }, [searchParams]);

  const industries = useMemo(
    () => Array.from(new Set(startups.map((s) => s.industry).filter(Boolean))).sort(),
    [startups]
  );

  const locations = useMemo(
    () =>
      Array.from(
        new Set(startups.flatMap((s) => s.locations).filter(Boolean))
      ).sort(),
    [startups]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = recommendations.filter((rec) => {
      if (rec.overall_score < minScore) return false;
      if (savedOnly && !savedFounderIds.has(rec.founder_id)) return false;
      if (industryFilter !== 'all' && rec.startup.industry !== industryFilter) return false;
      if (
        locationFilter !== 'all' &&
        !rec.startup.locations.some((loc) => loc === locationFilter)
      ) {
        return false;
      }
      if (goalFilter === 'careers_available' && !rec.startup.careers_url) return false;
      if (
        goalFilter === 'research_domain' &&
        !/ai|imaging|deep learning|microscopy|remote sensing|diagnostic|multilingual/i.test(
          `${rec.startup.technologies.join(' ')} ${rec.founder.expertise.join(' ')}`
        )
      ) {
        return false;
      }
      if (contactFilter === 'public_contact' && !rec.founder.contact_email) return false;
      if (contactFilter === 'careers_only' && !rec.startup.careers_url) return false;
      if (contactFilter === 'unavailable' && Boolean(rec.founder.contact_email)) return false;

      if (q) {
        const haystack = [
          rec.founder.founder_name,
          rec.founder.founder_role,
          rec.startup.company_name,
          rec.startup.industry,
          rec.startup.subindustry,
          rec.startup.locations.join(' '),
          rec.startup.technologies.join(' '),
          rec.founder.expertise.join(' '),
          rec.founder.education.join(' '),
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });

    list.sort((a, b) => {
      switch (sortBy) {
        case 'coverage_desc':
          return b.evidence_coverage - a.evidence_coverage || b.overall_score - a.overall_score;
        case 'company_asc':
          return a.startup.company_name.localeCompare(b.startup.company_name);
        case 'founder_asc':
          return a.founder.founder_name.localeCompare(b.founder.founder_name);
        case 'score_desc':
        default:
          return b.overall_score - a.overall_score;
      }
    });

    return list;
  }, [
    recommendations,
    query,
    minScore,
    savedOnly,
    savedFounderIds,
    industryFilter,
    locationFilter,
    goalFilter,
    contactFilter,
    sortBy,
  ]);

  const activeEngineLabel =
    recommendations[0]?.matching_mode === 'semantic_onnx'
      ? 'Semantic Embeddings (Xenova/all-MiniLM-L6-v2)'
      : 'TF-IDF & Weighted Feature Fallback';

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#181A18]">
            Discover Founders
          </h1>
          <p className="mt-1 text-sm text-[#5C615D]">
            Showing <span className="font-mono font-medium text-[#181A18] tabular-nums">{filtered.length}</span>{' '}
            of {recommendations.length} founders · Active mode:{' '}
            <span className="font-medium text-[#14452F]">{activeEngineLabel}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {profileCompleteness < 40 && (
            <Link
              to="/app/profile"
              className="rounded-lg border border-[#CFE0D5] bg-[#E8F0EB] px-3 py-2 text-xs font-medium text-[#14452F] hover:bg-[#DCE9E1] whitespace-nowrap"
            >
              Complete profile to personalise scores
            </Link>
          )}
          <button
            type="button"
            onClick={() => refreshRecommendations()}
            disabled={isScoring}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E4DF] bg-white px-3.5 py-2 text-xs font-medium text-[#181A18] hover:bg-[#F3F2EE] disabled:opacity-50 whitespace-nowrap"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isScoring ? 'animate-spin' : ''}`} />
            {isScoring ? 'Scoring...' : 'Recompute Scores'}
          </button>

          <div className="inline-flex rounded-lg border border-[#E5E4DF] bg-white p-0.5">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              aria-label="Grid view"
              className={`rounded-md p-1.5 ${
                viewMode === 'grid' ? 'bg-[#E8F0EB] text-[#14452F]' : 'text-[#5C615D]'
              }`}
            >
              <LayoutGrid className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              aria-label="List view"
              className={`rounded-md p-1.5 ${
                viewMode === 'list' ? 'bg-[#E8F0EB] text-[#14452F]' : 'text-[#5C615D]'
              }`}
            >
              <List className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {embeddingProgress.status === 'loading' && (
        <div className="rounded-xl border border-[#E5E4DF] bg-white p-4 text-xs">
          <div className="flex items-center justify-between text-[#181A18]">
            <span>{embeddingProgress.message}</span>
            <span className="font-mono tabular-nums">{embeddingProgress.progressPercent}%</span>
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#E5E4DF]">
            <div
              className="h-full bg-[#14452F] transition-all"
              style={{ width: `${embeddingProgress.progressPercent}%` }}
            />
          </div>
        </div>
      )}

      {/* Filter Bar */}
      <div className="rounded-xl border border-[#E5E4DF] bg-white p-4 space-y-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
          <div className="md:col-span-4 relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5C615D]" />
            <input
              type="search"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                if (!e.target.value) setSearchParams({});
              }}
              placeholder="Search founder, company, skill, IIT/BITS/NIT..."
              className="w-full rounded-lg border border-[#E5E4DF] bg-[#FAF9F6] py-2 pl-9 pr-3 text-xs text-[#181A18] focus:border-[#14452F] focus:outline-none"
            />
          </div>

          <div className="md:col-span-2">
            <select
              value={industryFilter}
              onChange={(e) => setIndustryFilter(e.target.value)}
              aria-label="Filter by industry"
              className="w-full rounded-lg border border-[#E5E4DF] bg-white px-3 py-2 text-xs text-[#181A18]"
            >
              <option value="all">All industries</option>
              {industries.map((ind) => (
                <option key={ind} value={ind}>
                  {ind}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <select
              value={locationFilter}
              onChange={(e) => setLocationFilter(e.target.value)}
              aria-label="Filter by location"
              className="w-full rounded-lg border border-[#E5E4DF] bg-white px-3 py-2 text-xs text-[#181A18]"
            >
              <option value="all">All locations</option>
              {locations.map((loc) => (
                <option key={loc} value={loc}>
                  {loc}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <select
              value={contactFilter}
              onChange={(e) => setContactFilter(e.target.value)}
              aria-label="Filter by contact availability"
              className="w-full rounded-lg border border-[#E5E4DF] bg-white px-3 py-2 text-xs text-[#181A18]"
            >
              <option value="all">All contact types</option>
              <option value="public_contact">Public email listed</option>
              <option value="careers_only">Careers URL documented</option>
              <option value="unavailable">Contact unavailable</option>
            </select>
          </div>

          <div className="md:col-span-2">
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              aria-label="Sort recommendations"
              className="w-full rounded-lg border border-[#E5E4DF] bg-white px-3 py-2 text-xs text-[#181A18]"
            >
              <option value="score_desc">Sort: Highest fit</option>
              <option value="coverage_desc">Sort: Evidence coverage</option>
              <option value="company_asc">Sort: Company A–Z</option>
              <option value="founder_asc">Sort: Founder A–Z</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#E5E4DF] pt-3 text-xs">
          <div className="flex flex-wrap items-center gap-5">
            <label className="flex items-center gap-2 text-[#5C615D]">
              <span>Min fit score:</span>
              <input
                type="range"
                min={0}
                max={80}
                step={5}
                value={minScore}
                onChange={(e) => setMinScore(Number(e.target.value))}
                className="accent-[#14452F]"
              />
              <span className="font-mono font-medium text-[#181A18] tabular-nums w-8">
                {minScore}
              </span>
            </label>

            <select
              value={goalFilter}
              onChange={(e) => setGoalFilter(e.target.value)}
              aria-label="Career preference filter"
              className="rounded-lg border border-[#E5E4DF] bg-white px-2.5 py-1 text-xs text-[#181A18]"
            >
              <option value="all">All career goals</option>
              <option value="careers_available">Has careers portal</option>
              <option value="research_domain">Applied AI / R&D focus</option>
            </select>

            <label className="inline-flex items-center gap-2 cursor-pointer text-[#181A18]">
              <input
                type="checkbox"
                checked={savedOnly}
                onChange={(e) => setSavedOnly(e.target.checked)}
                className="accent-[#14452F]"
              />
              <span>Saved founders only</span>
            </label>
          </div>

          <span className="text-[#5C615D]">
            Fit scores measure relative profile relevance, not reply probability.
          </span>
        </div>
      </div>

      {/* Results */}
      {filtered.length === 0 ? (
        <div className="rounded-xl border border-[#E5E4DF] bg-white p-10 text-center">
          <h2 className="text-base font-semibold text-[#181A18]">No matching founders</h2>
          <p className="mt-1 text-sm text-[#5C615D]">
            Try lowering the minimum score filter or clearing active search/industry filters.
          </p>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setIndustryFilter('all');
              setLocationFilter('all');
              setGoalFilter('all');
              setContactFilter('all');
              setMinScore(0);
              setSavedOnly(false);
            }}
            className="mt-4 rounded-lg border border-[#E5E4DF] px-4 py-2 text-xs font-medium text-[#181A18] hover:bg-[#F3F2EE]"
          >
            Reset Filters
          </button>
        </div>
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((rec) => {
            const isSaved = savedFounderIds.has(rec.founder_id);
            const contact = getContactEvidenceSummary(rec.founder, rec.startup);
            return (
              <article
                key={rec.founder_id}
                className="rounded-xl border border-[#E5E4DF] bg-white p-5 flex flex-col justify-between gap-4 hover:border-[#CFCFC7] transition-colors"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <InitialsAvatar name={rec.founder.founder_name} size="md" />
                      <div className="min-w-0">
                        <Link
                          to={`/app/founders/${rec.founder_id}`}
                          className="block truncate text-base font-semibold text-[#181A18] hover:text-[#14452F]"
                        >
                          {rec.founder.founder_name}
                        </Link>
                        <div className="truncate text-xs text-[#5C615D]">
                          {rec.founder.founder_role}
                        </div>
                        <div className="mt-0.5 truncate text-xs font-medium text-[#181A18]">
                          {rec.startup.company_name}
                          {rec.startup.company_stage ? ` · ${rec.startup.company_stage}` : ''}
                        </div>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div className="font-mono text-lg font-bold text-[#14452F] tabular-nums">
                        {rec.overall_score}
                      </div>
                      <div className="text-[11px] text-[#5C615D]">Fit</div>
                    </div>
                  </div>

                  <div className="mt-3 text-xs text-[#5C615D]">
                    {rec.startup.industry} · {rec.startup.locations.join(', ')}
                  </div>

                  <p className="mt-3 text-xs leading-relaxed text-[#181A18]">
                    <span className="font-medium text-[#14452F]">Why relevant: </span>
                    {rec.strongest_reason}
                  </p>

                  <div className="mt-2.5 text-xs text-[#5C615D]">
                    <span className="font-medium text-[#181A18]">Skills / Focus: </span>
                    {(rec.matched_skills.length
                      ? rec.matched_skills
                      : rec.founder.expertise
                    )
                      .slice(0, 4)
                      .join(', ') || 'Unavailable'}
                  </div>

                  <div className="mt-2 text-xs text-[#5C615D]">
                    <span className="font-medium text-[#181A18]">Contact: </span>
                    {contact.label}
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 border-t border-[#E5E4DF] pt-3">
                  <button
                    type="button"
                    onClick={() => toggleSaveFounder(rec.founder_id, rec.startup_id)}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium whitespace-nowrap ${
                      isSaved
                        ? 'border-[#14452F] bg-[#E8F0EB] text-[#14452F]'
                        : 'border-[#E5E4DF] bg-white text-[#5C615D] hover:text-[#181A18]'
                    }`}
                  >
                    {isSaved ? (
                      <BookmarkCheck className="h-3.5 w-3.5" />
                    ) : (
                      <Bookmark className="h-3.5 w-3.5" />
                    )}
                    {isSaved ? 'Saved' : 'Save'}
                  </button>

                  <div className="flex items-center gap-2">
                    <Link
                      to={`/app/founders/${rec.founder_id}`}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#E5E4DF] px-2.5 py-1.5 text-xs font-medium text-[#181A18] hover:bg-[#F3F2EE] whitespace-nowrap"
                    >
                      Profile
                      <ExternalLink className="h-3 w-3" />
                    </Link>
                    <Link
                      to={`/app/email/${rec.founder_id}`}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#14452F] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#0F3524] whitespace-nowrap"
                    >
                      <Mail className="h-3.5 w-3.5" />
                      Email
                    </Link>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-[#E5E4DF] bg-white">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#E5E4DF] bg-[#FAF9F6] text-[#5C615D]">
              <tr>
                <th className="px-4 py-3 font-medium">Founder</th>
                <th className="px-4 py-3 font-medium">Company & Location</th>
                <th className="px-4 py-3 font-medium">Strongest Reason</th>
                <th className="px-4 py-3 font-medium">Contact Availability</th>
                <th className="px-4 py-3 font-medium text-right">Fit Score</th>
                <th className="px-4 py-3 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E4DF]">
              {filtered.map((rec) => {
                const isSaved = savedFounderIds.has(rec.founder_id);
                const contact = getContactEvidenceSummary(rec.founder, rec.startup);
                return (
                  <tr key={rec.founder_id} className="hover:bg-[#FAF9F6]">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        <InitialsAvatar name={rec.founder.founder_name} size="sm" />
                        <div>
                          <Link
                            to={`/app/founders/${rec.founder_id}`}
                            className="font-semibold text-[#181A18] hover:text-[#14452F]"
                          >
                            {rec.founder.founder_name}
                          </Link>
                          <div className="text-[#5C615D]">{rec.founder.founder_role}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-[#181A18]">{rec.startup.company_name}</div>
                      <div className="text-[#5C615D]">
                        {rec.startup.industry} · {rec.startup.locations.join(', ')}
                      </div>
                    </td>
                    <td className="px-4 py-3 max-w-xs text-[#5C615D]">{rec.strongest_reason}</td>
                    <td className="px-4 py-3 text-[#5C615D]">{contact.label}</td>
                    <td className="px-4 py-3 text-right font-mono font-semibold text-[#14452F] tabular-nums">
                      {rec.overall_score}/100
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => toggleSaveFounder(rec.founder_id, rec.startup_id)}
                          className="rounded-md border border-[#E5E4DF] px-2.5 py-1 text-xs font-medium text-[#181A18] hover:bg-[#F3F2EE]"
                        >
                          {isSaved ? 'Saved' : 'Save'}
                        </button>
                        <Link
                          to={`/app/email/${rec.founder_id}`}
                          className="rounded-md bg-[#14452F] px-2.5 py-1 text-xs font-medium text-white hover:bg-[#0F3524]"
                        >
                          Email
                        </Link>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
