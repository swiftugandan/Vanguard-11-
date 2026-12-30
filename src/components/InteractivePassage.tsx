import React, { useEffect, useState } from 'react';
import { Bookmark, BookmarkCheck, BookOpen, ChevronDown, ChevronUp, X } from 'lucide-react';
import { tokenizeTextWithGlossary } from '../data/vocabGlossary.ts';
import { playDoodleSound } from '../lib/doodleSoundFx.ts';
import type { VocabGlossaryEntry } from '../types/vanguard.ts';

interface InteractivePassageProps {
  title?: string;
  author?: string;
  paragraphs: string[];
  /** Enabled in untimed practice & Tutor Lessons; strictly false in timed exam mode! */
  interactiveVocabEnabled: boolean;
  savedWordKeys?: Set<string>;
  soundMuted?: boolean;
  linkedLabel?: string;
  onSaveWord?: (wordKey: string, passageTitle?: string) => Promise<void> | void;
}

export const InteractivePassage: React.FC<InteractivePassageProps> = ({
  title,
  author,
  paragraphs,
  interactiveVocabEnabled,
  savedWordKeys,
  soundMuted = false,
  linkedLabel,
  onSaveWord,
}) => {
  const [selectedWord, setSelectedWord] = useState<VocabGlossaryEntry | null>(null);
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [collapsedOnMobile, setCollapsedOnMobile] = useState(false);

  useEffect(() => {
    setSelectedWord(null);
  }, [title, paragraphs]);

  useEffect(() => {
    if (!selectedWord) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedWord(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedWord]);

  const handleTapWord = (entry: VocabGlossaryEntry) => {
    playDoodleSound('pencilTap', soundMuted);
    setSelectedWord((prev) => (prev?.wordKey === entry.wordKey ? null : entry));
  };

  const handleSave = async (entry: VocabGlossaryEntry) => {
    if (!onSaveWord || savingKey) return;
    setSavingKey(entry.wordKey);
    try {
      await onSaveWord(entry.wordKey, title);
      playDoodleSound('skillUnlock', soundMuted);
    } finally {
      setSavingKey(null);
    }
  };

  const isSelectedSaved = selectedWord ? Boolean(savedWordKeys?.has(selectedWord.wordKey)) : false;

  return (
    <article className="rounded-2xl border border-[#E5E1D6] bg-white p-5 sm:p-7 space-y-4">
      {/* Header Row */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#EFECE3] pb-3">
        <div className="space-y-0.5 min-w-0">
          {linkedLabel && (
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#0284C7]">
              <BookOpen className="w-3.5 h-3.5 shrink-0" />
              <span>{linkedLabel}</span>
            </div>
          )}
          <h2 className="font-display text-lg font-semibold text-slate-900">{title}</h2>
          {author && <p className="text-xs text-slate-500">{author}</p>}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {interactiveVocabEnabled && (
            <span className="text-[11px] font-medium text-slate-500 hidden sm:inline">
              Tap dotted words for 11+ meanings
            </span>
          )}
          <button
            type="button"
            onClick={() => setCollapsedOnMobile((c) => !c)}
            className="sm:hidden inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-[#FAF9F5] px-2.5 py-1.5 text-xs font-medium text-slate-700 cursor-pointer"
          >
            <span>{collapsedOnMobile ? 'Show Passage' : 'Hide Passage'}</span>
            {collapsedOnMobile ? (
              <ChevronDown className="w-3.5 h-3.5" />
            ) : (
              <ChevronUp className="w-3.5 h-3.5" />
            )}
          </button>
        </div>
      </div>

      {/* Inline Clickable Tier-2 Word Card (only when a word is tapped in untimed practice) */}
      {interactiveVocabEnabled && selectedWord && (
        <div
          role="region"
          aria-label={`Vocabulary definition for ${selectedWord.word}`}
          className="rounded-xl border-2 border-[#1E293B] bg-[#FEFCE8] p-4 sm:p-5 space-y-3 shadow-[3px_3px_0_#1E293B]"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-0.5">
              <div className="flex flex-wrap items-baseline gap-2">
                <span className="font-display text-lg font-bold text-slate-900 capitalize">
                  {selectedWord.word}
                </span>
                <span className="text-xs font-mono text-slate-600 italic">
                  ({selectedWord.partOfSpeech})
                </span>
              </div>
              <p className="text-sm text-slate-800 leading-relaxed">{selectedWord.definition}</p>
            </div>

            <button
              type="button"
              onClick={() => setSelectedWord(null)}
              aria-label="Close word definition"
              className="p-1.5 rounded-lg text-slate-500 hover:bg-white hover:text-slate-900 cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-slate-700 bg-white rounded-lg border border-amber-200 px-3.5 py-2.5">
            <span>
              <strong className="text-slate-900">Closest meaning:</strong>{' '}
              {selectedWord.synonyms.join(', ')}
            </span>
            <span aria-hidden="true" className="text-slate-300">
              ·
            </span>
            <span>
              <strong className="text-slate-900">Opposite:</strong> {selectedWord.antonym}
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-0.5">
            <p className="text-xs text-slate-600 italic">“{selectedWord.example}”</p>
            {onSaveWord && (
              <button
                type="button"
                disabled={isSelectedSaved || savingKey === selectedWord.wordKey}
                onClick={() => handleSave(selectedWord)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 min-h-[38px] text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors ${
                  isSelectedSaved
                    ? 'bg-emerald-50 text-emerald-900 border-2 border-emerald-600 cursor-default'
                    : 'sketch-btn-primary'
                }`}
              >
                {isSelectedSaved ? (
                  <>
                    <BookmarkCheck className="w-3.5 h-3.5 text-emerald-700" />
                    <span>Saved in Word Vault</span>
                  </>
                ) : (
                  <>
                    <Bookmark className="w-3.5 h-3.5" />
                    <span>
                      {savingKey === selectedWord.wordKey ? 'Saving...' : 'Save to Word Vault'}
                    </span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Passage Paragraphs */}
      {!collapsedOnMobile && (
        <div className="space-y-3.5 text-[15px] leading-[1.78] text-slate-800">
          {paragraphs.map((para, pIdx) => {
            if (!interactiveVocabEnabled) {
              return <p key={pIdx}>{para}</p>;
            }
            const tokens = tokenizeTextWithGlossary(para);
            return (
              <p key={pIdx}>
                {tokens.map((tok, tIdx) => {
                  if (!tok.entry) {
                    return <React.Fragment key={tIdx}>{tok.text}</React.Fragment>;
                  }
                  const entry = tok.entry;
                  const isActive = selectedWord?.wordKey === entry.wordKey;
                  const isSaved = Boolean(savedWordKeys?.has(entry.wordKey));
                  return (
                    <button
                      key={tIdx}
                      type="button"
                      onClick={() => handleTapWord(entry)}
                      title={`Tap for 11+ meaning of "${entry.word}"`}
                      className={`inline font-inherit leading-inherit align-baseline rounded-sm px-0.5 -mx-0.5 transition-colors cursor-pointer border-b-2 border-dotted ${
                        isActive
                          ? 'bg-[#FEF9C3] border-[#1E293B] text-slate-900 font-semibold'
                          : isSaved
                            ? 'border-emerald-600/80 text-slate-900 hover:bg-emerald-50'
                            : 'border-[#0284C7]/75 text-slate-900 hover:bg-sky-50'
                      }`}
                    >
                      {tok.text}
                    </button>
                  );
                })}
              </p>
            );
          })}
        </div>
      )}
    </article>
  );
};
