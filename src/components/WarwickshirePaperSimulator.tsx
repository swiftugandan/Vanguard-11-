import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock,
  Gamepad2,
  Lock,
  RotateCcw,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import type { DomainCode, WarwickshirePaperDTO } from '../types/vanguard.ts';
import { playDoodleSound } from '../lib/doodleSoundFx.ts';
import { DoodleBuddy, GoofyFishIcon } from './DoodleBuddy.tsx';
import { FocusArena, type SectionSubmitSummary } from './FocusArena.tsx';
import { NvrSvgRenderer } from './NvrSvgRenderer.tsx';

interface WarwickshirePaperSimulatorProps {
  paper: WarwickshirePaperDTO;
  activeSeason: number;
  arcadeEnabled: boolean;
  soundMuted?: boolean;
  onPaperCompleted: (paperId: string) => boolean;
  onOpenTutorLesson: (skillCode: string) => void;
  onOpenArcade: () => void;
  onExit: () => void;
}

interface CompletedSectionRecord {
  sectionIndex: number;
  domain: DomainCode;
  title: string;
  officialWeightLabel: string;
  durationSeconds: number;
  summary: SectionSubmitSummary;
}

type SimulatorPhase = 'OVERVIEW' | 'SECTION_BRIEFING' | 'SECTION_ACTIVE' | 'REPORT';

export const WarwickshirePaperSimulator: React.FC<WarwickshirePaperSimulatorProps> = ({
  paper,
  activeSeason,
  arcadeEnabled,
  soundMuted = false,
  onPaperCompleted,
  onOpenTutorLesson,
  onOpenArcade,
  onExit,
}) => {
  const [phase, setPhase] = useState<SimulatorPhase>('OVERVIEW');
  const [activeIdx, setActiveIdx] = useState(0);
  const [showExampleAnswer, setShowExampleAnswer] = useState(false);
  const [results, setResults] = useState<CompletedSectionRecord[]>([]);
  const [bonusAwarded, setBonusAwarded] = useState(false);

  const currentSection = paper.sections[activeIdx];

  useEffect(() => {
    if (phase !== 'REPORT') return;
    const awarded = onPaperCompleted(paper.paperId);
    if (awarded) setBonusAwarded(true);
    playDoodleSound('tokenChime', soundMuted);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, paper.paperId]);

  const handleSectionDone = (summary: SectionSubmitSummary) => {
    if (!currentSection) return;
    const record: CompletedSectionRecord = {
      sectionIndex: currentSection.sectionIndex,
      domain: currentSection.domain,
      title: currentSection.title,
      officialWeightLabel: currentSection.officialWeightLabel,
      durationSeconds: currentSection.durationSeconds,
      summary,
    };

    const nextResults = [...results, record];
    setResults(nextResults);

    if (activeIdx < paper.sections.length - 1) {
      setActiveIdx((i) => i + 1);
      setShowExampleAnswer(false);
      setPhase('SECTION_BRIEFING');
    } else {
      setPhase('REPORT');
    }
  };

  // Compute official Warwickshire / West Midlands GL Assessment 50% / 25% / 25% weighted score
  const reportStats = useMemo(() => {
    const byDomain = (domains: DomainCode[]) => {
      const matching = results.filter((r) => domains.includes(r.domain));
      const correct = matching.reduce((acc, r) => acc + r.summary.correctCount, 0);
      const total = matching.reduce((acc, r) => acc + r.summary.totalCount, 0);
      const pct = total > 0 ? Math.round((correct / total) * 100) : 0;
      return { correct, total, pct };
    };

    const verbal = byDomain(['ENGLISH', 'VR']); // 50% weight
    const maths = byDomain(['MATHS']);          // 25% weight
    const nvrSpatial = byDomain(['NVR_SPATIAL']); // 25% weight

    const weightedPct = Math.round(
      verbal.pct * 0.5 + maths.pct * 0.25 + nvrSpatial.pct * 0.25,
    );

    const totalCorrect = results.reduce((acc, r) => acc + r.summary.correctCount, 0);
    const totalQuestions = results.reduce((acc, r) => acc + r.summary.totalCount, 0);

    // Find top missed topic for 1-click Tutor Lesson follow-up
    const misses = new Map<string, { code: string; name: string; count: number }>();
    for (const r of results) {
      for (const qr of r.summary.questionResults) {
        if (!qr.isCorrect) {
          const prev = misses.get(qr.archetypeCode);
          misses.set(qr.archetypeCode, {
            code: qr.archetypeCode,
            name: qr.archetypeName,
            count: (prev?.count ?? 0) + 1,
          });
        }
      }
    }
    const topWeakSkill =
      Array.from(misses.values()).sort((a, b) => b.count - a.count)[0] ?? null;

    return {
      verbal,
      maths,
      nvrSpatial,
      weightedPct,
      totalCorrect,
      totalQuestions,
      topWeakSkill,
    };
  }, [results]);

  // Phase 1: Paper Overview & Rules
  if (phase === 'OVERVIEW') {
    const totalMins = Math.round(
      paper.sections.reduce((acc, s) => acc + s.durationSeconds, 0) / 60,
    );
    const totalQs = paper.sections.reduce((acc, s) => acc + s.questions.length, 0);

    return (
      <div className="mx-auto max-w-[920px] px-4 sm:px-6 py-8 space-y-6">
        <section className="sketch-card rounded-2xl bg-[#E0F2FE] p-7 sm:p-8 flex flex-wrap items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            <DoodleBuddy mood="run" size={78} />
            <div className="space-y-1.5">
              <div className="text-xs font-bold text-[#0284C7]">
                Authentic West Midlands GL Format
              </div>
              <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900">
                Warwickshire 4-Section Mini-Paper
              </h1>
              <p className="text-sm text-slate-700 max-w-xl">
                {totalQs} multiple-choice questions across 4 individually timed sections (~{totalMins} mins total), with a worked practice example before every section and your official 50/25/25 Warwickshire score report at the end!
              </p>
            </div>
          </div>
        </section>

        {/* 4 Section Preview Cards */}
        <section className="sketch-card rounded-2xl bg-white p-6 sm:p-7 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-lg font-bold text-slate-900">
              How the 4 Timed Sections Work
            </h2>
            <span className="text-xs font-semibold text-slate-600">
              Official Weighting: 50% Verbal · 25% Maths · 25% Shapes
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {paper.sections.map((sec) => (
              <div
                key={sec.sectionIndex}
                className="rounded-xl border-2 border-[#1E293B] bg-[#FDFBF4] p-4 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2 text-xs font-mono font-bold text-[#0284C7] tabular-nums">
                  <span>{sec.officialWeightLabel}</span>
                  <span>
                    {sec.questions.length} Qs · {Math.round(sec.durationSeconds / 60)} min
                  </span>
                </div>
                <div className="font-display text-base font-bold text-slate-900">{sec.title}</div>
                <p className="text-xs text-slate-600">{sec.subtitle}</p>
              </div>
            ))}
          </div>

          <div className="rounded-xl border-2 border-[#1E293B] bg-[#FEFCE8] p-4 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-800">
            <div className="flex items-center gap-2.5">
              <Lock className="w-4 h-4 text-amber-700 shrink-0" />
              <span>
                <strong>Real Exam Rule:</strong> Each section has its own timer. Once a section ends, it locks—just like Warwickshire GL exam day!
              </span>
            </div>
            {arcadeEnabled && (
              <span className="inline-flex items-center gap-1.5 font-bold text-amber-900 shrink-0">
                <GoofyFishIcon size={18} />
                <span>+2 Game Tokens on completion</span>
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <button
              type="button"
              onClick={onExit}
              className="sketch-btn-secondary rounded-xl px-4 py-2.5 text-xs font-semibold cursor-pointer"
            >
              Back to Home
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveIdx(0);
                setShowExampleAnswer(false);
                setPhase('SECTION_BRIEFING');
              }}
              className="sketch-btn-primary inline-flex items-center gap-2 rounded-xl px-6 py-3 text-sm font-semibold cursor-pointer"
            >
              <span>Start Section 1 Briefing</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </section>
      </div>
    );
  }

  // Phase 2: Per-Section GL Practice Example & Rules Briefing
  if (phase === 'SECTION_BRIEFING' && currentSection) {
    const mins = Math.round(currentSection.durationSeconds / 60);
    const ex = currentSection.exampleQuestion;

    return (
      <div className="mx-auto max-w-[920px] px-4 sm:px-6 py-8 space-y-6">
        {/* Quiet 4-Section Progress Stepper */}
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs font-semibold">
          <div className="flex flex-wrap items-center gap-2">
            {paper.sections.map((s, idx) => (
              <span
                key={s.sectionIndex}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border-2 ${
                  idx < activeIdx
                    ? 'border-emerald-700 bg-emerald-50 text-emerald-900'
                    : idx === activeIdx
                      ? 'border-[#1E293B] bg-[#FEF9C3] text-slate-900 font-bold'
                      : 'border-slate-300 bg-white text-slate-500'
                }`}
              >
                {idx < activeIdx && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />}
                <span>
                  {idx + 1}. {s.title.replace(/^Section \d+:\s*/, '')}
                </span>
              </span>
            ))}
          </div>

          <span className="font-mono text-slate-700 tabular-nums">
            {currentSection.questions.length} questions · {mins} mins
          </span>
        </div>

        {/* Section Header */}
        <section className="sketch-card rounded-2xl bg-[#E0F2FE] p-6 sm:p-7 flex flex-wrap items-center justify-between gap-5">
          <div className="flex items-center gap-4">
            <DoodleBuddy mood="think" size={70} />
            <div className="space-y-1">
              <div className="text-xs font-bold text-[#0284C7]">
                {currentSection.officialWeightLabel} · Section {activeIdx + 1} of{' '}
                {paper.sections.length}
              </div>
              <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900">
                {currentSection.title}
              </h1>
              <p className="text-sm text-slate-700">{currentSection.subtitle}</p>
            </div>
          </div>

          <div className="rounded-xl bg-white border-2 border-[#1E293B] px-4 py-3 text-xs space-y-1">
            <div className="inline-flex items-center gap-1.5 font-bold text-slate-900">
              <Clock className="w-3.5 h-3.5 text-[#0284C7]" />
              <span className="font-mono tabular-nums">{mins} minutes</span>
            </div>
            <div className="text-slate-600">
              {currentSection.questions.length} scored questions
            </div>
          </div>
        </section>

        {/* GL Official Worked Example Warm-up (Untimed) */}
        {ex && (
          <section className="sketch-card-paper rounded-2xl p-6 sm:p-7 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-bold text-[#0284C7]">
                Practice Example (Untimed — just like the real GL booklet!)
              </span>
              <span className="text-slate-600">{ex.archetypeName}</span>
            </div>

            {ex.stemPayload.passageParagraphs && (
              <div className="rounded-xl border border-[#E5E1D6] bg-white p-4 space-y-2 text-sm text-slate-800 leading-relaxed max-h-48 overflow-y-auto">
                <div className="font-display font-bold text-slate-900">
                  {ex.stemPayload.passageTitle}
                </div>
                {ex.stemPayload.passageParagraphs.map((p, i) => (
                  <p key={i}>{p}</p>
                ))}
              </div>
            )}

            <div className="space-y-2">
              <p className="font-display text-lg font-semibold text-slate-900">
                {ex.stemPayload.prompt}
              </p>
              {ex.stemPayload.highlightedExcerpt && (
                <div className="rounded-xl border border-[#E5E1D6] bg-white px-4 py-3 font-mono text-sm text-slate-900 whitespace-pre-line">
                  {ex.stemPayload.highlightedExcerpt}
                </div>
              )}
            </div>

            {ex.stemPayload.nvrPanels && ex.stemPayload.nvrPanels.length > 0 && (
              <div className="flex flex-wrap items-center gap-3">
                {ex.stemPayload.nvrPanels.map((panel, i) => (
                  <NvrSvgRenderer key={i} panel={panel} size={104} />
                ))}
              </div>
            )}

            <div className="flex flex-wrap gap-2 text-xs">
              {ex.optionsPayload.map((opt) => (
                <span
                  key={`${opt.group ?? 'S'}-${opt.code}`}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 ${
                    showExampleAnswer &&
                    ex.correctOption.split('+').includes(opt.code)
                      ? 'border-emerald-600 bg-emerald-50 text-emerald-950 font-bold'
                      : 'border-slate-300 bg-white text-slate-700'
                  }`}
                >
                  <span className="font-mono font-bold">{opt.code}</span>
                  {opt.nvrPanel ? (
                    <NvrSvgRenderer panel={opt.nvrPanel} size={56} />
                  ) : (
                    <span>{opt.label}</span>
                  )}
                </span>
              ))}
            </div>

            {showExampleAnswer ? (
              <div className="rounded-xl border-2 border-[#1E293B] bg-[#ECFDF5] p-4 space-y-1 text-sm text-slate-800">
                <div className="font-bold text-emerald-950">
                  Answer: {ex.correctOption}
                </div>
                <p>{ex.verifiedSolution.ruleSummary}</p>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setShowExampleAnswer(true);
                  playDoodleSound('pencilTap', soundMuted);
                }}
                className="sketch-btn-secondary rounded-xl px-4 py-2 text-xs font-semibold cursor-pointer"
              >
                Show Example Answer
              </button>
            )}
          </section>
        )}

        <div className="flex flex-wrap items-center justify-between gap-4">
          <button
            type="button"
            onClick={onExit}
            className="sketch-btn-secondary rounded-xl px-4 py-2.5 text-xs font-semibold cursor-pointer"
          >
            Leave Paper
          </button>

          <button
            type="button"
            onClick={() => setPhase('SECTION_ACTIVE')}
            className="sketch-btn-primary inline-flex items-center gap-2 rounded-xl px-6 py-3 text-sm font-semibold cursor-pointer"
          >
            <span>Begin {currentSection.title} ({mins} mins)</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  }

  // Phase 3: Active Timed Section (Reusing full FocusArena with OMR horizontal strike + Wall Clock + British Audio)
  if (phase === 'SECTION_ACTIVE' && currentSection) {
    const nextSec = paper.sections[activeIdx + 1];
    return (
      <div className="space-y-2">
        <div className="mx-auto max-w-[960px] px-4 sm:px-6 pt-5 flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-slate-700">
          <span className="inline-flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#0284C7]" />
            <span>
              Warwickshire GL Paper · <strong>{currentSection.title}</strong> (Section{' '}
              {activeIdx + 1} of {paper.sections.length})
            </span>
          </span>
          <span className="text-slate-500">{currentSection.officialWeightLabel}</span>
        </div>

        <FocusArena
          key={`${paper.paperId}-sec-${currentSection.sectionIndex}`}
          sessionId={`${paper.paperId}-sec-${currentSection.sectionIndex}`}
          mode="AIRLOCK_RAID"
          activeSeason={activeSeason}
          questions={currentSection.questions}
          arcadeEnabled={arcadeEnabled}
          soundMuted={soundMuted}
          overrideDurationSeconds={currentSection.durationSeconds}
          skipClockCalibration
          embeddedSectionLabel={currentSection.title}
          embeddedNextButtonLabel={
            nextSec
              ? `Continue to ${nextSec.title}`
              : 'See Warwickshire Score Report'
          }
          onSectionSubmitted={handleSectionDone}
          onFinishSession={onExit}
        />
      </div>
    );
  }

  // Phase 4: Official Warwickshire 50/25/25 Weighted Report Card
  return (
    <div className="mx-auto max-w-[920px] px-4 sm:px-6 py-8 space-y-6">
      {/* Celebration + Weighted Score Hero */}
      <section className="sketch-card rounded-2xl bg-[#FEF9C3] p-7 sm:p-8 flex flex-wrap items-center justify-between gap-6">
        <div className="flex items-center gap-4">
          <DoodleBuddy mood="cheer" size={82} />
          <div className="space-y-1.5">
            <div className="text-xs font-bold text-[#0284C7]">
              Warwickshire GL 4-Section Report Card
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900">
              Paper Complete!
            </h1>
            <p className="text-sm text-slate-800">
              You finished all 4 timed sections ({reportStats.totalCorrect} of{' '}
              {reportStats.totalQuestions} right overall).
            </p>
            {arcadeEnabled && (
              <p className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-900 pt-1">
                <GoofyFishIcon size={20} />
                <span>
                  {bonusAwarded
                    ? '+2 Game Tokens awarded for finishing a full 4-section paper!'
                    : 'Milestone reward unlocked in the Goofy Arcade!'}
                </span>
              </p>
            )}
          </div>
        </div>

        <div className="rounded-2xl bg-white border-2 border-[#1E293B] px-6 py-4 text-center shadow-[3px_3px_0_#1E293B] min-w-[170px]">
          <div className="text-xs font-semibold text-slate-600">Weighted 50/25/25</div>
          <div className="font-mono text-4xl font-bold text-[#0284C7] tabular-nums mt-1">
            {reportStats.weightedPct}%
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">Warwickshire Formula</div>
        </div>
      </section>

      {/* Official 50% / 25% / 25% Pillar Breakdown */}
      <section className="sketch-card rounded-2xl bg-white p-6 sm:p-7 space-y-5">
        <h2 className="font-display text-lg font-bold text-slate-900">
          Official Warwickshire Score Pillars
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[
            {
              title: 'English & Verbal',
              weight: '50% of exam score',
              stats: reportStats.verbal,
              color: '#0284C7',
            },
            {
              title: 'Mathematics',
              weight: '25% of exam score',
              stats: reportStats.maths,
              color: '#059669',
            },
            {
              title: 'Shapes & 3D Spatial',
              weight: '25% of exam score',
              stats: reportStats.nvrSpatial,
              color: '#D97706',
            },
          ].map((pillar) => (
            <div
              key={pillar.title}
              className="rounded-xl border-2 border-[#1E293B] bg-[#FDFBF4] p-4 space-y-2.5"
            >
              <div className="flex items-center justify-between text-xs text-slate-600">
                <span className="font-bold text-slate-900">{pillar.title}</span>
                <span className="font-mono font-bold text-slate-900 tabular-nums">
                  {pillar.stats.pct}%
                </span>
              </div>
              <div className="h-2.5 w-full rounded-full bg-white border-[1.5px] border-[#1E293B] overflow-hidden">
                <div
                  className="h-full rounded-full"
                  style={{ width: `${pillar.stats.pct}%`, backgroundColor: pillar.color }}
                />
              </div>
              <div className="flex items-center justify-between text-[11px] text-slate-600">
                <span>{pillar.weight}</span>
                <span className="font-mono tabular-nums">
                  {pillar.stats.correct}/{pillar.stats.total} right
                </span>
              </div>
            </div>
          ))}
        </div>

        {/* Section-by-Section Timing & Accuracy */}
        <div className="pt-2 space-y-2.5">
          <div className="text-xs font-bold text-slate-700">Section Breakdown</div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {results.map((rec) => {
              const secPct =
                rec.summary.totalCount > 0
                  ? Math.round((rec.summary.correctCount / rec.summary.totalCount) * 100)
                  : 0;
              const usedMins = Math.floor(rec.summary.elapsedSeconds / 60);
              const usedSecs = rec.summary.elapsedSeconds % 60;
              return (
                <div
                  key={rec.sectionIndex}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-3 flex items-center justify-between gap-3 text-xs"
                >
                  <div>
                    <div className="font-bold text-slate-900">{rec.title}</div>
                    <div className="text-slate-500">
                      Time used: {usedMins}m {String(usedSecs).padStart(2, '0')}s
                    </div>
                  </div>
                  <div className="text-right font-mono tabular-nums">
                    <div className="font-bold text-slate-900">
                      {rec.summary.correctCount}/{rec.summary.totalCount}
                    </div>
                    <div className="text-slate-500">{secPct}%</div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Personal Tutor Next Step Recommendation */}
      <section className="sketch-card rounded-2xl bg-[#E0F2FE] p-6 flex flex-wrap items-center justify-between gap-5">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0284C7]">
            <Sparkles className="w-4 h-4" />
            <span>Your Personal Tutor’s Next Step</span>
          </div>
          {reportStats.topWeakSkill ? (
            <>
              <h2 className="font-display text-xl font-bold text-slate-900">
                Let’s fix {reportStats.topWeakSkill.name} next!
              </h2>
              <p className="text-sm text-slate-700">
                Take a quick 2-minute interactive lesson on this topic, and every missed question has also been saved to your Fix-It List.
              </p>
            </>
          ) : (
            <>
              <h2 className="font-display text-xl font-bold text-slate-900">
                Flawless run across all 4 sections!
              </h2>
              <p className="text-sm text-slate-700">
                Brilliant pacing and accuracy across English, Verbal Reasoning, Maths, and Shapes.
              </p>
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {reportStats.topWeakSkill && (
            <button
              type="button"
              onClick={() => onOpenTutorLesson(reportStats.topWeakSkill!.code)}
              className="sketch-btn-primary inline-flex items-center gap-2 rounded-xl px-5 py-3 text-xs font-semibold cursor-pointer whitespace-nowrap"
            >
              <BookOpen className="w-4 h-4" />
              <span>Start Tutor Lesson</span>
            </button>
          )}

          {arcadeEnabled && (
            <button
              type="button"
              onClick={onOpenArcade}
              className="sketch-btn-amber inline-flex items-center gap-2 rounded-xl px-5 py-3 text-xs font-semibold cursor-pointer whitespace-nowrap"
            >
              <Gamepad2 className="w-4 h-4" />
              <span>Play a Goofy Game</span>
            </button>
          )}

          <button
            type="button"
            onClick={onExit}
            className="sketch-btn-secondary inline-flex items-center gap-1.5 rounded-xl px-4 py-3 text-xs font-semibold cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Back to Home</span>
          </button>
        </div>
      </section>
    </div>
  );
};
