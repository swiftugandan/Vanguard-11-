import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Bookmark,
  BookOpen,
  Clock,
  Compass,
  Gamepad2,
  GraduationCap,
  RotateCcw,
  ShieldCheck,
  Volume2,
  X,
} from 'lucide-react';
import { GUILDS, SEASONS } from '../data/codexCatalog.ts';
import {
  computeWarwickshirePillarProgress,
  recommendNextTutorSkill,
} from '../data/tutorLessons.ts';
import type {
  CandidateProfileDTO,
  DomainCode,
  GlitchShardDTO,
  SkillMasteryDTO,
} from '../types/vanguard.ts';
import type { CachedSession } from '../lib/offlineCache.ts';
import { DoodleBuddy, GoofyFishIcon } from './DoodleBuddy.tsx';
import { HeroGoofyfishScene, SubjectDoodleArtwork } from './SubjectDoodles.tsx';

interface ExpeditionHubProps {
  profile: CandidateProfileDTO;
  skillMastery: SkillMasteryDTO[];
  glitchShards: GlitchShardDTO[];
  vocabSummary?: { savedCount: number; dueCount: number; masteredCount: number };
  resumableSession?: CachedSession | null;
  arcadeEnabled: boolean;
  arcadeTokens: number;
  onResumeSession?: () => void;
  onDismissResumable?: () => void;
  onStartDailyQuest: () => void;
  onStartLinkedPassage: () => void;
  onStartAirlockRaid: (count: 8 | 16) => void;
  onStartWarwickshirePaper: () => void;
  onOpenTutorLesson: (skillCode: string) => void;
  onStartGuildQuest: (domain: DomainCode) => void;
  onOpenCodex: () => void;
  onOpenForge: () => void;
  onOpenWordVault: () => void;
  onOpenArcade: () => void;
  onStartTour?: () => void;
  busy?: boolean;
}

function levelFromXp(xp: number): { levelLabel: string; progressPct: number } {
  const tiers = [
    { name: 'Level 1', min: 0, max: 200 },
    { name: 'Level 2', min: 200, max: 450 },
    { name: 'Level 3', min: 450, max: 800 },
    { name: 'Level 4', min: 800, max: 1300 },
    { name: 'Level 5', min: 1300, max: 2000 },
  ];
  const current = tiers.find((t) => xp < t.max) ?? tiers[tiers.length - 1];
  const pct = Math.min(100, Math.round(((xp - current.min) / (current.max - current.min)) * 100));
  return { levelLabel: current.name, progressPct: pct };
}

export const ExpeditionHub: React.FC<ExpeditionHubProps> = ({
  profile,
  skillMastery,
  glitchShards,
  vocabSummary = { savedCount: 0, dueCount: 0, masteredCount: 0 },
  resumableSession = null,
  arcadeEnabled,
  arcadeTokens,
  onResumeSession,
  onDismissResumable,
  onStartDailyQuest,
  onStartLinkedPassage,
  onStartAirlockRaid,
  onStartWarwickshirePaper,
  onOpenTutorLesson,
  onStartGuildQuest,
  onOpenCodex,
  onOpenForge,
  onOpenWordVault,
  onOpenArcade,
  onStartTour,
  busy = false,
}) => {
  const [timedModalOpen, setTimedModalOpen] = useState(false);

  const recommendedLesson = useMemo(
    () => recommendNextTutorSkill(skillMastery),
    [skillMastery],
  );
  const syllabusProgress = useMemo(
    () => computeWarwickshirePillarProgress(skillMastery),
    [skillMastery],
  );

  useEffect(() => {
    if (!timedModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setTimedModalOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [timedModalOpen]);

  const seasonMeta = SEASONS.find((s) => s.season === profile.activeSeason) ?? SEASONS[1];
  const minutesDone = Math.floor(profile.dailyActiveSeconds / 60);
  const goalMinutes = Math.round(profile.dailyCapSeconds / 60);
  const minutesLeft = Math.max(0, goalMinutes - minutesDone);
  const goalReached = minutesLeft === 0;

  const unlockedTipsCount = skillMastery.filter((s) => s.codexUnlocked).length;
  const readyFixCount = glitchShards.filter((s) => s.isUnlocked).length;

  const resumedQuestionNum = resumableSession
    ? Math.min(resumableSession.questions.length, (resumableSession.currentIdx ?? 0) + 1)
    : 1;
  const resumedAnsweredCount = resumableSession?.states
    ? Object.values(resumableSession.states).filter((s) => s.submitted || s.selectedOption).length
    : 0;

  const xpByDomain: Record<DomainCode, number> = {
    ENGLISH: profile.xpChronicle,
    VR: profile.xpCipher,
    MATHS: profile.xpEngine,
    NVR_SPATIAL: profile.xpSpatial,
  };

  return (
    <div className="mx-auto max-w-[1120px] px-4 sm:px-6 py-6 sm:py-8 space-y-8 sm:space-y-10">
      {/* Interrupted Session Resume Banner */}
      {resumableSession && onResumeSession && (
        <section className="sketch-card rounded-2xl bg-[#E0F2FE] px-6 py-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <DoodleBuddy mood="wave" size={48} />
            <div className="space-y-0.5">
              <div className="text-sm font-bold text-slate-900">
                Pick up where you left off
              </div>
              <p className="text-xs text-slate-700">
                Unfinished{' '}
                {resumableSession.mode === 'AIRLOCK_RAID'
                  ? 'Timed Exam'
                  : resumableSession.mode === 'GLITCH_FORGE'
                    ? 'Fix-It retry'
                    : 'practice'}{' '}
                set ·{' '}
                <span className="font-mono font-semibold text-slate-900 tabular-nums">
                  Question {resumedQuestionNum} of {resumableSession.questions.length}
                  {resumedAnsweredCount > 0 ? ` · ${resumedAnsweredCount} marked` : ''}
                </span>
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            {onDismissResumable && (
              <button
                type="button"
                onClick={onDismissResumable}
                className="text-xs font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
              >
                Dismiss
              </button>
            )}
            <button
              type="button"
              onClick={onResumeSession}
              className="sketch-btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold cursor-pointer whitespace-nowrap"
            >
              <span>Resume Practice</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </section>
      )}

      {/* Primary Goofyfish Sketchbook Hero Card */}
      <section className="sketch-card overflow-hidden rounded-2xl bg-white">
        <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-7 p-7 sm:p-9 lg:p-10 flex flex-col justify-between space-y-7">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold text-slate-900">{profile.callsign}</span>
                  <span aria-hidden="true">·</span>
                  <span>Stage {seasonMeta.season}: {seasonMeta.name}</span>
                  {profile.restedBonusActive && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-amber-800 font-semibold">Bonus points active</span>
                    </>
                  )}
                </div>
                {onStartTour && (
                  <button
                    type="button"
                    onClick={onStartTour}
                    className="inline-flex items-center gap-1.5 font-semibold text-[#0284C7] hover:text-[#0369A1] hover:underline cursor-pointer whitespace-nowrap"
                  >
                    <Compass className="w-3.5 h-3.5 shrink-0" />
                    <span>Quick Tour</span>
                  </button>
                )}
              </div>

              <h1 className="font-display text-3xl lg:text-4xl font-bold tracking-tight text-slate-900 leading-tight">
                {goalReached
                  ? 'Awesome job — today’s goal is done!'
                  : 'Ready for today’s 11+ adventure?'}
              </h1>

              <p className="text-sm lg:text-[15px] text-slate-600 leading-relaxed max-w-lg">
                {seasonMeta.summary}
              </p>
            </div>

            {/* Quiet Daily Goal Reminder */}
            <div className="inline-flex items-center gap-2 text-xs text-slate-700 font-medium">
              <Clock className={`w-4 h-4 shrink-0 ${goalReached ? 'text-emerald-600' : 'text-[#0284C7]'}`} />
              <span>
                {goalReached
                  ? `You finished your ${goalMinutes}-minute goal today—bonus points are ready for tomorrow.`
                  : `${minutesLeft} minute${minutesLeft === 1 ? '' : 's'} left to reach today’s ${goalMinutes}-minute goal.`}
              </span>
            </div>

            {/* Primary CTA + Secondary Timed Mode */}
            <div data-tour="hero-actions" className="flex flex-wrap items-center gap-3.5">
              <button
                type="button"
                disabled={busy}
                onClick={onStartDailyQuest}
                className="sketch-btn-primary inline-flex items-center gap-2 rounded-xl px-6 py-3 text-sm font-semibold cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                <span>
                  {profile.activeSeason === 4
                    ? 'Start Light Refresher (5 Qs)'
                    : 'Start Today’s Practice'}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                disabled={busy || seasonMeta.heavyMocksLocked}
                onClick={() => setTimedModalOpen(true)}
                className="sketch-btn-secondary inline-flex items-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold cursor-pointer disabled:opacity-45 whitespace-nowrap shrink-0"
              >
                <Volume2 className="w-4 h-4 text-[#0284C7]" />
                <span>{seasonMeta.heavyMocksLocked ? 'Rest Week Active' : 'Timed Exam Mode'}</span>
              </button>
            </div>
          </div>

          <div className="lg:col-span-5 border-t-2 lg:border-t-0 lg:border-l-2 border-[#1E293B]">
            <HeroGoofyfishScene goalReached={goalReached} />
          </div>
        </div>
      </section>

      {/* TODAY'S WARWICKSHIRE GL TUTOR PLAN + OFFICIAL 50/25/25 SYLLABUS READINESS */}
      <section className="sketch-card rounded-2xl bg-white p-6 sm:p-7 space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0284C7]">
              <GraduationCap className="w-4 h-4" />
              <span>Warwickshire GL 11+ Personal Tutor</span>
            </div>
            <h2 className="font-display text-2xl font-bold text-slate-900">
              Today’s Study Plan
            </h2>
          </div>

          <div className="text-xs text-slate-600 font-medium">
            Official 50/25/25 Syllabus Readiness ·{' '}
            <span className="font-mono font-bold text-[#0284C7] tabular-nums">
              {syllabusProgress.weightedPct}%
            </span>
          </div>
        </div>

        {/* 3-Step Routine: 1. Learn -> 2. Practice -> 3. Exam Check / Reward */}
        <div data-tour="study-plan" className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Step 1: Guided Tutor Lesson */}
          <div className="rounded-xl border-2 border-[#1E293B] bg-[#E0F2FE] p-5 flex flex-col justify-between gap-4">
            <div className="space-y-2">
              <div className="text-xs font-bold text-[#0284C7]">
                Step 1 · Learn (2 mins)
              </div>
              <h3 className="font-display text-lg font-bold text-slate-900 leading-snug">
                {recommendedLesson.skill.name}
              </h3>
              <p className="text-xs text-slate-700 leading-relaxed">
                {recommendedLesson.reason}
              </p>
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={() => onOpenTutorLesson(recommendedLesson.skill.code)}
              className="sketch-btn-primary w-full inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              <span>Start Tutor Lesson</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Step 2: Mixed 50/25/25 Practice */}
          <div className="rounded-xl border-2 border-[#1E293B] bg-[#FDFBF4] p-5 flex flex-col justify-between gap-4">
            <div className="space-y-2">
              <div className="text-xs font-bold text-slate-700">
                Step 2 · Practise the Mix
              </div>
              <h3 className="font-display text-lg font-bold text-slate-900 leading-snug">
                {readyFixCount > 0
                  ? `Clear ${readyFixCount} Fix-It Question${readyFixCount === 1 ? '' : 's'}`
                  : 'Balanced 50/25/25 Daily Set'}
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                {readyFixCount > 0
                  ? 'Retry tricky questions you missed earlier for double points and lock them in.'
                  : 'English, Verbal Reasoning, Maths, and 3D Shapes balanced to the real Warwickshire exam.'}
              </p>
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={readyFixCount > 0 ? onOpenForge : onStartDailyQuest}
              className="sketch-btn-secondary w-full inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              <span>{readyFixCount > 0 ? 'Open Fix-It List' : 'Start Mixed Practice'}</span>
              <ArrowRight className="w-3.5 h-3.5 text-[#0284C7]" />
            </button>
          </div>

          {/* Step 3: Authentic 4-Section Warwickshire Paper */}
          <div className="rounded-xl border-2 border-[#1E293B] bg-[#FEFCE8] p-5 flex flex-col justify-between gap-4">
            <div className="space-y-2">
              <div className="text-xs font-bold text-amber-900">
                Step 3 · Exam Check (+2 Tokens)
              </div>
              <h3 className="font-display text-lg font-bold text-slate-900 leading-snug">
                4-Section GL Mini-Paper
              </h3>
              <p className="text-xs text-slate-700 leading-relaxed">
                4 separately timed locked sections (English, Verbal, Maths, Shapes) + official 50/25/25 report card.
              </p>
            </div>
            <button
              type="button"
              disabled={busy || seasonMeta.heavyMocksLocked}
              onClick={onStartWarwickshirePaper}
              className="sketch-btn-amber w-full inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-semibold cursor-pointer disabled:opacity-45"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>
                {seasonMeta.heavyMocksLocked ? 'Rest Week Active' : 'Try 4-Section Paper'}
              </span>
            </button>
          </div>
        </div>

        {/* Clean Unboxed Official Warwickshire 50/25/25 Progress Strip */}
        <div data-tour="readiness-bars" className="grid grid-cols-1 md:grid-cols-3 gap-5 pt-4 border-t border-slate-200">
          {[
            {
              label: 'English & Verbal',
              weight: '50% of exam',
              pct: syllabusProgress.verbal.masteryPct,
              unlocked: syllabusProgress.verbal.unlockedCount,
              total: syllabusProgress.verbal.totalCount || 28,
              color: '#0284C7',
            },
            {
              label: 'Mathematics',
              weight: '25% of exam',
              pct: syllabusProgress.maths.masteryPct,
              unlocked: syllabusProgress.maths.unlockedCount,
              total: syllabusProgress.maths.totalCount || 5,
              color: '#059669',
            },
            {
              label: 'Shapes & 3D Spatial',
              weight: '25% of exam',
              pct: syllabusProgress.nvrSpatial.masteryPct,
              unlocked: syllabusProgress.nvrSpatial.unlockedCount,
              total: syllabusProgress.nvrSpatial.totalCount || 15,
              color: '#D97706',
            },
          ].map((p) => (
            <div key={p.label} className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-slate-900">
                  {p.label}{' '}
                  <span className="font-normal text-slate-500">({p.weight})</span>
                </span>
                <span className="font-mono font-bold text-slate-900 tabular-nums">{p.pct}%</span>
              </div>
              <div className="h-2.5 w-full rounded-full bg-slate-100 border-[1.5px] border-[#1E293B] overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{ width: `${p.pct}%`, backgroundColor: p.color }}
                />
              </div>
              <div className="text-[11px] text-slate-500 font-mono tabular-nums">
                {p.unlocked} of {p.total} skills unlocked
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Quick Study Tools + Word Vault + Goofy Arcade */}
      <section
        data-tour="study-tools"
        className={`grid grid-cols-1 gap-5 ${
          arcadeEnabled ? 'md:grid-cols-2 lg:grid-cols-4' : 'md:grid-cols-3'
        }`}
      >
        <button
          type="button"
          onClick={onOpenForge}
          className="sketch-card-interactive text-left rounded-2xl p-5 flex items-center justify-between gap-3 cursor-pointer"
        >
          <div className="space-y-1.5 min-w-0">
            <div className="flex items-center gap-1.5 text-xs text-slate-600">
              <RotateCcw className="w-3.5 h-3.5 text-amber-600 shrink-0" />
              <span className="font-medium">2× pts</span>
              {readyFixCount > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-bold text-amber-800 tabular-nums">
                    {readyFixCount} ready
                  </span>
                </>
              )}
            </div>
            <h2 className="font-display text-lg font-bold text-slate-900">Fix-It List</h2>
            <p className="text-xs text-slate-600 leading-relaxed">
              {readyFixCount > 0
                ? `Retry ${readyFixCount} tricky skill${readyFixCount === 1 ? '' : 's'} with fresh twists.`
                : glitchShards.length > 0
                  ? `${glitchShards.length} resting before your next try.`
                  : 'Missed questions return here as fresh sibling twists.'}
            </p>
          </div>
          <DoodleBuddy mood={readyFixCount > 0 ? 'fix' : 'cheer'} size={48} />
        </button>

        <button
          type="button"
          onClick={onOpenCodex}
          className="sketch-card-interactive text-left rounded-2xl p-5 flex items-center justify-between gap-3 cursor-pointer"
        >
          <div className="space-y-1.5 min-w-0">
            <div className="flex items-center gap-1.5 text-xs text-slate-600">
              <BookOpen className="w-3.5 h-3.5 text-[#0284C7] shrink-0" />
              <span className="tabular-nums font-medium">{unlockedTipsCount}/48 unlocked</span>
            </div>
            <h2 className="font-display text-lg font-bold text-slate-900">Skill Guide</h2>
            <p className="text-xs text-slate-600 leading-relaxed">
              Step-by-step tutor lessons and quick tricks for all 48 skills.
            </p>
          </div>
          <DoodleBuddy mood="search" size={48} />
        </button>

        <button
          type="button"
          onClick={onOpenWordVault}
          className="sketch-card-interactive text-left rounded-2xl bg-[#F0F9FF] p-5 flex items-center justify-between gap-3 cursor-pointer"
        >
          <div className="space-y-1.5 min-w-0">
            <div className="flex items-center gap-1.5 text-xs text-slate-600">
              <Bookmark className="w-3.5 h-3.5 text-[#0284C7] shrink-0" />
              <span className="tabular-nums font-medium">
                {vocabSummary.savedCount > 0
                  ? vocabSummary.dueCount > 0
                    ? `${vocabSummary.dueCount} due now`
                    : `${vocabSummary.savedCount} saved`
                  : '1-min drill'}
              </span>
            </div>
            <h2 className="font-display text-lg font-bold text-slate-900">Word Vault</h2>
            <p className="text-xs text-slate-600 leading-relaxed">
              {vocabSummary.savedCount > 0
                ? 'Run a 1-minute flash drill on your saved 11+ vocabulary (+1 Token).'
                : 'Save tricky 11+ passage words and drill synonyms & opposites.'}
            </p>
          </div>
          <DoodleBuddy mood="think" size={48} />
        </button>

        {arcadeEnabled && (
          <button
            type="button"
            onClick={onOpenArcade}
            className="sketch-card-interactive text-left rounded-2xl bg-[#FEF9C3] p-5 flex items-center justify-between gap-3 cursor-pointer"
          >
            <div className="space-y-1.5 min-w-0">
              <div className="flex items-center gap-1.5 text-xs text-slate-700">
                <Gamepad2 className="w-3.5 h-3.5 text-[#0284C7] shrink-0" />
                <span className="font-mono font-bold tabular-nums text-amber-900">
                  {arcadeTokens} token{arcadeTokens === 1 ? '' : 's'}
                </span>
              </div>
              <h2 className="font-display text-lg font-bold text-slate-900">Goofy Arcade</h2>
              <p className="text-xs text-slate-700 leading-relaxed">
                {arcadeTokens > 0
                  ? 'Spend a token on Pencil Vault, Fish Flop Catch, or Paper Plane!'
                  : 'Finish a practice set or Word Vault drill to earn a token.'}
              </p>
            </div>
            <div className="flex flex-col items-center gap-1 shrink-0">
              <GoofyFishIcon size={40} className="animate-doodle-wiggle" />
              <ArrowRight className="w-4 h-4 text-slate-700" />
            </div>
          </button>
        )}
      </section>

      {/* Pick a Subject (Hand-Drawn Goofyfish Doodles) */}
      <section className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-bold text-slate-900">Pick a Subject</h2>
            <p className="text-sm text-slate-600 mt-1">
              Practice one subject or let Today’s Practice mix all four for you.
            </p>
          </div>
        </div>

        <div data-tour="subject-cards" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {GUILDS.map((guild) => {
            const xp = xpByDomain[guild.domain];
            const lvl = levelFromXp(xp);

            return (
              <div
                key={guild.id}
                className="group sketch-card-interactive rounded-2xl overflow-hidden flex flex-col justify-between"
              >
                <div>
                  <SubjectDoodleArtwork domain={guild.domain} />

                  <div className="p-5 space-y-3">
                    <div className="flex items-center justify-between text-xs text-slate-600 font-medium">
                      <span>{lvl.levelLabel}</span>
                      <span className="font-mono tabular-nums font-semibold text-slate-800">
                        {xp} pts
                      </span>
                    </div>

                    <h3 className="font-display text-lg font-bold text-slate-900">
                      {guild.name}
                    </h3>

                    <p className="text-xs text-slate-600 leading-relaxed">{guild.description}</p>

                    <div className="pt-1">
                      <div className="h-2.5 w-full rounded-full bg-slate-100 border-[1.5px] border-[#1E293B] overflow-hidden">
                        <div
                          className="h-full rounded-full"
                          style={{ width: `${lvl.progressPct}%`, backgroundColor: guild.accentHex }}
                        />
                      </div>
                    </div>
                  </div>
                </div>

                <div className="px-5 pb-5 space-y-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => onStartGuildQuest(guild.domain)}
                    className="sketch-btn-secondary w-full rounded-xl px-4 py-2.5 text-xs font-semibold cursor-pointer disabled:opacity-50 whitespace-nowrap"
                  >
                    Practice {guild.name}
                  </button>
                  {guild.domain === 'ENGLISH' && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={onStartLinkedPassage}
                      className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-sky-200 bg-sky-50/75 px-3 py-2 text-xs font-semibold text-[#0284C7] hover:bg-sky-100/80 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
                    >
                      <BookOpen className="w-3.5 h-3.5 shrink-0" />
                      <span>6-Q Reading Passage</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Timed Exam Length Chooser Modal */}
      {timedModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setTimedModalOpen(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="timed-mode-title"
            className="sketch-card w-full max-w-md rounded-2xl bg-white p-7 space-y-6"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <DoodleBuddy mood="run" size={56} />
                <div className="space-y-1">
                  <div className="text-xs font-bold text-[#0284C7]">Timed Exam Mode</div>
                  <h2
                    id="timed-mode-title"
                    className="font-display text-xl font-bold text-slate-900"
                  >
                    Choose your exam length
                  </h2>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setTimedModalOpen(false)}
                className="p-1.5 rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed">
              Every timed mode includes the exam wall clock, British voice announcements, horizontal-line answer sheet, and Game Token rewards!
            </p>

            <div className="space-y-3">
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setTimedModalOpen(false);
                  onStartWarwickshirePaper();
                }}
                className="sketch-btn-amber w-full text-left rounded-xl p-4 cursor-pointer flex items-center justify-between gap-4"
              >
                <div className="space-y-0.5">
                  <div className="text-sm font-bold text-slate-900">
                    Warwickshire 4-Section Mini-Paper · Recommended
                  </div>
                  <p className="text-xs text-slate-700">
                    English, Verbal, Maths &amp; Shapes · 4 locked timed sections (~15 mins) + 50/25/25 report card + 2 Tokens.
                  </p>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-900 shrink-0" />
              </button>

              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setTimedModalOpen(false);
                  onStartAirlockRaid(8);
                }}
                className="sketch-btn-secondary w-full text-left rounded-xl p-4 cursor-pointer flex items-center justify-between gap-4"
              >
                <div className="space-y-0.5">
                  <div className="text-sm font-bold text-slate-900">Short Sprint</div>
                  <p className="text-xs text-slate-600">
                    8 mixed questions · about 6 minutes — great for weekday pace checks.
                  </p>
                </div>
                <ArrowRight className="w-4 h-4 text-[#0284C7] shrink-0" />
              </button>

              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setTimedModalOpen(false);
                  onStartAirlockRaid(16);
                }}
                className="sketch-btn-secondary w-full text-left rounded-xl p-4 cursor-pointer flex items-center justify-between gap-4"
              >
                <div className="space-y-0.5">
                  <div className="text-sm font-bold text-slate-900">Single Long Section</div>
                  <p className="text-xs text-slate-600">
                    16 mixed questions · about 12 minutes — builds steady exam stamina.
                  </p>
                </div>
                <ArrowRight className="w-4 h-4 text-[#0284C7] shrink-0" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
