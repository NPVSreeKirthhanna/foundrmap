import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  Edit3,
  ExternalLink,
  Search,
  Upload,
  X,
} from 'lucide-react';
import {
  db,
  exportWorkspaceBackupJson,
  restoreWorkspaceBackupJson,
} from '@/src/database/db';
import { useWorkspace } from '@/src/hooks/useWorkspaceData';
import {
  exportFoundersToCsv,
  exportStartupsToCsv,
  parseDomainValidationCsv,
  parseFoundersCsv,
  parseStartupsCsv,
  type CsvPreviewResult,
  type DomainValidationImportResult,
} from '@/src/services/database/csvImporter';
import { sanitiseText, sanitiseUrl, splitSemicolonField } from '@/src/schemas/csvSchemas';
import { isValidEmailAddress } from '@/src/services/contactValidation/contactValidation';
import type { ContactType, DomainCheckStatus, FounderRecord, StartupRecord, VerificationStatus } from '@/src/types';

function downloadTextFile(filename: string, content: string, mime = 'text/csv;charset=utf-8;') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export default function DatabasePage() {
  const { startups, founders, refreshRecommendations } = useWorkspace();

  const [activeTab, setActiveTab] = useState<'startups' | 'founders' | 'import'>('startups');
  const [search, setSearch] = useState('');
  const [industryFilter, setIndustryFilter] = useState('all');
  const [locationFilter, setLocationFilter] = useState('all');
  const [sortBy, setSortBy] = useState<'id' | 'name'>('id');

  const [editingStartup, setEditingStartup] = useState<StartupRecord | null>(null);
  const [editingFounder, setEditingFounder] = useState<FounderRecord | null>(null);
  const [editError, setEditError] = useState('');

  // Import state
  const [importKind, setImportKind] = useState<'startups' | 'founders' | 'domain_validation'>(
    'startups'
  );
  const [startupPreview, setStartupPreview] = useState<CsvPreviewResult<StartupRecord> | null>(null);
  const [founderPreview, setFounderPreview] = useState<CsvPreviewResult<FounderRecord> | null>(null);
  const [domainPreview, setDomainPreview] = useState<DomainValidationImportResult | null>(null);
  const [importFeedback, setImportFeedback] = useState('');
  const [importError, setImportError] = useState('');

  const startupMap = useMemo(
    () => new Map(startups.map((s) => [s.startup_id, s])),
    [startups]
  );

  const industries = useMemo(
    () => Array.from(new Set(startups.map((s) => s.industry).filter(Boolean))).sort(),
    [startups]
  );
  const locations = useMemo(
    () => Array.from(new Set(startups.flatMap((s) => s.locations).filter(Boolean))).sort(),
    [startups]
  );

  const completenessStats = useMemo(() => {
    const publicContacts = founders.filter(
      (f) => f.verification_status !== 'contact_unavailable' && Boolean(f.contact_email)
    ).length;
    const withEdu = founders.filter((f) => f.education.length > 0).length;
    const withPrev = founders.filter((f) => f.previous_companies.length > 0).length;
    const withStage = startups.filter((s) => Boolean(s.company_stage)).length;
    const withCareers = startups.filter((s) => Boolean(s.careers_url)).length;
    const mxChecked = founders.filter((f) => f.domain_check_status !== 'not_checked').length;

    return {
      publicContacts,
      withEdu,
      withPrev,
      withStage,
      withCareers,
      mxChecked,
    };
  }, [startups, founders]);

  const filteredStartups = useMemo(() => {
    const q = search.trim().toLowerCase();
    return startups
      .filter((s) => {
        if (industryFilter !== 'all' && s.industry !== industryFilter) return false;
        if (locationFilter !== 'all' && !s.locations.includes(locationFilter)) return false;
        if (q) {
          const hay = `${s.startup_id} ${s.company_name} ${s.industry} ${s.subindustry} ${s.technologies.join(' ')} ${s.locations.join(' ')}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) =>
        sortBy === 'name'
          ? a.company_name.localeCompare(b.company_name)
          : a.startup_id.localeCompare(b.startup_id)
      );
  }, [startups, search, industryFilter, locationFilter, sortBy]);

  const filteredFounders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return founders
      .filter((f) => {
        const s = startupMap.get(f.startup_id);
        if (industryFilter !== 'all' && s?.industry !== industryFilter) return false;
        if (locationFilter !== 'all' && !s?.locations.includes(locationFilter)) return false;
        if (q) {
          const hay = `${f.founder_id} ${f.founder_name} ${f.founder_role} ${s?.company_name || ''} ${f.education.join(' ')} ${f.expertise.join(' ')}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) =>
        sortBy === 'name'
          ? a.founder_name.localeCompare(b.founder_name)
          : a.founder_id.localeCompare(b.founder_id)
      );
  }, [founders, startupMap, search, industryFilter, locationFilter, sortBy]);

  const handleCsvFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setImportError('');
    setImportFeedback('');
    setStartupPreview(null);
    setFounderPreview(null);
    setDomainPreview(null);

    try {
      const text = await file.text();
      const existingStartupIds = new Set(startups.map((s) => s.startup_id));
      const existingFounderIds = new Set(founders.map((f) => f.founder_id));

      if (importKind === 'startups') {
        setStartupPreview(parseStartupsCsv(text, existingStartupIds));
      } else if (importKind === 'founders') {
        setFounderPreview(parseFoundersCsv(text, existingStartupIds, existingFounderIds));
      } else {
        setDomainPreview(parseDomainValidationCsv(text, existingFounderIds));
      }
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Failed to parse CSV file.');
    }
  };

  const commitImport = async () => {
    setImportError('');
    try {
      if (importKind === 'startups' && startupPreview?.validRecords.length) {
        await db.startups.bulkPut(startupPreview.validRecords);
        setImportFeedback(`Imported ${startupPreview.validRecords.length} new startup record(s).`);
        setStartupPreview(null);
        await refreshRecommendations();
      } else if (importKind === 'founders' && founderPreview?.validRecords.length) {
        await db.founders.bulkPut(founderPreview.validRecords);
        setImportFeedback(`Imported ${founderPreview.validRecords.length} new founder record(s).`);
        setFounderPreview(null);
        await refreshRecommendations();
      } else if (importKind === 'domain_validation' && domainPreview?.updates.length) {
        for (const u of domainPreview.updates) {
          await db.founders.update(u.founder_id, {
            domain_check_status: u.domain_check_status,
            domain_check_date: u.domain_check_date,
            domain_check_notes: u.domain_check_notes,
          });
        }
        setImportFeedback(`Updated domain check metadata for ${domainPreview.updates.length} founder(s).`);
        setDomainPreview(null);
      }
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Failed to commit imported records.');
    }
  };

  const handleBackupRestore = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setImportError('');
    setImportFeedback('');
    try {
      const text = await file.text();
      const res = await restoreWorkspaceBackupJson(text);
      setImportFeedback(
        `Restored ${res.startupsRestored} startups and ${res.foundersRestored} founders from JSON backup.`
      );
      await refreshRecommendations();
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Failed to restore JSON backup.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#181A18]">
            Startup & Founder Database
          </h1>
          <p className="mt-1 text-sm text-[#5C615D]">
            All counts and completeness figures are computed directly from IndexedDB records.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => downloadTextFile('startups.csv', exportStartupsToCsv(startups))}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E4DF] bg-white px-3 py-2 text-xs font-medium text-[#181A18] hover:bg-[#F3F2EE]"
          >
            <Download className="h-3.5 w-3.5" />
            Export Startups CSV
          </button>
          <button
            type="button"
            onClick={() => downloadTextFile('founders.csv', exportFoundersToCsv(founders))}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E4DF] bg-white px-3 py-2 text-xs font-medium text-[#181A18] hover:bg-[#F3F2EE]"
          >
            <Download className="h-3.5 w-3.5" />
            Export Founders CSV
          </button>
          <button
            type="button"
            onClick={async () => {
              const json = await exportWorkspaceBackupJson();
              downloadTextFile('foundrmap-backup.json', json, 'application/json;charset=utf-8;');
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#14452F] px-3 py-2 text-xs font-medium text-white hover:bg-[#0F3524]"
          >
            <Download className="h-3.5 w-3.5" />
            Export JSON Backup
          </button>
        </div>
      </div>

      {/* Live Completeness Metrics */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
        {[
          { label: 'Startups', value: startups.length },
          { label: 'Founders', value: founders.length },
          { label: 'With education', value: `${completenessStats.withEdu}/${founders.length}` },
          { label: 'With prior companies', value: `${completenessStats.withPrev}/${founders.length}` },
          { label: 'With careers URL', value: `${completenessStats.withCareers}/${startups.length}` },
          { label: 'Public contacts', value: `${completenessStats.publicContacts}/${founders.length}` },
        ].map((m) => (
          <div key={m.label} className="rounded-xl border border-[#E5E4DF] bg-white p-3.5">
            <div className="text-[11px] text-[#5C615D]">{m.label}</div>
            <div className="mt-1 font-mono text-lg font-semibold text-[#181A18] tabular-nums">
              {m.value}
            </div>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E5E4DF]">
        <div className="flex gap-1">
          {[
            { id: 'startups', label: `Startups (${startups.length})` },
            { id: 'founders', label: `Founders (${founders.length})` },
            { id: 'import', label: 'CSV Import & Backup' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id as typeof activeTab)}
              className={`border-b-2 px-4 py-2.5 text-xs font-medium transition-colors whitespace-nowrap ${
                activeTab === t.id
                  ? 'border-[#14452F] text-[#14452F]'
                  : 'border-transparent text-[#5C615D] hover:text-[#181A18]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {activeTab !== 'import' && (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-[#E5E4DF] bg-white p-3.5">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5C615D]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter records by name, ID, technology, or education..."
              className="w-full rounded-lg border border-[#E5E4DF] bg-[#FAF9F6] py-1.5 pl-9 pr-3 text-xs"
            />
          </div>
          <select
            value={industryFilter}
            onChange={(e) => setIndustryFilter(e.target.value)}
            className="rounded-lg border border-[#E5E4DF] bg-white px-3 py-1.5 text-xs"
          >
            <option value="all">All industries</option>
            {industries.map((i) => (
              <option key={i} value={i}>
                {i}
              </option>
            ))}
          </select>
          <select
            value={locationFilter}
            onChange={(e) => setLocationFilter(e.target.value)}
            className="rounded-lg border border-[#E5E4DF] bg-white px-3 py-1.5 text-xs"
          >
            <option value="all">All locations</option>
            {locations.map((l) => (
              <option key={l} value={l}>
                {l}
              </option>
            ))}
          </select>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'id' | 'name')}
            className="rounded-lg border border-[#E5E4DF] bg-white px-3 py-1.5 text-xs"
          >
            <option value="id">Sort by ID</option>
            <option value="name">Sort A–Z</option>
          </select>
        </div>
      )}

      {/* STARTUPS TABLE */}
      {activeTab === 'startups' && (
        <div className="overflow-x-auto rounded-xl border border-[#E5E4DF] bg-white">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#E5E4DF] bg-[#FAF9F6] text-[#5C615D]">
              <tr>
                <th className="px-4 py-3 font-medium">ID</th>
                <th className="px-4 py-3 font-medium">Company</th>
                <th className="px-4 py-3 font-medium">Industry & Stage</th>
                <th className="px-4 py-3 font-medium">Location</th>
                <th className="px-4 py-3 font-medium">Technologies</th>
                <th className="px-4 py-3 font-medium">Checked</th>
                <th className="px-4 py-3 font-medium text-right">Edit</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E4DF]">
              {filteredStartups.map((s) => (
                <tr key={s.startup_id} className="hover:bg-[#FAF9F6]">
                  <td className="px-4 py-3 font-mono text-[#5C615D]">{s.startup_id}</td>
                  <td className="px-4 py-3">
                    <div className="font-semibold text-[#181A18]">{s.company_name}</div>
                    {s.website && (
                      <a
                        href={s.website}
                        target="_blank"
                        rel="noreferrer noopener"
                        className="inline-flex items-center gap-1 text-[11px] text-[#14452F] hover:underline"
                      >
                        {s.website.replace(/^https?:\/\//, '')}
                        <ExternalLink className="h-2.5 w-2.5" />
                      </a>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <div className="text-[#181A18]">
                      {s.industry} {s.subindustry ? `· ${s.subindustry}` : ''}
                    </div>
                    <div className="text-[#5C615D]">
                      {s.company_stage || 'Stage unavailable'}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-[#5C615D]">{s.locations.join('; ')}</td>
                  <td className="px-4 py-3 max-w-xs text-[#5C615D]">
                    {s.technologies.join('; ') || 'Unavailable'}
                  </td>
                  <td className="px-4 py-3 font-mono text-[#5C615D] tabular-nums">
                    {s.last_checked || '—'}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => {
                        setEditError('');
                        setEditingStartup(s);
                      }}
                      className="inline-flex items-center gap-1 rounded-md border border-[#E5E4DF] px-2.5 py-1 text-xs font-medium text-[#181A18] hover:bg-[#F3F2EE]"
                    >
                      <Edit3 className="h-3 w-3" />
                      Edit
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* FOUNDERS TABLE */}
      {activeTab === 'founders' && (
        <div className="overflow-x-auto rounded-xl border border-[#E5E4DF] bg-white">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#E5E4DF] bg-[#FAF9F6] text-[#5C615D]">
              <tr>
                <th className="px-4 py-3 font-medium">ID</th>
                <th className="px-4 py-3 font-medium">Founder</th>
                <th className="px-4 py-3 font-medium">Company</th>
                <th className="px-4 py-3 font-medium">Education</th>
                <th className="px-4 py-3 font-medium">Contact Status</th>
                <th className="px-4 py-3 font-medium text-right">Edit</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E4DF]">
              {filteredFounders.map((f) => {
                const s = startupMap.get(f.startup_id);
                return (
                  <tr key={f.founder_id} className="hover:bg-[#FAF9F6]">
                    <td className="px-4 py-3 font-mono text-[#5C615D]">{f.founder_id}</td>
                    <td className="px-4 py-3">
                      <Link
                        to={`/app/founders/${f.founder_id}`}
                        className="font-semibold text-[#181A18] hover:text-[#14452F]"
                      >
                        {f.founder_name}
                      </Link>
                      <div className="text-[#5C615D]">{f.founder_role}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-[#181A18]">
                        {s?.company_name || f.startup_id}
                      </div>
                      <div className="text-[#5C615D]">{f.startup_id}</div>
                    </td>
                    <td className="px-4 py-3 text-[#5C615D]">
                      {f.education.length ? f.education.join('; ') : 'Unavailable'}
                    </td>
                    <td className="px-4 py-3">
                      <div className="text-[#181A18]">{f.verification_status.replace(/_/g, ' ')}</div>
                      {f.contact_email && (
                        <div className="font-mono text-[11px] text-[#14452F]">
                          {f.contact_email}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => {
                          setEditError('');
                          setEditingFounder(f);
                        }}
                        className="inline-flex items-center gap-1 rounded-md border border-[#E5E4DF] px-2.5 py-1 text-xs font-medium text-[#181A18] hover:bg-[#F3F2EE]"
                      >
                        <Edit3 className="h-3 w-3" />
                        Edit
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* CSV IMPORT & BACKUP */}
      {activeTab === 'import' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-7 rounded-xl border border-[#E5E4DF] bg-white p-6 space-y-4">
            <h2 className="text-base font-semibold text-[#181A18]">
              Import Additional CSV Records
            </h2>
            <p className="text-xs leading-relaxed text-[#5C615D]">
              Imports validate required headers with Zod, enforce referential integrity on{' '}
              <span className="font-mono">startup_id</span>, and block duplicate IDs before saving.
              Never overwrites existing edited records.
            </p>

            <div className="flex flex-wrap gap-2">
              {[
                { id: 'startups', label: 'Startups CSV' },
                { id: 'founders', label: 'Founders CSV' },
                { id: 'domain_validation', label: 'External Domain Check CSV' },
              ].map((kind) => (
                <button
                  key={kind.id}
                  type="button"
                  onClick={() => {
                    setImportKind(kind.id as typeof importKind);
                    setStartupPreview(null);
                    setFounderPreview(null);
                    setDomainPreview(null);
                  }}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-medium ${
                    importKind === kind.id
                      ? 'border-[#14452F] bg-[#E8F0EB] text-[#14452F]'
                      : 'border-[#E5E4DF] bg-white text-[#5C615D]'
                  }`}
                >
                  {kind.label}
                </button>
              ))}
            </div>

            <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-[#CFCFC7] bg-[#FAF9F6] p-8 text-center hover:border-[#14452F]">
              <Upload className="h-6 w-6 text-[#14452F]" />
              <span className="mt-2 text-xs font-medium text-[#181A18]">
                Select CSV file to preview & validate
              </span>
              <input
                type="file"
                accept=".csv,text/csv"
                onChange={handleCsvFileSelect}
                className="sr-only"
              />
            </label>

            {importError && (
              <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{importError}</span>
              </div>
            )}

            {importFeedback && (
              <div className="flex items-start gap-2 rounded-lg border border-[#CFE0D5] bg-[#E8F0EB] p-3 text-xs text-[#14452F]">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{importFeedback}</span>
              </div>
            )}

            {/* Preview summaries */}
            {(startupPreview || founderPreview) && (
              <div className="rounded-lg border border-[#E5E4DF] bg-[#FAF9F6] p-4 space-y-3 text-xs">
                {(() => {
                  const prev = startupPreview || founderPreview!;
                  return (
                    <>
                      <div className="font-semibold text-[#181A18]">Import Validation Summary</div>
                      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 font-mono">
                        <div>Rows: {prev.totalRows}</div>
                        <div className="text-[#14452F]">Valid new: {prev.validRecords.length}</div>
                        <div>Duplicates skipped: {prev.duplicateInDb.length + prev.duplicateInFile.length}</div>
                        <div className="text-red-700">
                          Errors: {prev.validationErrors.length + prev.referentialErrors.length}
                        </div>
                      </div>
                      {(prev.validationErrors.length > 0 || prev.referentialErrors.length > 0) && (
                        <ul className="space-y-1 text-red-700 list-disc pl-4">
                          {[...prev.validationErrors, ...prev.referentialErrors]
                            .slice(0, 6)
                            .map((err, i) => (
                              <li key={i}>
                                Row {err.row}: {err.message}
                              </li>
                            ))}
                        </ul>
                      )}
                      {prev.validRecords.length > 0 && (
                        <button
                          type="button"
                          onClick={commitImport}
                          className="rounded-lg bg-[#14452F] px-4 py-2 text-xs font-medium text-white hover:bg-[#0F3524]"
                        >
                          Commit {prev.validRecords.length} Valid Record(s)
                        </button>
                      )}
                    </>
                  );
                })()}
              </div>
            )}

            {domainPreview && (
              <div className="rounded-lg border border-[#E5E4DF] bg-[#FAF9F6] p-4 space-y-3 text-xs">
                <div className="font-semibold text-[#181A18]">
                  Domain Validation Preview ({domainPreview.updates.length} updates)
                </div>
                {domainPreview.errors.length > 0 && (
                  <ul className="space-y-1 text-red-700 list-disc pl-4">
                    {domainPreview.errors.slice(0, 5).map((e, i) => (
                      <li key={i}>
                        Row {e.row}: {e.message}
                      </li>
                    ))}
                  </ul>
                )}
                {domainPreview.updates.length > 0 && (
                  <button
                    type="button"
                    onClick={commitImport}
                    className="rounded-lg bg-[#14452F] px-4 py-2 text-xs font-medium text-white hover:bg-[#0F3524]"
                  >
                    Apply {domainPreview.updates.length} Domain Check Update(s)
                  </button>
                )}
              </div>
            )}
          </div>

          <div className="lg:col-span-5 rounded-xl border border-[#E5E4DF] bg-white p-6 space-y-4">
            <h2 className="text-base font-semibold text-[#181A18]">
              Workspace JSON Backup & Restore
            </h2>
            <p className="text-xs leading-relaxed text-[#5C615D]">
              Export or restore a complete snapshot of startups, founders, your profile, saved
              founders, email drafts, outreach tracker, and settings.
            </p>
            <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-[#CFCFC7] bg-[#FAF9F6] p-6 text-center hover:border-[#14452F]">
              <Upload className="h-5 w-5 text-[#14452F]" />
              <span className="mt-2 text-xs font-medium text-[#181A18]">
                Restore from foundrmap-backup.json
              </span>
              <input
                type="file"
                accept=".json,application/json"
                onChange={handleBackupRestore}
                className="sr-only"
              />
            </label>
          </div>
        </div>
      )}

      {/* Startup Edit Modal */}
      {editingStartup && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4 overflow-y-auto">
          <div className="w-full max-w-lg rounded-xl border border-[#E5E4DF] bg-white p-6 space-y-4 my-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-[#181A18]">
                Edit Startup — {editingStartup.startup_id}
              </h3>
              <button type="button" onClick={() => setEditingStartup(null)} aria-label="Close modal">
                <X className="h-4 w-4 text-[#5C615D]" />
              </button>
            </div>
            {editError && (
              <div className="rounded-lg border border-red-200 bg-red-50 p-2.5 text-xs text-red-800">
                {editError}
              </div>
            )}
            <div className="space-y-3 text-xs">
              <div>
                <label className="font-medium text-[#181A18]">Company Name *</label>
                <input
                  type="text"
                  value={editingStartup.company_name}
                  onChange={(e) =>
                    setEditingStartup({ ...editingStartup, company_name: e.target.value })
                  }
                  className="mt-1 w-full rounded-lg border border-[#E5E4DF] px-3 py-2"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-medium text-[#181A18]">Industry *</label>
                  <input
                    type="text"
                    value={editingStartup.industry}
                    onChange={(e) =>
                      setEditingStartup({ ...editingStartup, industry: e.target.value })
                    }
                    className="mt-1 w-full rounded-lg border border-[#E5E4DF] px-3 py-2"
                  />
                </div>
                <div>
                  <label className="font-medium text-[#181A18]">Subindustry</label>
                  <input
                    type="text"
                    value={editingStartup.subindustry}
                    onChange={(e) =>
                      setEditingStartup({ ...editingStartup, subindustry: e.target.value })
                    }
                    className="mt-1 w-full rounded-lg border border-[#E5E4DF] px-3 py-2"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-medium text-[#181A18]">Stage</label>
                  <input
                    type="text"
                    value={editingStartup.company_stage}
                    onChange={(e) =>
                      setEditingStartup({ ...editingStartup, company_stage: e.target.value })
                    }
                    className="mt-1 w-full rounded-lg border border-[#E5E4DF] px-3 py-2"
                  />
                </div>
                <div>
                  <label className="font-medium text-[#181A18]">Locations (semicolon-separated)</label>
                  <input
                    type="text"
                    value={editingStartup.locations.join('; ')}
                    onChange={(e) =>
                      setEditingStartup({
                        ...editingStartup,
                        locations: splitSemicolonField(e.target.value),
                      })
                    }
                    className="mt-1 w-full rounded-lg border border-[#E5E4DF] px-3 py-2"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-medium text-[#181A18]">Website URL</label>
                  <input
                    type="url"
                    value={editingStartup.website}
                    onChange={(e) =>
                      setEditingStartup({ ...editingStartup, website: e.target.value })
                    }
                    className="mt-1 w-full rounded-lg border border-[#E5E4DF] px-3 py-2"
                  />
                </div>
                <div>
                  <label className="font-medium text-[#181A18]">Careers URL</label>
                  <input
                    type="url"
                    value={editingStartup.careers_url}
                    onChange={(e) =>
                      setEditingStartup({ ...editingStartup, careers_url: e.target.value })
                    }
                    className="mt-1 w-full rounded-lg border border-[#E5E4DF] px-3 py-2"
                  />
                </div>
              </div>
              <div>
                <label className="font-medium text-[#181A18]">Technologies (semicolon-separated)</label>
                <input
                  type="text"
                  value={editingStartup.technologies.join('; ')}
                  onChange={(e) =>
                    setEditingStartup({
                      ...editingStartup,
                      technologies: splitSemicolonField(e.target.value),
                    })
                  }
                  className="mt-1 w-full rounded-lg border border-[#E5E4DF] px-3 py-2"
                />
              </div>
              <div>
                <label className="font-medium text-[#181A18]">Description *</label>
                <textarea
                  rows={2}
                  value={editingStartup.company_description}
                  onChange={(e) =>
                    setEditingStartup({ ...editingStartup, company_description: e.target.value })
                  }
                  className="mt-1 w-full rounded-lg border border-[#E5E4DF] px-3 py-2"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingStartup(null)}
                className="rounded-lg border border-[#E5E4DF] px-4 py-2 text-xs font-medium"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  const name = sanitiseText(editingStartup.company_name);
                  const industry = sanitiseText(editingStartup.industry);
                  const desc = sanitiseText(editingStartup.company_description);
                  if (!name || !industry || !desc) {
                    setEditError('Company name, industry, and description are required.');
                    return;
                  }
                  if (editingStartup.website.trim() && !sanitiseUrl(editingStartup.website)) {
                    setEditError('Website URL must start with http:// or https://.');
                    return;
                  }
                  if (editingStartup.careers_url.trim() && !sanitiseUrl(editingStartup.careers_url)) {
                    setEditError('Careers URL must start with http:// or https://.');
                    return;
                  }
                  try {
                    await db.startups.put({
                      ...editingStartup,
                      company_name: name,
                      industry,
                      company_description: desc,
                      website: sanitiseUrl(editingStartup.website),
                      careers_url: sanitiseUrl(editingStartup.careers_url),
                      user_edited: true,
                    });
                    setEditingStartup(null);
                    await refreshRecommendations();
                  } catch (err) {
                    setEditError(err instanceof Error ? err.message : 'Failed to save startup.');
                  }
                }}
                className="rounded-lg bg-[#14452F] px-4 py-2 text-xs font-medium text-white"
              >
                Save Changes
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Founder Edit Modal */}
      {editingFounder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4 overflow-y-auto">
          <div className="w-full max-w-lg rounded-xl border border-[#E5E4DF] bg-white p-6 space-y-4 my-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-[#181A18]">
                Edit Founder — {editingFounder.founder_id}
              </h3>
              <button type="button" onClick={() => setEditingFounder(null)} aria-label="Close modal">
                <X className="h-4 w-4 text-[#5C615D]" />
              </button>
            </div>
            {editError && (
              <div className="rounded-lg border border-red-200 bg-red-50 p-2.5 text-xs text-red-800">
                {editError}
              </div>
            )}
            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-medium text-[#181A18]">Founder Name *</label>
                  <input
                    type="text"
                    value={editingFounder.founder_name}
                    onChange={(e) =>
                      setEditingFounder({ ...editingFounder, founder_name: e.target.value })
                    }
                    className="mt-1 w-full rounded-lg border border-[#E5E4DF] px-3 py-2"
                  />
                </div>
                <div>
                  <label className="font-medium text-[#181A18]">Role *</label>
                  <input
                    type="text"
                    value={editingFounder.founder_role}
                    onChange={(e) =>
                      setEditingFounder({ ...editingFounder, founder_role: e.target.value })
                    }
                    className="mt-1 w-full rounded-lg border border-[#E5E4DF] px-3 py-2"
                  />
                </div>
              </div>
              <div>
                <label className="font-medium text-[#181A18]">Professional Bio</label>
                <textarea
                  rows={2}
                  value={editingFounder.professional_bio}
                  onChange={(e) =>
                    setEditingFounder({ ...editingFounder, professional_bio: e.target.value })
                  }
                  className="mt-1 w-full rounded-lg border border-[#E5E4DF] px-3 py-2"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-medium text-[#181A18]">Education (semicolon-separated)</label>
                  <input
                    type="text"
                    value={editingFounder.education.join('; ')}
                    onChange={(e) =>
                      setEditingFounder({
                        ...editingFounder,
                        education: splitSemicolonField(e.target.value),
                      })
                    }
                    className="mt-1 w-full rounded-lg border border-[#E5E4DF] px-3 py-2"
                  />
                </div>
                <div>
                  <label className="font-medium text-[#181A18]">Prior Companies (semicolon-separated)</label>
                  <input
                    type="text"
                    value={editingFounder.previous_companies.join('; ')}
                    onChange={(e) =>
                      setEditingFounder({
                        ...editingFounder,
                        previous_companies: splitSemicolonField(e.target.value),
                      })
                    }
                    className="mt-1 w-full rounded-lg border border-[#E5E4DF] px-3 py-2"
                  />
                </div>
              </div>
              <div>
                <label className="font-medium text-[#181A18]">Expertise (semicolon-separated)</label>
                <input
                  type="text"
                  value={editingFounder.expertise.join('; ')}
                  onChange={(e) =>
                    setEditingFounder({
                      ...editingFounder,
                      expertise: splitSemicolonField(e.target.value),
                    })
                  }
                  className="mt-1 w-full rounded-lg border border-[#E5E4DF] px-3 py-2"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-medium text-[#181A18]">Public Contact Email</label>
                  <input
                    type="email"
                    value={editingFounder.contact_email}
                    onChange={(e) =>
                      setEditingFounder({ ...editingFounder, contact_email: e.target.value })
                    }
                    className="mt-1 w-full rounded-lg border border-[#E5E4DF] px-3 py-2"
                  />
                </div>
                <div>
                  <label className="font-medium text-[#181A18]">Domain Check Status</label>
                  <select
                    value={editingFounder.domain_check_status}
                    onChange={(e) =>
                      setEditingFounder({
                        ...editingFounder,
                        domain_check_status: e.target.value as DomainCheckStatus,
                      })
                    }
                    className="mt-1 w-full rounded-lg border border-[#E5E4DF] bg-white px-3 py-2"
                  >
                    <option value="not_checked">Not checked</option>
                    <option value="mx_configured_mailbox_unverified">MX configured (mailbox unverified)</option>
                    <option value="no_mx_record">No MX record</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-medium text-[#181A18]">Contact Type</label>
                  <select
                    value={editingFounder.contact_type}
                    onChange={(e) =>
                      setEditingFounder({
                        ...editingFounder,
                        contact_type: e.target.value as ContactType,
                      })
                    }
                    className="mt-1 w-full rounded-lg border border-[#E5E4DF] bg-white px-3 py-2"
                  >
                    <option value="unavailable">Unavailable</option>
                    <option value="recruiting">Recruiting</option>
                    <option value="general_company">General company</option>
                    <option value="founder_public">Founder public</option>
                  </select>
                </div>
                <div>
                  <label className="font-medium text-[#181A18]">Verification Status</label>
                  <select
                    value={editingFounder.verification_status}
                    onChange={(e) =>
                      setEditingFounder({
                        ...editingFounder,
                        verification_status: e.target.value as VerificationStatus,
                      })
                    }
                    className="mt-1 w-full rounded-lg border border-[#E5E4DF] bg-white px-3 py-2"
                  >
                    <option value="contact_unavailable">Contact unavailable</option>
                    <option value="publicly_listed_company_contact">Publicly listed company contact</option>
                    <option value="publicly_documented_founder_contact">Publicly documented founder contact</option>
                  </select>
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingFounder(null)}
                className="rounded-lg border border-[#E5E4DF] px-4 py-2 text-xs font-medium"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  const name = sanitiseText(editingFounder.founder_name);
                  const role = sanitiseText(editingFounder.founder_role);
                  const email = sanitiseText(editingFounder.contact_email);
                  if (!name || !role) {
                    setEditError('Founder name and role are required.');
                    return;
                  }
                  if (email && !isValidEmailAddress(email)) {
                    setEditError('Contact email must be a valid email address or left blank.');
                    return;
                  }
                  try {
                    await db.founders.put({
                      ...editingFounder,
                      founder_name: name,
                      founder_role: role,
                      contact_email: email,
                      contact_type: email ? editingFounder.contact_type : 'unavailable',
                      verification_status: email ? editingFounder.verification_status : 'contact_unavailable',
                      user_edited: true,
                    });
                    setEditingFounder(null);
                    await refreshRecommendations();
                  } catch (err) {
                    setEditError(err instanceof Error ? err.message : 'Failed to save founder.');
                  }
                }}
                className="rounded-lg bg-[#14452F] px-4 py-2 text-xs font-medium text-white"
              >
                Save Changes
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
