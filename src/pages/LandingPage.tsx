import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Check,
  Database,
  FileText,
  Lock,
  MailCheck,
  ShieldCheck,
  SlidersHorizontal,
} from 'lucide-react';
import { useWorkspace } from '@/src/hooks/useWorkspaceData';
import { InitialsAvatar } from '@/src/components/InitialsAvatar';

const PREVIEW_SAMPLE_IDS = ['F004', 'F013', 'F009', 'F006'];

export default function LandingPage() {
  const navigate = useNavigate();
  const { startups, founders } = useWorkspace();
  const [selectedPreviewId, setSelectedPreviewId] = useState<string>('F013');

  const startupMap = new Map(startups.map((s) => [s.startup_id, s]));
  const previewFounders = PREVIEW_SAMPLE_IDS.map((id) => founders.find((f) => f.founder_id === id))
    .filter((f): f is NonNullable<typeof f> => Boolean(f))
    .map((f) => ({ founder: f, startup: startupMap.get(f.startup_id) }))
    .filter((pair) => Boolean(pair.startup));

  const activePreview =
    previewFounders.find((p) => p.founder.founder_id === selectedPreviewId) || previewFounders[0];

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-[#181A18]">
      {/* Strict 3-zone Top Bar Contract */}
      <header className="sticky top-0 z-30 border-b border-[#E5E4DF] bg-[#FAF9F6]/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-[1360px] items-center justify-between gap-8 px-6 py-4 lg:px-10">
          <Link
            to="/"
            className="font-display text-lg font-bold tracking-tight text-[#14452F] whitespace-nowrap shrink-0"
          >
            FoundrMap
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#5C615D]">
            <a
              href="#workflow"
              className="hover:text-[#181A18] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Workflow
            </a>
            <a
              href="#matching"
              className="hover:text-[#181A18] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Matching
            </a>
            <a
              href="#database"
              className="hover:text-[#181A18] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Database
            </a>
            <a
              href="#privacy"
              className="hover:text-[#181A18] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Privacy
            </a>
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => navigate('/app')}
              className="inline-flex items-center gap-2 rounded-lg bg-[#14452F] px-4 py-2 text-sm font-medium text-white hover:bg-[#0F3524] transition-colors whitespace-nowrap shrink-0"
            >
              Get Started
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      <main>
        {/* Hero Section */}
        <section className="mx-auto max-w-[1360px] px-6 pt-16 pb-14 lg:px-10 lg:pt-24 lg:pb-20">
          <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center">
              <p className="text-sm font-medium text-[#2D6A4F]">
                Discover. Connect. Grow.
              </p>
              <h1
                className="mt-3 font-display font-bold tracking-tight text-[#181A18]"
                style={{
                  fontSize: 'clamp(2.25rem, 4vw, 3.6rem)',
                  lineHeight: 1.08,
                  textWrap: 'balance',
                }}
              >
                Find the right founders. Start meaningful conversations.
              </h1>
              <p className="mt-5 max-w-xl text-base leading-relaxed text-[#5C615D] lg:text-lg">
                Discover Indian startups that align with your skills, interests and ambitions, and
                turn professional relevance into personalised outreach.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={() => navigate('/app/profile')}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#14452F] px-6 py-3 text-sm font-medium text-white hover:bg-[#0F3524] transition-colors whitespace-nowrap shrink-0"
                >
                  Get Started
                  <ArrowRight className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/app/discover')}
                  className="inline-flex items-center gap-2 rounded-lg border border-[#E5E4DF] bg-white px-5 py-3 text-sm font-medium text-[#181A18] hover:bg-[#F3F2EE] transition-colors whitespace-nowrap shrink-0"
                >
                  Browse Curated Founders
                </button>
              </div>

              <div className="mt-10 grid grid-cols-3 gap-6 border-t border-[#E5E4DF] pt-6">
                <div>
                  <div className="font-mono text-2xl font-semibold text-[#181A18] tabular-nums">
                    {startups.length || 18}
                  </div>
                  <div className="mt-1 text-xs text-[#5C615D]">
                    Curated Indian & India-origin companies
                  </div>
                </div>
                <div>
                  <div className="font-mono text-2xl font-semibold text-[#181A18] tabular-nums">
                    {founders.length || 32}
                  </div>
                  <div className="mt-1 text-xs text-[#5C615D]">
                    Documented founder profiles
                  </div>
                </div>
                <div>
                  <div className="font-mono text-2xl font-semibold text-[#181A18] tabular-nums">
                    100%
                  </div>
                  <div className="mt-1 text-xs text-[#5C615D]">
                    Local resume & model processing
                  </div>
                </div>
              </div>
            </div>

            {/* Live Application Interface Preview */}
            <div className="lg:col-span-6 flex">
              <div className="flex w-full flex-col rounded-xl border border-[#E5E4DF] bg-white shadow-sm overflow-hidden">
                <div className="flex items-center justify-between border-b border-[#E5E4DF] bg-[#F3F2EE] px-4 py-3">
                  <div className="text-xs font-medium text-[#181A18]">
                    Interactive Workspace Preview — Real Curated Dataset
                  </div>
                  <div className="text-xs text-[#5C615D] font-mono">
                    Assignment Test Mode
                  </div>
                </div>

                <div className="grid flex-1 grid-cols-1 sm:grid-cols-5">
                  {/* Left: real founder selector */}
                  <div className="border-b sm:border-b-0 sm:border-r border-[#E5E4DF] sm:col-span-2 divide-y divide-[#E5E4DF]">
                    {previewFounders.map(({ founder, startup }) => {
                      const isActive =
                        activePreview?.founder.founder_id === founder.founder_id;
                      return (
                        <button
                          key={founder.founder_id}
                          type="button"
                          onClick={() => setSelectedPreviewId(founder.founder_id)}
                          className={`flex w-full items-start gap-3 px-4 py-3.5 text-left transition-colors ${
                            isActive ? 'bg-[#E8F0EB]/60' : 'hover:bg-[#FAF9F6]'
                          }`}
                        >
                          <InitialsAvatar name={founder.founder_name} size="sm" />
                          <div className="min-w-0 flex-1">
                            <div className="truncate text-sm font-semibold text-[#181A18]">
                              {founder.founder_name}
                            </div>
                            <div className="truncate text-xs text-[#5C615D]">
                              {startup?.company_name} · {startup?.industry}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {/* Right: real provenance + draft snippet */}
                  <div className="sm:col-span-3 p-5 flex flex-col justify-between bg-white">
                    {activePreview && activePreview.startup ? (
                      <>
                        <div>
                          <div className="flex items-start justify-between gap-3">
                            <div>
                              <h2 className="text-base font-semibold text-[#181A18]">
                                {activePreview.founder.founder_name}
                              </h2>
                              <p className="text-xs text-[#5C615D]">
                                {activePreview.founder.founder_role} ·{' '}
                                {activePreview.startup.company_name}
                              </p>
                            </div>
                            <span className="font-mono text-xs font-medium text-[#14452F] tabular-nums">
                              {activePreview.founder.founder_id}
                            </span>
                          </div>

                          <div className="mt-4 space-y-2 border-t border-[#E5E4DF] pt-4 text-xs text-[#5C615D]">
                            <div>
                              <span className="font-medium text-[#181A18]">Technologies: </span>
                              {activePreview.startup.technologies.join(', ') || 'Unavailable'}
                            </div>
                            <div>
                              <span className="font-medium text-[#181A18]">Education: </span>
                              {activePreview.founder.education.join('; ') || 'Unavailable in source records'}
                            </div>
                            <div>
                              <span className="font-medium text-[#181A18]">Contact Evidence: </span>
                              {activePreview.founder.contact_email
                                ? `${activePreview.founder.contact_email} (${activePreview.founder.contact_type.replace('_', ' ')})`
                                : 'Contact unavailable — careers page / test mode supported'}
                            </div>
                          </div>

                          <div className="mt-4 rounded-lg border border-[#E5E4DF] bg-[#FAF9F6] p-3 text-xs leading-relaxed text-[#181A18]">
                            <div className="font-medium text-[#14452F]">
                              Evidence-Grounded Draft Preview
                            </div>
                            <p className="mt-1.5 text-[#5C615D]">
                              &ldquo;Hi {activePreview.founder.founder_name.split(' ')[0]}, I have been
                              following {activePreview.startup.company_name}&rsquo;s work in{' '}
                              {activePreview.startup.technologies[0] ||
                                activePreview.startup.industry}
                              ...&rdquo;
                            </p>
                          </div>
                        </div>

                        <div className="mt-5 flex items-center justify-between border-t border-[#E5E4DF] pt-3 text-xs">
                          <span className="text-[#5C615D]">
                            Checked {activePreview.startup.last_checked || '2026-12-07'}
                          </span>
                          <Link
                            to={`/app/founders/${activePreview.founder.founder_id}`}
                            className="inline-flex items-center gap-1 font-medium text-[#14452F] hover:underline"
                          >
                            Inspect profile
                            <ArrowRight className="h-3.5 w-3.5" />
                          </Link>
                        </div>
                      </>
                    ) : (
                      <div className="text-sm text-[#5C615D]">Loading dataset preview...</div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Problem Statement */}
        <section className="border-t border-[#E5E4DF] bg-white py-16 lg:py-20">
          <div className="mx-auto max-w-[1360px] px-6 lg:px-10">
            <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
              <div className="lg:col-span-5">
                <h2 className="font-display text-2xl font-bold tracking-tight text-[#181A18] lg:text-3xl">
                  Why cold outreach fails students and early-career builders
                </h2>
              </div>
              <div className="lg:col-span-7 grid grid-cols-1 gap-6 sm:grid-cols-2">
                <div className="rounded-xl border border-[#E5E4DF] bg-[#FAF9F6] p-6">
                  <h3 className="text-base font-semibold text-[#181A18]">
                    Opaque matching and guesswork
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#5C615D]">
                    Generic job boards and unverified contact scrapers push high-volume templates
                    without explaining why a founder or startup is actually relevant to your projects.
                  </p>
                </div>
                <div className="rounded-xl border border-[#E5E4DF] bg-[#FAF9F6] p-6">
                  <h3 className="text-base font-semibold text-[#181A18]">
                    Fabricated personalisation risks
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#5C615D]">
                    Automated AI mailers routinely invent shared backgrounds, guess unpublished email
                    addresses, or cite unverified metrics. FoundrMap refuses to fabricate missing facts.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 4-Step Workflow */}
        <section id="workflow" className="border-t border-[#E5E4DF] py-16 lg:py-20">
          <div className="mx-auto max-w-[1360px] px-6 lg:px-10">
            <div className="max-w-2xl">
              <h2 className="font-display text-2xl font-bold tracking-tight text-[#181A18] lg:text-3xl">
                End-to-end workflow from resume to reviewed outreach
              </h2>
              <p className="mt-3 text-base text-[#5C615D]">
                Every step runs transparently in your browser with human confirmation before any
                recommendation or draft is finalised.
              </p>
            </div>

            <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4">
              {[
                {
                  num: '01.',
                  title: 'Extract & confirm profile',
                  desc: 'Parse PDF, DOCX, or plain text locally using PDF.js and Mammoth.js. Review and edit extracted skills, projects, and education before matching.',
                  icon: FileText,
                },
                {
                  num: '02.',
                  title: 'Discover ranked founders',
                  desc: 'Combine local all-MiniLM-L6-v2 semantic embeddings with transparent weights across skills, industry, goals, background, and location.',
                  icon: SlidersHorizontal,
                },
                {
                  num: '03.',
                  title: 'Compose grounded emails',
                  desc: 'Build 70–120 word drafts strictly from verified profile and startup facts, checked by a 10-point rule-based quality assistant.',
                  icon: MailCheck,
                },
                {
                  num: '04.',
                  title: 'Approve & self-test safely',
                  desc: 'Operate in Assignment Test Mode: approve the draft, hand off to your email client addressed to your own inbox, and log outcomes in Outreach Tracker.',
                  icon: ShieldCheck,
                },
              ].map((step) => {
                const Icon = step.icon;
                return (
                  <div
                    key={step.num}
                    className="rounded-xl border border-[#E5E4DF] bg-white p-6 flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-sm font-semibold text-[#14452F]">
                          {step.num}
                        </span>
                        <Icon className="h-4 w-4 text-[#5C615D]" />
                      </div>
                      <h3 className="mt-4 text-base font-semibold text-[#181A18]">
                        {step.title}
                      </h3>
                      <p className="mt-2 text-sm leading-relaxed text-[#5C615D]">
                        {step.desc}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Explainable Matching, Curated Database, Privacy */}
        <section id="matching" className="border-t border-[#E5E4DF] bg-white py-16 lg:py-20">
          <div className="mx-auto max-w-[1360px] px-6 lg:px-10 space-y-12">
            <div id="database" className="grid grid-cols-1 gap-8 lg:grid-cols-12 items-start">
              <div className="lg:col-span-5">
                <div className="inline-flex items-center gap-2 text-xs font-medium text-[#14452F]">
                  <Database className="h-4 w-4" />
                  Personally Curated Dataset
                </div>
                <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-[#181A18]">
                  18 Indian companies and 32 founders with source provenance
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-[#5C615D]">
                  From AI labs like Sarvam AI and HyperVerge to deep-tech teams like Pixxel and Qure.ai,
                  alongside mature India-origin platforms like Postman, Razorpay, and Delhivery.
                  Missing fields remain explicitly marked as unavailable.
                </p>
              </div>
              <div className="lg:col-span-7 grid grid-cols-1 gap-4 sm:grid-cols-2">
                {[
                  {
                    title: 'Explainable component scores',
                    detail:
                      'Inspect how technical skills (35%), industry fit (25%), career goals (20%), background (10%), and city preference (10%) contribute—and adjust weights live.',
                  },
                  {
                    title: 'Contact confidence transparency',
                    detail:
                      'Distinguishes official recruiting addresses (e.g. careers@qure.ai) and general company contacts from direct founder mailboxes, never guessing unpublished emails.',
                  },
                  {
                    title: 'Stage distinction preserved',
                    detail:
                      'Explicitly distinguishes early/growth startups from mature or publicly listed startup-origin enterprises such as Ather Energy and Delhivery.',
                  },
                  {
                    title: 'CSV import, validation & export',
                    detail:
                      'Stored locally in IndexedDB via Dexie.js. Import custom startup/founder CSVs with duplicate and referential integrity checks, or export JSON/CSV backups.',
                  },
                ].map((item) => (
                  <div
                    key={item.title}
                    className="rounded-xl border border-[#E5E4DF] bg-[#FAF9F6] p-5"
                  >
                    <h3 className="text-sm font-semibold text-[#181A18]">{item.title}</h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-[#5C615D]">{item.detail}</p>
                  </div>
                ))}
              </div>
            </div>

            <div
              id="privacy"
              className="rounded-xl border border-[#E5E4DF] bg-[#FAF9F6] p-8 grid grid-cols-1 gap-8 lg:grid-cols-12 items-center"
            >
              <div className="lg:col-span-7">
                <div className="inline-flex items-center gap-2 text-xs font-medium text-[#14452F]">
                  <Lock className="h-4 w-4" />
                  Privacy-First & Responsible Outreach
                </div>
                <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-[#181A18]">
                  Zero external AI APIs. Zero accidental sends to real founders.
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-[#5C615D]">
                  Resumes are parsed and embedded locally in your browser using open-source libraries,
                  with automatic TF-IDF fallback if model weights cannot be fetched. FoundrMap operates
                  permanently in Assignment Test Mode: drafts can only be test-sent to your own
                  confirmed email address via your local email client.
                </p>
              </div>
              <div className="lg:col-span-5 space-y-2.5 text-sm text-[#181A18]">
                {[
                  'No paid API keys or cloud LLM inference required',
                  'No automated bulk mailing or third-party SMTP scraping',
                  'IndexedDB persistence across browser refreshes',
                  'Inspired by streamlined workflows like Mapped, built independently',
                ].map((line) => (
                  <div key={line} className="flex items-start gap-2.5">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#14452F]" />
                    <span>{line}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#E5E4DF] bg-[#FAF9F6] py-10">
        <div className="mx-auto flex max-w-[1360px] flex-col gap-4 px-6 sm:flex-row sm:items-center sm:justify-between lg:px-10">
          <div>
            <div className="font-display text-base font-bold text-[#14452F]">FoundrMap</div>
            <p className="mt-1 text-xs text-[#5C615D]">
              Discover. Connect. Grow. — Local-first Indian startup discovery and outreach prototype.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-6 text-xs font-medium text-[#5C615D]">
            <Link to="/app" className="hover:text-[#181A18]">
              Workspace Overview
            </Link>
            <Link to="/app/profile" className="hover:text-[#181A18]">
              Profile Onboarding
            </Link>
            <Link to="/app/discover" className="hover:text-[#181A18]">
              Discover Founders
            </Link>
            <Link to="/app/database" className="hover:text-[#181A18]">
              Startup Database
            </Link>
            <Link to="/app/settings" className="hover:text-[#181A18]">
              Privacy & Settings
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
