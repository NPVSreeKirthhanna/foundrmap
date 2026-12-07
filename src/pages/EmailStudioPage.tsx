import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  History,
  Info,
  Mail,
  RefreshCw,
  Save,
  Send,
  ShieldCheck,
} from 'lucide-react';
import { db } from '@/src/database/db';
import { useWorkspace } from '@/src/hooks/useWorkspaceData';
import { InitialsAvatar } from '@/src/components/InitialsAvatar';
import { ConfirmDialog } from '@/src/components/ConfirmDialog';
import { getContactEvidenceSummary, buildSafeSelfTestMailtoUri, isValidEmailAddress } from '@/src/services/contactValidation/contactValidation';
import { sanitiseUrl } from '@/src/schemas/csvSchemas';
import {
  EMAIL_PURPOSE_LABELS,
  EMAIL_TONE_LABELS,
  evaluateEmailQuality,
  generateEvidenceGroundedEmail,
} from '@/src/services/emailComposer/emailComposer';
import type {
  EmailApprovalStatus,
  EmailDraft,
  EmailPurpose,
  EmailTone,
  OutreachStatus,
} from '@/src/types';

const STATUS_LABELS: Record<EmailApprovalStatus, string> = {
  draft_created: 'Draft created',
  reviewed: 'Reviewed',
  approved: 'Approved',
  email_client_opened: 'Email client opened',
  test_send_attempted: 'Test send attempted',
  test_receipt_confirmed: 'Self-addressed test receipt manually confirmed',
};

function mapDraftStatusToOutreachStatus(status: EmailApprovalStatus): OutreachStatus {
  switch (status) {
    case 'draft_created':
      return 'draft_created';
    case 'reviewed':
      return 'reviewed';
    case 'approved':
    case 'email_client_opened':
      return 'approved';
    case 'test_send_attempted':
      return 'test_attempted';
    case 'test_receipt_confirmed':
      return 'test_receipt_confirmed';
  }
}

export default function EmailStudioPage() {
  const { founderId } = useParams<{ founderId?: string }>();
  const navigate = useNavigate();
  const {
    recommendations,
    founders,
    profile,
    emailDrafts,
    outreachRecords,
    settings,
    upsertOutreachForFounder,
  } = useWorkspace();

  const selectedRec = useMemo(() => {
    if (founderId) {
      return recommendations.find((r) => r.founder_id === founderId) || recommendations[0];
    }
    return recommendations[0];
  }, [founderId, recommendations]);

  const existingDraft = useMemo(() => {
    if (!selectedRec) return undefined;
    return emailDrafts.find((d) => d.founder_id === selectedRec.founder_id);
  }, [emailDrafts, selectedRec]);

  const [purpose, setPurpose] = useState<EmailPurpose>('internship_enquiry');
  const [tone, setTone] = useState<EmailTone>('professional');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [isManuallyEdited, setIsManuallyEdited] = useState(false);
  const [hasUnsavedLocalEdit, setHasUnsavedLocalEdit] = useState(false);
  const [draftStatus, setDraftStatus] = useState<EmailApprovalStatus>('draft_created');
  const [selfTestEmail, setSelfTestEmail] = useState(settings.default_self_test_email || '');
  const [selfTestConfirmed, setSelfTestConfirmed] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [copied, setCopied] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [confirmOverwriteOpen, setConfirmOverwriteOpen] = useState(false);
  const hydratedKeyRef = useRef<string>('');

  // Sync default self-test email once IndexedDB settings hydrate if input is still empty
  useEffect(() => {
    if (!selfTestEmail && settings.default_self_test_email) {
      setSelfTestEmail(settings.default_self_test_email);
    }
  }, [settings.default_self_test_email, selfTestEmail]);

  // Sync draft when switching founder or when existingDraft hydrates from IndexedDB
  useEffect(() => {
    if (!selectedRec) return;
    const syncKey = `${selectedRec.founder_id}:${existingDraft?.id || 'none'}:${existingDraft?.updated_at || ''}`;
    if (hydratedKeyRef.current === syncKey) return;
    const switchingFounder = !hydratedKeyRef.current.startsWith(`${selectedRec.founder_id}:`);
    if (!switchingFounder && hasUnsavedLocalEdit) return;

    hydratedKeyRef.current = syncKey;
    if (existingDraft) {
      setPurpose(existingDraft.purpose);
      setTone(existingDraft.tone);
      setSubject(existingDraft.subject);
      setBody(existingDraft.body);
      setIsManuallyEdited(existingDraft.is_manually_edited);
      setDraftStatus(existingDraft.status);
      if (existingDraft.self_test_email) {
        setSelfTestEmail(existingDraft.self_test_email);
      } else if (settings.default_self_test_email && switchingFounder) {
        setSelfTestEmail(settings.default_self_test_email);
      }
    } else {
      const generated = generateEvidenceGroundedEmail({
        profile,
        founder: selectedRec.founder,
        startup: selectedRec.startup,
        recommendation: selectedRec,
        purpose: 'internship_enquiry',
        tone: 'professional',
      });
      setPurpose('internship_enquiry');
      setTone('professional');
      setSubject(generated.subject);
      setBody(generated.body);
      setIsManuallyEdited(false);
      setDraftStatus('draft_created');
      if (switchingFounder) {
        setSelfTestEmail(settings.default_self_test_email || '');
      }
    }
    setHasUnsavedLocalEdit(false);
    if (switchingFounder) {
      setFeedback('');
      setErrorMessage('');
      setSelfTestConfirmed(false);
    }
  }, [selectedRec, existingDraft, profile, settings.default_self_test_email, hasUnsavedLocalEdit]);

  const generatedEvidence = useMemo(() => {
    if (!selectedRec) return [];
    return generateEvidenceGroundedEmail({
      profile,
      founder: selectedRec.founder,
      startup: selectedRec.startup,
      recommendation: selectedRec,
      purpose,
      tone,
    }).evidence_used;
  }, [profile, selectedRec, purpose, tone]);

  const qualityReport = useMemo(() => {
    if (!selectedRec) return null;
    return evaluateEmailQuality({
      subject,
      body,
      founder: selectedRec.founder,
      startup: selectedRec.startup,
      profile,
      recommendation: selectedRec,
      existingOutreach: outreachRecords,
      allFounders: founders,
    });
  }, [subject, body, selectedRec, profile, outreachRecords, founders]);

  if (!selectedRec) {
    return (
      <div className="rounded-xl border border-[#E5E4DF] bg-white p-8 text-center">
        <h1 className="text-lg font-semibold text-[#181A18]">No founders available</h1>
        <p className="mt-1 text-sm text-[#5C615D]">
          Import or initialise startups and founders first.
        </p>
      </div>
    );
  }

  const { founder, startup } = selectedRec;
  const contact = getContactEvidenceSummary(founder, startup);

  const persistDraft = async (
    nextStatus: EmailApprovalStatus = draftStatus,
    overrides?: { subject?: string; body?: string; edited?: boolean; purpose?: EmailPurpose; tone?: EmailTone }
  ): Promise<EmailDraft> => {
    const now = new Date().toISOString();
    const finalSubject = overrides?.subject ?? subject;
    const finalBody = overrides?.body ?? body;
    const finalPurpose = overrides?.purpose ?? purpose;
    const finalTone = overrides?.tone ?? tone;
    const finalEdited = overrides?.edited ?? isManuallyEdited;

    const draftId = existingDraft?.id || `draft_${founder.founder_id}`;
    const prevHistory = existingDraft?.history || [];
    const newVersion = {
      id: `ver_${Date.now()}`,
      subject: finalSubject,
      body: finalBody,
      purpose: finalPurpose,
      tone: finalTone,
      saved_at: now,
      source: (finalEdited ? 'manual_edit' : 'template') as 'manual_edit' | 'template',
    };

    const nextDraft: EmailDraft = {
      id: draftId,
      founder_id: founder.founder_id,
      startup_id: startup.startup_id,
      purpose: finalPurpose,
      tone: finalTone,
      subject: finalSubject,
      body: finalBody,
      is_manually_edited: finalEdited,
      status: nextStatus,
      self_test_email: selfTestEmail.trim() || undefined,
      evidence_used: generatedEvidence,
      history: [newVersion, ...prevHistory].slice(0, 12),
      created_at: existingDraft?.created_at || now,
      reviewed_at:
        nextStatus === 'reviewed' || nextStatus === 'approved'
          ? now
          : existingDraft?.reviewed_at,
      approved_at: nextStatus === 'approved' ? now : existingDraft?.approved_at,
      updated_at: now,
    };

    await db.emailDrafts.put(nextDraft);
    hydratedKeyRef.current = `${founder.founder_id}:${nextDraft.id}:${nextDraft.updated_at}`;
    setHasUnsavedLocalEdit(false);
    setDraftStatus(nextStatus);
    return nextDraft;
  };

  const handleGenerate = async (force = false) => {
    setErrorMessage('');
    if (isManuallyEdited && !force) {
      setConfirmOverwriteOpen(true);
      return;
    }
    try {
      const generated = generateEvidenceGroundedEmail({
        profile,
        founder,
        startup,
        recommendation: selectedRec,
        purpose,
        tone,
      });
      setSubject(generated.subject);
      setBody(generated.body);
      setIsManuallyEdited(false);
      setSelfTestConfirmed(false);
      await persistDraft('draft_created', {
        subject: generated.subject,
        body: generated.body,
        edited: false,
      });
      await upsertOutreachForFounder({
        founderId: founder.founder_id,
        startupId: startup.startup_id,
        subject: generated.subject,
        purpose,
        status: 'draft_created',
        draftId: `draft_${founder.founder_id}`,
        actor: 'system',
        eventLabel: 'Evidence-grounded draft generated',
      });
      setFeedback('Generated evidence-grounded draft from confirmed profile and database facts.');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to generate and save draft.');
    }
  };

  const handlePurposeOrToneChange = (nextPurpose: EmailPurpose, nextTone: EmailTone) => {
    setPurpose(nextPurpose);
    setTone(nextTone);
    setErrorMessage('');
    if (!isManuallyEdited) {
      const generated = generateEvidenceGroundedEmail({
        profile,
        founder,
        startup,
        recommendation: selectedRec,
        purpose: nextPurpose,
        tone: nextTone,
      });
      setSubject(generated.subject);
      setBody(generated.body);
      setHasUnsavedLocalEdit(true);
      if (draftStatus === 'approved') {
        setDraftStatus('draft_created');
        setSelfTestConfirmed(false);
      }
      setFeedback('Updated draft preview for selected purpose and tone. Save or approve when ready.');
    } else {
      setHasUnsavedLocalEdit(true);
      if (draftStatus === 'approved') {
        setDraftStatus('draft_created');
        setSelfTestConfirmed(false);
      }
      setFeedback('Manual edits preserved. Click Regenerate if you want to apply the new template.');
    }
  };

  const handleSaveDraft = async () => {
    setErrorMessage('');
    try {
      const saved = await persistDraft(draftStatus);
      await upsertOutreachForFounder({
        founderId: founder.founder_id,
        startupId: startup.startup_id,
        subject: saved.subject,
        purpose: saved.purpose,
        status: mapDraftStatusToOutreachStatus(draftStatus),
        draftId: saved.id,
        actor: 'user',
        eventLabel: 'Saved email draft',
      });
      setFeedback('Draft saved locally to IndexedDB.');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to save draft.');
    }
  };

  const handleMarkReviewed = async () => {
    setErrorMessage('');
    try {
      const saved = await persistDraft('reviewed');
      await upsertOutreachForFounder({
        founderId: founder.founder_id,
        startupId: startup.startup_id,
        subject: saved.subject,
        purpose: saved.purpose,
        status: 'reviewed',
        draftId: saved.id,
        actor: 'user',
        eventLabel: 'Marked draft as reviewed',
      });
      setFeedback('Draft marked as reviewed. Resolve any quality issues before approving.');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to mark draft as reviewed.');
    }
  };

  const hasQualityErrors = Boolean(qualityReport?.issues.some((i) => i.severity === 'error'));

  const handleApprove = async () => {
    setErrorMessage('');
    if (hasQualityErrors) {
      setErrorMessage(
        'Resolve error-level quality checks (missing subject, placeholders, wrong recipient, or unsupported claims) before approving.'
      );
      return;
    }
    try {
      const saved = await persistDraft('approved');
      await upsertOutreachForFounder({
        founderId: founder.founder_id,
        startupId: startup.startup_id,
        subject: saved.subject,
        purpose: saved.purpose,
        status: 'approved',
        draftId: saved.id,
        actor: 'user',
        eventLabel: 'Approved draft for safe self-test',
      });
      setFeedback('Email approved. You may now perform a safe self-addressed test send.');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to approve email.');
    }
  };

  const isStatusApprovedForTest = [
    'approved',
    'email_client_opened',
    'test_send_attempted',
    'test_receipt_confirmed',
  ].includes(draftStatus);

  const canOpenSelfTest =
    isStatusApprovedForTest &&
    !hasQualityErrors &&
    isValidEmailAddress(selfTestEmail) &&
    selfTestConfirmed;

  const handleOpenEmailClient = async () => {
    if (!canOpenSelfTest) return;
    setErrorMessage('');
    try {
      const mailto = buildSafeSelfTestMailtoUri({
        selfTestEmail,
        subject,
        body,
        intendedFounder: founder,
        startup,
      });
      await persistDraft('email_client_opened');
      await upsertOutreachForFounder({
        founderId: founder.founder_id,
        startupId: startup.startup_id,
        subject,
        purpose,
        status: 'approved',
        draftId: `draft_${founder.founder_id}`,
        actor: 'user',
        eventLabel: 'Opened local email client (self-addressed test)',
        details: `To: ${selfTestEmail.trim()} (not marked sent automatically)`,
      });
      const anchor = document.createElement('a');
      anchor.href = mailto;
      anchor.click();
      setFeedback(
        'Opened email client addressed strictly to your own test inbox. Send manually, then record attempt/receipt below.'
      );
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to launch local email client.');
    }
  };

  const handleRecordTestAttempted = async () => {
    setErrorMessage('');
    try {
      await persistDraft('test_send_attempted');
      await upsertOutreachForFounder({
        founderId: founder.founder_id,
        startupId: startup.startup_id,
        subject,
        purpose,
        status: 'test_attempted',
        draftId: `draft_${founder.founder_id}`,
        actor: 'user',
        eventLabel: 'Manually logged self-test send attempted',
        details: `Self-test inbox: ${selfTestEmail.trim()}`,
      });
      setFeedback('Logged as "Test send attempted" in Outreach Tracker.');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to record test send attempt.');
    }
  };

  const handleConfirmTestReceipt = async () => {
    setErrorMessage('');
    try {
      await persistDraft('test_receipt_confirmed');
      await upsertOutreachForFounder({
        founderId: founder.founder_id,
        startupId: startup.startup_id,
        subject,
        purpose,
        status: 'test_receipt_confirmed',
        draftId: `draft_${founder.founder_id}`,
        actor: 'user',
        eventLabel: 'Manually confirmed self-addressed test receipt in inbox',
        details: `Confirmed receipt at ${selfTestEmail.trim()}`,
      });
      setFeedback('Self-addressed test receipt manually confirmed and synced to Outreach Tracker.');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to confirm test receipt.');
    }
  };

  const handleCopy = async () => {
    setErrorMessage('');
    try {
      await navigator.clipboard.writeText(`Subject: ${subject}\n\n${body}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setErrorMessage('Clipboard access was denied by the browser. Select and copy the text manually.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#181A18]">
            Personalised Email Studio
          </h1>
          <p className="mt-1 text-sm text-[#5C615D]">
            Evidence-grounded template generation from verified profile and startup facts (no
            external LLM APIs).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 min-w-0">
          <label htmlFor="studio-founder-select" className="text-xs font-medium text-[#5C615D]">
            Target Founder:
          </label>
          <select
            id="studio-founder-select"
            value={founder.founder_id}
            onChange={(e) => navigate(`/app/email/${e.target.value}`)}
            className="max-w-full rounded-lg border border-[#E5E4DF] bg-white px-3 py-2 text-xs font-medium text-[#181A18]"
          >
            {recommendations.map((r) => (
              <option key={r.founder_id} value={r.founder_id}>
                {r.founder.founder_name} — {r.startup.company_name} ({r.overall_score}/100)
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Split Panel Desktop Workspace */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        {/* LEFT PANEL: Founder Context, Evidence, Contact Availability */}
        <aside className="lg:col-span-4 space-y-4">
          <div className="rounded-xl border border-[#E5E4DF] bg-white p-5 space-y-4">
            <div className="flex items-start gap-3">
              <InitialsAvatar name={founder.founder_name} size="md" />
              <div className="min-w-0">
                <Link
                  to={`/app/founders/${founder.founder_id}`}
                  className="text-base font-semibold text-[#181A18] hover:text-[#14452F]"
                >
                  {founder.founder_name}
                </Link>
                <p className="text-xs text-[#5C615D]">{founder.founder_role}</p>
                <p className="mt-0.5 text-xs font-medium text-[#181A18]">
                  {startup.company_name} · {startup.industry}
                </p>
              </div>
            </div>

            <div className="border-t border-[#E5E4DF] pt-3 space-y-2 text-xs">
              <div>
                <span className="font-medium text-[#181A18]">Company summary: </span>
                <span className="text-[#5C615D]">{startup.company_description}</span>
              </div>
              <div>
                <span className="font-medium text-[#181A18]">Matched skills: </span>
                <span className="text-[#5C615D]">
                  {selectedRec.matched_skills.join(', ') || 'None directly matched'}
                </span>
              </div>
              <div>
                <span className="font-medium text-[#181A18]">Relevant projects: </span>
                <span className="text-[#5C615D]">
                  {selectedRec.relevant_projects.join(', ') ||
                    profile.projects.find((p) => p.title.trim())?.title ||
                    'Add projects in My Profile'}
                </span>
              </div>
              <div>
                <span className="font-medium text-[#181A18]">Matching reason: </span>
                <span className="text-[#14452F]">{selectedRec.strongest_reason}</span>
              </div>
            </div>

            <div className="border-t border-[#E5E4DF] pt-3 space-y-1.5 text-xs">
              <div className="font-medium text-[#181A18]">Contact Availability</div>
              <div className="text-[#5C615D]">{contact.classification}</div>
              <div className="font-mono text-[#181A18]">{contact.emailDisplay}</div>
              {sanitiseUrl(startup.careers_url) && (
                <a
                  href={sanitiseUrl(startup.careers_url)}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="inline-flex items-center gap-1 text-[#14452F] hover:underline"
                >
                  Official careers page
                  <ExternalLink className="h-3 w-3" />
                </a>
              )}
              <p className="text-[11px] leading-relaxed text-[#5C615D]">
                {contact.limitationNote}
              </p>
            </div>
          </div>

          {/* Evidence Links */}
          <div className="rounded-xl border border-[#E5E4DF] bg-white p-5 space-y-2.5">
            <h2 className="text-xs font-semibold text-[#181A18]">
              Evidence Used in Personalisation
            </h2>
            {generatedEvidence.map((item, idx) => (
              <div key={idx} className="rounded-lg border border-[#E5E4DF] bg-[#FAF9F6] p-2.5 text-xs">
                <div className="font-medium text-[#181A18]">{item.claim}</div>
                <div className="mt-0.5 text-[11px] text-[#5C615D]">
                  Source: {item.evidence_source}
                </div>
              </div>
            ))}
          </div>
        </aside>

        {/* RIGHT PANEL: Composer, Quality Assistant, Human Approval & Safe Self-Test */}
        <div className="lg:col-span-8 space-y-5">
          <div className="rounded-xl border border-[#E5E4DF] bg-white p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E4DF] pb-4">
              <div className="flex flex-wrap items-center gap-3">
                <div>
                  <label htmlFor="email-purpose" className="block text-[11px] text-[#5C615D]">
                    Email purpose
                  </label>
                  <select
                    id="email-purpose"
                    value={purpose}
                    onChange={(e) => handlePurposeOrToneChange(e.target.value as EmailPurpose, tone)}
                    className="mt-1 rounded-lg border border-[#E5E4DF] bg-white px-3 py-1.5 text-xs font-medium text-[#181A18]"
                  >
                    {Object.entries(EMAIL_PURPOSE_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="email-tone" className="block text-[11px] text-[#5C615D]">
                    Tone
                  </label>
                  <select
                    id="email-tone"
                    value={tone}
                    onChange={(e) => handlePurposeOrToneChange(purpose, e.target.value as EmailTone)}
                    className="mt-1 rounded-lg border border-[#E5E4DF] bg-white px-3 py-1.5 text-xs font-medium text-[#181A18]"
                  >
                    {Object.entries(EMAIL_TONE_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleGenerate(false)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E4DF] bg-white px-3 py-2 text-xs font-medium text-[#181A18] hover:bg-[#F3F2EE]"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  {existingDraft ? 'Regenerate' : 'Generate Email'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowHistory(!showHistory)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E4DF] bg-white px-3 py-2 text-xs font-medium text-[#181A18] hover:bg-[#F3F2EE]"
                >
                  <History className="h-3.5 w-3.5" />
                  History ({existingDraft?.history.length || 0})
                </button>
              </div>
            </div>

            {errorMessage && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800">
                {errorMessage}
              </div>
            )}

            {feedback && (
              <div className="rounded-lg border border-[#CFE0D5] bg-[#E8F0EB]/70 px-3.5 py-2.5 text-xs text-[#14452F]">
                {feedback}
              </div>
            )}

            {showHistory && existingDraft && existingDraft.history.length > 0 && (
              <div className="rounded-lg border border-[#E5E4DF] bg-[#FAF9F6] p-3.5 space-y-2">
                <div className="text-xs font-semibold text-[#181A18]">Draft Version History</div>
                <div className="max-h-44 overflow-auto divide-y divide-[#E5E4DF]">
                  {existingDraft.history.map((ver) => (
                    <div
                      key={ver.id}
                      className="flex items-center justify-between gap-3 py-2 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="truncate font-medium text-[#181A18]">{ver.subject}</div>
                        <div className="text-[11px] text-[#5C615D]">
                          {new Date(ver.saved_at).toLocaleString()} · {ver.source.replace('_', ' ')}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setSubject(ver.subject);
                          setBody(ver.body);
                          setPurpose(ver.purpose);
                          setTone(ver.tone);
                          setIsManuallyEdited(true);
                          setHasUnsavedLocalEdit(true);
                          if (draftStatus === 'approved') {
                            setDraftStatus('draft_created');
                            setSelfTestConfirmed(false);
                          }
                          setShowHistory(false);
                          setFeedback('Restored selected draft version. Review and approve before test sending.');
                        }}
                        className="rounded-md border border-[#E5E4DF] bg-white px-2.5 py-1 text-xs font-medium text-[#14452F] hover:bg-[#F3F2EE] shrink-0"
                      >
                        Restore
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-4">
              <div>
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="email-subject" className="font-medium text-[#181A18]">
                    Subject Line
                  </label>
                  <span className="font-mono text-[#5C615D]">
                    Status: {STATUS_LABELS[draftStatus]}
                  </span>
                </div>
                <input
                  id="email-subject"
                  type="text"
                  value={subject}
                  onChange={(e) => {
                    setSubject(e.target.value);
                    setIsManuallyEdited(true);
                    setHasUnsavedLocalEdit(true);
                    if (isStatusApprovedForTest) {
                      setDraftStatus('draft_created');
                      setSelfTestConfirmed(false);
                    }
                  }}
                  className="mt-1.5 w-full rounded-lg border border-[#E5E4DF] bg-white px-3.5 py-2 text-sm text-[#181A18] focus:border-[#14452F] focus:outline-none"
                />
              </div>

              <div>
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="email-body" className="font-medium text-[#181A18]">
                    Email Body
                  </label>
                  <span className="font-mono text-[#5C615D] tabular-nums">
                    {qualityReport?.word_count || 0} words (target: 70–120)
                  </span>
                </div>
                <textarea
                  id="email-body"
                  rows={10}
                  value={body}
                  onChange={(e) => {
                    setBody(e.target.value);
                    setIsManuallyEdited(true);
                    setHasUnsavedLocalEdit(true);
                    if (isStatusApprovedForTest) {
                      setDraftStatus('draft_created');
                      setSelfTestConfirmed(false);
                    }
                  }}
                  className="mt-1.5 w-full rounded-lg border border-[#E5E4DF] bg-white p-3.5 text-sm leading-relaxed text-[#181A18] focus:border-[#14452F] focus:outline-none"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E5E4DF] pt-4">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleSaveDraft}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E4DF] bg-white px-3.5 py-2 text-xs font-medium text-[#181A18] hover:bg-[#F3F2EE]"
                >
                  <Save className="h-3.5 w-3.5" />
                  Save Draft
                </button>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E4DF] bg-white px-3.5 py-2 text-xs font-medium text-[#181A18] hover:bg-[#F3F2EE]"
                >
                  {copied ? <Check className="h-3.5 w-3.5 text-[#14452F]" /> : <Copy className="h-3.5 w-3.5" />}
                  {copied ? 'Copied' : 'Copy Email'}
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleMarkReviewed}
                  className="rounded-lg border border-[#E5E4DF] bg-white px-3.5 py-2 text-xs font-medium text-[#181A18] hover:bg-[#F3F2EE]"
                >
                  Mark Reviewed
                </button>
                <button
                  type="button"
                  onClick={handleApprove}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#14452F] px-4 py-2 text-xs font-medium text-white hover:bg-[#0F3524]"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Approve Email
                </button>
              </div>
            </div>
          </div>

          {/* Rule-based Email Quality Assistant */}
          {qualityReport && (
            <div className="rounded-xl border border-[#E5E4DF] bg-white p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-base font-semibold text-[#181A18]">
                    Email Quality Assistant (Rule-Based)
                  </h2>
                  <p className="text-xs text-[#5C615D]">
                    Inspects structure, personalisation evidence, and placeholders without predicting
                    reply or deliverability rates.
                  </p>
                </div>
                <span className="font-mono text-xs font-semibold text-[#14452F]">
                  {qualityReport.score_label}
                </span>
              </div>

              {qualityReport.issues.length > 0 && (
                <div className="space-y-2">
                  {qualityReport.issues.map((issue) => (
                    <div
                      key={issue.id}
                      className={`rounded-lg border p-3 text-xs ${
                        issue.severity === 'error'
                          ? 'border-red-200 bg-red-50 text-red-900'
                          : issue.severity === 'warning'
                            ? 'border-amber-200 bg-amber-50 text-amber-900'
                            : 'border-[#E5E4DF] bg-[#FAF9F6] text-[#181A18]'
                      }`}
                    >
                      <div className="flex items-start gap-2">
                        {issue.severity === 'info' ? (
                          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                        ) : (
                          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                        )}
                        <div>
                          <div className="font-semibold">
                            {issue.check}: {issue.message}
                          </div>
                          <div className="mt-0.5 opacity-90">{issue.suggestion}</div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {qualityReport.passed_checks.length > 0 && (
                <div className="text-xs text-[#5C615D]">
                  <span className="font-medium text-[#181A18]">Passed checks: </span>
                  {qualityReport.passed_checks.join(' · ')}
                </div>
              )}
            </div>
          )}

          {/* Safe Self-Addressed Test Send Workflow */}
          <div className="rounded-xl border border-[#CFE0D5] bg-white p-6 space-y-4">
            <div className="flex items-start gap-3">
              <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#14452F]" />
              <div>
                <h2 className="text-base font-semibold text-[#181A18]">
                  Human Review & Safe Self-Addressed Test Send
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-[#5C615D]">
                  FoundrMap operates permanently in Assignment Test Mode. Real founders are never
                  emailed. Approve the draft above, then enter and confirm your own email address to
                  test the message via your email client.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 rounded-lg border border-[#E5E4DF] bg-[#FAF9F6] p-4 sm:grid-cols-2 text-xs">
              <div>
                <div className="text-[#5C615D]">Intended Professional Recipient (Blocked in Test Mode)</div>
                <div className="mt-1 font-medium text-[#181A18]">
                  {founder.founder_name} ({founder.contact_email || 'Contact unavailable'})
                </div>
              </div>
              <div>
                <div className="text-[#5C615D]">Current Workflow Status</div>
                <div className="mt-1 font-mono font-semibold text-[#14452F]">
                  {STATUS_LABELS[draftStatus]}
                </div>
              </div>
            </div>

            <div className="space-y-3">
              <div>
                <label htmlFor="self-test-email" className="block text-xs font-medium text-[#181A18]">
                  Your Own Self-Test Email Address
                </label>
                <input
                  id="self-test-email"
                  type="email"
                  value={selfTestEmail}
                  onChange={(e) => setSelfTestEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="mt-1 w-full max-w-md rounded-lg border border-[#E5E4DF] bg-white px-3 py-2 text-xs text-[#181A18]"
                />
              </div>

              <label className="flex items-start gap-2 text-xs text-[#181A18] cursor-pointer">
                <input
                  type="checkbox"
                  checked={selfTestConfirmed}
                  onChange={(e) => setSelfTestConfirmed(e.target.checked)}
                  className="mt-0.5 accent-[#14452F]"
                />
                <span>
                  I confirm that the address above is my own email address for safe self-testing, and
                  that opening my email client does not automatically send or mark the email as sent.
                </span>
              </label>
            </div>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  disabled={!canOpenSelfTest}
                  onClick={handleOpenEmailClient}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#14452F] px-4 py-2 text-xs font-medium text-white hover:bg-[#0F3524] disabled:opacity-40"
                >
                  <Mail className="h-3.5 w-3.5" />
                  Open Email Client (Self-Test)
                </button>

                <button
                  type="button"
                  disabled={!isStatusApprovedForTest}
                  onClick={handleRecordTestAttempted}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E4DF] bg-white px-3.5 py-2 text-xs font-medium text-[#181A18] hover:bg-[#F3F2EE] disabled:opacity-40"
                >
                  <Send className="h-3.5 w-3.5" />
                  Log Test Send Attempted
                </button>

                <button
                  type="button"
                  disabled={
                    !['email_client_opened', 'test_send_attempted', 'test_receipt_confirmed'].includes(
                      draftStatus
                    )
                  }
                  onClick={handleConfirmTestReceipt}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#14452F] bg-[#E8F0EB] px-3.5 py-2 text-xs font-medium text-[#14452F] hover:bg-[#DCE9E1] disabled:opacity-40"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Confirm Test Receipt in Inbox
                </button>
              </div>
              {!canOpenSelfTest && (
                <p className="text-[11px] text-[#5C615D]">
                  To enable self-test handoff:{' '}
                  {[
                    !isStatusApprovedForTest ? 'click Approve Email' : '',
                    hasQualityErrors ? 'resolve error-level quality checks' : '',
                    !isValidEmailAddress(selfTestEmail) ? 'enter your valid self-test email' : '',
                    !selfTestConfirmed ? 'tick the confirmation box above' : '',
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                  .
                </p>
              )}
            </div>
          </div>
        </div>

      <ConfirmDialog
        open={confirmOverwriteOpen}
        title="Overwrite your manual edits?"
        description="You have edited this email draft manually. Regenerating will replace your current subject and body with a freshly generated template (your previous saved versions remain in History)."
        confirmLabel="Overwrite with Template"
        destructive
        onConfirm={() => {
          setConfirmOverwriteOpen(false);
          handleGenerate(true);
        }}
        onCancel={() => setConfirmOverwriteOpen(false)}
      />
    </div>
  );
}
