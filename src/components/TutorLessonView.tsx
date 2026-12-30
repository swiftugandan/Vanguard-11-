import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock,
  Eye,
  Lightbulb,
  Play,
  Sparkles,
} from 'lucide-react';
import type { CodexNodeMeta } from '../data/codexCatalog.ts';
import type { TutorLessonGuide } from '../data/tutorLessons.ts';
import type { DomainCode, QuestionDTO, SkillMasteryDTO } from '../types/vanguard.ts';
import { playDoodleSound } from '../lib/doodleSoundFx.ts';
import { DoodleBuddy } from './DoodleBuddy.tsx';
import { NvrSvgRenderer } from './NvrSvgRenderer.tsx';

interface TutorLessonViewProps {
  skill: CodexNodeMeta;
  guide: TutorLessonGuide;
  exampleQuestion: QuestionDTO | null;
  mastery?: SkillMasteryDTO;
  busy?: boolean;
  soundMuted?: boolean;
  onStartSkillDrill: (skillCode: string) => void;
  onBack: () => void;
}

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

const PILLAR_LABEL: Record<DomainCode, string> = {
  ENGLISH: 'English · Part of 50% Verbal Score',
  VR: 'Verbal Reasoning · Part of 50% Verbal Score',
  MATHS: 'Mathematics · 25% of Warwickshire Exam',
  NVR_SPATIAL: 'Shapes & 3D Spatial · 25% of Warwickshire Exam',
};

export const TutorLessonView: React.FC<TutorLessonViewProps> = ({
  skill,
  guide,
  exampleQuestion,
  mastery,
  busy = false,
  soundMuted = false,
  onStartSkillDrill,
  onBack,
}) => {
  const [step, setStep] = useState<1 | 2>(1);
  const [tryChoice, setTryChoice] = useState<string | null>(null);
  const [dualLeft, setDualLeft] = useState<string | null>(null);
  const [dualRight, setDualRight] = useState<string | null>(null);
  const [revealed, setRevealed] = useState(false);

  const masteryPct = Math.round((mastery?.pLearned ?? 0.35) * 100);
  const attemptsCount = mastery?.attemptsCount ?? 0;

  const effectiveGuess = useMemo(() => {
    if (!exampleQuestion) return null;
    if (exampleQuestion.omrFormat === 'DUAL_ABC_XYZ') {
      return dualLeft && dualRight ? `${dualLeft}+${dualRight}` : null;
    }
    return tryChoice;
  }, [exampleQuestion, tryChoice, dualLeft, dualRight]);

  const guessedCorrectly =
    Boolean(effectiveGuess && exampleQuestion) &&
    effectiveGuess!.trim().toUpperCase() === exampleQuestion!.correctOption.trim().toUpperCase();

  const handleGoToStep = (next: 1 | 2) => {
    if (next === 2 && step !== 2) {
      playDoodleSound('swoosh', soundMuted);
    }
    setStep(next);
  };

  const handlePickSingle = (code: string) => {
    setTryChoice(code);
    setRevealed(true);
    if (exampleQuestion) {
      const isRight =
        code.trim().toUpperCase() === exampleQuestion.correctOption.trim().toUpperCase();
      playDoodleSound(isRight ? 'correctChime' : 'gentleNudge', soundMuted);
    }
  };

  const handlePickDual = (group: 'LEFT' | 'RIGHT', code: string) => {
    const nextLeft = group === 'LEFT' ? code : dualLeft;
    const nextRight = group === 'RIGHT' ? code : dualRight;
    setDualLeft(nextLeft);
    setDualRight(nextRight);
    if (nextLeft && nextRight) {
      setRevealed(true);
      if (exampleQuestion) {
        const combined = `${nextLeft}+${nextRight}`;
        const isRight =
          combined.trim().toUpperCase() === exampleQuestion.correctOption.trim().toUpperCase();
        playDoodleSound(isRight ? 'correctChime' : 'gentleNudge', soundMuted);
      }
    } else {
      playDoodleSound('pencilTap', soundMuted);
    }
  };

  const featuredTrap = useMemo(() => {
    if (!exampleQuestion) return null;
    if (effectiveGuess && !guessedCorrectly && exampleQuestion.distractorMap[effectiveGuess]) {
      return {
        code: effectiveGuess,
        ...exampleQuestion.distractorMap[effectiveGuess],
      };
    }
    const entries = Object.entries(exampleQuestion.distractorMap);
    if (entries.length === 0) return null;
    const [code, diag] = entries[0];
    return { code, ...diag };
  }, [exampleQuestion, effectiveGuess, guessedCorrectly]);

  return (
    <div className="mx-auto max-w-[920px] px-4 sm:px-6 py-7 sm:py-8 space-y-6">
      {/* Top Return & Stepper Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="sketch-btn-secondary inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back</span>
        </button>

        <div className="flex items-center gap-1 p-1 rounded-xl bg-white border-2 border-[#1E293B]">
          <button
            type="button"
            onClick={() => handleGoToStep(1)}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
              step === 1
                ? 'bg-[#FEF9C3] text-slate-900 border border-[#1E293B]'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            1. Learn the Method
          </button>
          <button
            type="button"
            onClick={() => handleGoToStep(2)}
            disabled={!exampleQuestion}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap disabled:opacity-45 ${
              step === 2
                ? 'bg-[#FEF9C3] text-slate-900 border border-[#1E293B]'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            2. Worked Example
          </button>
        </div>
      </div>

      {/* Tutor Lesson Hero Header */}
      <section className="sketch-card rounded-2xl bg-[#E0F2FE] p-6 sm:p-7 flex flex-wrap items-center justify-between gap-5">
        <div className="flex items-center gap-4">
          <DoodleBuddy mood={step === 2 && guessedCorrectly ? 'cheer' : 'think'} size={74} />
          <div className="space-y-1.5">
            <div className="text-xs font-semibold text-slate-700 flex flex-wrap items-center gap-2">
              <span className="text-[#0284C7] font-bold">Warwickshire GL Tutor</span>
              <span aria-hidden="true">·</span>
              <span>{PILLAR_LABEL[skill.domain]}</span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              {skill.name}
            </h1>
            <p className="text-xs sm:text-sm text-slate-700 max-w-xl">{guide.whatItTests}</p>
          </div>
        </div>

        <div className="rounded-xl bg-white border-2 border-[#1E293B] px-4 py-3 text-xs space-y-1 min-w-[150px]">
          <div className="flex items-center justify-between gap-3 text-slate-600">
            <span>Target pace</span>
            <span className="font-mono font-bold text-slate-900 tabular-nums">
              ~{skill.targetSeconds}s
            </span>
          </div>
          <div className="flex items-center justify-between gap-3 text-slate-600">
            <span>Your mastery</span>
            <span className="font-mono font-bold text-[#0284C7] tabular-nums">
              {attemptsCount > 0 ? `${masteryPct}%` : 'New'}
            </span>
          </div>
        </div>
      </section>

      {/* STEP 1: LEARN THE GL METHOD */}
      {step === 1 && (
        <section className="sketch-card rounded-2xl bg-white p-6 sm:p-8 space-y-7">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0284C7]">
              <BookOpen className="w-4 h-4" />
              <span>3-Step Exam Method</span>
            </div>
            <h2 className="font-display text-xl font-bold text-slate-900">
              How to solve {skill.name} fast and accurately
            </h2>
          </div>

          <ol className="space-y-4">
            {guide.steps.map((stepText, idx) => (
              <li
                key={idx}
                className="flex items-start gap-4 rounded-xl border-2 border-[#1E293B] bg-[#FDFBF4] p-4 sm:p-5"
              >
                <span className="w-8 h-8 rounded-lg bg-[#0284C7] text-white font-mono text-sm font-bold inline-flex items-center justify-center shrink-0 border-[1.5px] border-[#1E293B]">
                  {idx + 1}
                </span>
                <p className="text-[15px] text-slate-900 leading-relaxed pt-0.5">{stepText}</p>
              </li>
            ))}
          </ol>

          {/* Trap Warning & Exam Pace Tip */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-xl border-2 border-[#1E293B] bg-[#FEFCE8] p-5 space-y-2">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-900">
                <AlertTriangle className="w-4 h-4 text-amber-600" />
                <span>Watch Out for This GL Trap</span>
              </div>
              <p className="text-sm text-slate-800 leading-relaxed">{guide.commonTrap}</p>
            </div>

            <div className="rounded-xl border-2 border-[#1E293B] bg-[#F0F9FF] p-5 space-y-2">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-sky-900">
                <Clock className="w-4 h-4 text-[#0284C7]" />
                <span>Exam Hall Pace Tip</span>
              </div>
              <p className="text-sm text-slate-800 leading-relaxed">{guide.examPaceTip}</p>
            </div>
          </div>

          {/* Step 1 Actions */}
          <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-slate-200">
            <button
              type="button"
              disabled={busy}
              onClick={() => onStartSkillDrill(skill.code)}
              className="sketch-btn-secondary inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              <Play className="w-3.5 h-3.5 text-[#0284C7]" />
              <span>Skip to 5-Question Drill</span>
            </button>

            {exampleQuestion ? (
              <button
                type="button"
                onClick={() => handleGoToStep(2)}
                className="sketch-btn-primary inline-flex items-center gap-2 rounded-xl px-6 py-3 text-sm font-semibold cursor-pointer"
              >
                <span>Try a Worked Example</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                disabled={busy}
                onClick={() => onStartSkillDrill(skill.code)}
                className="sketch-btn-primary inline-flex items-center gap-2 rounded-xl px-6 py-3 text-sm font-semibold cursor-pointer disabled:opacity-50"
              >
                <span>Start 5-Question Drill</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            )}
          </div>
        </section>
      )}

      {/* STEP 2: INTERACTIVE WORKED EXAMPLE */}
      {step === 2 && exampleQuestion && (
        <section className="space-y-6">
          <div className="sketch-card-paper rounded-2xl p-6 sm:p-8 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
              <span className="font-bold text-[#0284C7]">
                Worked Example · Test yourself before peeking!
              </span>
              <span>Unscored warm-up</span>
            </div>

            {exampleQuestion.stemPayload.showAlphabetStrip && (
              <div className="rounded-xl border border-[#E5E1D6] bg-[#F5F3EC] px-4 py-3">
                <div className="text-[11px] text-slate-500 mb-2">A–Z Reference Strip</div>
                <div className="grid grid-cols-9 sm:grid-cols-13 lg:grid-cols-26 gap-1 text-center font-mono text-xs font-semibold text-slate-900">
                  {ALPHABET.map((letter) => (
                    <span key={letter} className="py-1 rounded bg-white border border-[#E5E1D6]">
                      {letter}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {exampleQuestion.stemPayload.passageParagraphs && (
              <article className="rounded-2xl border border-[#E5E1D6] bg-white p-5 sm:p-6 space-y-3">
                <div className="border-b border-[#EFECE3] pb-2">
                  <h3 className="font-display text-base font-semibold text-slate-900">
                    {exampleQuestion.stemPayload.passageTitle}
                  </h3>
                  {exampleQuestion.stemPayload.passageAuthor && (
                    <p className="text-xs text-slate-500">
                      {exampleQuestion.stemPayload.passageAuthor}
                    </p>
                  )}
                </div>
                <div className="space-y-3 text-[15px] leading-[1.75] text-slate-800">
                  {exampleQuestion.stemPayload.passageParagraphs.map((para, i) => (
                    <p key={i}>{para}</p>
                  ))}
                </div>
              </article>
            )}

            <div className="space-y-2.5">
              <h2 className="font-display text-xl font-semibold text-slate-900 leading-snug">
                {exampleQuestion.stemPayload.prompt}
              </h2>
              {exampleQuestion.stemPayload.instruction && (
                <p className="text-sm text-slate-600">{exampleQuestion.stemPayload.instruction}</p>
              )}
              {exampleQuestion.stemPayload.highlightedExcerpt && (
                <div className="rounded-xl border border-[#E5E1D6] bg-white px-5 py-4 font-mono text-sm text-slate-900 whitespace-pre-line leading-relaxed">
                  {exampleQuestion.stemPayload.highlightedExcerpt}
                </div>
              )}
            </div>

            {exampleQuestion.stemPayload.nvrPanels &&
              exampleQuestion.stemPayload.nvrPanels.length > 0 && (
                <div
                  className={
                    exampleQuestion.stemPayload.nvrLayout === 'matrix_2x2'
                      ? 'grid grid-cols-2 gap-4 w-fit'
                      : 'flex flex-wrap items-center gap-4'
                  }
                >
                  {exampleQuestion.stemPayload.nvrPanels.map((panel, idx) => (
                    <NvrSvgRenderer
                      key={idx}
                      panel={panel}
                      size={exampleQuestion.stemPayload.nvrLayout === 'net_fold' ? 144 : 112}
                    />
                  ))}
                </div>
              )}

            {/* Interactive Choice Buttons */}
            {exampleQuestion.omrFormat === 'DUAL_ABC_XYZ' ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {(['LEFT', 'RIGHT'] as const).map((group) => {
                  const groupOpts = exampleQuestion.optionsPayload.filter((o) => o.group === group);
                  const chosen = group === 'LEFT' ? dualLeft : dualRight;
                  const [corrLeft, corrRight] = exampleQuestion.correctOption.split('+');
                  const corrCode = group === 'LEFT' ? corrLeft : corrRight;
                  return (
                    <div
                      key={group}
                      className="rounded-xl border border-[#E5E1D6] bg-white p-4 space-y-2.5"
                    >
                      <div className="text-xs font-bold text-slate-700">
                        {group === 'LEFT'
                          ? exampleQuestion.stemPayload.dualGridLeftTitle || 'Group 1 (A–C)'
                          : exampleQuestion.stemPayload.dualGridRightTitle || 'Group 2 (X–Z)'}
                      </div>
                      <div className="space-y-2">
                        {groupOpts.map((opt) => {
                          const isSelected = chosen === opt.code;
                          const isRight = revealed && opt.code === corrCode;
                          return (
                            <button
                              key={opt.code}
                              type="button"
                              onClick={() => handlePickDual(group, opt.code)}
                              className={`w-full flex items-center gap-3 rounded-xl border-2 px-3.5 py-2.5 text-left text-sm transition-colors cursor-pointer ${
                                isRight
                                  ? 'border-emerald-600 bg-emerald-50 text-emerald-950 font-semibold'
                                  : isSelected
                                    ? 'border-[#0284C7] bg-sky-50 text-slate-900 font-semibold'
                                    : 'border-slate-200 bg-[#FDFBF4] hover:border-slate-400 text-slate-800'
                              }`}
                            >
                              <span className="font-mono font-bold w-6 text-xs">{opt.code}</span>
                              <span>{opt.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div
                className={
                  exampleQuestion.optionsPayload.some((o) => o.nvrPanel)
                    ? 'grid grid-cols-2 sm:grid-cols-5 gap-3'
                    : 'grid grid-cols-1 sm:grid-cols-2 gap-3'
                }
              >
                {exampleQuestion.optionsPayload.map((opt) => {
                  const isSelected = tryChoice === opt.code;
                  const isCorrectOpt = revealed && opt.code === exampleQuestion.correctOption;
                  const isWrongSelected = revealed && isSelected && !isCorrectOpt;
                  return (
                    <button
                      key={opt.code}
                      type="button"
                      onClick={() => handlePickSingle(opt.code)}
                      className={`rounded-xl border-2 p-3.5 text-left transition-colors cursor-pointer ${
                        isCorrectOpt
                          ? 'border-emerald-600 bg-emerald-50 text-emerald-950'
                          : isWrongSelected
                            ? 'border-amber-500 bg-amber-50 text-amber-950'
                            : isSelected
                              ? 'border-[#0284C7] bg-sky-50 text-slate-900'
                              : 'border-slate-200 bg-white hover:border-slate-400 text-slate-900'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <span className="font-mono text-xs font-bold w-6 h-6 rounded-md bg-slate-100 border border-slate-300 inline-flex items-center justify-center shrink-0">
                          {opt.code}
                        </span>
                        {opt.nvrPanel ? (
                          <NvrSvgRenderer panel={opt.nvrPanel} size={84} />
                        ) : (
                          <span className="text-sm font-medium">{opt.label}</span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {!revealed && (
              <div className="flex items-center justify-between pt-2">
                <span className="text-xs text-slate-600">
                  Tap an answer to test yourself, or reveal the tutor walkthrough.
                </span>
                <button
                  type="button"
                  onClick={() => setRevealed(true)}
                  className="sketch-btn-secondary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5 text-[#0284C7]" />
                  <span>Reveal Step-by-Step Solution</span>
                </button>
              </div>
            )}
          </div>

          {/* REVEALED STEP-BY-STEP TUTOR WALKTHROUGH */}
          {revealed && (
            <div
              className={`sketch-card rounded-2xl p-6 sm:p-7 space-y-5 ${
                guessedCorrectly ? 'bg-[#ECFDF5]' : 'bg-[#FEFCE8]'
              }`}
            >
              <div className="flex items-center gap-3.5">
                <DoodleBuddy mood={guessedCorrectly ? 'cheer' : 'think'} size={58} />
                <div className="space-y-0.5">
                  <div className="inline-flex items-center gap-2 font-display text-lg font-bold text-slate-900">
                    <CheckCircle2 className="w-5 h-5 text-emerald-700" />
                    <span>
                      {effectiveGuess
                        ? guessedCorrectly
                          ? `Spot on! Answer ${exampleQuestion.correctOption}`
                          : `Good try — the answer is ${exampleQuestion.correctOption}`
                        : `Correct Answer: ${exampleQuestion.correctOption}`}
                    </span>
                  </div>
                  <p className="text-sm text-slate-700">
                    {exampleQuestion.verifiedSolution.ruleSummary}
                  </p>
                </div>
              </div>

              <ol className="space-y-2.5 bg-white rounded-xl border-2 border-[#1E293B] p-4 sm:p-5">
                {exampleQuestion.verifiedSolution.steps.map((s, idx) => (
                  <li key={idx} className="flex items-start gap-3 text-sm text-slate-800">
                    <span className="font-mono text-xs font-bold text-[#0284C7] mt-0.5 shrink-0">
                      {idx + 1}.
                    </span>
                    <span className="leading-relaxed">{s}</span>
                  </li>
                ))}
              </ol>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-xl bg-white border-2 border-[#1E293B] p-4 space-y-1.5">
                  <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0284C7]">
                    <Lightbulb className="w-4 h-4" />
                    <span>Remember This Shortcut</span>
                  </div>
                  <p className="text-xs sm:text-sm text-slate-800 leading-relaxed">
                    {exampleQuestion.verifiedSolution.anchorRule}
                  </p>
                </div>

                {featuredTrap && (
                  <div className="rounded-xl bg-white border-2 border-[#1E293B] p-4 space-y-1.5">
                    <div className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-800">
                      <AlertTriangle className="w-4 h-4 text-amber-600" />
                      <span>Why Option {featuredTrap.code} is a GL Trap</span>
                    </div>
                    <p className="text-xs sm:text-sm text-slate-800 leading-relaxed">
                      {featuredTrap.socraticCue}
                    </p>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="sketch-btn-secondary inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-semibold cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Review 3-Step Method</span>
                </button>

                <button
                  type="button"
                  disabled={busy}
                  onClick={() => onStartSkillDrill(skill.code)}
                  className="sketch-btn-primary inline-flex items-center gap-2 rounded-xl px-6 py-3 text-sm font-semibold cursor-pointer disabled:opacity-50"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>Practice 5 Questions Like This</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
};
