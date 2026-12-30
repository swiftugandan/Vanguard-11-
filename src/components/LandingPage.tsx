import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  Eraser,
  Printer,
  RotateCcw,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  ALL_48_SKILLS,
  DEFAULT_WARWICKSHIRE_MILESTONES,
  GUILDS,
} from '../data/codexCatalog.ts';
import type { DomainCode } from '../types/vanguard.ts';
import { GoofyFishIcon } from './DoodleBuddy.tsx';
import { HeroGoofyfishScene, SubjectDoodleArtwork } from './SubjectDoodles.tsx';

const HERO_SKETCHBOOK_IMG = '/src/assets/images/landing_hero_sketchbook_1798646479121.jpg';
const PARENT_DESK_IMG = '/src/assets/images/parent_desk_mock_booklet_1798646479406.jpg';

interface LandingPageProps {
  onSignIn: () => void;
  authError: string | null;
}

interface SampleQuestion {
  id: string;
  tabLabel: string;
  domainLabel: string;
  targetSeconds: number;
  prompt: string;
  promptHint?: string;
  hasShapeDiagram?: boolean;
  options: { key: 'A' | 'B' | 'C' | 'D' | 'E'; text: string }[];
  correctKey: 'A' | 'B' | 'C' | 'D' | 'E';
  explanation: string;
}

const SAMPLE_QUESTIONS: SampleQuestion[] = [
  {
    id: 'vr-compound',
    tabLabel: 'Verbal Puzzles',
    domainLabel: 'Verbal Reasoning · Compound Words',
    targetSeconds: 35,
    prompt:
      'Pick one word from the list that joins onto the end of STAR and the start of CAKE to make two real compound words.',
    promptHint: 'STAR + [ ? ]   and   [ ? ] + CAKE',
    options: [
      { key: 'A', text: 'LIGHT' },
      { key: 'B', text: 'FISH' },
      { key: 'C', text: 'CUP' },
      { key: 'D', text: 'DUST' },
      { key: 'E', text: 'SHIP' },
    ],
    correctKey: 'B',
    explanation:
      'STAR + FISH makes STARFISH, and FISH + CAKE makes FISHCAKE. Crossing out words that fail the first pair (like CUP) gets you there fast.',
  },
  {
    id: 'maths-ratio',
    tabLabel: 'Maths',
    domainLabel: 'Maths · Ratio & Proportion',
    targetSeconds: 45,
    prompt:
      'A Year 5 art box holds pencils and rubbers in the ratio 5 : 2. If there are 35 pencils in the box, how many rubbers are there?',
    options: [
      { key: 'A', text: '7 rubbers' },
      { key: 'B', text: '10 rubbers' },
      { key: 'C', text: '14 rubbers' },
      { key: 'D', text: '15 rubbers' },
      { key: 'E', text: '21 rubbers' },
    ],
    correctKey: 'C',
    explanation:
      '5 parts equal 35 pencils, so 1 part = 35 ÷ 5 = 7. Multiply 2 parts by 7 to get 14 rubbers.',
  },
  {
    id: 'nvr-sequence',
    tabLabel: 'Shapes & 3D',
    domainLabel: 'Non-Verbal Reasoning · Rotation & Count',
    targetSeconds: 40,
    prompt:
      'Look at the pattern across the three squares below. Each step rotates the shaded corner 90° clockwise and adds one dot. Which description matches the 4th square?',
    hasShapeDiagram: true,
    options: [
      { key: 'A', text: 'Top-right shaded · 3 dots' },
      { key: 'B', text: 'Bottom-left shaded · 4 dots' },
      { key: 'C', text: 'Top-left shaded · 4 dots' },
      { key: 'D', text: 'Bottom-right shaded · 5 dots' },
      { key: 'E', text: 'Bottom-left shaded · 3 dots' },
    ],
    correctKey: 'B',
    explanation:
      'Clockwise corners go Top-left → Top-right → Bottom-right → Bottom-left, while dots count 1 → 2 → 3 → 4. Only option B matches both rules.',
  },
];

const PARENT_FAQ_ITEMS = [
  {
    question: 'Which 11+ exam subjects and question types does Vanguard 11+ cover?',
    answer:
      'Vanguard 11+ covers all four Warwickshire and West Midlands GL Assessment domains: English comprehension and grammar (28%), Verbal Reasoning (22%), Maths (25%), and Non-Verbal & 3D Spatial Reasoning (25%). All 48 mapped skills include short step-by-step tutor lessons and worked examples.',
  },
  {
    question: 'How closely do the printable mock sheets match real GL Assessment booklets?',
    answer:
      'Inside the PIN-protected Parent View, the Print & Scan studio generates A4 4-section timed mock booklets with realistic cover instructions, dedicated octagonal STOP pages between sections, horizontal-strike OMR answer grids, and a parent mark scheme—plus custom Weak-Spot mock packs.',
  },
  {
    question: 'How does Rugby Baseline vs. Stratford Stretch calibration work?',
    answer:
      'Parents can choose between Rugby Baseline or Stratford Stretch in Parent View. The app quietly adjusts question difficulty and pacing targets to match your chosen Warwickshire grammar school cohort without displaying stressful scores or rankings to your child.',
  },
  {
    question: 'How does the Fix-It List stop my child from just memorising answers?',
    answer:
      'Whenever a question is missed—online or on a scanned paper sheet—Vanguard 11+ schedules a spaced-repetition retry using a fresh sibling variant of the exact same skill, verifying genuine understanding before retiring the card.',
  },
  {
    question: 'Why do we sign in with Google, and is my child’s progress private?',
    answer:
      'Google Sign-In automatically saves your child’s mastery map, Fix-It List, Word Vault, and Parent View analytics securely across iPad and laptop with zero extra passwords. Parent analytics stay behind your private 4-digit Parent PIN.',
  },
];

type ParentPreviewTab = 'BOOKLET' | 'OMR' | 'HEATMAP';

const DOMAIN_META: Record<
  DomainCode,
  { spanClass: string; badgeColor: string; paceLabel: string; summaryNote: string }
> = {
  ENGLISH: {
    spanClass: 'lg:col-span-7',
    badgeColor: '#B45309',
    paceLabel: '35–50s / question',
    summaryNote: 'Classic & modern comprehension passages, cloze passages, spelling, and punctuation.',
  },
  VR: {
    spanClass: 'lg:col-span-5',
    badgeColor: '#0369A1',
    paceLabel: '30–45s / question',
    summaryNote: 'All 21 classic GL verbal reasoning question types with clear decoding shortcuts.',
  },
  MATHS: {
    spanClass: 'lg:col-span-5',
    badgeColor: '#047857',
    paceLabel: '40–60s / question',
    summaryNote: 'KS2 arithmetic fluency, multi-step word problems, ratios, fractions, and geometry.',
  },
  NVR_SPATIAL: {
    spanClass: 'lg:col-span-7',
    badgeColor: '#1D4ED8',
    paceLabel: '30–45s / question',
    summaryNote: '2D matrices, sequences, reflections, folded paper punches, and 3D cube nets.',
  },
};

const ShapeSequenceTeaserSvg: React.FC = () => (
  <svg
    viewBox="0 0 340 82"
    className="w-full max-w-[330px] h-auto"
    role="img"
    aria-label="Three square sequence: top-left shaded with 1 dot, top-right shaded with 2 dots, bottom-right shaded with 3 dots, followed by a question mark box"
  >
    {/* Step 1: Top-left shaded, 1 dot */}
    <g transform="translate(6 8)">
      <rect x="0" y="0" width="62" height="62" rx="6" fill="#FFFFFF" stroke="#1E293B" strokeWidth="2" />
      <path d="M1 1 H31 V31 H1 Z" fill="#0284C7" opacity="0.85" />
      <line x1="31" y1="0" x2="31" y2="62" stroke="#94A3B8" strokeWidth="1" strokeDasharray="3 3" />
      <line x1="0" y1="31" x2="62" y2="31" stroke="#94A3B8" strokeWidth="1" strokeDasharray="3 3" />
      <circle cx="46" cy="46" r="4.5" fill="#1E293B" />
    </g>

    <path d="M74 39 H84 M81 35 L85 39 L81 43" stroke="#64748B" strokeWidth="1.8" fill="none" strokeLinecap="round" />

    {/* Step 2: Top-right shaded, 2 dots */}
    <g transform="translate(90 8)">
      <rect x="0" y="0" width="62" height="62" rx="6" fill="#FFFFFF" stroke="#1E293B" strokeWidth="2" />
      <path d="M31 1 H61 V31 H31 Z" fill="#0284C7" opacity="0.85" />
      <line x1="31" y1="0" x2="31" y2="62" stroke="#94A3B8" strokeWidth="1" strokeDasharray="3 3" />
      <line x1="0" y1="31" x2="62" y2="31" stroke="#94A3B8" strokeWidth="1" strokeDasharray="3 3" />
      <circle cx="14" cy="46" r="4" fill="#1E293B" />
      <circle cx="24" cy="46" r="4" fill="#1E293B" />
    </g>

    <path d="M158 39 H168 M165 35 L169 39 L165 43" stroke="#64748B" strokeWidth="1.8" fill="none" strokeLinecap="round" />

    {/* Step 3: Bottom-right shaded, 3 dots */}
    <g transform="translate(174 8)">
      <rect x="0" y="0" width="62" height="62" rx="6" fill="#FFFFFF" stroke="#1E293B" strokeWidth="2" />
      <path d="M31 31 H61 V61 H31 Z" fill="#0284C7" opacity="0.85" />
      <line x1="31" y1="0" x2="31" y2="62" stroke="#94A3B8" strokeWidth="1" strokeDasharray="3 3" />
      <line x1="0" y1="31" x2="62" y2="31" stroke="#94A3B8" strokeWidth="1" strokeDasharray="3 3" />
      <circle cx="12" cy="14" r="3.6" fill="#1E293B" />
      <circle cx="21" cy="14" r="3.6" fill="#1E293B" />
      <circle cx="16.5" cy="23" r="3.6" fill="#1E293B" />
    </g>

    <path d="M242 39 H252 M249 35 L253 39 L249 43" stroke="#64748B" strokeWidth="1.8" fill="none" strokeLinecap="round" />

    {/* Step 4: Unknown */}
    <g transform="translate(258 8)">
      <rect
        x="0"
        y="0"
        width="62"
        height="62"
        rx="6"
        fill="#FEF9C3"
        stroke="#1E293B"
        strokeWidth="2"
        strokeDasharray="5 3"
      />
      <text
        x="31"
        y="39"
        textAnchor="middle"
        fill="#1E293B"
        fontSize="24"
        fontWeight="700"
        fontFamily="Bricolage Grotesque, sans-serif"
      >
        ?
      </text>
    </g>
  </svg>
);

export const LandingPage: React.FC<LandingPageProps> = ({ onSignIn, authError }) => {
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [deskImgFailed, setDeskImgFailed] = useState(false);

  // Interactive Hero GL OMR Teaser state
  const [activeSampleIdx, setActiveSampleIdx] = useState<number>(0);
  const [selectedOption, setSelectedOption] = useState<'A' | 'B' | 'C' | 'D' | 'E' | null>(null);
  const [eliminatedOptions, setEliminatedOptions] = useState<Set<string>>(() => new Set());
  const [checked, setChecked] = useState(false);

  // Parent View interactive showcase switcher
  const [parentPreview, setParentPreview] = useState<ParentPreviewTab>('BOOKLET');

  // Expandable Parent FAQ state
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);

  const sample = SAMPLE_QUESTIONS[activeSampleIdx];
  const isCorrect = checked && selectedOption === sample.correctKey;

  const skillsByDomain = useMemo(() => {
    const grouped: Record<DomainCode, typeof ALL_48_SKILLS> = {
      ENGLISH: [],
      VR: [],
      MATHS: [],
      NVR_SPATIAL: [],
    };
    for (const skill of ALL_48_SKILLS) {
      grouped[skill.domain].push(skill);
    }
    return grouped;
  }, []);

  const handleSelectSample = (idx: number) => {
    setActiveSampleIdx(idx);
    setSelectedOption(null);
    setEliminatedOptions(new Set());
    setChecked(false);
  };

  const handleToggleOption = (key: 'A' | 'B' | 'C' | 'D' | 'E') => {
    if (checked) return;
    if (eliminatedOptions.has(key)) {
      setEliminatedOptions((prev) => {
        const next = new Set(prev);
        next.delete(key);
        return next;
      });
    }
    setSelectedOption((prev) => (prev === key ? null : key));
  };

  const handleToggleEliminate = (key: 'A' | 'B' | 'C' | 'D' | 'E') => {
    if (checked) return;
    if (selectedOption === key) {
      setSelectedOption(null);
    }
    setEliminatedOptions((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const handleClearSample = () => {
    setSelectedOption(null);
    setEliminatedOptions(new Set());
    setChecked(false);
  };

  const handleNextSample = () => {
    handleSelectSample((activeSampleIdx + 1) % SAMPLE_QUESTIONS.length);
  };

  return (
    <div id="top" className="min-h-screen bg-[#FDFBF4] text-slate-900 flex flex-col">
      {/* =================================================================== */}
      {/* 1. STRICT 3-ZONE TOP BAR CONTRACT                                   */}
      {/* =================================================================== */}
      <header className="sticky top-0 z-40 h-16 border-b-2 border-[#1E293B] bg-[#FFFDF7]/95 backdrop-blur-sm px-6">
        <div className="mx-auto max-w-[1200px] h-full flex items-center justify-between gap-8">
          {/* Zone 1: Single-line brand wordmark */}
          <a
            href="#top"
            className="inline-flex items-center gap-2.5 font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            <GoofyFishIcon size={24} />
            <span>Vanguard 11+</span>
          </a>

          {/* Zone 2: 4 single-line text nav links */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-700"
          >
            <a
              href="#try-omr"
              className="hover:text-[#0284C7] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Try OMR
            </a>
            <a
              href="#subjects"
              className="hover:text-[#0284C7] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              4 Subjects
            </a>
            <a
              href="#parent-view"
              className="hover:text-[#0284C7] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Parent View
            </a>
            <a
              href="#dates-faq"
              className="hover:text-[#0284C7] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              2027 Dates
            </a>
          </nav>

          {/* Zone 3: 1 primary CTA */}
          <button
            type="button"
            onClick={onSignIn}
            className="sketch-btn-primary rounded-xl px-4 py-2 min-h-[40px] text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
          >
            Sign in with Google
          </button>
        </div>
      </header>

      <main className="flex-1">
        {/* ================================================================= */}
        {/* 2. HERO SECTION + LIVE GL OMR TRY-IT TEASER                       */}
        {/* ================================================================= */}
        <section className="student-sketchbook-bg px-6 pt-10 pb-14 lg:pt-14 lg:pb-18 border-b border-slate-200/80">
          <div className="mx-auto max-w-[1200px]">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
              {/* Left Proposition Column */}
              <div className="lg:col-span-5 flex flex-col justify-center space-y-6 lg:pt-2">
                <p className="text-xs font-semibold text-slate-600 flex flex-wrap items-center gap-2">
                  <span>Warwickshire 11+</span>
                  <span aria-hidden="true">·</span>
                  <span>West Midlands GL Assessment</span>
                  <span aria-hidden="true">·</span>
                  <span>2027 Sitting</span>
                </p>

                <h1 className="font-display text-[clamp(2.25rem,3.8vw,3.35rem)] font-bold tracking-tight text-slate-900 leading-[1.08]">
                  Calm, authentic 11+ prep built for Warwickshire exam day.
                </h1>

                <p className="text-base text-slate-700 leading-relaxed max-w-[46ch]">
                  Short daily sessions across English, Verbal Puzzles, Maths, and Shapes—paired
                  with a real GL horizontal-strike answer sheet, printable A4 mock booklets, silly
                  study-break games, and a private Parent View.
                </p>

                {authError && (
                  <div
                    role="alert"
                    className="rounded-xl border-2 border-red-300 bg-red-50 px-4 py-3 text-xs text-red-700"
                  >
                    {authError}
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-4 pt-1">
                  <button
                    type="button"
                    onClick={onSignIn}
                    className="sketch-btn-primary inline-flex items-center gap-2.5 rounded-xl px-6 py-3.5 min-h-[48px] text-sm font-semibold cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <ShieldCheck className="w-4 h-4 shrink-0" />
                    <span>Sign in with Google</span>
                  </button>

                  <a
                    href="#try-omr"
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-800 hover:text-[#0284C7] transition-colors min-h-[44px] px-1 whitespace-nowrap shrink-0"
                  >
                    <span>Try a sample question</span>
                    <ArrowDown className="w-4 h-4 shrink-0" />
                  </a>
                </div>

                <p className="text-xs text-slate-600">
                  Free to use · Syncs automatically across iPad and laptop · PIN-gated Parent View
                </p>

                {/* Custom Illustrated Sketchbook Banner */}
                <div className="pt-2">
                  <div className="sketch-card rounded-2xl overflow-hidden bg-[#FDFBF4] aspect-[16/9]">
                    {heroImgFailed ? (
                      <HeroGoofyfishScene />
                    ) : (
                      <img
                        src={HERO_SKETCHBOOK_IMG}
                        alt="Open cream dot-grid sketchbook illustration featuring the spectacles doodle fish, wooden HB pencil, 3D cube net, pattern notebook, and paper airplanes"
                        referrerPolicy="no-referrer"
                        onError={() => setHeroImgFailed(true)}
                        className="w-full h-full object-cover block"
                      />
                    )}
                  </div>
                </div>
              </div>

              {/* Right Column: Live Interactive GL Assessment OMR Try-It Teaser */}
              <div id="try-omr" className="lg:col-span-7 scroll-mt-24">
                <div className="sketch-card-paper rounded-2xl p-6 sm:p-7">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-5 border-b border-slate-200">
                    <div>
                      <p className="text-xs font-semibold text-[#0284C7]">
                        Interactive Exam Sheet Preview
                      </p>
                      <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900 mt-0.5">
                        Try a real GL horizontal-strike question
                      </h2>
                    </div>

                    {/* Functional Sample Switcher */}
                    <div
                      role="tablist"
                      aria-label="Sample 11+ question domains"
                      className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100 border border-slate-200 self-start sm:self-auto"
                    >
                      {SAMPLE_QUESTIONS.map((item, idx) => {
                        const active = idx === activeSampleIdx;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            role="tab"
                            aria-selected={active}
                            onClick={() => handleSelectSample(idx)}
                            className={`px-3 py-1.5 min-h-[36px] rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                              active
                                ? 'bg-white text-slate-900 shadow-xs border border-slate-200'
                                : 'text-slate-600 hover:text-slate-900'
                            }`}
                          >
                            {item.tabLabel}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Question Stem */}
                  <div className="pt-5 space-y-4">
                    <div className="flex items-center justify-between gap-4 text-xs text-slate-500">
                      <span>{sample.domainLabel}</span>
                      <span className="font-mono tabular-nums shrink-0">
                        Target: {sample.targetSeconds}s
                      </span>
                    </div>

                    <p className="text-[15px] sm:text-base font-medium text-slate-900 leading-relaxed">
                      {sample.prompt}
                    </p>

                    {sample.promptHint && (
                      <div className="rounded-xl bg-[#FEF9C3]/70 border border-amber-200/80 px-4 py-2.5 font-mono text-sm font-semibold text-slate-900 tracking-wide">
                        {sample.promptHint}
                      </div>
                    )}

                    {sample.hasShapeDiagram && (
                      <div className="rounded-xl bg-white border border-slate-200 px-4 py-3 flex justify-center">
                        <ShapeSequenceTeaserSvg />
                      </div>
                    )}

                    {/* Real GL Assessment Horizontal-Strike OMR Rows */}
                    <div className="pt-1 space-y-2" role="radiogroup" aria-label="Answer options A to E">
                      <div className="flex items-center justify-between text-xs text-slate-500 pb-1">
                        <span>Click a box to draw a horizontal HB pencil strike</span>
                        <span>Use × to cross out distractors</span>
                      </div>

                      {sample.options.map((opt) => {
                        const isSelected = selectedOption === opt.key;
                        const isEliminated = eliminatedOptions.has(opt.key);
                        const isRightReveal = checked && opt.key === sample.correctKey;
                        const isWrongReveal = checked && isSelected && opt.key !== sample.correctKey;

                        let rowClass =
                          'bg-white border-slate-200 hover:border-slate-400 text-slate-900';
                        if (isRightReveal) {
                          rowClass = 'bg-emerald-50 border-emerald-500 text-emerald-950';
                        } else if (isWrongReveal) {
                          rowClass = 'bg-rose-50 border-rose-400 text-rose-950';
                        } else if (isSelected) {
                          rowClass = 'bg-sky-50/70 border-[#0284C7] text-slate-900';
                        } else if (isEliminated) {
                          rowClass = 'bg-slate-50 border-slate-200 text-slate-400';
                        }

                        return (
                          <div
                            key={opt.key}
                            className={`flex items-center gap-3 rounded-xl border px-3 py-2 transition-colors ${rowClass}`}
                          >
                            <button
                              type="button"
                              role="radio"
                              aria-checked={isSelected}
                              disabled={checked}
                              onClick={() => handleToggleOption(opt.key)}
                              className="flex-1 flex items-center gap-3.5 text-left min-h-[40px] cursor-pointer disabled:cursor-default"
                            >
                              {/* Authentic GL Assessment Bracketed OMR Box */}
                              <span
                                aria-hidden="true"
                                className="relative inline-flex items-center justify-center w-12 h-8 font-mono text-xs font-semibold text-slate-700 shrink-0 select-none"
                              >
                                <span className="text-slate-400">[</span>
                                <span className="w-7 text-center">{opt.key}</span>
                                <span className="text-slate-400">]</span>
                                {/* Horizontal Graphite Pencil Strike */}
                                {isSelected && (
                                  <span className="absolute left-1.5 right-1.5 top-1/2 -translate-y-1/2 h-[4px] rounded-full bg-slate-900" />
                                )}
                              </span>

                              <span
                                className={`text-sm font-medium ${
                                  isEliminated ? 'line-through text-slate-400' : ''
                                }`}
                              >
                                {opt.text}
                              </span>
                            </button>

                            {!checked ? (
                              <button
                                type="button"
                                onClick={() => handleToggleEliminate(opt.key)}
                                aria-label={
                                  isEliminated
                                    ? `Restore option ${opt.key}`
                                    : `Cross out option ${opt.key}`
                                }
                                title={isEliminated ? 'Restore choice' : 'Cross out distractor'}
                                className={`inline-flex items-center justify-center w-9 h-9 rounded-lg border text-xs transition-colors cursor-pointer shrink-0 ${
                                  isEliminated
                                    ? 'bg-slate-200 border-slate-300 text-slate-700'
                                    : 'bg-transparent border-transparent text-slate-400 hover:bg-slate-100 hover:text-slate-700'
                                }`}
                              >
                                <X className="w-4 h-4" />
                              </button>
                            ) : (
                              <span className="text-xs font-semibold whitespace-nowrap shrink-0 pr-1">
                                {isRightReveal
                                  ? 'Correct'
                                  : isWrongReveal
                                    ? 'Your mark'
                                    : ''}
                              </span>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    {/* Action Bar & Dual-Coded Feedback */}
                    <div className="pt-3 flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        {!checked ? (
                          <button
                            type="button"
                            disabled={!selectedOption}
                            onClick={() => setChecked(true)}
                            className="sketch-btn-primary rounded-xl px-5 py-2.5 min-h-[42px] text-xs font-semibold cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap shrink-0"
                          >
                            Check Answer
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={handleNextSample}
                            className="sketch-btn-primary inline-flex items-center gap-1.5 rounded-xl px-5 py-2.5 min-h-[42px] text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
                          >
                            <span>Try Next Sample</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={handleClearSample}
                          className="sketch-btn-secondary inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2.5 min-h-[42px] text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
                        >
                          {checked ? (
                            <>
                              <RotateCcw className="w-3.5 h-3.5" />
                              <span>Retry</span>
                            </>
                          ) : (
                            <>
                              <Eraser className="w-3.5 h-3.5" />
                              <span>Clean Erase</span>
                            </>
                          )}
                        </button>
                      </div>

                      <span className="font-mono text-xs text-slate-500 tabular-nums">
                        Sample {activeSampleIdx + 1} / {SAMPLE_QUESTIONS.length}
                      </span>
                    </div>

                    {checked && (
                      <div
                        role="status"
                        className={`rounded-xl border px-4 py-3.5 text-sm leading-relaxed ${
                          isCorrect
                            ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                            : 'bg-amber-50 border-amber-300 text-amber-950'
                        }`}
                      >
                        <div className="flex items-center gap-2 font-semibold">
                          {isCorrect ? (
                            <>
                              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                              <span>Correct — clean OMR mark on [{sample.correctKey}]</span>
                            </>
                          ) : (
                            <>
                              <AlertCircle className="w-4 h-4 text-amber-700 shrink-0" />
                              <span>
                                Not quite — the correct mark is [{sample.correctKey}]
                              </span>
                            </>
                          )}
                        </div>
                        <p className="mt-1.5 text-xs sm:text-sm text-slate-700">
                          {sample.explanation}
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Full-Width 4-Column Exam Weighting Proof Strip Below Hero Split */}
            <div className="mt-12 pt-8 border-t border-slate-300/70 grid grid-cols-2 lg:grid-cols-4 gap-6 lg:gap-8">
              <div>
                <p className="font-mono text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums">
                  50%
                </p>
                <p className="text-xs font-semibold text-slate-800 mt-1">
                  Verbal Skills (English + VR)
                </p>
                <p className="text-xs text-slate-600 mt-0.5">
                  Mirrors Warwickshire GL weighting
                </p>
              </div>
              <div>
                <p className="font-mono text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums">
                  25%
                </p>
                <p className="text-xs font-semibold text-slate-800 mt-1">
                  Mathematics Reasoning
                </p>
                <p className="text-xs text-slate-600 mt-0.5">
                  KS2 fluency &amp; multi-step problems
                </p>
              </div>
              <div>
                <p className="font-mono text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums">
                  25%
                </p>
                <p className="text-xs font-semibold text-slate-800 mt-1">
                  Non-Verbal &amp; 3D Spatial
                </p>
                <p className="text-xs text-slate-600 mt-0.5">
                  Matrices, paper folds &amp; cube nets
                </p>
              </div>
              <div>
                <p className="font-mono text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums">
                  48
                </p>
                <p className="text-xs font-semibold text-slate-800 mt-1">
                  Mapped GL 11+ Skills
                </p>
                <p className="text-xs text-slate-600 mt-0.5">
                  With tutor tricks &amp; spaced retries
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* ================================================================= */}
        {/* 3. FOUR WARWICKSHIRE SUBJECTS & 48-SKILL ASYMMETRIC BENTO         */}
        {/* ================================================================= */}
        <section id="subjects" className="bg-white px-6 py-16 lg:py-20 scroll-mt-16">
          <div className="mx-auto max-w-[1200px]">
            <div className="max-w-2xl space-y-3">
              <p className="text-xs font-semibold text-[#0284C7]">
                Warwickshire &amp; West Midlands Curriculum
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900">
                All four GL Assessment domains, weighted like the real paper.
              </h2>
              <p className="text-base text-slate-600 leading-relaxed">
                Every practice set balances reading comprehension, verbal puzzles, maths, and
                spatial shapes so children build calm exam stamina across all 48 tested skills.
              </p>
            </div>

            <div className="mt-10 grid grid-cols-1 lg:grid-cols-12 gap-6">
              {GUILDS.map((guild) => {
                const meta = DOMAIN_META[guild.domain];
                const domainSkills = skillsByDomain[guild.domain];
                const previewSkills = domainSkills.slice(0, 5);

                return (
                  <article
                    key={guild.id}
                    className={`${meta.spanClass} rounded-2xl border border-slate-200 bg-[#FAF9F5] p-6 sm:p-7 flex flex-col justify-between gap-6`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-5">
                      <div className="space-y-2.5 flex-1">
                        <p className="text-xs font-medium text-slate-600 flex flex-wrap items-center gap-2 font-mono tabular-nums">
                          <span style={{ color: meta.badgeColor }} className="font-semibold">
                            {guild.targetWeightPct}% exam weight
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{domainSkills.length} mapped skills</span>
                          <span aria-hidden="true">·</span>
                          <span>{meta.paceLabel}</span>
                        </p>

                        <h3 className="font-display text-2xl font-bold text-slate-900">
                          {guild.name}
                        </h3>

                        <p className="text-sm text-slate-600 leading-relaxed">
                          {meta.summaryNote}
                        </p>
                      </div>

                      <div className="w-28 h-24 sm:w-32 sm:h-24 rounded-xl border border-slate-200 overflow-hidden bg-white shrink-0">
                        <SubjectDoodleArtwork domain={guild.domain} />
                      </div>
                    </div>

                    <div className="pt-4 border-t border-slate-200/90">
                      <p className="text-xs font-semibold text-slate-500 mb-2">
                        Example skills covered
                      </p>
                      <p className="text-xs sm:text-[13px] text-slate-700 leading-relaxed">
                        {previewSkills.map((s, idx) => (
                          <React.Fragment key={s.code}>
                            <span>{s.name}</span>
                            {idx < previewSkills.length - 1 && (
                              <span aria-hidden="true" className="mx-2 text-slate-300">
                                ·
                              </span>
                            )}
                          </React.Fragment>
                        ))}
                        {domainSkills.length > previewSkills.length && (
                          <span className="text-slate-500 font-mono tabular-nums">
                            {' '}
                            +{domainSkills.length - previewSkills.length} more
                          </span>
                        )}
                      </p>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* ================================================================= */}
        {/* 4. PARENT VIEW & PRINTABLE A4 MOCK BOOKLET SHOWCASE               */}
        {/* ================================================================= */}
        <section
          id="parent-view"
          className="bg-[#FAF9F5] border-y border-slate-200 px-6 py-16 lg:py-20 scroll-mt-16"
        >
          <div className="mx-auto max-w-[1200px]">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
              {/* Left Column: Sunlit Study Desk Photo + Interactive Parent Studio Preview */}
              <div className="lg:col-span-6 flex flex-col gap-6">
                <div className="rounded-2xl border border-slate-200 overflow-hidden bg-white aspect-[4/3]">
                  {deskImgFailed ? (
                    <div className="w-full h-full flex flex-col items-center justify-center bg-slate-100 p-8 text-center">
                      <Printer className="w-10 h-10 text-slate-500 mb-3" />
                      <p className="font-display text-lg font-bold text-slate-800">
                        Printable A4 Warwickshire Mock Studio
                      </p>
                      <p className="text-xs text-slate-600 mt-1 max-w-xs">
                        Full 4-section exam booklets, STOP pages, and horizontal-strike OMR sheets.
                      </p>
                    </div>
                  ) : (
                    <img
                      src={PARENT_DESK_IMG}
                      alt="Sunlit British oak study desk with printed A4 geometry mock sheets, two sharpened HB pencils, rubber eraser, and analog wristwatch"
                      referrerPolicy="no-referrer"
                      onError={() => setDeskImgFailed(true)}
                      className="w-full h-full object-cover block"
                    />
                  )}
                </div>

                {/* Interactive Parent Studio Mode Preview */}
                <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 flex-1 flex flex-col justify-between gap-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <span className="text-xs font-semibold text-slate-500">
                      Inside PIN-Protected Parent View
                    </span>
                    <div
                      role="tablist"
                      aria-label="Parent View features"
                      className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100 border border-slate-200"
                    >
                      {(
                        [
                          { id: 'BOOKLET', label: 'A4 Booklet' },
                          { id: 'OMR', label: 'OMR Sheet' },
                          { id: 'HEATMAP', label: 'Skill Map' },
                        ] as const
                      ).map((tab) => {
                        const active = parentPreview === tab.id;
                        return (
                          <button
                            key={tab.id}
                            type="button"
                            role="tab"
                            aria-selected={active}
                            onClick={() => setParentPreview(tab.id)}
                            className={`px-3 py-1.5 min-h-[36px] rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                              active
                                ? 'bg-white text-slate-900 shadow-xs border border-slate-200'
                                : 'text-slate-600 hover:text-slate-900'
                            }`}
                          >
                            {tab.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {parentPreview === 'BOOKLET' && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="rounded-xl border border-slate-200 bg-[#FDFBF4] p-4 space-y-2">
                        <p className="font-mono text-[11px] font-semibold text-slate-500">
                          A4 COVER SHEET
                        </p>
                        <p className="font-display text-sm font-bold text-slate-900">
                          Warwickshire 11+ Timed Mock
                        </p>
                        <p className="text-xs text-slate-600 leading-relaxed">
                          4 timed sections · Candidate Name &amp; Date header · Full parent mark
                          scheme &amp; worked answers.
                        </p>
                      </div>
                      <div className="rounded-xl border border-slate-200 bg-white p-4 flex flex-col items-center justify-center text-center space-y-2">
                        <svg viewBox="0 0 64 64" className="w-11 h-11" aria-hidden="true">
                          <polygon
                            points="20,4 44,4 60,20 60,44 44,60 20,60 4,44 4,20"
                            fill="#0F172A"
                          />
                          <text
                            x="32"
                            y="37"
                            textAnchor="middle"
                            fill="#FFFFFF"
                            fontSize="14"
                            fontWeight="700"
                            fontFamily="Plus Jakarta Sans, sans-serif"
                          >
                            STOP
                          </text>
                        </svg>
                        <p className="text-xs font-semibold text-slate-800">
                          Dedicated A4 STOP Pages
                        </p>
                        <p className="text-[11px] text-slate-500">
                          Clean page breaks between every timed section.
                        </p>
                      </div>
                    </div>
                  )}

                  {parentPreview === 'OMR' && (
                    <div className="space-y-3">
                      <div className="rounded-xl border border-slate-200 bg-[#FAF9F5] p-4">
                        <div className="flex items-center justify-between text-xs text-slate-600 pb-2.5 border-b border-slate-200">
                          <span className="font-semibold text-slate-800">
                            Horizontal-Strike OMR Grid (40 Qs · 1 A4 Page)
                          </span>
                          <span className="font-mono text-[11px] tabular-nums">HB Pencil</span>
                        </div>
                        <div className="mt-3 space-y-2 font-mono text-xs tabular-nums text-slate-700">
                          {[
                            { q: '01', mark: 'B' },
                            { q: '02', mark: 'D' },
                            { q: '03', mark: 'A' },
                          ].map((row) => (
                            <div key={row.q} className="flex items-center justify-between gap-2">
                              <span className="text-slate-500 w-6">{row.q}</span>
                              <div className="flex items-center gap-2">
                                {(['A', 'B', 'C', 'D', 'E'] as const).map((ltr) => (
                                  <span
                                    key={ltr}
                                    className="relative inline-flex items-center justify-center w-9 h-6 text-[11px] text-slate-600"
                                  >
                                    <span>[{ltr}]</span>
                                    {row.mark === ltr && (
                                      <span className="absolute left-1 right-1 top-1/2 -translate-y-1/2 h-[3px] rounded-full bg-slate-900" />
                                    )}
                                  </span>
                                ))}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                      <p className="text-xs text-slate-600">
                        Upload a phone photo of the finished paper sheet to spot faint marks,
                        double marks, or skipped rows and send missed skills straight to Fix-It.
                      </p>
                    </div>
                  )}

                  {parentPreview === 'HEATMAP' && (
                    <div className="space-y-3">
                      <div className="flex items-center justify-between text-xs text-slate-500">
                        <span>Sample 4-Domain Mastery Snapshot</span>
                        <span className="font-mono text-slate-700">Rugby Baseline · Active</span>
                      </div>
                      {[
                        { label: 'English Comprehension', pct: 78, status: 'Secure' },
                        { label: 'Verbal Puzzles (21 GL types)', pct: 64, status: 'Building' },
                        { label: 'Maths Problem Solving', pct: 72, status: 'Secure' },
                        { label: 'Shapes & 3D Nets', pct: 52, status: 'Focus Next' },
                      ].map((row) => (
                        <div key={row.label} className="space-y-1">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-medium text-slate-800">{row.label}</span>
                            <span className="font-mono tabular-nums text-slate-600">
                              {row.pct}% · {row.status}
                            </span>
                          </div>
                          <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                            <div
                              className="h-full rounded-full bg-[#0284C7]"
                              style={{ width: `${row.pct}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Right Column: Editorial Parent Outcomes */}
              <div className="lg:col-span-6 flex flex-col justify-center space-y-8">
                <div className="space-y-3">
                  <p className="text-xs font-semibold text-[#0284C7]">
                    Built for Parents &amp; Paper Practice
                  </p>
                  <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900">
                    Print authentic GL mock booklets, mark by photo, and track quiet progress.
                  </h2>
                  <p className="text-base text-slate-600 leading-relaxed">
                    Digital daily sets build speed and fluency on screen, while our Paper Bridge
                    studio prepares your child for real HB pencils, printed booklets, and timed
                    exam rooms.
                  </p>
                </div>

                <ol className="space-y-6">
                  <li className="pb-6 border-b border-slate-200/90">
                    <h3 className="font-display text-lg font-bold text-slate-900">
                      01. Authentic A4 GL Mock Booklets &amp; Weak-Spot Packs
                    </h3>
                    <p className="text-sm text-slate-600 leading-relaxed mt-1.5">
                      Print full 4-section Warwickshire timed booklets with cover instructions,
                      dedicated STOP pages, and 40-question OMR answer sheets—or generate a custom
                      Weak-Spot pack targeting skills your child missed most recently.
                    </p>
                  </li>
                  <li className="pb-6 border-b border-slate-200/90">
                    <h3 className="font-display text-lg font-bold text-slate-900">
                      02. Photo OMR Marking &amp; Automatic Fix-It Sync
                    </h3>
                    <p className="text-sm text-slate-600 leading-relaxed mt-1.5">
                      Snap a photo of a paper answer sheet in Parent View to check horizontal
                      marks, flag faint strikes or row shifts, and automatically queue missed
                      skills into spaced-repetition retries.
                    </p>
                  </li>
                  <li className="pb-6 border-b border-slate-200/90">
                    <h3 className="font-display text-lg font-bold text-slate-900">
                      03. Private 48-Skill Diagnostics Behind a 4-Digit PIN
                    </h3>
                    <p className="text-sm text-slate-600 leading-relaxed mt-1.5">
                      Keep anxiety out of your child’s workspace. Parents see solve-speed vs.
                      accuracy heatmaps, Rugby vs. Stratford calibration, and printable weekly
                      focus recommendations behind a private PIN.
                    </p>
                  </li>
                  <li>
                    <h3 className="font-display text-lg font-bold text-slate-900">
                      04. Healthy Daily Study Caps &amp; Goofy Arcade Rewards
                    </h3>
                    <p className="text-sm text-slate-600 leading-relaxed mt-1.5">
                      Sensible 20–30 minute daily caps prevent burnout while earned practice tokens
                      unlock six quick sketchbook mini-games with light 11+ mental maths and
                      vocabulary boosts.
                    </p>
                  </li>
                </ol>
              </div>
            </div>
          </div>
        </section>

        {/* ================================================================= */}
        {/* 5. WARWICKSHIRE 2027 KEY DATES & EXPANDABLE PARENT FAQ            */}
        {/* ================================================================= */}
        <section id="dates-faq" className="bg-white px-6 py-16 lg:py-20 scroll-mt-16">
          <div className="mx-auto max-w-[1200px] grid grid-cols-1 lg:grid-cols-12 gap-12">
            {/* Left: Warwickshire 2027 Admissions Timeline */}
            <div className="lg:col-span-5 space-y-6">
              <div className="space-y-2.5">
                <p className="text-xs font-semibold text-[#0284C7]">2027 Entry Planning</p>
                <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
                  Warwickshire 2027 key dates
                </h2>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Track every registration window and summer mock milestone directly inside Parent
                  View as you prepare for the September 2027 sitting.
                </p>
              </div>

              <ol className="divide-y divide-slate-200 border-y border-slate-200">
                {DEFAULT_WARWICKSHIRE_MILESTONES.map((milestone) => (
                  <li key={milestone.code} className="py-4 flex items-start gap-4">
                    <span className="font-mono text-xs font-semibold text-[#0284C7] tabular-nums w-24 shrink-0 pt-0.5">
                      {milestone.targetDateLabel}
                    </span>
                    <div className="space-y-1">
                      <p className="text-sm font-semibold text-slate-900 leading-snug">
                        {milestone.title}
                      </p>
                      <p className="text-xs text-slate-600 leading-relaxed">{milestone.notes}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>

            {/* Right: Parent FAQ Accordion (Synced with JSON-LD FAQPage) */}
            <div className="lg:col-span-7 space-y-6">
              <div className="space-y-2.5">
                <p className="text-xs font-semibold text-[#0284C7]">Parent Questions</p>
                <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
                  Common questions about Vanguard 11+
                </h2>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Straight answers on exam alignment, printable packs, and privacy before you sign
                  in.
                </p>
              </div>

              <div className="divide-y divide-slate-200 border-y border-slate-200">
                {PARENT_FAQ_ITEMS.map((item, idx) => {
                  const isOpen = openFaqIdx === idx;
                  const panelId = `landing-faq-panel-${idx}`;
                  return (
                    <div key={item.question}>
                      <button
                        type="button"
                        aria-expanded={isOpen}
                        aria-controls={panelId}
                        onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                        className="w-full py-5 flex items-center justify-between gap-4 text-left cursor-pointer group"
                      >
                        <span className="font-display text-base sm:text-lg font-semibold text-slate-900 group-hover:text-[#0284C7] transition-colors">
                          {item.question}
                        </span>
                        <ChevronDown
                          className={`w-5 h-5 text-slate-500 shrink-0 transition-transform duration-150 ${
                            isOpen ? 'rotate-180 text-[#0284C7]' : ''
                          }`}
                        />
                      </button>
                      {isOpen && (
                        <div
                          id={panelId}
                          className="pb-5 pr-8 text-sm text-slate-600 leading-relaxed"
                        >
                          {item.answer}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* ================================================================= */}
        {/* 6. CLOSING CONVERSION BAND                                        */}
        {/* ================================================================= */}
        <section className="student-sketchbook-bg border-t-2 border-[#1E293B] px-6 py-16">
          <div className="mx-auto max-w-[900px] sketch-card-paper rounded-2xl p-8 sm:p-10 text-center space-y-5">
            <p className="text-xs font-semibold text-[#0284C7]">
              Ready When You Are · iPad &amp; Laptop Ready
            </p>
            <h2 className="font-display text-2xl sm:text-4xl font-bold tracking-tight text-slate-900">
              Start your first 10-minute Warwickshire 11+ session today.
            </h2>
            <p className="text-sm sm:text-base text-slate-600 max-w-xl mx-auto leading-relaxed">
              Sign in with Google to save daily streaks, unlock the full 48-skill tutor guide, and
              open the printable A4 Parent View studio.
            </p>
            <div className="pt-2 flex justify-center">
              <button
                type="button"
                onClick={onSignIn}
                className="sketch-btn-primary inline-flex items-center gap-2.5 rounded-xl px-7 py-3.5 min-h-[48px] text-sm font-semibold cursor-pointer whitespace-nowrap"
              >
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span>Sign in with Google</span>
              </button>
            </div>
          </div>
        </section>
      </main>

      {/* =================================================================== */}
      {/* QUIET EDITORIAL FOOTER                                              */}
      {/* =================================================================== */}
      <footer className="border-t border-slate-200 bg-[#FFFDF7] px-6 py-8">
        <div className="mx-auto max-w-[1200px] flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-1.5">
            <a
              href="#top"
              className="inline-flex items-center gap-2 font-display text-base font-bold text-slate-900"
            >
              <GoofyFishIcon size={20} />
              <span>Vanguard 11+</span>
            </a>
            <p className="text-xs text-slate-600">
              Warwickshire &amp; West Midlands GL Assessment 11+ preparation across English, Verbal
              Reasoning, Maths, and Non-Verbal Reasoning.
            </p>
          </div>

          <nav
            aria-label="Footer navigation"
            className="flex flex-wrap items-center gap-6 text-xs font-medium text-slate-600"
          >
            <a href="#try-omr" className="hover:text-slate-900 transition-colors">
              Try OMR
            </a>
            <a href="#subjects" className="hover:text-slate-900 transition-colors">
              4 Subjects
            </a>
            <a href="#parent-view" className="hover:text-slate-900 transition-colors">
              Parent View
            </a>
            <a href="#dates-faq" className="hover:text-slate-900 transition-colors">
              2027 Dates &amp; FAQ
            </a>
          </nav>
        </div>
      </footer>
    </div>
  );
};
