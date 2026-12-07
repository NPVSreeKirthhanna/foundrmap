import { Link } from 'react-router-dom';
import { BookmarkMinus, Compass, ExternalLink, Mail } from 'lucide-react';
import { useWorkspace } from '@/src/hooks/useWorkspaceData';
import { InitialsAvatar } from '@/src/components/InitialsAvatar';
import { getContactEvidenceSummary } from '@/src/services/contactValidation/contactValidation';

export default function SavedFoundersPage() {
  const { savedFounders, recommendations, toggleSaveFounder } = useWorkspace();

  const savedRecs = savedFounders
    .map((entry) => recommendations.find((r) => r.founder_id === entry.founder_id))
    .filter((r): r is NonNullable<typeof r> => Boolean(r));

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#181A18]">
            Saved Founders
          </h1>
          <p className="mt-1 text-sm text-[#5C615D]">
            Your shortlisted founders with live relevance scores and documented contact evidence.
          </p>
        </div>
        <Link
          to="/app/discover"
          className="inline-flex items-center gap-2 rounded-lg bg-[#14452F] px-4 py-2 text-xs font-medium text-white hover:bg-[#0F3524] whitespace-nowrap shrink-0"
        >
          <Compass className="h-3.5 w-3.5" />
          Browse Discover
        </Link>
      </div>

      {savedRecs.length === 0 ? (
        <div className="rounded-xl border border-[#E5E4DF] bg-white p-10 text-center">
          <h2 className="text-base font-semibold text-[#181A18]">No saved founders yet</h2>
          <p className="mt-1.5 mx-auto max-w-md text-sm text-[#5C615D]">
            Save promising founders from Discover to keep track of who you want to research and
            write to.
          </p>
          <Link
            to="/app/discover"
            className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[#14452F] px-4 py-2 text-xs font-medium text-white hover:bg-[#0F3524]"
          >
            Explore Founders
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {savedRecs.map((rec) => {
            const contact = getContactEvidenceSummary(rec.founder, rec.startup);
            return (
              <div
                key={rec.founder_id}
                className="rounded-xl border border-[#E5E4DF] bg-white p-5 flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <InitialsAvatar name={rec.founder.founder_name} size="md" />
                      <div className="min-w-0">
                        <Link
                          to={`/app/founders/${rec.founder_id}`}
                          className="text-base font-semibold text-[#181A18] hover:text-[#14452F]"
                        >
                          {rec.founder.founder_name}
                        </Link>
                        <p className="text-xs text-[#5C615D]">
                          {rec.founder.founder_role} · {rec.startup.company_name}
                        </p>
                        <p className="mt-1 text-xs text-[#5C615D]">
                          {rec.startup.industry} · {rec.startup.locations.join(', ')}
                        </p>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="font-mono text-lg font-semibold text-[#14452F] tabular-nums">
                        {rec.overall_score}
                      </div>
                      <div className="text-[11px] text-[#5C615D]">Fit score</div>
                    </div>
                  </div>

                  <p className="mt-3 text-xs leading-relaxed text-[#5C615D]">
                    <span className="font-medium text-[#181A18]">Strongest alignment: </span>
                    {rec.strongest_reason}
                  </p>
                  <p className="mt-1.5 text-xs text-[#5C615D]">
                    <span className="font-medium text-[#181A18]">Contact: </span>
                    {contact.classification}
                    {rec.founder.contact_email ? ` (${rec.founder.contact_email})` : ''}
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E5E4DF] pt-3">
                  <button
                    type="button"
                    onClick={() => toggleSaveFounder(rec.founder_id, rec.startup_id)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E4DF] px-3 py-1.5 text-xs font-medium text-[#5C615D] hover:bg-[#F3F2EE] hover:text-[#181A18]"
                  >
                    <BookmarkMinus className="h-3.5 w-3.5" />
                    Remove
                  </button>
                  <div className="flex items-center gap-2">
                    <Link
                      to={`/app/founders/${rec.founder_id}`}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#E5E4DF] px-3 py-1.5 text-xs font-medium text-[#181A18] hover:bg-[#F3F2EE]"
                    >
                      Profile
                      <ExternalLink className="h-3 w-3" />
                    </Link>
                    <Link
                      to={`/app/email/${rec.founder_id}`}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#14452F] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#0F3524]"
                    >
                      <Mail className="h-3.5 w-3.5" />
                      Generate Email
                    </Link>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
