import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  BookOpen,
  CheckCircle2,
  Gamepad2,
  Search,
  Sparkles,
  XCircle,
  Zap,
} from 'lucide-react';
import { VOCAB_GLOSSARY } from '../data/vocabGlossary.ts';
import { playDoodleSound } from '../lib/doodleSoundFx.ts';
import type { VocabGlossaryEntry, VocabVaultCardDTO } from '../types/vanguard.ts';
import { DoodleBuddy, GoofyFishIcon } from './DoodleBuddy.tsx';

interface WordVaultViewProps {
  cards: VocabVaultCardDTO[];
  loading?: boolean;
  soundMuted?: boolean;
  arcadeEnabled?: boolean;
  onSaveWord: (wordKey: string, sourceTitle?: string) => Promise<void>;
  onSeedStarters: () => Promise<void>;
  onReviewWord: (wordKey: string, isCorrect: boolean) => Promise<void>;
  onDrillCompleted?: (drillId: string) => boolean;
  onOpenArcade?: () => void;
  onStartLinkedPassage?: () => void;
}

interface FlashRound {
  wordKey: string;
  word: string;
  partOfSpeech: string;
  mode: 'SYNONYM' | 'DEFINITION' | 'ANTONYM';
  prompt: string;
  options: string[];
  correctAnswer: string;
  explanation: string;
}

function buildFlashDrillRounds(cards: VocabVaultCardDTO[]): FlashRound[] {
  // Prioritize due words first, then non-mastered, then any saved words (up to 5 rounds)
  const prioritized = [...cards].sort((a, b) => {
    if (a.isDue !== b.isDue) return a.isDue ? -1 : 1;
    if (a.mastered !== b.mastered) return a.mastered ? 1 : -1;
    return a.fsrsStability - b.fsrsStability;
  });

  const chosen = prioritized.slice(0, 5);
  const rounds: FlashRound[] = [];

  for (let idx = 0; idx < chosen.length; idx++) {
    const card = chosen[idx];
    const modeCycle: Array<'SYNONYM' | 'DEFINITION' | 'ANTONYM'> = [
      'SYNONYM',
      'DEFINITION',
      'ANTONYM',
    ];
    const mode = modeCycle[idx % modeCycle.length];

    const otherEntries = VOCAB_GLOSSARY.filter((g) => g.wordKey !== card.wordKey);
    // Deterministic spread so distractors stay clean and varied
    const pickDistractors = (extractor: (g: VocabGlossaryEntry) => string, correct: string) => {
      const seen = new Set<string>([correct.toLowerCase()]);
      const out: string[] = [];
      const offset = (idx * 7 + card.word.length * 3) % otherEntries.length;
      for (let i = 0; i < otherEntries.length && out.length < 3; i++) {
        const cand = extractor(otherEntries[(offset + i) % otherEntries.length]);
        const key = cand.toLowerCase();
        if (!seen.has(key)) {
          seen.add(key);
          out.push(cand);
        }
      }
      return out;
    };

    let prompt = '';
    let correctAnswer = '';
    let distractors: string[] = [];

    if (mode === 'SYNONYM') {
      prompt = `Which word is CLOSEST in meaning to “${card.word}”?`;
      correctAnswer = card.synonyms[0];
      distractors = pickDistractors((g) => g.synonyms[0], correctAnswer);
    } else if (mode === 'ANTONYM') {
      prompt = `Which word is the OPPOSITE of “${card.word}”?`;
      correctAnswer = card.antonym;
      distractors = pickDistractors((g) => g.antonym, correctAnswer);
    } else {
      prompt = `What does “${card.word}” (${card.partOfSpeech}) mean?`;
      correctAnswer = card.definition;
      distractors = pickDistractors((g) => g.definition, correctAnswer);
    }

    const combined = [correctAnswer, ...distractors];
    // Deterministic position shift based on word characters + round index
    const shift = (card.word.charCodeAt(0) + idx) % combined.length;
    const rotated = [...combined.slice(shift), ...combined.slice(0, shift)];

    rounds.push({
      wordKey: card.wordKey,
      word: card.word,
      partOfSpeech: card.partOfSpeech,
      mode,
      prompt,
      options: rotated,
      correctAnswer,
      explanation: `${card.word} (${card.partOfSpeech}): ${card.definition} Closest: ${card.synonyms.join(', ')}. Opposite: ${card.antonym}.`,
    });
  }

  return rounds;
}

export const WordVaultView: React.FC<WordVaultViewProps> = ({
  cards,
  loading = false,
  soundMuted = false,
  arcadeEnabled = true,
  onSaveWord,
  onSeedStarters,
  onReviewWord,
  onDrillCompleted,
  onOpenArcade,
  onStartLinkedPassage,
}) => {
  const [tab, setTab] = useState<'SAVED' | 'EXPLORE'>('SAVED');
  const [filter, setFilter] = useState<'ALL' | 'DUE' | 'MASTERED'>('ALL');
  const [search, setSearch] = useState('');
  const [seeding, setSeeding] = useState(false);
  const [savingKey, setSavingKey] = useState<string | null>(null);

  // 1-Minute Flash Drill State
  const [drillRounds, setDrillRounds] = useState<FlashRound[] | null>(null);
  const [drillId, setDrillId] = useState<string>('');
  const [roundIdx, setRoundIdx] = useState(0);
  const [pickedOption, setPickedOption] = useState<string | null>(null);
  const [drillCorrectCount, setDrillCorrectCount] = useState(0);
  const [drillFinished, setDrillFinished] = useState(false);
  const [drillTokenAwarded, setDrillTokenAwarded] = useState(false);

  const savedKeySet = useMemo(() => new Set(cards.map((c) => c.wordKey)), [cards]);
  const dueCount = useMemo(() => cards.filter((c) => c.isDue).length, [cards]);
  const masteredCount = useMemo(() => cards.filter((c) => c.mastered).length, [cards]);

  const filteredSaved = useMemo(() => {
    const q = search.trim().toLowerCase();
    return cards.filter((c) => {
      if (filter === 'DUE' && !c.isDue) return false;
      if (filter === 'MASTERED' && !c.mastered) return false;
      if (!q) return true;
      return (
        c.word.toLowerCase().includes(q) ||
        c.definition.toLowerCase().includes(q) ||
        c.synonyms.some((s) => s.toLowerCase().includes(q))
      );
    });
  }, [cards, filter, search]);

  const filteredGlossary = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return VOCAB_GLOSSARY;
    return VOCAB_GLOSSARY.filter(
      (g) =>
        g.word.toLowerCase().includes(q) ||
        g.definition.toLowerCase().includes(q) ||
        g.synonyms.some((s) => s.toLowerCase().includes(q)),
    );
  }, [search]);

  const handleSeed = async () => {
    setSeeding(true);
    try {
      await onSeedStarters();
      playDoodleSound('skillUnlock', soundMuted);
    } finally {
      setSeeding(false);
    }
  };

  const handleSaveFromExplore = async (wordKey: string) => {
    if (savingKey) return;
    setSavingKey(wordKey);
    try {
      await onSaveWord(wordKey, 'Warwickshire 11+ Glossary');
      playDoodleSound('skillUnlock', soundMuted);
    } finally {
      setSavingKey(null);
    }
  };

  const startFlashDrill = () => {
    if (cards.length === 0) return;
    const rounds = buildFlashDrillRounds(cards);
    if (rounds.length === 0) return;
    playDoodleSound('swoosh', soundMuted);
    setDrillRounds(rounds);
    setDrillId(`vocab-drill-${Date.now()}`);
    setRoundIdx(0);
    setPickedOption(null);
    setDrillCorrectCount(0);
    setDrillFinished(false);
    setDrillTokenAwarded(false);
  };

  const handlePickFlashOption = async (option: string) => {
    if (!drillRounds || pickedOption) return;
    const round = drillRounds[roundIdx];
    const isCorrect = option === round.correctAnswer;
    setPickedOption(option);
    if (isCorrect) {
      setDrillCorrectCount((c) => c + 1);
      playDoodleSound('correctChime', soundMuted);
    } else {
      playDoodleSound('gentleNudge', soundMuted);
    }
    await onReviewWord(round.wordKey, isCorrect);
  };

  const handleNextFlashRound = () => {
    if (!drillRounds) return;
    if (roundIdx < drillRounds.length - 1) {
      setRoundIdx((i) => i + 1);
      setPickedOption(null);
      return;
    }
    setDrillFinished(true);
    if (onDrillCompleted) {
      const awarded = onDrillCompleted(drillId);
      if (awarded) setDrillTokenAwarded(true);
    }
    playDoodleSound('tokenChime', soundMuted);
  };

  // ACTIVE 1-MINUTE FLASH DRILL VIEW
  if (drillRounds) {
    const activeRound = drillRounds[roundIdx];
    const isPickedCorrect = pickedOption === activeRound.correctAnswer;

    return (
      <div className="mx-auto max-w-[820px] px-4 sm:px-6 py-7 sm:py-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs font-bold text-[#0284C7] inline-flex items-center gap-1.5">
            <Zap className="w-4 h-4" />
            <span>1-Minute Word Flash Drill</span>
          </div>
          <button
            type="button"
            onClick={() => setDrillRounds(null)}
            className="sketch-btn-secondary rounded-xl px-3.5 py-2 text-xs font-semibold cursor-pointer"
          >
            Back to Word Vault
          </button>
        </div>

        {drillFinished ? (
          <section className="sketch-card rounded-2xl bg-[#FEF9C3] p-7 sm:p-9 text-center space-y-5">
            <div className="flex justify-center">
              <DoodleBuddy mood="cheer" size={76} />
            </div>
            <div className="space-y-1.5">
              <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900">
                Flash Drill Complete!
              </h1>
              <p className="font-mono text-sm font-bold text-slate-800 tabular-nums">
                {drillCorrectCount} of {drillRounds.length} right · Spaced reviews updated
              </p>
              {arcadeEnabled && (
                <p className="inline-flex items-center justify-center gap-1.5 text-xs font-bold text-amber-900 pt-1">
                  <GoofyFishIcon size={20} />
                  <span>
                    {drillTokenAwarded
                      ? '+1 Game Token earned for the Goofy Arcade!'
                      : 'Great vocabulary memory boost!'}
                  </span>
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              {arcadeEnabled && onOpenArcade && (
                <button
                  type="button"
                  onClick={() => {
                    setDrillRounds(null);
                    onOpenArcade();
                  }}
                  className="sketch-btn-primary inline-flex items-center gap-1.5 rounded-xl px-5 py-2.5 text-xs font-semibold cursor-pointer"
                >
                  <Gamepad2 className="w-4 h-4" />
                  <span>Play Goofy Arcade</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setDrillRounds(null)}
                className="sketch-btn-secondary rounded-xl px-5 py-2.5 text-xs font-semibold cursor-pointer"
              >
                Return to Word Vault
              </button>
            </div>
          </section>
        ) : (
          <section className="sketch-card-paper rounded-2xl p-6 sm:p-8 space-y-6">
            <div className="flex items-center justify-between text-xs text-slate-600">
              <span className="font-mono font-semibold tabular-nums">
                Word {roundIdx + 1} of {drillRounds.length}
              </span>
              <span className="font-semibold text-[#0284C7]">
                {activeRound.mode === 'SYNONYM'
                  ? 'Closest Meaning'
                  : activeRound.mode === 'ANTONYM'
                    ? 'Opposite Meaning'
                    : 'Plain-English Meaning'}
              </span>
            </div>

            <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900 leading-snug">
              {activeRound.prompt}
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {activeRound.options.map((opt, idx) => {
                const chosen = pickedOption === opt;
                const isRight = Boolean(pickedOption) && opt === activeRound.correctAnswer;
                const isWrongChosen = Boolean(pickedOption) && chosen && !isRight;
                const letter = ['A', 'B', 'C', 'D'][idx];

                return (
                  <button
                    key={opt}
                    type="button"
                    disabled={Boolean(pickedOption)}
                    onClick={() => handlePickFlashOption(opt)}
                    className={`rounded-xl border-2 px-4 py-3.5 text-left transition-colors flex items-start gap-3 ${
                      pickedOption ? '' : 'cursor-pointer'
                    } ${
                      isRight
                        ? 'border-emerald-600 bg-emerald-50 text-emerald-950 font-semibold'
                        : isWrongChosen
                          ? 'border-amber-500 bg-amber-50 text-amber-950'
                          : 'border-[#E5E1D6] bg-white hover:border-slate-500 text-slate-900'
                    }`}
                  >
                    <span className="font-mono text-xs font-bold w-6 h-6 rounded-md bg-slate-100 border border-slate-300 inline-flex items-center justify-center shrink-0 mt-0.5">
                      {letter}
                    </span>
                    <span className="text-sm leading-snug">{opt}</span>
                  </button>
                );
              })}
            </div>

            {pickedOption && (
              <div
                className={`rounded-xl border-2 border-[#1E293B] p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4 ${
                  isPickedCorrect ? 'bg-[#ECFDF5]' : 'bg-[#FEFCE8]'
                }`}
              >
                <div className="space-y-1 max-w-xl">
                  <div className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-900">
                    {isPickedCorrect ? (
                      <>
                        <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                        <span>Spot on!</span>
                      </>
                    ) : (
                      <>
                        <XCircle className="w-4 h-4 text-amber-700" />
                        <span>We’ll bring “{activeRound.word}” back again soon!</span>
                      </>
                    )}
                  </div>
                  <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                    {activeRound.explanation}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleNextFlashRound}
                  className="sketch-btn-primary inline-flex items-center gap-1.5 rounded-xl px-5 py-2.5 text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
                >
                  <span>
                    {roundIdx < drillRounds.length - 1 ? 'Next Word' : 'Finish Flash Drill'}
                  </span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </section>
        )}
      </div>
    );
  }

  // MAIN WORD VAULT WORKSPACE
  return (
    <div className="mx-auto max-w-[1120px] px-4 sm:px-6 py-7 sm:py-8 space-y-7">
      {/* Sketchbook Word Vault Hero */}
      <section className="sketch-card rounded-2xl bg-[#E0F2FE] p-6 sm:p-8 flex flex-wrap items-center justify-between gap-6">
        <div className="flex items-center gap-4">
          <DoodleBuddy mood={dueCount > 0 ? 'search' : 'cheer'} size={70} />
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0284C7]">
              <Sparkles className="w-4 h-4" />
              <span>Warwickshire 11+ Vocabulary Builder</span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900">
              Your 11+ Word Vault
            </h1>
            <p className="text-xs sm:text-sm text-slate-700 max-w-xl leading-relaxed">
              Tap dotted words in any untimed reading passage to save them here, then run a 1-minute flash drill to lock synonyms and opposites into memory.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {cards.length > 0 ? (
            <button
              type="button"
              onClick={startFlashDrill}
              className="sketch-btn-primary inline-flex items-center gap-2 rounded-xl px-5 py-3 text-xs sm:text-sm font-semibold cursor-pointer whitespace-nowrap"
            >
              <Zap className="w-4 h-4" />
              <span>Start 1-Minute Flash Drill (+1 Token)</span>
            </button>
          ) : (
            <button
              type="button"
              disabled={seeding}
              onClick={handleSeed}
              className="sketch-btn-primary inline-flex items-center gap-2 rounded-xl px-5 py-3 text-xs sm:text-sm font-semibold cursor-pointer disabled:opacity-50 whitespace-nowrap"
            >
              <Sparkles className="w-4 h-4" />
              <span>{seeding ? 'Adding Starter Words...' : 'Add 8 Starter 11+ Words'}</span>
            </button>
          )}
        </div>
      </section>

      {/* Quiet Unboxed Progress Strip */}
      <div className="grid grid-cols-3 gap-4 sketch-card rounded-2xl bg-white p-5">
        <div>
          <div className="text-xs font-medium text-slate-500">Saved Words</div>
          <div className="font-mono text-2xl font-bold text-slate-900 tabular-nums mt-0.5">
            {cards.length}
          </div>
        </div>
        <div className="border-l border-slate-200 pl-4">
          <div className="text-xs font-medium text-slate-500">Due for Flash Drill</div>
          <div className="font-mono text-2xl font-bold text-amber-700 tabular-nums mt-0.5">
            {dueCount}
          </div>
        </div>
        <div className="border-l border-slate-200 pl-4">
          <div className="text-xs font-medium text-slate-500">Mastered</div>
          <div className="font-mono text-2xl font-bold text-emerald-700 tabular-nums mt-0.5">
            {masteredCount}
          </div>
        </div>
      </div>

      {/* Tabs + Search Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 rounded-xl bg-white border-2 border-[#1E293B]">
            <button
              type="button"
              onClick={() => setTab('SAVED')}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg cursor-pointer transition-colors whitespace-nowrap ${
                tab === 'SAVED'
                  ? 'bg-[#FEF9C3] text-slate-900 border border-[#1E293B]'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              My Saved Words ({cards.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('EXPLORE')}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg cursor-pointer transition-colors whitespace-nowrap ${
                tab === 'EXPLORE'
                  ? 'bg-[#FEF9C3] text-slate-900 border border-[#1E293B]'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Browse All {VOCAB_GLOSSARY.length} 11+ Words
            </button>
          </div>

          {tab === 'SAVED' && cards.length > 0 && (
            <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100">
              {(
                [
                  ['ALL', 'All'],
                  ['DUE', `Due (${dueCount})`],
                  ['MASTERED', `Mastered (${masteredCount})`],
                ] as const
              ).map(([k, label]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setFilter(k)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg cursor-pointer transition-colors whitespace-nowrap ${
                    filter === k
                      ? 'bg-white text-slate-900 font-semibold shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          )}
        </div>

        <label className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search words or meanings..."
            className="w-full rounded-xl border-2 border-[#1E293B] bg-white pl-9 pr-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#0284C7]"
          />
        </label>
      </div>

      {/* SAVED WORDS TAB */}
      {tab === 'SAVED' ? (
        loading && cards.length === 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-44 rounded-2xl bg-white border-2 border-slate-200 animate-pulse"
              />
            ))}
          </div>
        ) : cards.length === 0 ? (
          <section className="sketch-card rounded-2xl bg-white p-8 sm:p-10 text-center space-y-4">
            <div className="flex justify-center">
              <DoodleBuddy mood="wave" size={72} />
            </div>
            <h2 className="font-display text-xl font-bold text-slate-900">
              Your Word Vault is ready for its first words
            </h2>
            <p className="text-sm text-slate-600 max-w-md mx-auto leading-relaxed">
              Start with 8 high-frequency Warwickshire 11+ words, or open a 6-question Reading Passage and tap any dotted word to save it automatically.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <button
                type="button"
                disabled={seeding}
                onClick={handleSeed}
                className="sketch-btn-primary inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                <Sparkles className="w-4 h-4" />
                <span>{seeding ? 'Adding...' : 'Add 8 Starter 11+ Words'}</span>
              </button>
              {onStartLinkedPassage && (
                <button
                  type="button"
                  onClick={onStartLinkedPassage}
                  className="sketch-btn-secondary inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold cursor-pointer"
                >
                  <BookOpen className="w-4 h-4 text-[#0284C7]" />
                  <span>Open a Reading Passage</span>
                </button>
              )}
            </div>
          </section>
        ) : filteredSaved.length === 0 ? (
          <div className="sketch-card rounded-2xl bg-white p-8 text-center text-sm text-slate-600">
            No saved words match that filter yet.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredSaved.map((card) => (
              <article
                key={card.wordKey}
                className="sketch-card rounded-2xl bg-white p-5 flex flex-col justify-between space-y-3"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-display text-lg font-bold text-slate-900 capitalize">
                        {card.word}
                      </h3>
                      <span className="text-[11px] font-mono text-slate-500 italic">
                        {card.partOfSpeech}
                      </span>
                    </div>
                    <span
                      className={`text-[11px] font-bold ${
                        card.mastered
                          ? 'text-emerald-700'
                          : card.isDue
                            ? 'text-amber-700'
                            : 'text-[#0284C7]'
                      }`}
                    >
                      {card.mastered ? 'Mastered' : card.isDue ? 'Due now' : 'Scheduled'}
                    </span>
                  </div>

                  <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                    {card.definition}
                  </p>

                  <div className="rounded-lg bg-[#FDFBF4] border border-[#E5E1D6] px-3 py-2 text-xs text-slate-700 space-y-1">
                    <div>
                      <strong className="text-slate-900">Closest:</strong>{' '}
                      {card.synonyms.join(', ')}
                    </div>
                    <div>
                      <strong className="text-slate-900">Opposite:</strong> {card.antonym}
                    </div>
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
                  <span className="truncate">
                    {card.sourcePassageTitle ?? 'Warwickshire 11+ Word'}
                  </span>
                  <span className="font-mono tabular-nums shrink-0 ml-2">
                    {card.fsrsReps} review{card.fsrsReps === 1 ? '' : 's'}
                  </span>
                </div>
              </article>
            ))}
          </div>
        )
      ) : (
        /* EXPLORE ALL 36 WARWICKSHIRE 11+ GLOSSARY WORDS */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredGlossary.map((entry) => {
            const alreadySaved = savedKeySet.has(entry.wordKey);
            return (
              <article
                key={entry.wordKey}
                className="sketch-card rounded-2xl bg-white p-5 flex flex-col justify-between space-y-3"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-display text-lg font-bold text-slate-900 capitalize">
                        {entry.word}
                      </h3>
                      <span className="text-[11px] font-mono text-slate-500 italic">
                        {entry.partOfSpeech}
                      </span>
                    </div>
                    <button
                      type="button"
                      disabled={alreadySaved || savingKey === entry.wordKey}
                      onClick={() => handleSaveFromExplore(entry.wordKey)}
                      className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 min-h-[34px] text-xs font-semibold cursor-pointer whitespace-nowrap ${
                        alreadySaved
                          ? 'bg-emerald-50 text-emerald-900 border border-emerald-400 cursor-default'
                          : 'sketch-btn-secondary'
                      }`}
                    >
                      {alreadySaved ? (
                        <>
                          <BookmarkCheck className="w-3.5 h-3.5 text-emerald-700" />
                          <span>Saved</span>
                        </>
                      ) : (
                        <>
                          <Bookmark className="w-3.5 h-3.5 text-[#0284C7]" />
                          <span>{savingKey === entry.wordKey ? '...' : 'Save'}</span>
                        </>
                      )}
                    </button>
                  </div>

                  <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                    {entry.definition}
                  </p>

                  <div className="rounded-lg bg-[#FDFBF4] border border-[#E5E1D6] px-3 py-2 text-xs text-slate-700 space-y-1">
                    <div>
                      <strong className="text-slate-900">Closest:</strong>{' '}
                      {entry.synonyms.join(', ')}
                    </div>
                    <div>
                      <strong className="text-slate-900">Opposite:</strong> {entry.antonym}
                    </div>
                  </div>
                </div>

                <p className="text-[11px] text-slate-500 italic pt-1 border-t border-slate-100">
                  “{entry.example}”
                </p>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
