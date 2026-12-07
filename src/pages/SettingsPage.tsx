import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  Cpu,
  Database,
  Lock,
  RotateCcw,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import {
  createEmptyUserProfile,
  DEFAULT_WEIGHTS,
  resetDatabaseToSeed,
} from '@/src/database/db';
import { useWorkspace } from '@/src/hooks/useWorkspaceData';
import {
  clearEmbeddingCache,
  EMBEDDING_MODEL_ID,
} from '@/src/services/embeddingEngine/embeddingEngine';
import { normaliseWeights } from '@/src/services/recommendationEngine/recommendationEngine';
import { isValidEmailAddress } from '@/src/services/contactValidation/contactValidation';
import { ConfirmDialog } from '@/src/components/ConfirmDialog';
import type { RecommendationWeights } from '@/src/types';

export default function SettingsPage() {
  const {
    profile,
    updateProfile,
    settings,
    updateWeights,
    updateSettings,
    embeddingProgress,
    refreshRecommendations,
  } = useWorkspace();

  const [weights, setWeights] = useState<RecommendationWeights>(settings.weights);
  const [defaultEmail, setDefaultEmail] = useState(settings.default_self_test_email || '');
  const [feedback, setFeedback] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [confirmAction, setConfirmAction] = useState<'delete_resume' | 'reset_workspace' | null>(
    null
  );

  // Sync local inputs once IndexedDB settings hydrate or reset
  useEffect(() => {
    setWeights(settings.weights);
    setDefaultEmail(settings.default_self_test_email || '');
  }, [settings.weights, settings.default_self_test_email]);

  const norm = normaliseWeights(weights);

  const handleSaveWeights = async () => {
    setErrorMessage('');
    setFeedback('');
    try {
      await updateWeights(weights);
      await refreshRecommendations(undefined, weights);
      setFeedback('Updated recommendation weights and recomputed founder rankings.');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to save weights.');
    }
  };

  const handleResetWeights = async () => {
    setErrorMessage('');
    setFeedback('');
    try {
      setWeights(DEFAULT_WEIGHTS);
      await updateWeights(DEFAULT_WEIGHTS);
      await refreshRecommendations(undefined, DEFAULT_WEIGHTS);
      setFeedback('Restored default recommendation weights (35 / 25 / 20 / 10 / 10).');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to reset weights.');
    }
  };

  const handleModeChange = async (mode: 'auto' | 'tfidf_only') => {
    setErrorMessage('');
    setFeedback('');
    try {
      await updateSettings({ preferred_matching_mode: mode });
      await refreshRecommendations(undefined, undefined, mode);
      setFeedback(
        mode === 'auto'
          ? 'Switched to Auto mode (ONNX all-MiniLM-L6-v2 with TF-IDF fallback).'
          : 'Switched to TF-IDF deterministic keyword matching mode.'
      );
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to switch matching mode.');
    }
  };

  const handleClearCache = async () => {
    setErrorMessage('');
    setFeedback('');
    try {
      await clearEmbeddingCache();
      await refreshRecommendations();
      setFeedback('Cleared local embedding cache and recomputed founder rankings.');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to clear embedding cache.');
    }
  };

  const handleSaveDefaultEmail = async () => {
    setErrorMessage('');
    setFeedback('');
    const trimmed = defaultEmail.trim();
    if (trimmed && !isValidEmailAddress(trimmed)) {
      setErrorMessage('Enter a valid email address for self-addressed testing (or leave empty to clear).');
      return;
    }
    try {
      await updateSettings({ default_self_test_email: trimmed });
      setFeedback(trimmed ? 'Saved default self-test email address.' : 'Cleared default self-test email address.');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to save default email address.');
    }
  };

  const handleDeleteResume = async () => {
    setErrorMessage('');
    setFeedback('');
    try {
      const cleared = {
        ...createEmptyUserProfile(),
        name: profile.name,
        preferred_industries: profile.preferred_industries,
        preferred_cities: profile.preferred_cities,
        preferred_roles: profile.preferred_roles,
        opportunity_goals: profile.opportunity_goals,
      };
      await updateProfile(cleared);
      await clearEmbeddingCache();
      await refreshRecommendations(cleared);
      setConfirmAction(null);
      setFeedback('Deleted local resume text and extracted profile fields.');
    } catch (err) {
      setConfirmAction(null);
      setErrorMessage(err instanceof Error ? err.message : 'Failed to delete resume information.');
    }
  };

  const handleResetWorkspace = async () => {
    setErrorMessage('');
    setFeedback('');
    try {
      await resetDatabaseToSeed();
      await refreshRecommendations();
      setConfirmAction(null);
      setFeedback('Workspace reset to initial 18 startups and 32 founders.');
    } catch (err) {
      setConfirmAction(null);
      setErrorMessage(err instanceof Error ? err.message : 'Failed to reset workspace.');
    }
  };

  return (
    <div className="space-y-6 max-w-5xl">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-[#181A18]">
          Settings, Privacy & Methodology
        </h1>
        <p className="mt-1 text-sm text-[#5C615D]">
          Configure recommendation weights, matching engine mode, local storage, and review data
          provenance.
        </p>
      </div>

      {errorMessage && (
        <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-800">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {feedback && (
        <div className="flex items-center gap-2 rounded-xl border border-[#CFE0D5] bg-[#E8F0EB] p-4 text-xs text-[#14452F]">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {/* Recommendation Weights */}
      <section className="rounded-xl border border-[#E5E4DF] bg-white p-6 space-y-5">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between border-b border-[#E5E4DF] pb-4">
          <div>
            <h2 className="text-base font-semibold text-[#181A18]">
              Recommendation Weight Controls
            </h2>
            <p className="text-xs text-[#5C615D]">
              Configurable design assumptions (normalised automatically to sum to 100%).
            </p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleResetWeights}
              className="rounded-lg border border-[#E5E4DF] px-3 py-1.5 text-xs font-medium text-[#181A18] hover:bg-[#F3F2EE]"
            >
              Reset Defaults
            </button>
            <button
              type="button"
              onClick={handleSaveWeights}
              className="rounded-lg bg-[#14452F] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[#0F3524]"
            >
              Apply Weights
            </button>
          </div>
        </div>

        <div className="space-y-4">
          {[
            { key: 'skills_and_projects' as const, label: 'Technical skills & projects', normVal: norm.skills_and_projects },
            { key: 'industry_and_interests' as const, label: 'Industry & professional interests', normVal: norm.industry_and_interests },
            { key: 'career_goal' as const, label: 'Career goal & opportunity alignment', normVal: norm.career_goal },
            { key: 'background_connections' as const, label: 'Academic & professional background connections', normVal: norm.background_connections },
            { key: 'location_preference' as const, label: 'Location preference', normVal: norm.location_preference },
          ].map((row) => (
            <div key={row.key} className="grid grid-cols-1 gap-2 sm:grid-cols-12 sm:items-center">
              <div className="sm:col-span-5 text-xs font-medium text-[#181A18]">{row.label}</div>
              <div className="sm:col-span-5">
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={Math.round(weights[row.key] * 100)}
                  onChange={(e) =>
                    setWeights({ ...weights, [row.key]: Number(e.target.value) / 100 })
                  }
                  className="w-full accent-[#14452F]"
                />
              </div>
              <div className="sm:col-span-2 text-right font-mono text-xs text-[#14452F] tabular-nums">
                {Math.round(row.normVal * 100)}%
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Matching Mode & Model Info */}
      <section className="rounded-xl border border-[#E5E4DF] bg-white p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Cpu className="h-4 w-4 text-[#14452F]" />
            <h2 className="text-base font-semibold text-[#181A18]">
              Active Matching Engine & Open-Source Model
            </h2>
          </div>
          <button
            type="button"
            onClick={handleClearCache}
            className="rounded-lg border border-[#E5E4DF] px-3 py-1.5 text-xs font-medium text-[#181A18] hover:bg-[#F3F2EE]"
          >
            Clear Embedding Cache
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => handleModeChange('auto')}
            className={`rounded-xl border p-4 text-left ${
              settings.preferred_matching_mode === 'auto'
                ? 'border-[#14452F] bg-[#E8F0EB]/60'
                : 'border-[#E5E4DF] bg-white'
            }`}
          >
            <div className="text-xs font-semibold text-[#181A18]">
              Auto: Local ONNX ({EMBEDDING_MODEL_ID})
            </div>
            <p className="mt-1 text-xs text-[#5C615D]">
              Lazy-loads open-source Apache-2.0 sentence embeddings in-browser via Transformers.js;
              automatically falls back to TF-IDF if offline or blocked.
            </p>
          </button>

          <button
            type="button"
            onClick={() => handleModeChange('tfidf_only')}
            className={`rounded-xl border p-4 text-left ${
              settings.preferred_matching_mode === 'tfidf_only'
                ? 'border-[#14452F] bg-[#E8F0EB]/60'
                : 'border-[#E5E4DF] bg-white'
            }`}
          >
            <div className="text-xs font-semibold text-[#181A18]">
              TF-IDF Deterministic Fallback Only
            </div>
            <p className="mt-1 text-xs text-[#5C615D]">
              Zero external model weight downloads; computes instantaneous local TF-IDF cosine
              similarity alongside structured feature scores.
            </p>
          </button>
        </div>

        <div className="rounded-lg border border-[#E5E4DF] bg-[#FAF9F6] p-3.5 text-xs space-y-1">
          <div>
            <span className="font-medium text-[#181A18]">Current runtime status: </span>
            <span className="text-[#14452F] font-mono">{embeddingProgress.status}</span> —{' '}
            {embeddingProgress.message}
          </div>
          {embeddingProgress.fallbackReason && (
            <div className="text-amber-800">
              Fallback reason: {embeddingProgress.fallbackReason}
            </div>
          )}
          <div className="text-[#5C615D]">
            External download notice: Selecting Auto downloads ONNX weights (~23MB quantized) from
            Hugging Face CDN once and caches them in browser Cache Storage & IndexedDB.
          </div>
        </div>
      </section>

      {/* Default Self-Test Email + Data Actions */}
      <section className="rounded-xl border border-[#E5E4DF] bg-white p-6 space-y-4">
        <h2 className="text-base font-semibold text-[#181A18]">
          Assignment Test-Mode & Data Controls
        </h2>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex-1 max-w-md">
            <label htmlFor="default-test-email" className="block text-xs font-medium text-[#181A18]">
              Default Self-Addressed Test Email
            </label>
            <input
              id="default-test-email"
              type="email"
              value={defaultEmail}
              onChange={(e) => setDefaultEmail(e.target.value)}
              placeholder="you@example.com"
              className="mt-1 w-full rounded-lg border border-[#E5E4DF] px-3 py-2 text-xs"
            />
          </div>
          <button
            type="button"
            onClick={handleSaveDefaultEmail}
            className="rounded-lg bg-[#14452F] px-4 py-2 text-xs font-medium text-white hover:bg-[#0F3524]"
          >
            Save Address
          </button>
        </div>

        <div className="flex flex-wrap gap-3 border-t border-[#E5E4DF] pt-4 text-xs">
          <Link
            to="/app/profile"
            className="rounded-lg border border-[#E5E4DF] px-3.5 py-2 font-medium text-[#181A18] hover:bg-[#F3F2EE]"
          >
            Edit Profile
          </Link>
          <Link
            to="/app/database"
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E4DF] px-3.5 py-2 font-medium text-[#181A18] hover:bg-[#F3F2EE]"
          >
            <Database className="h-3.5 w-3.5" />
            Import / Export Data
          </Link>
          <button
            type="button"
            onClick={() => setConfirmAction('delete_resume')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2 font-medium text-red-800 hover:bg-red-100"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Delete Resume Information
          </button>
          <button
            type="button"
            onClick={() => setConfirmAction('reset_workspace')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2 font-medium text-red-800 hover:bg-red-100"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Workspace
          </button>
        </div>
      </section>

      {/* Privacy, Provenance & Limitations */}
      <section className="rounded-xl border border-[#E5E4DF] bg-white p-6 space-y-4 text-xs leading-relaxed text-[#5C615D]">
        <div className="flex items-center gap-2 text-[#181A18]">
          <Lock className="h-4 w-4 text-[#14452F]" />
          <h2 className="text-base font-semibold">Privacy, Data Provenance & Limitations</h2>
        </div>

        <p>
          <span className="font-medium text-[#181A18]">Local-First Privacy:</span> Uploaded PDF,
          DOCX, and plain-text resumes are parsed strictly inside your browser using PDF.js and
          Mammoth.js and stored in your local IndexedDB database. Profile text is never sent to
          external LLM APIs.
        </p>
        <p>
          <span className="font-medium text-[#181A18]">Data Provenance:</span> Startup and founder
          records originate from the curated <span className="font-mono">startups.csv</span> (18
          companies) and <span className="font-mono">founders.csv</span> (32 founders) datasets,
          preserving original source URLs, verification dates, and missing-value indicators.
        </p>
        <p className="flex items-start gap-2">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#14452F]" />
          <span>
            <span className="font-medium text-[#181A18]">Assignment Test Mode:</span> FoundrMap
            never sends messages to real founders or probes mail servers. All outreach testing uses
            human-approved drafts handed off to your local email client addressed strictly to your
            own confirmed email address.
          </span>
        </p>
      </section>

      <ConfirmDialog
        open={confirmAction === 'delete_resume'}
        title="Delete local resume information?"
        description="This clears your uploaded resume text, extracted education, skills, projects, and experiences from IndexedDB while keeping your startup database intact."
        confirmLabel="Delete Resume Data"
        destructive
        onConfirm={handleDeleteResume}
        onCancel={() => setConfirmAction(null)}
      />

      <ConfirmDialog
        open={confirmAction === 'reset_workspace'}
        title="Reset entire FoundrMap workspace?"
        description="This clears all saved founders, email drafts, outreach records, profile data, and custom database edits, and re-seeds the original 18 startups and 32 founders."
        confirmLabel="Reset Workspace"
        destructive
        onConfirm={handleResetWorkspace}
        onCancel={() => setConfirmAction(null)}
      />
    </div>
  );
}
