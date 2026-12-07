import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Bookmark,
  Compass,
  Database,
  Mail,
  Send,
  UserCheck,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useWorkspace } from '@/src/hooks/useWorkspaceData';
import { InitialsAvatar } from '@/src/components/InitialsAvatar';

export default function OverviewPage() {
  const {
    startups,
    founders,
    profile,
    profileCompleteness,
    recommendations,
    savedFounders,
    emailDrafts,
    outreachRecords,
  } = useWorkspace();

  const metrics = useMemo(() => {
    const relevantCount = recommendations.filter((r) => r.overall_score >= 50).length;
    const reviewedCount = emailDrafts.filter((d) =>
      ['reviewed', 'approved', 'email_client_opened', 'test_send_attempted', 'test_receipt_confirmed'].includes(
        d.status
      )
    ).length;
    const approvedCount = emailDrafts.filter((d) =>
      ['approved', 'email_client_opened', 'test_send_attempted', 'test_receipt_confirmed'].includes(
        d.status
      )
    ).length;
    const testSendsCount = emailDrafts.filter((d) =>
      ['email_client_opened', 'test_send_attempted', 'test_receipt_confirmed'].includes(d.status)
    ).length;
    const confirmedReceiptsCount = emailDrafts.filter(
      (d) => d.status === 'test_receipt_confirmed'
    ).length;

    const publicContactCount = founders.filter(
      (f) => f.verification_status !== 'contact_unavailable' && Boolean(f.contact_email)
    ).length;

    const avgEvidenceCoverage = recommendations.length
      ? Math.round(
          recommendations.reduce((acc, r) => acc + r.evidence_coverage, 0) / recommendations.length
        )
      : 0;

    return {
      relevantCount,
      reviewedCount,
      approvedCount,
      testSendsCount,
      confirmedReceiptsCount,
      publicContactCount,
      avgEvidenceCoverage,
    };
  }, [recommendations, emailDrafts, founders]);

  const industryChartData = useMemo(() => {
    const counts = new Map<string, { industry: string; startups: number; founders: number }>();
    startups.forEach((s) => {
      const entry = counts.get(s.industry) || { industry: s.industry, startups: 0, founders: 0 };
      entry.startups += 1;
      counts.set(s.industry, entry);
    });
    const startupIndustryMap = new Map(startups.map((s) => [s.startup_id, s.industry]));
    founders.forEach((f) => {
      const ind = startupIndustryMap.get(f.startup_id);
      if (ind && counts.has(ind)) {
        counts.get(ind)!.founders += 1;
      }
    });
    return Array.from(counts.values()).sort((a, b) => b.founders - a.founders);
  }, [startups, founders]);

  const topRecommendations = recommendations.slice(0, 4);

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#181A18]">
            Workspace Overview
          </h1>
          <p className="mt-1 text-sm text-[#5C615D]">
            Live metrics computed from your local IndexedDB startup dataset, profile, and outreach drafts.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            to="/app/profile"
            className="inline-flex items-center gap-2 rounded-lg border border-[#E5E4DF] bg-white px-4 py-2 text-xs font-medium text-[#181A18] hover:bg-[#F3F2EE] whitespace-nowrap shrink-0"
          >
            <UserCheck className="h-3.5 w-3.5" />
            {profileCompleteness < 50 ? 'Complete Profile' : 'Edit Profile'}
          </Link>
          <Link
            to="/app/discover"
            className="inline-flex items-center gap-2 rounded-lg bg-[#14452F] px-4 py-2 text-xs font-medium text-white hover:bg-[#0F3524] whitespace-nowrap shrink-0"
          >
            <Compass className="h-3.5 w-3.5" />
            Discover Founders
          </Link>
        </div>
      </div>

      {/* Onboarding Empty / Guidance Banner when profile is incomplete */}
      {profileCompleteness < 40 && (
        <div className="rounded-xl border border-[#CFE0D5] bg-[#E8F0EB]/60 p-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-sm font-semibold text-[#14452F]">
              Start by uploading your resume or confirming your profile
            </h2>
            <p className="mt-1 text-sm text-[#2D4A3A]">
              Founder recommendations and evidence-grounded emails personalise directly around your
              confirmed skills, projects, and career preferences.
            </p>
          </div>
          <Link
            to="/app/profile"
            className="inline-flex items-center gap-2 rounded-lg bg-[#14452F] px-4 py-2 text-xs font-medium text-white hover:bg-[#0F3524] whitespace-nowrap shrink-0"
          >
            Open Profile Onboarding
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      )}

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4 xl:grid-cols-6">
        {[
          { label: 'Startups loaded', value: startups.length, sub: 'Real dataset' },
          { label: 'Founders loaded', value: founders.length, sub: 'Linked via startup_id' },
          { label: 'Profile completion', value: `${profileCompleteness}%`, sub: profile.name || 'Not named yet' },
          { label: 'Relevant matches', value: metrics.relevantCount, sub: 'Score 50+ / 100' },
          { label: 'Saved founders', value: savedFounders.length, sub: 'Shortlisted' },
          { label: 'Public contacts', value: metrics.publicContactCount, sub: 'Company / recruiting' },
        ].map((stat) => (
          <div
            key={stat.label}
            className="rounded-xl border border-[#E5E4DF] bg-white p-4"
          >
            <div className="text-xs text-[#5C615D]">{stat.label}</div>
            <div className="mt-2 font-mono text-2xl font-semibold text-[#181A18] tabular-nums">
              {stat.value}
            </div>
            <div className="mt-1 truncate text-xs text-[#5C615D]">{stat.sub}</div>
          </div>
        ))}
      </div>

      {/* Outreach Pipeline Metrics */}
      <div className="rounded-xl border border-[#E5E4DF] bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E5E4DF] pb-4">
          <div>
            <h2 className="text-base font-semibold text-[#181A18]">
              Outreach & Quality Pipeline
            </h2>
            <p className="text-xs text-[#5C615D]">
              Tracks drafts through manual review, approval, and safe self-addressed test sends.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/app/email"
              className="rounded-lg border border-[#E5E4DF] bg-white px-3 py-1.5 text-xs font-medium text-[#181A18] hover:bg-[#F3F2EE] whitespace-nowrap"
            >
              Generate Email
            </Link>
            <Link
              to="/app/outreach"
              className="rounded-lg border border-[#E5E4DF] bg-white px-3 py-1.5 text-xs font-medium text-[#181A18] hover:bg-[#F3F2EE] whitespace-nowrap"
            >
              View Outreach
            </Link>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
          {[
            { label: 'Drafts generated', value: emailDrafts.length },
            { label: 'Reviewed emails', value: metrics.reviewedCount },
            { label: 'Approved emails', value: metrics.approvedCount },
            { label: 'Test sends attempted', value: metrics.testSendsCount },
            { label: 'Confirmed receipts', value: metrics.confirmedReceiptsCount },
            { label: 'Data completeness', value: `${metrics.avgEvidenceCoverage}%` },
          ].map((item) => (
            <div key={item.label} className="rounded-lg bg-[#FAF9F6] p-3.5 border border-[#E5E4DF]">
              <div className="text-xs text-[#5C615D]">{item.label}</div>
              <div className="mt-1.5 font-mono text-xl font-semibold text-[#181A18] tabular-nums">
                {item.value}
              </div>
            </div>
          ))}
        </div>

        {emailDrafts.length === 0 && outreachRecords.length === 0 && (
          <p className="mt-4 text-xs text-[#5C615D]">
            No email drafts or outreach records logged yet. Select a founder in Discover to draft your
            first evidence-grounded message.
          </p>
        )}
      </div>

      {/* Two-Column Lower Section: Top Recommendations + Industry Distribution */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7 rounded-xl border border-[#E5E4DF] bg-white p-5">
          <div className="flex items-center justify-between border-b border-[#E5E4DF] pb-3.5">
            <div>
              <h2 className="text-base font-semibold text-[#181A18]">Top Ranked Founders</h2>
              <p className="text-xs text-[#5C615D]">
                Ordered by relative profile relevance (not reply probability)
              </p>
            </div>
            <Link
              to="/app/discover"
              className="text-xs font-medium text-[#14452F] hover:underline whitespace-nowrap"
            >
              View all {recommendations.length}
            </Link>
          </div>

          <div className="divide-y divide-[#E5E4DF]">
            {topRecommendations.map((rec) => (
              <div
                key={rec.founder_id}
                className="flex flex-col gap-3 py-3.5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <InitialsAvatar name={rec.founder.founder_name} size="md" />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <Link
                        to={`/app/founders/${rec.founder_id}`}
                        className="truncate text-sm font-semibold text-[#181A18] hover:text-[#14452F]"
                      >
                        {rec.founder.founder_name}
                      </Link>
                      <span className="text-xs text-[#5C615D]">·</span>
                      <span className="truncate text-xs text-[#5C615D]">
                        {rec.startup.company_name}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-xs text-[#5C615D]">
                      {rec.strongest_reason}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <div className="text-right">
                    <div className="font-mono text-sm font-semibold text-[#14452F] tabular-nums">
                      {rec.overall_score}/100
                    </div>
                    <div className="text-[11px] text-[#5C615D]">Fit score</div>
                  </div>
                  <Link
                    to={`/app/email/${rec.founder_id}`}
                    className="rounded-lg border border-[#E5E4DF] bg-white px-3 py-1.5 text-xs font-medium text-[#181A18] hover:bg-[#F3F2EE] whitespace-nowrap"
                  >
                    Draft Email
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 rounded-xl border border-[#E5E4DF] bg-white p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between border-b border-[#E5E4DF] pb-3.5">
              <div>
                <h2 className="text-base font-semibold text-[#181A18]">
                  Dataset Industry Breakdown
                </h2>
                <p className="text-xs text-[#5C615D]">
                  Founders per industry across {startups.length} companies
                </p>
              </div>
              <Link
                to="/app/database"
                className="inline-flex items-center gap-1 text-xs font-medium text-[#14452F] hover:underline"
              >
                <Database className="h-3.5 w-3.5" />
                Inspect
              </Link>
            </div>

            {industryChartData.length > 0 ? (
              <div className="mt-4 h-64 w-full">
                <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                  <BarChart
                    data={industryChartData}
                    layout="vertical"
                    margin={{ top: 4, right: 16, left: 10, bottom: 4 }}
                  >
                    <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: '#5C615D' }} />
                    <YAxis
                      type="category"
                      dataKey="industry"
                      width={110}
                      tick={{ fontSize: 11, fill: '#181A18' }}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#FFFFFF',
                        border: '1px solid #E5E4DF',
                        borderRadius: '8px',
                        fontSize: '12px',
                      }}
                    />
                    <Bar dataKey="founders" name="Founders" fill="#14452F" radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="py-12 text-center text-xs text-[#5C615D]">
                No industry data loaded yet.
              </div>
            )}
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2 border-t border-[#E5E4DF] pt-4 text-xs">
            <Link
              to="/app/saved"
              className="flex items-center justify-center gap-1.5 rounded-lg border border-[#E5E4DF] py-2 font-medium text-[#181A18] hover:bg-[#F3F2EE]"
            >
              <Bookmark className="h-3.5 w-3.5" />
              Saved ({savedFounders.length})
            </Link>
            <Link
              to="/app/email"
              className="flex items-center justify-center gap-1.5 rounded-lg border border-[#E5E4DF] py-2 font-medium text-[#181A18] hover:bg-[#F3F2EE]"
            >
              <Mail className="h-3.5 w-3.5" />
              Email Studio
            </Link>
          </div>
        </div>
      </div>

      {/* Quick Actions Strip */}
      <div className="rounded-xl border border-[#E5E4DF] bg-white p-5">
        <h2 className="text-sm font-semibold text-[#181A18]">Quick Actions</h2>
        <div className="mt-3 flex flex-wrap gap-3">
          {[
            { label: 'Complete profile', to: '/app/profile', icon: UserCheck },
            { label: 'Discover founders', to: '/app/discover', icon: Compass },
            { label: 'Saved founders', to: '/app/saved', icon: Bookmark },
            { label: 'Generate email', to: '/app/email', icon: Mail },
            { label: 'View outreach', to: '/app/outreach', icon: Send },
          ].map((act) => {
            const Icon = act.icon;
            return (
              <Link
                key={act.label}
                to={act.to}
                className="inline-flex items-center gap-2 rounded-lg border border-[#E5E4DF] bg-[#FAF9F6] px-4 py-2 text-xs font-medium text-[#181A18] hover:bg-[#F3F2EE] whitespace-nowrap"
              >
                <Icon className="h-3.5 w-3.5 text-[#14452F]" />
                {act.label}
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );
}
