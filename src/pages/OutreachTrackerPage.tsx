import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Calendar,
  ExternalLink,
  Kanban,
  Mail,
  Plus,
  Search,
  Table as TableIcon,
} from 'lucide-react';
import { db } from '@/src/database/db';
import { useWorkspace } from '@/src/hooks/useWorkspaceData';
import { EMAIL_PURPOSE_LABELS } from '@/src/services/emailComposer/emailComposer';
import type { OutreachRecord, OutreachStatus } from '@/src/types';

const STATUS_OPTIONS: Array<{ value: OutreachStatus; label: string }> = [
  { value: 'saved', label: 'Saved' },
  { value: 'draft_created', label: 'Draft created' },
  { value: 'reviewed', label: 'Reviewed' },
  { value: 'approved', label: 'Approved' },
  { value: 'test_attempted', label: 'Test attempted' },
  { value: 'test_receipt_confirmed', label: 'Test receipt confirmed' },
  { value: 'reply_manually_recorded', label: 'Reply manually recorded' },
  { value: 'follow_up_planned', label: 'Follow-up planned' },
  { value: 'closed', label: 'Closed' },
];

const STATUS_LABEL_MAP = Object.fromEntries(
  STATUS_OPTIONS.map((o) => [o.value, o.label])
) as Record<OutreachStatus, string>;

export default function OutreachTrackerPage() {
  const { outreachRecords, founders, startups } = useWorkspace();
  const [viewMode, setViewMode] = useState<'table' | 'board'>('table');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | OutreachStatus>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [notesDraft, setNotesDraft] = useState('');
  const [activityNote, setActivityNote] = useState('');
  const [notesFeedback, setNotesFeedback] = useState('');

  const founderMap = useMemo(
    () => new Map(founders.map((f) => [f.founder_id, f])),
    [founders]
  );
  const startupMap = useMemo(
    () => new Map(startups.map((s) => [s.startup_id, s])),
    [startups]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return outreachRecords.filter((rec) => {
      if (statusFilter !== 'all' && rec.status !== statusFilter) return false;
      if (q) {
        const f = founderMap.get(rec.founder_id);
        const s = startupMap.get(rec.startup_id);
        const hay = `${f?.founder_name || ''} ${s?.company_name || ''} ${rec.subject} ${rec.notes}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [outreachRecords, search, statusFilter, founderMap, startupMap]);

  const selectedRecord = useMemo(
    () => outreachRecords.find((r) => r.id === selectedId) || null,
    [outreachRecords, selectedId]
  );

  useEffect(() => {
    setNotesDraft(selectedRecord?.notes || '');
    setNotesFeedback('');
    setActivityNote('');
  }, [selectedRecord?.id]);

  const updateRecordField = async (
    rec: OutreachRecord,
    updates: Partial<OutreachRecord>,
    eventLabel?: string,
    details?: string
  ) => {
    const now = new Date().toISOString();
    const nextHistory = eventLabel
      ? [
          {
            id: `evt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            timestamp: now,
            actor: 'user' as const,
            event: eventLabel,
            details,
          },
          ...rec.history,
        ]
      : rec.history;

    await db.outreachRecords.put({
      ...rec,
      ...updates,
      last_activity_at: now,
      history: nextHistory,
    });
  };

  const handleSaveNotes = async () => {
    if (!selectedRecord) return;
    if (notesDraft === selectedRecord.notes) return;
    await updateRecordField(selectedRecord, { notes: notesDraft }, 'Updated research/outreach notes');
    setNotesFeedback('Notes saved locally.');
  };

  const handleLogManualActivity = async () => {
    if (!selectedRecord || !activityNote.trim()) return;
    await updateRecordField(
      selectedRecord,
      {},
      'Manual activity logged',
      activityNote.trim()
    );
    setActivityNote('');
    setNotesFeedback('Activity logged.');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#181A18]">
            Outreach Tracker
          </h1>
          <p className="mt-1 text-sm text-[#5C615D]">
            Persistent local tracker distinguishing system events from manually recorded outcomes.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-lg border border-[#E5E4DF] bg-white p-0.5">
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium ${
                viewMode === 'table' ? 'bg-[#E8F0EB] text-[#14452F]' : 'text-[#5C615D]'
              }`}
            >
              <TableIcon className="h-3.5 w-3.5" />
              Table
            </button>
            <button
              type="button"
              onClick={() => setViewMode('board')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium ${
                viewMode === 'board' ? 'bg-[#E8F0EB] text-[#14452F]' : 'text-[#5C615D]'
              }`}
            >
              <Kanban className="h-3.5 w-3.5" />
              Board
            </button>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 rounded-xl border border-[#E5E4DF] bg-white p-4 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5C615D]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by founder, company, subject, or notes..."
            className="w-full rounded-lg border border-[#E5E4DF] bg-[#FAF9F6] py-2 pl-9 pr-3 text-xs text-[#181A18]"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'all' | OutreachStatus)}
          aria-label="Filter by outreach status"
          className="rounded-lg border border-[#E5E4DF] bg-white px-3 py-2 text-xs text-[#181A18]"
        >
          <option value="all">All statuses ({outreachRecords.length})</option>
          {STATUS_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      {outreachRecords.length === 0 ? (
        <div className="rounded-xl border border-[#E5E4DF] bg-white p-10 text-center">
          <h2 className="text-base font-semibold text-[#181A18]">No outreach activity yet</h2>
          <p className="mt-1.5 mx-auto max-w-md text-sm text-[#5C615D]">
            Save a founder in Discover or generate an email draft in Email Studio to begin
            tracking your outreach workflow.
          </p>
          <div className="mt-5 flex justify-center gap-3">
            <Link
              to="/app/discover"
              className="rounded-lg border border-[#E5E4DF] px-4 py-2 text-xs font-medium text-[#181A18] hover:bg-[#F3F2EE]"
            >
              Discover Founders
            </Link>
            <Link
              to="/app/email"
              className="rounded-lg bg-[#14452F] px-4 py-2 text-xs font-medium text-white hover:bg-[#0F3524]"
            >
              Open Email Studio
            </Link>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
          <div className={selectedRecord ? 'lg:col-span-8' : 'lg:col-span-12'}>
            {viewMode === 'table' ? (
              <div className="overflow-x-auto rounded-xl border border-[#E5E4DF] bg-white">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#E5E4DF] bg-[#FAF9F6] text-[#5C615D]">
                    <tr>
                      <th className="px-4 py-3 font-medium">Founder & Company</th>
                      <th className="px-4 py-3 font-medium">Subject & Purpose</th>
                      <th className="px-4 py-3 font-medium">Status</th>
                      <th className="px-4 py-3 font-medium">Last Activity</th>
                      <th className="px-4 py-3 font-medium text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E4DF]">
                    {filtered.map((rec) => {
                      const f = founderMap.get(rec.founder_id);
                      const s = startupMap.get(rec.startup_id);
                      return (
                        <tr
                          key={rec.id}
                          className={`hover:bg-[#FAF9F6] ${
                            selectedId === rec.id ? 'bg-[#E8F0EB]/40' : ''
                          }`}
                        >
                          <td className="px-4 py-3">
                            <div className="font-semibold text-[#181A18]">
                              {f?.founder_name || rec.founder_id}
                            </div>
                            <div className="text-[#5C615D]">
                              {s?.company_name || rec.startup_id}
                            </div>
                          </td>
                          <td className="px-4 py-3 max-w-xs">
                            <div className="truncate font-medium text-[#181A18]">
                              {rec.subject || 'No draft subject yet'}
                            </div>
                            <div className="text-[#5C615D]">
                              {EMAIL_PURPOSE_LABELS[rec.purpose]}
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <select
                              value={rec.status}
                              onChange={(e) =>
                                updateRecordField(
                                  rec,
                                  { status: e.target.value as OutreachStatus },
                                  `Manual status change to "${
                                    STATUS_LABEL_MAP[e.target.value as OutreachStatus]
                                  }"`
                                )
                              }
                              aria-label={`Status for ${f?.founder_name || rec.founder_id}`}
                              className="rounded-md border border-[#E5E4DF] bg-white px-2 py-1 text-xs text-[#181A18]"
                            >
                              {STATUS_OPTIONS.map((opt) => (
                                <option key={opt.value} value={opt.value}>
                                  {opt.label}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="px-4 py-3 font-mono text-[#5C615D] tabular-nums">
                            {new Date(rec.last_activity_at).toLocaleDateString()}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() =>
                                  setSelectedId(selectedId === rec.id ? null : rec.id)
                                }
                                className="rounded-md border border-[#E5E4DF] px-2.5 py-1 text-xs font-medium text-[#181A18] hover:bg-[#F3F2EE]"
                              >
                                Details
                              </button>
                              <Link
                                to={`/app/email/${rec.founder_id}`}
                                className="rounded-md bg-[#14452F] px-2.5 py-1 text-xs font-medium text-white hover:bg-[#0F3524]"
                              >
                                Studio
                              </Link>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                {[
                  {
                    title: 'Saved & Drafted',
                    statuses: ['saved', 'draft_created'] as OutreachStatus[],
                  },
                  {
                    title: 'Reviewed & Approved',
                    statuses: ['reviewed', 'approved'] as OutreachStatus[],
                  },
                  {
                    title: 'Tested & Follow-Up',
                    statuses: [
                      'test_attempted',
                      'test_receipt_confirmed',
                      'reply_manually_recorded',
                      'follow_up_planned',
                      'closed',
                    ] as OutreachStatus[],
                  },
                ].map((col) => {
                  const items = filtered.filter((r) => col.statuses.includes(r.status));
                  return (
                    <div
                      key={col.title}
                      className="rounded-xl border border-[#E5E4DF] bg-[#FAF9F6] p-4 space-y-3"
                    >
                      <div className="flex items-center justify-between text-xs font-semibold text-[#181A18]">
                        <span>{col.title}</span>
                        <span className="font-mono text-[#5C615D] tabular-nums">
                          {items.length}
                        </span>
                      </div>
                      <div className="space-y-2.5">
                        {items.map((rec) => {
                          const f = founderMap.get(rec.founder_id);
                          const s = startupMap.get(rec.startup_id);
                          return (
                            <button
                              key={rec.id}
                              type="button"
                              onClick={() => setSelectedId(rec.id)}
                              className={`w-full rounded-lg border p-3 text-left transition-colors ${
                                selectedId === rec.id
                                  ? 'border-[#14452F] bg-[#E8F0EB]/50'
                                  : 'border-[#E5E4DF] bg-white hover:border-[#14452F]'
                              }`}
                            >
                              <div className="text-xs font-semibold text-[#181A18]">
                                {f?.founder_name || rec.founder_id}
                              </div>
                              <div className="text-[11px] text-[#5C615D]">
                                {s?.company_name} · {STATUS_LABEL_MAP[rec.status]}
                              </div>
                              {rec.subject && (
                                <div className="mt-1.5 truncate text-[11px] text-[#181A18]">
                                  {rec.subject}
                                </div>
                              )}
                            </button>
                          );
                        })}
                        {items.length === 0 && (
                          <p className="py-4 text-center text-xs text-[#5C615D]">No items</p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Detail Panel */}
          {selectedRecord && (
            <aside className="lg:col-span-4 rounded-xl border border-[#E5E4DF] bg-white p-5 space-y-4">
              <div className="flex items-start justify-between gap-2 border-b border-[#E5E4DF] pb-3">
                <div>
                  <h2 className="text-sm font-semibold text-[#181A18]">
                    {founderMap.get(selectedRecord.founder_id)?.founder_name}
                  </h2>
                  <p className="text-xs text-[#5C615D]">
                    {startupMap.get(selectedRecord.startup_id)?.company_name}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Link
                    to={`/app/founders/${selectedRecord.founder_id}`}
                    className="text-xs text-[#14452F] hover:underline inline-flex items-center gap-1"
                  >
                    Profile <ExternalLink className="h-3 w-3" />
                  </Link>
                  <Link
                    to={`/app/email/${selectedRecord.founder_id}`}
                    className="text-xs text-[#14452F] hover:underline inline-flex items-center gap-1"
                  >
                    <Mail className="h-3 w-3" /> Studio
                  </Link>
                </div>
              </div>

              <div className="space-y-3 text-xs">
                <div>
                  <label className="block font-medium text-[#181A18]">Follow-up Date</label>
                  <div className="mt-1 flex items-center gap-2">
                    <Calendar className="h-3.5 w-3.5 text-[#5C615D]" />
                    <input
                      type="date"
                      value={selectedRecord.follow_up_date || ''}
                      onChange={(e) =>
                        updateRecordField(
                          selectedRecord,
                          { follow_up_date: e.target.value },
                          `Updated follow-up date to ${e.target.value || 'unset'}`
                        )
                      }
                      className="rounded-lg border border-[#E5E4DF] bg-white px-2.5 py-1 text-xs"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between">
                    <label htmlFor="outreach-notes" className="block font-medium text-[#181A18]">
                      Notes
                    </label>
                    <button
                      type="button"
                      onClick={handleSaveNotes}
                      disabled={notesDraft === selectedRecord.notes}
                      className="text-[11px] font-medium text-[#14452F] hover:underline disabled:opacity-40"
                    >
                      Save Notes
                    </button>
                  </div>
                  <textarea
                    id="outreach-notes"
                    rows={3}
                    value={notesDraft}
                    onChange={(e) => {
                      setNotesDraft(e.target.value);
                      setNotesFeedback('');
                    }}
                    onBlur={handleSaveNotes}
                    placeholder="Record manual research notes or test outcomes..."
                    className="mt-1 w-full rounded-lg border border-[#E5E4DF] bg-[#FAF9F6] p-2.5 text-xs"
                  />
                </div>

                <div>
                  <label htmlFor="outreach-activity" className="block font-medium text-[#181A18]">
                    Log Manual Reply / Activity
                  </label>
                  <div className="mt-1 flex gap-2">
                    <input
                      id="outreach-activity"
                      type="text"
                      value={activityNote}
                      onChange={(e) => setActivityNote(e.target.value)}
                      placeholder="e.g. Verified self-test in inbox"
                      className="flex-1 rounded-lg border border-[#E5E4DF] bg-white px-2.5 py-1.5 text-xs"
                    />
                    <button
                      type="button"
                      onClick={handleLogManualActivity}
                      disabled={!activityNote.trim()}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#E5E4DF] bg-white px-2.5 py-1.5 text-xs font-medium text-[#181A18] hover:bg-[#F3F2EE] disabled:opacity-40"
                    >
                      <Plus className="h-3 w-3" />
                      Log
                    </button>
                  </div>
                </div>

                {notesFeedback && (
                  <p className="text-[11px] text-[#14452F]">{notesFeedback}</p>
                )}
              </div>

              <div className="border-t border-[#E5E4DF] pt-3">
                <div className="text-xs font-semibold text-[#181A18]">
                  Activity History
                </div>
                <div className="mt-2 max-h-56 overflow-auto space-y-2.5">
                  {selectedRecord.history.map((evt) => (
                    <div key={evt.id} className="text-xs border-b border-[#E5E4DF] pb-2 last:border-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium text-[#181A18]">{evt.event}</span>
                        <span className="font-mono text-[10px] text-[#5C615D]">
                          {evt.actor === 'user' ? 'Manual' : 'System'}
                        </span>
                      </div>
                      {evt.details && <div className="mt-0.5 text-[#5C615D]">{evt.details}</div>}
                      <div className="mt-0.5 font-mono text-[10px] text-[#5C615D]">
                        {new Date(evt.timestamp).toLocaleString()}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </aside>
          )}
        </div>
      )}
    </div>
  );
}
