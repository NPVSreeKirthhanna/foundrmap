import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  createEmptyUserProfile,
  db,
  DEFAULT_SETTINGS,
  ensureDatabaseInitialised,
  type SavedFounderEntry,
} from '@/src/database/db';
import {
  getEmbeddingProgress,
  subscribeEmbeddingProgress,
  type EmbeddingLoadProgress,
} from '@/src/services/embeddingEngine/embeddingEngine';
import { generateFounderRecommendations } from '@/src/services/recommendationEngine/recommendationEngine';
import type {
  AppSettings,
  EmailDraft,
  FounderRecommendation,
  FounderRecord,
  OutreachRecord,
  OutreachStatus,
  RecommendationWeights,
  StartupRecord,
  UserProfile,
} from '@/src/types';

interface WorkspaceContextValue {
  ready: boolean;
  startups: StartupRecord[];
  founders: FounderRecord[];
  profile: UserProfile;
  savedFounders: SavedFounderEntry[];
  savedFounderIds: Set<string>;
  emailDrafts: EmailDraft[];
  outreachRecords: OutreachRecord[];
  settings: AppSettings;
  recommendations: FounderRecommendation[];
  isScoring: boolean;
  embeddingProgress: EmbeddingLoadProgress;
  profileCompleteness: number;
  refreshRecommendations: (
    overrideProfile?: UserProfile,
    overrideWeights?: RecommendationWeights,
    overrideMode?: 'auto' | 'tfidf_only'
  ) => Promise<FounderRecommendation[]>;
  updateProfile: (next: UserProfile) => Promise<void>;
  updateWeights: (weights: RecommendationWeights) => Promise<void>;
  updateSettings: (partial: Partial<AppSettings>) => Promise<void>;
  toggleSaveFounder: (founderId: string, startupId: string) => Promise<boolean>;
  upsertOutreachForFounder: (params: {
    founderId: string;
    startupId: string;
    subject?: string;
    purpose?: OutreachRecord['purpose'];
    status: OutreachStatus;
    draftId?: string;
    actor: 'system' | 'user';
    eventLabel: string;
    details?: string;
  }) => Promise<void>;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

export function computeProfileCompleteness(profile: UserProfile): number {
  const checks = [
    Boolean(profile.name.trim()),
    Boolean(profile.summary.trim()),
    Boolean(profile.institution.trim() || profile.education.trim()),
    Boolean(profile.degree.trim()),
    profile.technical_skills.length > 0 || profile.programming_languages.length > 0,
    profile.projects.length > 0 || profile.experiences.length > 0,
    profile.preferred_industries.length > 0,
    profile.preferred_cities.length > 0 || profile.opportunity_goals.length > 0,
  ];
  return Math.round((checks.filter(Boolean).length / checks.length) * 100);
}

export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [recommendations, setRecommendations] = useState<FounderRecommendation[]>([]);
  const [isScoring, setIsScoring] = useState(false);
  const [embeddingProgress, setEmbeddingProgress] = useState<EmbeddingLoadProgress>(
    getEmbeddingProgress()
  );
  const scoringRunIdRef = useRef(0);

  useEffect(() => {
    let mounted = true;
    ensureDatabaseInitialised()
      .then(() => {
        if (mounted) setReady(true);
      })
      .catch((err) => {
        console.error('Database initialisation failed:', err);
        if (mounted) setReady(true);
      });
    const unsub = subscribeEmbeddingProgress(setEmbeddingProgress);
    return () => {
      mounted = false;
      unsub();
    };
  }, []);

  const startups = useLiveQuery(() => db.startups.toArray(), [], [] as StartupRecord[]);
  const founders = useLiveQuery(() => db.founders.toArray(), [], [] as FounderRecord[]);
  const profileRow = useLiveQuery(() => db.userProfiles.get('primary'), []);
  const savedFounders = useLiveQuery(
    () => db.savedFounders.toArray(),
    [],
    [] as SavedFounderEntry[]
  );
  const emailDrafts = useLiveQuery(
    () => db.emailDrafts.orderBy('updated_at').reverse().toArray(),
    [],
    [] as EmailDraft[]
  );
  const outreachRecords = useLiveQuery(
    () => db.outreachRecords.orderBy('last_activity_at').reverse().toArray(),
    [],
    [] as OutreachRecord[]
  );
  const settingsRow = useLiveQuery(() => db.settings.get('app'), []);

  const profile = useMemo(
    () => profileRow ?? createEmptyUserProfile(),
    [profileRow]
  );
  const settings = useMemo(
    () => settingsRow ?? DEFAULT_SETTINGS,
    [settingsRow]
  );
  const savedFounderIds = useMemo(
    () => new Set(savedFounders.map((s) => s.founder_id)),
    [savedFounders]
  );

  const profileCompleteness = useMemo(
    () => computeProfileCompleteness(profile),
    [profile]
  );

  const refreshRecommendations = useCallback(
    async (
      overrideProfile?: UserProfile,
      overrideWeights?: RecommendationWeights,
      overrideMode?: 'auto' | 'tfidf_only'
    ) => {
      const runId = ++scoringRunIdRef.current;
      const currentFounders = await db.founders.toArray();
      const currentStartups = await db.startups.toArray();
      const activeProfile = overrideProfile ?? (await db.userProfiles.get('primary')) ?? createEmptyUserProfile();
      const activeSettings = (await db.settings.get('app')) ?? DEFAULT_SETTINGS;

      setIsScoring(true);
      try {
        const recs = await generateFounderRecommendations(
          activeProfile,
          currentFounders,
          currentStartups,
          overrideWeights ?? activeSettings.weights,
          overrideMode ?? activeSettings.preferred_matching_mode
        );
        if (scoringRunIdRef.current === runId) {
          setRecommendations(recs);
        }
        return recs;
      } finally {
        if (scoringRunIdRef.current === runId) {
          setIsScoring(false);
        }
      }
    },
    []
  );

  // Automatically score founders once DB is ready and whenever founders/startups/profile/weights change
  useEffect(() => {
    if (!ready || !founders.length || !startups.length) return;
    const runId = ++scoringRunIdRef.current;
    setIsScoring(true);
    generateFounderRecommendations(
      profile,
      founders,
      startups,
      settings.weights,
      settings.preferred_matching_mode
    )
      .then((recs) => {
        if (scoringRunIdRef.current === runId) setRecommendations(recs);
      })
      .finally(() => {
        if (scoringRunIdRef.current === runId) setIsScoring(false);
      });
  }, [ready, founders, startups, profile, settings.weights, settings.preferred_matching_mode]);

  const updateProfile = useCallback(async (next: UserProfile) => {
    const clean = {
      ...next,
      id: 'primary',
      updated_at: new Date().toISOString(),
    };
    await db.userProfiles.put(clean);
  }, []);

  const updateWeights = useCallback(async (weights: RecommendationWeights) => {
    const existing = (await db.settings.get('app')) ?? DEFAULT_SETTINGS;
    await db.settings.put({
      ...existing,
      id: 'app',
      weights,
      updated_at: new Date().toISOString(),
    });
  }, []);

  const updateSettings = useCallback(async (partial: Partial<AppSettings>) => {
    const existing = (await db.settings.get('app')) ?? DEFAULT_SETTINGS;
    await db.settings.put({
      ...existing,
      ...partial,
      id: 'app',
      updated_at: new Date().toISOString(),
    });
  }, []);

  const upsertOutreachForFounder = useCallback(
    async (params: {
      founderId: string;
      startupId: string;
      subject?: string;
      purpose?: OutreachRecord['purpose'];
      status: OutreachStatus;
      draftId?: string;
      actor: 'system' | 'user';
      eventLabel: string;
      details?: string;
    }) => {
      const now = new Date().toISOString();
      const existing = await db.outreachRecords
        .where('founder_id')
        .equals(params.founderId)
        .first();

      const event = {
        id: `evt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        timestamp: now,
        actor: params.actor,
        event: params.eventLabel,
        details: params.details,
      };

      if (existing) {
        await db.outreachRecords.put({
          ...existing,
          draft_id: params.draftId ?? existing.draft_id,
          subject: params.subject ?? existing.subject,
          purpose: params.purpose ?? existing.purpose,
          status: params.status,
          reviewed_at:
            params.status === 'reviewed' || params.status === 'approved'
              ? now
              : existing.reviewed_at,
          last_activity_at: now,
          history: [event, ...existing.history],
        });
      } else {
        await db.outreachRecords.put({
          id: `out_${params.founderId}_${Date.now()}`,
          founder_id: params.founderId,
          startup_id: params.startupId,
          draft_id: params.draftId,
          subject: params.subject || '',
          purpose: params.purpose || 'internship_enquiry',
          status: params.status,
          notes: '',
          created_at: now,
          reviewed_at:
            params.status === 'reviewed' || params.status === 'approved' ? now : undefined,
          last_activity_at: now,
          history: [event],
        });
      }
    },
    []
  );

  const toggleSaveFounder = useCallback(
    async (founderId: string, startupId: string) => {
      const existing = await db.savedFounders.get(founderId);
      if (existing) {
        await db.savedFounders.delete(founderId);
        return false;
      }
      await db.savedFounders.put({
        founder_id: founderId,
        startup_id: startupId,
        saved_at: new Date().toISOString(),
      });
      const existingOutreach = await db.outreachRecords
        .where('founder_id')
        .equals(founderId)
        .first();
      if (!existingOutreach) {
        await upsertOutreachForFounder({
          founderId,
          startupId,
          status: 'saved',
          actor: 'user',
          eventLabel: 'Saved founder to shortlist',
        });
      }
      return true;
    },
    [upsertOutreachForFounder]
  );

  const value: WorkspaceContextValue = {
    ready,
    startups,
    founders,
    profile,
    savedFounders,
    savedFounderIds,
    emailDrafts,
    outreachRecords,
    settings,
    recommendations,
    isScoring,
    embeddingProgress,
    profileCompleteness,
    refreshRecommendations,
    updateProfile,
    updateWeights,
    updateSettings,
    toggleSaveFounder,
    upsertOutreachForFounder,
  };

  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
}

export function useWorkspace(): WorkspaceContextValue {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) {
    throw new Error('useWorkspace must be used inside WorkspaceProvider');
  }
  return ctx;
}
