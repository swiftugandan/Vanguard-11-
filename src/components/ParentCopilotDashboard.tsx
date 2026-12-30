import React, { useEffect, useMemo, useState } from 'react';
import {
  CalendarCheck,
  CheckCircle2,
  Printer,
  Search,
  Shield,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import { authFetch } from '../lib/firebase.ts';
import { clearCachedSession } from '../lib/offlineCache.ts';
import { ALL_48_SKILLS, SEASONS } from '../data/codexCatalog.ts';
import { PaperBridgeStudio } from './PaperBridgeStudio.tsx';
import type {
  CalibrationMode,
  DomainCode,
  MilestoneDTO,
  OmrScanDTO,
  QuestionDTO,
} from '../types/vanguard.ts';

import type { ParentTab } from './WorkspaceShell.tsx';

interface ParentCopilotDashboardProps {
  parentToken: string;
  activeTab: ParentTab;
  onChangeTab: (tab: ParentTab) => void;
  refreshKey?: number;
  arcadeEnabled?: boolean;
  arcadeRunsPlayed?: number;
  onToggleArcadeEnabled?: (enabled: boolean) => void;
  onExitParent: () => void;
  onConfigUpdated: () => void;
  onParentTokenUpdated?: (nextToken: string) => void;
  onParentSessionExpired?: () => void;
  onDrillArchetype?: (archetypeCode: string) => void;
  onOpenTutorLesson?: (archetypeCode: string) => void;
}

interface ParentAnalyticsPayload {
  profile: {
    callsign: string;
    activeSeason: number;
    calibrationMode: CalibrationMode;
    parentPinConfigured: boolean;
    streakDays: number;
    dailyActiveSeconds: number;
  };
  readiness: {
    projectedAqs: number;
    targetBand: { label: string; min: number; max: number };
    domainReadiness: {
      englishPct: number;
      vrPct: number;
      mathsPct: number;
      nvrSpatialPct: number;
    };
  };
  weeklyBalance: {
    englishPct: number;
    vrPct: number;
    verbalTotalPct: number;
    mathsPct: number;
    nvrSpatialPct: number;
    totalAttempts: number;
  };
  bucketCounts: Record<string, number>;
  omrHygiene: {
    totalCleanErases: number;
    totalScannerFouls: number;
    totalPlaceholders: number;
    recentScansCount: number;
    zeroRowShiftPass: boolean;
  };
  glitchForgeSummary: {
    activeCount: number;
    retiredCount: number;
    clearRatePct: number;
    activeQuestionIds?: string[];
  };
  vocabSummary?: {
    savedCount: number;
    dueCount: number;
    masteredCount: number;
  };
  masteryNodes: Array<{
    skillCode: string;
    domain: DomainCode;
    studentElo: number;
    pLearned: number;
    medianSolveMs: number | null;
    attemptsCount: number;
    correctCount: number;
    codexUnlocked: boolean;
  }>;
  omrScans: OmrScanDTO[];
  milestones: MilestoneDTO[];
}

interface WeeklyBrief {
  headline: string;
  bullets: Array<{ category: string; insight: string; action: string }>;
  offlineGame: {
    title: string;
    targetSkill: string;
    durationLabel: string;
    howToPlay: string;
  };
}

const DOMAIN_LABELS: Record<DomainCode, string> = {
  ENGLISH: 'English',
  VR: 'Verbal Puzzles',
  MATHS: 'Maths',
  NVR_SPATIAL: 'Shapes & 3D',
};

export const ParentCopilotDashboard: React.FC<ParentCopilotDashboardProps> = ({
  parentToken,
  activeTab,
  onChangeTab,
  refreshKey = 0,
  arcadeEnabled = true,
  arcadeRunsPlayed = 0,
  onToggleArcadeEnabled,
  onExitParent,
  onConfigUpdated,
  onParentTokenUpdated,
  onParentSessionExpired,
  onDrillArchetype,
  onOpenTutorLesson,
}) => {
  const [data, setData] = useState<ParentAnalyticsPayload | null>(null);
  const [allQuestions, setAllQuestions] = useState<QuestionDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [savingConfig, setSavingConfig] = useState(false);

  const [domainFilter, setDomainFilter] = useState<'ALL' | DomainCode>('ALL');
  const [topicSearch, setTopicSearch] = useState('');
  const [brief, setBrief] = useState<WeeklyBrief | null>(null);
  const [briefLoading, setBriefLoading] = useState(false);
  const [briefError, setBriefError] = useState<string | null>(null);

  const [callsignInput, setCallsignInput] = useState('');
  const [newPinInput, setNewPinInput] = useState('');
  const [configToast, setConfigToast] = useState<string | null>(null);
  const [configError, setConfigError] = useState<string | null>(null);
  const [questionsError, setQuestionsError] = useState<string | null>(null);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [resettingProgress, setResettingProgress] = useState(false);

  const nodeMetaMap = useMemo(
    () =>
      new Map<string, { name: string; targetSeconds: number }>(
        ALL_48_SKILLS.map((n) => [n.code, { name: n.name, targetSeconds: n.targetSeconds }] as const),
      ),
    [],
  );

  const loadDashboard = async (tokenOverride?: string) => {
    const activeToken = tokenOverride ?? parentToken;
    setLoading(true);
    setError(null);
    try {
      const [dashRes, qRes] = await Promise.all([
        authFetch('/api/parent/dashboard', { headers: { 'x-parent-token': activeToken } }),
        authFetch('/api/questions'),
      ]);
      if (dashRes.status === 403) {
        onParentSessionExpired?.();
        return;
      }
      if (!dashRes.ok) {
        const body = await dashRes.json().catch(() => ({}));
        throw new Error(body.error || 'Could not load Parent View.');
      }
      const dashJson = (await dashRes.json()) as ParentAnalyticsPayload;
      setData(dashJson);
      setCallsignInput(dashJson.profile.callsign);

      if (qRes.ok) {
        const qJson = await qRes.json();
        setAllQuestions(qJson.questions ?? []);
        setQuestionsError(null);
      } else {
        setQuestionsError('Could not load the question bank for printing. Tap Retry to try again.');
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not load Parent View.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [parentToken, refreshKey]);

  const patchConfig = async (payload: Record<string, unknown>, successMsg: string) => {
    setSavingConfig(true);
    setConfigToast(null);
    setConfigError(null);
    try {
      const res = await authFetch('/api/parent/config', {
        method: 'PATCH',
        headers: { 'x-parent-token': parentToken },
        body: JSON.stringify(payload),
      });
      if (res.status === 403) {
        onParentSessionExpired?.();
        return;
      }
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error || 'Could not save settings.');
      const nextToken = typeof body.parentToken === 'string' ? body.parentToken : undefined;
      if (nextToken) {
        onParentTokenUpdated?.(nextToken);
      }
      setConfigToast(successMsg);
      setNewPinInput('');
      await loadDashboard(nextToken);
      onConfigUpdated();
      window.setTimeout(() => setConfigToast(null), 3000);
    } catch (err: unknown) {
      setConfigError(err instanceof Error ? err.message : 'Could not save settings.');
    } finally {
      setSavingConfig(false);
    }
  };

  const handleResetProgress = async () => {
    setResettingProgress(true);
    setConfigToast(null);
    setConfigError(null);
    try {
      const res = await authFetch('/api/parent/reset-progress', {
        method: 'POST',
        headers: { 'x-parent-token': parentToken },
        body: JSON.stringify({ confirm: true }),
      });
      if (res.status === 403) {
        onParentSessionExpired?.();
        return;
      }
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error || 'Could not reset progress right now.');
      }
      await clearCachedSession();
      setConfirmResetOpen(false);
      setBrief(null);
      setConfigToast('Progress reset to a clean Day 1 start.');
      await loadDashboard();
      onConfigUpdated();
      window.setTimeout(() => setConfigToast(null), 4000);
    } catch (err: unknown) {
      setConfigError(err instanceof Error ? err.message : 'Could not reset progress right now.');
    } finally {
      setResettingProgress(false);
    }
  };

  const handleToggleMilestone = async (m: MilestoneDTO) => {
    try {
      const res = await authFetch(`/api/parent/milestones/${m.id}`, {
        method: 'PATCH',
        headers: { 'x-parent-token': parentToken },
        body: JSON.stringify({ completed: !m.completed }),
      });
      if (res.status === 403) {
        onParentSessionExpired?.();
        return;
      }
      if (!res.ok) return;
      setData((prev) =>
        prev
          ? {
              ...prev,
              milestones: prev.milestones.map((item) =>
                item.id === m.id ? { ...item, completed: !m.completed } : item,
              ),
            }
          : prev,
      );
    } catch {
      // ignore
    }
  };

  const handleGenerateBrief = async () => {
    setBriefLoading(true);
    setBriefError(null);
    try {
      const res = await authFetch('/api/parent/weekly-brief', {
        method: 'POST',
        headers: { 'x-parent-token': parentToken },
      });
      if (res.status === 403) {
        onParentSessionExpired?.();
        return;
      }
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Could not create weekly summary right now.');
      setBrief(json);
    } catch (err: unknown) {
      setBriefError(err instanceof Error ? err.message : 'Could not create weekly summary right now.');
    } finally {
      setBriefLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-[1120px] px-6 py-8 space-y-6">
        <div className="h-8 w-56 rounded-lg bg-slate-200 animate-pulse" />
        <div className="grid grid-cols-1 md:grid-cols-4 gap-5">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 rounded-2xl bg-white border border-slate-200 animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="mx-auto max-w-[1120px] px-6 py-16 flex flex-col items-center justify-center space-y-4">
        <p className="text-sm text-red-700 font-medium">{error || 'Unable to load Parent View.'}</p>
        <button
          type="button"
          onClick={onExitParent}
          className="rounded-xl bg-[#0284C7] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#0369A1] transition-colors cursor-pointer"
        >
          Back to Home
        </button>
      </div>
    );
  }

  const totalBucketSamples = Math.max(
    1,
    Object.values(data.bucketCounts).reduce((a, b) => a + b, 0),
  );

  const normalizedSearch = topicSearch.trim().toLowerCase();
  const filteredNodes = data.masteryNodes
    .filter((n) => (domainFilter === 'ALL' ? true : n.domain === domainFilter))
    .filter((n) => {
      if (!normalizedSearch) return true;
      const name = (nodeMetaMap.get(n.skillCode)?.name ?? n.skillCode).toLowerCase();
      const subj = DOMAIN_LABELS[n.domain].toLowerCase();
      return name.includes(normalizedSearch) || subj.includes(normalizedSearch);
    })
    .sort((a, b) => a.pLearned - b.pLearned);

  const aqsOnTrack = data.readiness.projectedAqs >= data.readiness.targetBand.min;

  const pageHeader =
    activeTab === 'OVERVIEW'
      ? {
          title: 'Parent Summary',
          subtitle: `Private overview and study settings for ${data.profile.callsign}.`,
        }
      : activeTab === 'HEATMAP'
        ? {
            title: 'Topic Progress',
            subtitle: 'Topics needing the most practice appear first so you know what to focus on.',
          }
        : activeTab === 'PAPER_BRIDGE'
          ? {
              title: 'Print & Scan Papers',
              subtitle: 'Print realistic Warwickshire booklets and mark finished answer sheets from a photo.',
            }
          : {
              title: 'Warwickshire 2027 Key Dates',
              subtitle: 'Expected milestones for the September 2027 exam. Always check final dates with the council.',
            };

  return (
    <div className="mx-auto max-w-[1120px] px-4 sm:px-6 py-6 sm:py-8 space-y-8 print:max-w-none print:p-0 print:space-y-0">
      <div className="no-print space-y-1.5">
        <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900">
          {pageHeader.title}
        </h1>
        <p className="text-sm text-slate-500">{pageHeader.subtitle}</p>
      </div>

      {configToast && (
        <div className="no-print rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-900">
          {configToast}
        </div>
      )}

      {configError && (
        <div className="no-print rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-800 flex items-center justify-between gap-3">
          <span>{configError}</span>
          <button
            type="button"
            onClick={() => setConfigError(null)}
            className="font-semibold text-red-900 hover:underline cursor-pointer shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

        {/* TAB 1: SUMMARY & SETTINGS */}
        {activeTab === 'OVERVIEW' && (
          <div className="space-y-8">
            {/* 4 Plain-English Headline Numbers */}
            <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-2">
                <div className="text-xs text-slate-500">Estimated Score</div>
                <div className="flex items-baseline justify-between">
                  <span className="font-mono text-2xl font-semibold text-slate-900 tabular-nums">
                    ~{data.readiness.projectedAqs}
                  </span>
                  <span
                    className={`text-xs font-semibold ${
                      aqsOnTrack ? 'text-emerald-700' : 'text-amber-700'
                    }`}
                  >
                    {aqsOnTrack ? 'On Track' : 'Building'}
                  </span>
                </div>
                <div className="text-xs text-slate-500 tabular-nums">
                  Target {data.readiness.targetBand.min}–{data.readiness.targetBand.max} (Parent only)
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-2">
                <div className="text-xs text-slate-500">This Week’s Mix</div>
                <div className="font-mono text-2xl font-semibold text-slate-900 tabular-nums">
                  {data.weeklyBalance.verbalTotalPct} / {data.weeklyBalance.mathsPct} /{' '}
                  {data.weeklyBalance.nvrSpatialPct}
                </div>
                <div className="text-xs text-slate-500">
                  Goal: 50% Words · 25% Maths · 25% Shapes
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-2">
                <div className="text-xs text-slate-500">Fix-It Clear Rate</div>
                <div className="flex items-baseline justify-between">
                  <span className="font-mono text-2xl font-semibold text-slate-900 tabular-nums">
                    {data.glitchForgeSummary.clearRatePct}%
                  </span>
                  <span className="text-xs font-medium text-slate-500 tabular-nums">
                    {data.glitchForgeSummary.activeCount} waiting
                  </span>
                </div>
                <div className="text-xs text-slate-500">Goal: over 80% cleared on retry</div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-2">
                <div className="text-xs text-slate-500">Answer Sheet Habits</div>
                <div className="flex items-baseline justify-between">
                  <span className="font-mono text-2xl font-semibold text-slate-900 tabular-nums">
                    {data.omrHygiene.zeroRowShiftPass ? 'Clean' : 'Check'}
                  </span>
                  <span className="text-xs text-slate-500 tabular-nums">
                    {data.omrHygiene.totalScannerFouls} slips
                  </span>
                </div>
                <div className="text-xs text-slate-500 tabular-nums">
                  {data.omrHygiene.totalCleanErases} clean rub-outs · {data.omrHygiene.totalPlaceholders} flagged
                </div>
              </div>
            </section>

            {data.vocabSummary && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/80 px-4 py-2.5 text-xs text-slate-600">
                <span className="font-semibold text-slate-800">11+ Word Vault</span>
                <div className="flex flex-wrap items-center gap-4 tabular-nums">
                  <span>
                    <strong className="font-semibold text-slate-900">
                      {data.vocabSummary.savedCount}
                    </strong>{' '}
                    saved
                  </span>
                  <span>
                    <strong className="font-semibold text-emerald-700">
                      {data.vocabSummary.masteredCount}
                    </strong>{' '}
                    mastered
                  </span>
                  <span>
                    <strong className="font-semibold text-indigo-700">
                      {data.vocabSummary.dueCount}
                    </strong>{' '}
                    due for flash review
                  </span>
                </div>
              </div>
            )}

            {/* Target Schools & Study Stage + How He's Solving */}
            <section className="grid grid-cols-1 lg:grid-cols-12 gap-8">
              <div className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-7 space-y-7">
                <div className="flex items-center gap-2 border-b border-slate-100 pb-4">
                  <SlidersHorizontal className="w-4 h-4 text-slate-600" />
                  <h2 className="font-display text-lg font-semibold text-slate-900">
                    Study Settings
                  </h2>
                </div>

                {/* School Target Toggle */}
                <div className="space-y-3">
                  <div className="text-xs font-semibold text-slate-700">Target Schools</div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    {(
                      [
                        {
                          mode: 'RUGBY_BASELINE' as const,
                          title: 'Rugby Schools',
                          desc: 'Score target ~208–213 · Steady accuracy for Ashlawn & Lawrence Sheriff.',
                        },
                        {
                          mode: 'STRATFORD_STRETCH' as const,
                          title: 'Stratford Schools',
                          desc: 'Score target ~225–239 · Adds harder maths, classic stories & 3D puzzles.',
                        },
                      ] as const
                    ).map((opt) => {
                      const active = data.profile.calibrationMode === opt.mode;
                      return (
                        <button
                          key={opt.mode}
                          type="button"
                          disabled={savingConfig}
                          onClick={() =>
                            patchConfig({ calibrationMode: opt.mode }, `Switched to ${opt.title}.`)
                          }
                          className={`text-left rounded-xl border p-4 transition-colors cursor-pointer ${
                            active
                              ? 'border-[#0284C7] bg-sky-50/60'
                              : 'border-slate-200 bg-white hover:border-slate-300'
                          }`}
                        >
                          <div className="flex items-center justify-between text-sm font-semibold text-slate-900">
                            <span>{opt.title}</span>
                            {active && <span className="text-xs text-[#0284C7]">Active</span>}
                          </div>
                          <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">{opt.desc}</p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Study Stages 1-4 */}
                <div className="space-y-3">
                  <div className="text-xs font-semibold text-slate-700">Study Stage</div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {SEASONS.map((s) => {
                      const active = data.profile.activeSeason === s.season;
                      return (
                        <button
                          key={s.season}
                          type="button"
                          disabled={savingConfig}
                          onClick={() =>
                            patchConfig(
                              { activeSeason: s.season },
                              `Study stage set to Stage ${s.season}: ${s.name}.`,
                            )
                          }
                          className={`text-left rounded-xl border p-3.5 transition-colors cursor-pointer ${
                            active
                              ? 'border-[#0284C7] bg-sky-50/70 text-slate-900'
                              : 'border-slate-200 bg-white text-slate-800 hover:border-slate-300'
                          }`}
                        >
                          <div className="flex items-center justify-between font-mono text-[11px] text-slate-500">
                            <span>Stage {s.season}</span>
                            {active && (
                              <span className="font-sans font-semibold text-[#0284C7]">Active</span>
                            )}
                          </div>
                          <div className="text-xs font-semibold text-slate-900 mt-1">{s.name}</div>
                          <div className="text-[11px] text-slate-500 mt-0.5">{s.windowLabel}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Nickname & PIN */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-slate-100">
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-slate-700">Student Nickname</label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={callsignInput}
                        onChange={(e) => setCallsignInput(e.target.value)}
                        maxLength={24}
                        className="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-900"
                      />
                      <button
                        type="button"
                        disabled={savingConfig || callsignInput.trim().length === 0}
                        onClick={() =>
                          patchConfig({ callsign: callsignInput.trim() }, 'Nickname saved.')
                        }
                        className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                      >
                        Save
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-slate-700">Change 4-Digit PIN</label>
                    <div className="flex gap-2">
                      <input
                        type="password"
                        inputMode="numeric"
                        maxLength={4}
                        value={newPinInput}
                        onChange={(e) => setNewPinInput(e.target.value.replace(/\D/g, '').slice(0, 4))}
                        placeholder="New PIN"
                        className="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-xs font-mono text-slate-900"
                      />
                      <button
                        type="button"
                        disabled={savingConfig || newPinInput.length !== 4}
                        onClick={() => patchConfig({ newPin: newPinInput }, 'Parent PIN updated.')}
                        className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                      >
                        Update
                      </button>
                    </div>
                  </div>
                </div>

                {/* Goofy Reward Games Toggle */}
                {onToggleArcadeEnabled && (
                  <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                    <div className="space-y-0.5">
                      <div className="text-xs font-medium text-slate-700">
                        Goofy Reward Games
                      </div>
                      <p className="text-xs text-slate-500">
                        Let your child spend earned practice tokens on 1-minute doodle games ({arcadeRunsPlayed} played so far).
                      </p>
                    </div>
                    <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100">
                      <button
                        type="button"
                        onClick={() => onToggleArcadeEnabled(true)}
                        className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                          arcadeEnabled
                            ? 'bg-white text-[#0284C7] shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        On
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleArcadeEnabled(false)}
                        className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                          !arcadeEnabled
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        Paused
                      </button>
                    </div>
                  </div>
                )}

                {/* Clean-Slate Day-1 Reset */}
                <div className="pt-4 border-t border-slate-100">
                  {!confirmResetOpen ? (
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="space-y-0.5">
                        <div className="text-xs font-medium text-slate-700">Start Fresh</div>
                        <p className="text-xs text-slate-500">
                          Clear starter points and practice history to begin from Day 1.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setConfirmResetOpen(true)}
                        className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:border-red-300 hover:text-red-700 cursor-pointer whitespace-nowrap"
                      >
                        Reset Progress
                      </button>
                    </div>
                  ) : (
                    <div className="rounded-xl border border-red-200 bg-red-50/70 p-4 space-y-3">
                      <p className="text-xs text-red-900 leading-relaxed">
                        This clears all points, streaks, topic history, marked papers, and Fix-It items back to Day 1. Your Parent PIN, school target, and 2027 dates stay saved.
                      </p>
                      <div className="flex items-center gap-2.5">
                        <button
                          type="button"
                          disabled={resettingProgress}
                          onClick={handleResetProgress}
                          className="rounded-xl bg-red-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50 cursor-pointer"
                        >
                          {resettingProgress ? 'Resetting...' : 'Yes, Start Fresh'}
                        </button>
                        <button
                          type="button"
                          disabled={resettingProgress}
                          onClick={() => setConfirmResetOpen(false)}
                          className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* How He's Solving */}
              <div className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-7 space-y-6 flex flex-col justify-between">
                <div className="space-y-5">
                  <div>
                    <h2 className="font-display text-lg font-semibold text-slate-900">
                      How He’s Solving
                    </h2>
                    <p className="text-xs text-slate-500 mt-1">
                      Shows whether mistakes come from rushing or tricky topics.
                    </p>
                  </div>

                  <div className="space-y-4">
                    {(
                      [
                        ['CLEAN_MASTERY', 'Quick & Accurate', 'bg-emerald-600'],
                        ['FRAGILE_SLOW_FLUENCY', 'Accurate, Taking Longer', 'bg-[#0284C7]'],
                        ['CONCEPTUAL_DISTRACTOR_TRAP', 'Tricky Topic', 'bg-amber-500'],
                        ['CARELESS_SLIP', 'Small Slip or Skipped', 'bg-orange-500'],
                        ['IMPULSIVE_TILT', 'Rushed Guess (under 8s)', 'bg-red-600'],
                      ] as const
                    ).map(([key, label, barColor]) => {
                      const count = data.bucketCounts[key] ?? 0;
                      const pct = Math.round((count / totalBucketSamples) * 100);
                      return (
                        <div key={key} className="space-y-1.5">
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-slate-700 font-medium">{label}</span>
                            <span className="font-mono text-slate-500 tabular-nums">
                              {count} ({pct}%)
                            </span>
                          </div>
                          <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                            <div className={`h-full rounded-full ${barColor}`} style={{ width: `${pct}%` }} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="pt-4 border-t border-slate-100 flex items-center justify-between text-xs">
                  <span className="text-slate-500">Ready for a printed practice paper?</span>
                  <button
                    type="button"
                    onClick={() => onChangeTab('PAPER_BRIDGE')}
                    className="inline-flex items-center gap-1.5 font-semibold text-[#0284C7] hover:text-[#0369A1] cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>Open Print & Scan</span>
                  </button>
                </div>
              </div>
            </section>

            {/* Weekly Summary & Car Game */}
            <section className="rounded-2xl border border-slate-200 bg-white p-7 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="font-display text-lg font-semibold text-slate-900">
                    Weekly Summary & Car Game
                  </h2>
                  <p className="text-xs text-slate-500 mt-1">
                    Three short takeaways from recent practice plus a 5-minute screen-free game.
                  </p>
                </div>

                <button
                  type="button"
                  disabled={briefLoading}
                  onClick={handleGenerateBrief}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#0284C7] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#0369A1] transition-colors disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Sparkles className="w-4 h-4 text-white" />
                  <span>{briefLoading ? 'Writing Summary...' : 'Create Weekly Summary'}</span>
                </button>
              </div>

              {briefError && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
                  {briefError}
                </div>
              )}

              {brief ? (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 pt-2">
                  <div className="lg:col-span-7 space-y-3.5">
                    <h3 className="font-display text-base font-semibold text-slate-900">
                      {brief.headline}
                    </h3>
                    <div className="space-y-3">
                      {brief.bullets.map((b, idx) => (
                        <div
                          key={idx}
                          className="rounded-xl border border-slate-200 bg-[#F7F8FA] p-4 space-y-1.5"
                        >
                          <div className="text-xs font-semibold text-slate-900">{b.category}</div>
                          <p className="text-xs text-slate-700 leading-relaxed">{b.insight}</p>
                          <p className="text-xs text-[#0284C7] font-medium pt-0.5">
                            Try next: {b.action}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="lg:col-span-5 rounded-2xl border border-amber-200 bg-amber-50/70 p-6 space-y-3 flex flex-col justify-between">
                    <div className="space-y-2">
                      <div className="text-xs font-semibold text-amber-900">
                        5-Minute Car / Dinner Game · {brief.offlineGame.durationLabel}
                      </div>
                      <h4 className="font-display text-lg font-semibold text-slate-900">
                        {brief.offlineGame.title}
                      </h4>
                      <div className="text-xs text-slate-600">
                        Helps with:{' '}
                        <span className="font-medium text-slate-900">{brief.offlineGame.targetSkill}</span>
                      </div>
                      <p className="text-sm text-slate-800 leading-relaxed pt-1">
                        {brief.offlineGame.howToPlay}
                      </p>
                    </div>
                    <div className="text-xs text-amber-900 pt-3 border-t border-amber-200/80">
                      Screen-free practice that feels like a game.
                    </div>
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-slate-200 bg-[#F7F8FA] p-5 text-xs text-slate-600">
                  Click <strong>Create Weekly Summary</strong> to see three plain-English takeaways and a quick car or dinner-table game.
                </div>
              )}
            </section>
          </div>
        )}

        {/* TAB 2: TOPIC PROGRESS */}
        {activeTab === 'HEATMAP' && (
          <section className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
            <div className="p-5 sm:p-6 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-slate-100">
                {(
                  [
                    ['ALL', 'All'],
                    ['ENGLISH', 'English'],
                    ['VR', 'Verbal Puzzles'],
                    ['MATHS', 'Maths'],
                    ['NVR_SPATIAL', 'Shapes & 3D'],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setDomainFilter(key)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                      domainFilter === key
                        ? 'bg-white text-slate-900 shadow-xs font-semibold'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={topicSearch}
                  onChange={(e) => setTopicSearch(e.target.value)}
                  placeholder="Find a topic..."
                  className="rounded-xl border border-slate-200 bg-white pl-9 pr-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#0284C7]"
                />
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-[#F7F8FA] text-xs font-semibold text-slate-500">
                    <th className="py-3.5 px-6">Topic</th>
                    <th className="py-3.5 px-4">Subject</th>
                    <th className="py-3.5 px-4 text-right">Confidence</th>
                    <th className="py-3.5 px-4 text-right">Typical Time</th>
                    <th className="py-3.5 px-4 text-right">Status</th>
                    {onDrillArchetype && <th className="py-3.5 px-6 text-right">Action</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {filteredNodes.length === 0 ? (
                    <tr>
                      <td
                        colSpan={onDrillArchetype ? 6 : 5}
                        className="py-10 px-6 text-center text-sm text-slate-500"
                      >
                        No topics match “{topicSearch}”. Try clearing your search.
                      </td>
                    </tr>
                  ) : (
                    filteredNodes.map((node) => {
                      const meta = nodeMetaMap.get(node.skillCode);
                      const pct = Math.round(node.pLearned * 100);
                      const status =
                        pct >= 80
                          ? { text: 'Strong', cls: 'text-emerald-700' }
                          : pct >= 55
                            ? { text: 'Growing', cls: 'text-amber-700' }
                            : { text: 'Needs Practice', cls: 'text-red-700' };
                      return (
                        <tr key={node.skillCode} className="hover:bg-slate-50">
                          <td className="py-3.5 px-6 font-medium text-slate-900">
                            {meta?.name ?? node.skillCode}
                          </td>
                          <td className="py-3.5 px-4 text-xs text-slate-500">
                            {DOMAIN_LABELS[node.domain]}
                          </td>
                          <td className="py-3.5 px-4 text-right font-mono text-xs tabular-nums font-semibold text-slate-900">
                            {pct}%
                          </td>
                          <td className="py-3.5 px-4 text-right font-mono text-xs tabular-nums text-slate-600">
                            {node.medianSolveMs ? `${Math.round(node.medianSolveMs / 1000)}s` : '—'}
                            {meta ? ` / ${meta.targetSeconds}s` : ''}
                          </td>
                          <td className={`py-3.5 px-4 text-right text-xs font-semibold ${status.cls}`}>
                            {status.text}
                          </td>
                          {(onDrillArchetype || onOpenTutorLesson) && (
                            <td className="py-3.5 px-6 text-right">
                              <div className="inline-flex items-center justify-end gap-2">
                                {onOpenTutorLesson && (
                                  <button
                                    type="button"
                                    onClick={() => onOpenTutorLesson(node.skillCode)}
                                    className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 hover:border-slate-300 transition-colors cursor-pointer whitespace-nowrap"
                                  >
                                    Lesson
                                  </button>
                                )}
                                {onDrillArchetype && (
                                  <button
                                    type="button"
                                    onClick={() => onDrillArchetype(node.skillCode)}
                                    className="rounded-lg border border-sky-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#0284C7] hover:bg-sky-50 hover:border-[#0284C7] transition-colors cursor-pointer whitespace-nowrap"
                                  >
                                    Practice
                                  </button>
                                )}
                              </div>
                            </td>
                          )}
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* TAB 3: PRINT & SCAN */}
        {activeTab === 'PAPER_BRIDGE' && (
          <PaperBridgeStudio
            parentToken={parentToken}
            candidateName={data.profile.callsign}
            allQuestions={allQuestions}
            questionsError={questionsError}
            onReloadQuestions={() => loadDashboard()}
            masteryNodes={data.masteryNodes}
            activeForgeQuestionIds={data.glitchForgeSummary.activeQuestionIds ?? []}
            scanHistory={data.omrScans}
            onScanSaved={() => loadDashboard()}
            onParentSessionExpired={onParentSessionExpired}
          />
        )}

        {/* TAB 4: 2027 KEY DATES */}
        {activeTab === 'MILESTONES' && (
          <section className="rounded-2xl border border-slate-200 bg-white p-7 space-y-6">
            <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-4">
              <h2 className="font-display text-lg font-semibold text-slate-900 inline-flex items-center gap-2">
                <CalendarCheck className="w-5 h-5 text-[#0284C7]" />
                <span>Checklist</span>
              </h2>
              <span className="font-mono text-xs text-slate-500 tabular-nums shrink-0">
                {data.milestones.filter((m) => m.completed).length} / {data.milestones.length} done
              </span>
            </div>

            <div className="divide-y divide-slate-100">
              {data.milestones.map((m) => (
                <label
                  key={m.id}
                  className="flex items-start gap-4 py-4 cursor-pointer hover:bg-slate-50 px-2 rounded-xl transition-colors"
                >
                  <input
                    type="checkbox"
                    checked={m.completed}
                    onChange={() => handleToggleMilestone(m)}
                    className="mt-1 h-4 w-4 rounded border-slate-300 text-[#0284C7] focus:ring-[#0284C7]"
                  />
                  <div className="flex-1 space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span
                        className={`text-sm font-semibold ${
                          m.completed ? 'line-through text-slate-400' : 'text-slate-900'
                        }`}
                      >
                        {m.title}
                      </span>
                      <span className="font-mono text-xs text-slate-500 tabular-nums">
                        {m.targetDateLabel} · {m.category}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed">{m.notes}</p>
                  </div>
                  {m.completed && <CheckCircle2 className="w-4 h-4 text-emerald-600 mt-1 shrink-0" />}
                </label>
              ))}
            </div>

            <div className="rounded-xl border border-slate-200 bg-[#F7F8FA] p-4 text-xs text-slate-600 flex items-center gap-2.5">
              <Shield className="w-4 h-4 text-slate-500 shrink-0" />
              <span>
                Your child’s profile uses a nickname only, with no ads or third-party tracking.
              </span>
            </div>
          </section>
        )}
    </div>
  );
};
