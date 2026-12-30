import React from 'react';
import { NvrSvgRenderer } from './NvrSvgRenderer.tsx';
import type { PrintableMockPaper, PrintableMockSection } from '../lib/mockPaperBuilder.ts';

interface PrintableMockSheetProps {
  paper: PrintableMockPaper;
  candidateName: string;
  examDateLabel: string;
  includeBooklet: boolean;
  includeStopPages?: boolean;
  includeAnswerSheet: boolean;
  includeMarkScheme: boolean;
}

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

const StopOctagonIcon: React.FC<{ size?: number; inverted?: boolean }> = ({
  size = 32,
  inverted = false,
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 64 64"
    className="shrink-0"
    aria-hidden="true"
  >
    <polygon
      points="19,3 45,3 61,19 61,45 45,61 19,61 3,45 3,19"
      fill={inverted ? '#FFFFFF' : '#0F172A'}
      stroke={inverted ? '#FFFFFF' : '#0F172A'}
      strokeWidth="2.5"
    />
    <polygon
      points="21,7 43,7 57,21 57,43 43,57 21,57 7,43 7,21"
      fill="none"
      stroke={inverted ? '#0F172A' : '#FFFFFF'}
      strokeWidth="2"
    />
    <text
      x="32"
      y="37"
      textAnchor="middle"
      fontSize="14.5"
      fontWeight="800"
      fontFamily="IBM Plex Mono, ui-monospace, monospace"
      letterSpacing="0.8"
      fill={inverted ? '#0F172A' : '#FFFFFF'}
    >
      STOP
    </text>
  </svg>
);

const PreviewPageBreakDivider: React.FC<{ label: string }> = ({ label }) => (
  <div
    className="no-print print-preview-divider flex items-center gap-3 py-1 select-none"
    aria-hidden="true"
  >
    <div className="flex-1 border-t border-dashed border-slate-300" />
    <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400">
      A4 Page Break · {label}
    </span>
    <div className="flex-1 border-t border-dashed border-slate-300" />
  </div>
);

const FiducialSquare: React.FC<{ pattern: number[]; compact?: boolean }> = ({
  pattern,
  compact = false,
}) => (
  <svg
    width={compact ? 28 : 32}
    height={compact ? 28 : 32}
    viewBox="0 0 6 6"
    className="shrink-0"
    aria-hidden="true"
  >
    <rect x="0" y="0" width="6" height="6" fill="#0F172A" />
    {pattern.map((bit, idx) => {
      const r = Math.floor(idx / 4) + 1;
      const c = (idx % 4) + 1;
      return (
        <rect
          key={idx}
          x={c}
          y={r}
          width="1"
          height="1"
          fill={bit ? '#FFFFFF' : '#0F172A'}
        />
      );
    })}
  </svg>
);

const OmrMarkingGuide: React.FC<{ compact?: boolean }> = ({ compact = false }) => (
  <div
    className={`rounded-lg border border-slate-400 bg-white flex flex-wrap items-center justify-between gap-2 text-slate-800 ${
      compact
        ? 'px-3 py-1.5 text-[10px] print:px-2.5 print:py-1 print:text-[9.5px]'
        : 'px-3.5 py-2 text-[11px] print:px-3 print:py-1.5 print:text-[10px]'
    }`}
  >
    <div className="font-semibold text-slate-900">HB Pencil Guide:</div>
    <div className="flex flex-wrap items-center gap-3">
      <div className="inline-flex items-center gap-1.5">
        <span className="font-semibold text-emerald-800">Right:</span>
        <span className="relative inline-flex items-center justify-center w-8 h-4 border border-slate-900 bg-white font-mono text-[8.5px] text-slate-400">
          B
          <span className="absolute left-1 right-1 top-1/2 -translate-y-1/2 h-[2px] bg-slate-900" />
        </span>
        <span className="text-slate-600">Flat line</span>
      </div>
      <div className="inline-flex items-center gap-1.5">
        <span className="font-semibold text-red-700">Wrong:</span>
        <span className="inline-flex items-center justify-center w-6 h-4 border border-slate-400 bg-slate-50 font-mono text-[9px] text-red-700">
          ✓
        </span>
        <span className="inline-flex items-center justify-center w-6 h-4 border border-slate-400 bg-slate-50 font-mono text-[9px] text-red-700">
          ✗
        </span>
        <span className="inline-flex items-center justify-center w-6 h-4 border border-slate-400 bg-slate-50 font-mono text-[9px] text-red-700">
          ●
        </span>
        <span className="text-slate-600">Rub out cleanly to change</span>
      </div>
    </div>
  </div>
);

const DedicatedStopPage: React.FC<{
  paperCode: string;
  section: PrintableMockSection;
  nextSection?: PrintableMockSection;
}> = ({ paperCode, section, nextSection }) => {
  const isLast = !nextSection;
  return (
    <>
      <PreviewPageBreakDivider
        label={isLast ? 'End of Test STOP Page' : `Section ${section.sectionNumber} STOP Page`}
      />
      <section className="print-page-break print-a4-single-page print-sheet-card border-2 border-slate-900 bg-white p-7 sm:p-9 print:p-8 min-h-[420px] flex flex-col justify-between gap-6">
        {/* Top Running Header */}
        <div className="border-b border-slate-300 pb-2.5 flex items-center justify-between text-[11px] font-mono text-slate-600 tabular-nums">
          <span>
            {paperCode} · Section {section.sectionNumber}: {section.title}
          </span>
          <span className="font-bold text-slate-900">STOP PAGE</span>
        </div>

        {/* Centered Authentic GL STOP Emblem & Invigilator Instructions */}
        <div className="my-auto flex flex-col items-center text-center max-w-lg mx-auto space-y-5 py-6">
          <StopOctagonIcon size={88} />

          <div className="space-y-2">
            <h3 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              {isLast
                ? 'END OF TEST — STOP'
                : `END OF SECTION ${section.sectionNumber} — STOP`}
            </h3>
            <p className="text-sm font-bold text-slate-900 uppercase tracking-wide">
              {isLast
                ? 'Put your pencil down when time is called.'
                : 'Do not turn over this page until you are told to do so.'}
            </p>
          </div>

          <div className="w-full border border-slate-300 bg-slate-50 px-5 py-3.5 text-xs text-slate-700 leading-relaxed space-y-1.5">
            <p>
              If you have time left, go back and check your answers in{' '}
              <strong className="text-slate-900">Section {section.sectionNumber}</strong> only.
            </p>
            <p>
              Check that every answer is marked cleanly in pencil on the matching question number on
              your separate Answer Sheet.
            </p>
          </div>

          {nextSection ? (
            <div className="w-full border-2 border-slate-900 px-5 py-3 text-xs text-slate-800 flex flex-wrap items-center justify-between gap-2 bg-white">
              <span className="font-semibold text-slate-900">
                Next: Section {nextSection.sectionNumber} — {nextSection.title}
              </span>
              <span className="font-mono font-bold text-slate-900 tabular-nums">
                Q{nextSection.startQuestionNumber}–Q{nextSection.endQuestionNumber} ·{' '}
                {nextSection.durationMinutes} minutes
              </span>
            </div>
          ) : (
            <div className="w-full border-2 border-slate-900 px-5 py-3 text-xs font-semibold text-slate-900 bg-white">
              Wait quietly while your Answer Sheet is collected for marking.
            </div>
          )}
        </div>

        {/* Bottom Running Footer */}
        <div className="border-t border-slate-300 pt-2.5 flex items-center justify-between text-[11px] font-mono text-slate-500">
          <span>Warwickshire 11+ Timed Practice</span>
          <span>
            {isLast ? 'End of Question Booklet' : `Wait for Section ${nextSection?.sectionNumber}`}
          </span>
        </div>
      </section>
    </>
  );
};

const QuestionRow: React.FC<{
  qNum: number;
  question: PrintableMockSection['questions'][number]['question'];
  usesSharedPassage: boolean;
  isMaths: boolean;
  isLastItem: boolean;
}> = ({ qNum, question, usesSharedPassage, isMaths, isLastItem }) => {
  const isDual = question.omrFormat === 'DUAL_ABC_XYZ';
  const leftOptions = isDual
    ? question.optionsPayload.filter(
        (o) => o.group === 'LEFT' || ['A', 'B', 'C'].includes(o.code),
      )
    : [];
  const rightOptions = isDual
    ? question.optionsPayload.filter(
        (o) => o.group === 'RIGHT' || ['X', 'Y', 'Z'].includes(o.code),
      )
    : [];

  return (
    <div className={isLastItem ? 'pb-2' : 'border-b border-slate-200 pb-4'}>
      <div className="flex items-start gap-3.5">
        {/* Question Number Column */}
        <div className="w-8 shrink-0 pt-0.5">
          <span className="inline-flex items-center justify-center w-7 h-7 border border-slate-900 font-mono text-xs font-bold text-slate-900 tabular-nums bg-white">
            {qNum}
          </span>
        </div>

        {/* Question Content */}
        <div className="flex-1 min-w-0 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
            <span>
              {question.stemPayload.instruction
                ? question.stemPayload.instruction
                : question.archetypeName}
            </span>
            <span className="font-mono text-[10px] text-slate-500 shrink-0">
              {isDual ? 'Mark 1 in A–C and 1 in X–Z' : 'Mark A–E on Answer Sheet'}
            </span>
          </div>

          {/* Standalone Passage (only if not covered by Section's sharedPassage) */}
          {!usesSharedPassage &&
            question.stemPayload.passageParagraphs &&
            question.stemPayload.passageParagraphs.length > 0 && (
              <div className="border border-slate-300 bg-slate-50 p-3 text-xs leading-relaxed text-slate-800 space-y-1.5">
                {question.stemPayload.passageTitle && (
                  <div className="font-semibold text-slate-900">
                    {question.stemPayload.passageTitle}
                  </div>
                )}
                {question.stemPayload.passageParagraphs.map((p, idx) => (
                  <p key={idx}>{p}</p>
                ))}
              </div>
            )}

          <p className="text-[14px] font-semibold text-slate-900 leading-snug">
            {question.stemPayload.prompt}
          </p>

          {question.stemPayload.highlightedExcerpt && (
            <div className="font-mono text-xs bg-slate-50 border border-slate-300 px-3 py-2 text-slate-900 whitespace-pre-line">
              {question.stemPayload.highlightedExcerpt}
            </div>
          )}

          {question.stemPayload.nvrPanels && question.stemPayload.nvrPanels.length > 0 && (
            <div className="flex flex-wrap items-center gap-3 py-1">
              {question.stemPayload.nvrPanels.map((panel, pIdx) => (
                <NvrSvgRenderer key={pIdx} panel={panel} size={86} />
              ))}
            </div>
          )}

          {/* Options */}
          {isDual ? (
            <div className="grid grid-cols-2 gap-4 pt-1 max-w-lg">
              <div className="border border-slate-300 p-2.5 space-y-1">
                <div className="text-[10px] font-semibold text-slate-600 border-b border-slate-200 pb-1">
                  {question.stemPayload.dualGridLeftTitle || 'Group 1 (A–C)'}
                </div>
                {leftOptions.map((opt) => (
                  <div key={opt.code} className="text-xs text-slate-900 flex items-center gap-2">
                    <span className="font-mono font-bold w-4">{opt.code}.</span>
                    <span>{opt.label}</span>
                  </div>
                ))}
              </div>
              <div className="border border-slate-300 p-2.5 space-y-1">
                <div className="text-[10px] font-semibold text-slate-600 border-b border-slate-200 pb-1">
                  {question.stemPayload.dualGridRightTitle || 'Group 2 (X–Z)'}
                </div>
                {rightOptions.map((opt) => (
                  <div key={opt.code} className="text-xs text-slate-900 flex items-center gap-2">
                    <span className="font-mono font-bold w-4">{opt.code}.</span>
                    <span>{opt.label}</span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap gap-x-6 gap-y-2.5 pt-1 text-xs text-slate-900">
              {question.optionsPayload.map((opt) => (
                <div key={opt.code} className="inline-flex items-center gap-1.5">
                  <span className="font-mono font-bold text-slate-900">{opt.code}.</span>
                  {opt.nvrPanel ? (
                    <NvrSvgRenderer panel={opt.nvrPanel} size={66} />
                  ) : (
                    <span>{opt.label}</span>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Subtle Rough-Working Box on Maths Questions */}
        {isMaths && (
          <div className="hidden sm:flex print:flex flex-col justify-between w-28 min-h-[76px] shrink-0 border border-dashed border-slate-300 p-1.5 text-[9px] text-slate-400">
            <span>Working</span>
          </div>
        )}
      </div>
    </div>
  );
};

const SectionQuestionBlock: React.FC<{
  section: PrintableMockSection;
  nextSection?: PrintableMockSection;
  paperCode: string;
  includeStopPages: boolean;
}> = ({ section, nextSection, paperCode, includeStopPages }) => {
  const hasAlphabetQuestion = section.questions.some(
    (item) => item.question.stemPayload.showAlphabetStrip,
  );
  const isMaths = section.domain === 'MATHS';
  const isLastSection = !nextSection;

  const leadingQuestions = section.questions.slice(0, -1);
  const finalQuestion = section.questions[section.questions.length - 1];

  return (
    <>
      <PreviewPageBreakDivider
        label={`Section ${section.sectionNumber}: ${section.title}`}
      />
      <section className="print-page-break print-sheet-card space-y-5 print:space-y-4">
        {/* Running Section Header Bar */}
        <div className="border-b-2 border-slate-900 pb-3 flex flex-wrap items-end justify-between gap-3 print-keep-with-next">
          <div>
            <div className="font-mono text-[11px] font-semibold text-slate-600 tabular-nums">
              {paperCode} · Section {section.sectionNumber}
            </div>
            <h3 className="font-display text-xl font-bold text-slate-900 mt-0.5">
              Section {section.sectionNumber}: {section.title}
            </h3>
          </div>
          <div className="border border-slate-900 px-3 py-1.5 text-right font-mono text-xs tabular-nums bg-slate-50">
            <div className="font-bold text-slate-900">
              Time allowed: {section.durationMinutes} minutes
            </div>
            <div className="text-[11px] text-slate-700">
              Questions {section.startQuestionNumber}–{section.endQuestionNumber}
            </div>
          </div>
        </div>

        {/* Section Instructions */}
        <div className="border border-slate-300 bg-slate-50/70 px-4 py-2.5 text-xs text-slate-800 leading-relaxed print-keep-with-next">
          <span className="font-semibold text-slate-900">Instructions: </span>
          {section.instructions}
        </div>

        {/* Alphabet Strip for VR Sections */}
        {hasAlphabetQuestion && (
          <div className="border border-slate-400 bg-white px-3 py-2 text-center print-avoid-break">
            <div className="text-[10px] font-semibold text-slate-500 mb-1">
              Alphabet Reference Strip
            </div>
            <div className="grid grid-cols-13 sm:grid-cols-26 print:grid-cols-26 gap-0.5 font-mono text-[11px] font-bold text-slate-900">
              {ALPHABET.map((letter) => (
                <span
                  key={letter}
                  className="border border-slate-300 py-0.5 text-center bg-slate-50/60"
                >
                  {letter}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Deduplicated Shared Reading Passage (Printed Once) */}
        {section.sharedPassage && (
          <div className="border-2 border-slate-800 bg-[#FAF9F5] p-5 print:p-4 space-y-3">
            <div className="border-b border-slate-300 pb-2.5 flex flex-wrap items-baseline justify-between gap-2 print-keep-with-next">
              <div>
                <div className="text-[11px] font-semibold text-slate-600">
                  Read this passage carefully, then answer {section.sharedPassage.questionRangeLabel}.
                </div>
                <h4 className="font-display text-base font-bold text-slate-900 mt-0.5">
                  {section.sharedPassage.title}
                </h4>
              </div>
              {section.sharedPassage.author && (
                <span className="text-xs italic text-slate-600">
                  {section.sharedPassage.author}
                </span>
              )}
            </div>

            <div className="space-y-3 text-[13.5px] leading-[1.65] text-slate-900">
              {section.sharedPassage.paragraphs.map((paragraph, pIdx) => (
                <div key={pIdx} className="flex items-start gap-3 print-avoid-break">
                  <span className="font-mono text-[10px] font-semibold text-slate-400 tabular-nums pt-1 w-5 shrink-0 select-none">
                    [{pIdx + 1}]
                  </span>
                  <p className="flex-1">{paragraph}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Leading Questions (each never split mid-question) */}
        <div className="space-y-5 print:space-y-4">
          {leadingQuestions.map(({ qNum, question, usesSharedPassage }) => (
            <div key={`${qNum}-${question.id}`} className="print-avoid-break">
              <QuestionRow
                qNum={qNum}
                question={question}
                usesSharedPassage={usesSharedPassage}
                isMaths={isMaths}
                isLastItem={false}
              />
            </div>
          ))}

          {/* Final Question + Section STOP Cue glued together inside print-avoid-break so the STOP banner NEVER orphans onto a blank page */}
          {finalQuestion && (
            <div className="print-avoid-break space-y-4">
              <QuestionRow
                qNum={finalQuestion.qNum}
                question={finalQuestion.question}
                usesSharedPassage={finalQuestion.usesSharedPassage}
                isMaths={isMaths}
                isLastItem
              />

              {includeStopPages ? (
                <div className="border-t-2 border-slate-900 pt-2.5 flex items-center justify-between text-[11px] font-mono text-slate-700">
                  <span className="font-bold text-slate-900">
                    End of Section {section.sectionNumber} Questions
                  </span>
                  <span>Turn to the STOP page — do not proceed early.</span>
                </div>
              ) : (
                <div className="border-2 border-slate-900 bg-slate-100 px-5 py-3.5 flex items-center justify-center gap-4 text-left">
                  <StopOctagonIcon size={40} />
                  <div className="space-y-0.5">
                    <div className="font-display text-sm font-bold tracking-wide text-slate-900">
                      {isLastSection
                        ? 'END OF TEST — STOP'
                        : `END OF SECTION ${section.sectionNumber} — STOP`}
                    </div>
                    <p className="text-xs text-slate-700 leading-snug">
                      {isLastSection
                        ? 'Put your pencil down when time is called. If you have time left, check your answers in this section only.'
                        : `Do not turn over to Section ${nextSection?.sectionNumber} until you are told. If you finish early, check your answers in Section ${section.sectionNumber} only.`}
                    </p>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Dedicated Full-Page A4 STOP Sheet (authentic GL Assessment section barrier) */}
      {includeStopPages && (
        <DedicatedStopPage
          paperCode={paperCode}
          section={section}
          nextSection={nextSection}
        />
      )}
    </>
  );
};

export const PrintableMockSheet: React.FC<PrintableMockSheetProps> = ({
  paper,
  candidateName,
  examDateLabel,
  includeBooklet,
  includeStopPages = true,
  includeAnswerSheet,
  includeMarkScheme,
}) => {
  const displayCandidate = candidateName.trim();
  const displayDate = examDateLabel.trim();
  const isCompactOmr = paper.totalQuestions > 24;

  return (
    <div className="space-y-8 print:space-y-0">
      {/* ================================================================= */}
      {/* PART 1: AUTHENTIC GL ASSESSMENT COVER PAGE + TIMED SECTIONS       */}
      {/* ================================================================= */}
      {includeBooklet && (
        <div id="print-preview-booklet" className="print-part-booklet space-y-8 print:space-y-0">
          {/* PAGE 1: OFFICIAL-STYLE EXAM COVER SHEET (Locked cleanly to 1 A4 sheet) */}
          <section className="print-a4-single-page print-sheet-card border-2 border-slate-900 bg-white p-6 sm:p-8 print:p-6 flex flex-col justify-between gap-6 print:gap-3">
            <div className="space-y-5 print:space-y-3.5">
              {/* Top Crest & Paper Reference */}
              <div className="border-b-2 border-slate-900 pb-4 print:pb-3 flex flex-wrap items-start justify-between gap-4">
                <div className="space-y-1">
                  <div className="font-mono text-xs font-semibold text-slate-600">
                    Warwickshire & West Midlands 11+ Practice Assessment
                  </div>
                  <h2 className="font-display text-2xl sm:text-3xl print:text-2xl font-bold tracking-tight text-slate-900">
                    {paper.title}
                  </h2>
                  <p className="text-xs text-slate-600">{paper.subtitle}</p>
                </div>

                <div className="border-2 border-slate-900 px-3.5 py-2 text-right font-mono tabular-nums bg-slate-50 shrink-0">
                  <div className="text-[10px] text-slate-500">Paper Reference</div>
                  <div className="text-sm font-bold text-slate-900">{paper.mockCode}</div>
                  <div className="text-[11px] text-slate-700 mt-0.5">
                    {paper.totalQuestions} Qs · {paper.totalMinutes} mins
                  </div>
                </div>
              </div>

              {/* Ruled Candidate Details Grid */}
              <div className="space-y-1.5">
                <div className="text-xs font-bold text-slate-900">
                  Candidate Details (complete in pencil before the test starts)
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 print:grid-cols-2 border border-slate-900 divide-y sm:divide-y-0 sm:divide-x print:divide-y-0 print:divide-x divide-slate-900">
                  <div className="p-2.5 space-y-1">
                    <div className="text-[10px] font-semibold text-slate-500">Candidate Name</div>
                    <div className="text-sm font-semibold text-slate-900 min-h-[20px] border-b border-dotted border-slate-400">
                      {displayCandidate || '\u00A0'}
                    </div>
                  </div>
                  <div className="p-2.5 space-y-1">
                    <div className="text-[10px] font-semibold text-slate-500">Date of Test</div>
                    <div className="text-sm font-semibold text-slate-900 min-h-[20px] border-b border-dotted border-slate-400 tabular-nums">
                      {displayDate || '\u00A0'}
                    </div>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 print:grid-cols-2 border-x border-b border-slate-900 divide-y sm:divide-y-0 sm:divide-x print:divide-y-0 print:divide-x divide-slate-900 -mt-1.5">
                  <div className="p-2.5 space-y-1">
                    <div className="text-[10px] font-semibold text-slate-500">
                      Date of Birth (DD / MM / YYYY)
                    </div>
                    <div className="flex items-center gap-1 pt-0.5">
                      {['D', 'D', '/', 'M', 'M', '/', 'Y', 'Y', 'Y', 'Y'].map((ch, idx) =>
                        ch === '/' ? (
                          <span key={idx} className="font-mono text-xs text-slate-500">
                            /
                          </span>
                        ) : (
                          <span
                            key={idx}
                            className="w-5 h-5 border border-slate-700 inline-flex items-center justify-center text-[8.5px] text-slate-300 font-mono"
                          >
                            {ch}
                          </span>
                        ),
                      )}
                    </div>
                  </div>
                  <div className="p-2.5 space-y-1">
                    <div className="text-[10px] font-semibold text-slate-500">
                      Target Area / Home Invigilator
                    </div>
                    <div className="text-xs text-slate-700 min-h-[20px] border-b border-dotted border-slate-400 pt-0.5">
                      Warwickshire / West Midlands GL Format
                    </div>
                  </div>
                </div>
              </div>

              {/* Official-Style Instructions */}
              <div className="border border-slate-300 bg-slate-50/70 p-4 print:p-3.5 space-y-2">
                <div className="font-display text-sm font-bold text-slate-900">
                  Read These Instructions Carefully
                </div>
                <ol className="list-decimal list-inside space-y-1 text-xs print:text-[11.5px] text-slate-800 leading-relaxed">
                  <li>
                    Do <strong>not</strong> open this Question Booklet until you are told to begin.
                  </li>
                  <li>
                    Mark every answer on the <strong>separate Answer Sheet</strong> using an{' '}
                    <strong>HB pencil</strong>.
                  </li>
                  <li>
                    Draw <strong>one clear flat horizontal line</strong> inside your chosen answer box{' '}
                    <span className="font-mono font-bold">[ — ]</span>. Do not tick, cross, or circle.
                  </li>
                  <li>
                    If you change your mind, <strong>rub out your old mark completely</strong> before
                    marking your new answer.
                  </li>
                  <li>
                    You may do rough working in the margins of this booklet. Keep your Answer Sheet
                    completely clean.
                  </li>
                  <li>
                    Each section is timed separately. When you reach a <strong>STOP</strong>{' '}
                    {includeStopPages ? 'page' : 'box'}, put your pencil down and wait until you are
                    told to turn over.
                  </li>
                </ol>
              </div>

              {/* Section Timing Schedule */}
              <div className="space-y-1.5">
                <div className="text-xs font-bold text-slate-900">Section Timing Schedule</div>
                <table className="w-full border border-slate-900 border-collapse text-xs print:text-[11.5px]">
                  <thead>
                    <tr className="bg-slate-100 border-b border-slate-900 text-left text-slate-800">
                      <th className="py-1.5 px-3 font-semibold">Section</th>
                      <th className="py-1.5 px-3 font-semibold">Subject</th>
                      <th className="py-1.5 px-3 font-semibold text-right">Questions</th>
                      <th className="py-1.5 px-3 font-semibold text-right">Time Allowed</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-300">
                    {paper.sections.map((sec) => (
                      <tr key={sec.sectionNumber}>
                        <td className="py-1.5 px-3 font-mono font-semibold tabular-nums">
                          Section {sec.sectionNumber}
                        </td>
                        <td className="py-1.5 px-3 text-slate-900 font-medium">{sec.title}</td>
                        <td className="py-1.5 px-3 text-right font-mono tabular-nums text-slate-700">
                          Q{sec.startQuestionNumber}–Q{sec.endQuestionNumber} ({sec.questions.length})
                        </td>
                        <td className="py-1.5 px-3 text-right font-mono font-semibold tabular-nums text-slate-900">
                          {sec.durationMinutes} min
                        </td>
                      </tr>
                    ))}
                    <tr className="bg-slate-50 border-t-2 border-slate-900 font-bold text-slate-900">
                      <td colSpan={2} className="py-1.5 px-3">
                        Total Working Time
                      </td>
                      <td className="py-1.5 px-3 text-right font-mono tabular-nums">
                        {paper.totalQuestions} questions
                      </td>
                      <td className="py-1.5 px-3 text-right font-mono tabular-nums">
                        {paper.totalMinutes} minutes
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* Weak-Spot Summary Note (for Weak-Spot Custom Mocks only) */}
              {paper.weakSpotSummary && (
                <div className="border border-slate-300 px-3.5 py-2 text-[11px] text-slate-700 flex flex-wrap items-center justify-between gap-2">
                  <span>
                    <strong className="text-slate-900">Custom Focus:</strong>{' '}
                    {paper.weakSpotSummary.fixItCount} Fix-It retry variants +{' '}
                    {paper.weakSpotSummary.weakSkillCount} priority skill items
                  </span>
                  <span className="text-slate-500">
                    {paper.weakSpotSummary.targetedSkillNames.slice(0, 3).join(' · ')}
                  </span>
                </div>
              )}
            </div>

            {/* Cover Stop Footer pinned to bottom of A4 Page 1 */}
            <div className="border-2 border-slate-900 bg-slate-900 text-white px-5 py-3 flex items-center justify-center gap-3 text-center">
              <StopOctagonIcon size={32} inverted />
              <span className="font-display text-sm font-bold tracking-wide">
                DO NOT TURN OVER THIS PAGE UNTIL YOU ARE TOLD TO DO SO
              </span>
            </div>
          </section>

          {/* TIMED SECTIONS 1–4 (+ Optional Dedicated Full-Page STOP Sheets) */}
          {paper.sections.map((section, idx) => (
            <SectionQuestionBlock
              key={section.sectionNumber}
              section={section}
              nextSection={paper.sections[idx + 1]}
              paperCode={paper.mockCode}
              includeStopPages={includeStopPages}
            />
          ))}
        </div>
      )}

      {/* ================================================================= */}
      {/* PART 2: SEPARATE-PAGE GL OMR ANSWER SHEET (GUARANTEED 1 A4 PAGE)  */}
      {/* ================================================================= */}
      {includeAnswerSheet && (
        <>
          {includeBooklet && <PreviewPageBreakDivider label="Separate A4 OMR Answer Sheet" />}
          <section
            id="print-preview-omr"
            className={`print-part-omr print-avoid-break ${
              includeBooklet ? 'print-page-break' : ''
            } print-sheet-card border-2 border-slate-900 bg-[#FAF9F5] ${
              isCompactOmr
                ? 'p-4 sm:p-5 print:p-3.5 space-y-3 print:space-y-2'
                : 'p-5 sm:p-6 print:p-4 space-y-3.5 print:space-y-2.5'
            }`}
          >
            {/* Top Fiducials + Sheet Title */}
            <div className="flex items-start justify-between gap-3">
              <FiducialSquare
                compact={isCompactOmr}
                pattern={[1, 0, 1, 1, 0, 1, 0, 0, 1, 1, 0, 1, 0, 0, 1, 0]}
              />
              <div className="text-center flex-1 space-y-0.5">
                <div className="font-mono text-[10px] font-semibold text-slate-600 tabular-nums">
                  WARWICKSHIRE 11+ OPTICAL MARK ANSWER SHEET · {paper.mockCode}
                </div>
                <h3 className="font-display text-base sm:text-lg print:text-base font-bold text-slate-900 leading-tight">
                  {paper.title}
                </h3>
              </div>
              <FiducialSquare
                compact={isCompactOmr}
                pattern={[0, 1, 1, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1, 1, 0, 1]}
              />
            </div>

            {/* Candidate Identification Strip */}
            <div className="grid grid-cols-3 border border-slate-900 bg-white divide-x divide-slate-900 text-[11px] print:text-[10px]">
              <div className="px-2.5 py-1">
                <div className="text-[9px] text-slate-500 font-semibold">Candidate Name</div>
                <div className="font-semibold text-slate-900 truncate">
                  {displayCandidate || '______________________'}
                </div>
              </div>
              <div className="px-2.5 py-1">
                <div className="text-[9px] text-slate-500 font-semibold">Date of Test</div>
                <div className="font-mono font-semibold text-slate-900 tabular-nums">
                  {displayDate || '____ / ____ / 202_'}
                </div>
              </div>
              <div className="px-2.5 py-1">
                <div className="text-[9px] text-slate-500 font-semibold">Paper Code & Items</div>
                <div className="font-mono font-bold text-slate-900 tabular-nums">
                  {paper.mockCode} ({paper.totalQuestions} Qs)
                </div>
              </div>
            </div>

            {/* Visual How-To-Mark Guide */}
            <OmrMarkingGuide compact={isCompactOmr} />

            {/* Section-Grouped 2-Column OMR Grid (Fits 16, 24, OR 40 Qs cleanly on 1 A4 Sheet) */}
            <div
              className={`grid grid-cols-1 md:grid-cols-2 print:grid-cols-2 items-start ${
                isCompactOmr ? 'gap-3 print:gap-2.5' : 'gap-4 print:gap-3'
              }`}
            >
              {paper.sections.map((section) => (
                <div
                  key={section.sectionNumber}
                  className={`border border-slate-800 bg-white print-avoid-break ${
                    isCompactOmr ? 'p-2.5 space-y-1' : 'p-3 space-y-1.5'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 border-b border-slate-800 pb-1">
                    <span className="font-display text-xs font-bold text-slate-900">
                      Section {section.sectionNumber}: {section.title}
                    </span>
                    <span className="font-mono text-[10px] font-semibold text-slate-600 tabular-nums shrink-0">
                      {section.durationMinutes}m
                    </span>
                  </div>

                  <div className="divide-y divide-slate-200">
                    {section.questions.map(({ qNum, question }) => (
                      <div
                        key={qNum}
                        className={`flex items-center justify-between gap-2 ${
                          isCompactOmr ? 'py-[3px]' : 'py-1'
                        }`}
                      >
                        <span className="font-mono text-[11px] font-bold text-slate-900 w-6 tabular-nums shrink-0">
                          {String(qNum).padStart(2, '0')}
                        </span>

                        {question.omrFormat === 'DUAL_ABC_XYZ' ? (
                          <div className="flex items-center gap-1.5">
                            <div className="flex items-center gap-1">
                              {['A', 'B', 'C'].map((c) => (
                                <span
                                  key={c}
                                  className={`w-7 ${
                                    isCompactOmr ? 'h-[18px]' : 'h-5'
                                  } border border-slate-900 bg-white inline-flex items-center justify-center font-mono text-[9px] text-slate-400`}
                                >
                                  {c}
                                </span>
                              ))}
                            </div>
                            <span className="text-[10px] font-bold text-slate-400">+</span>
                            <div className="flex items-center gap-1">
                              {['X', 'Y', 'Z'].map((c) => (
                                <span
                                  key={c}
                                  className={`w-7 ${
                                    isCompactOmr ? 'h-[18px]' : 'h-5'
                                  } border border-slate-900 bg-white inline-flex items-center justify-center font-mono text-[9px] text-slate-400`}
                                >
                                  {c}
                                </span>
                              ))}
                            </div>
                          </div>
                        ) : (
                          <div className="flex items-center gap-1.5">
                            {['A', 'B', 'C', 'D', 'E'].map((c) => (
                              <span
                                key={c}
                                className={`w-9 ${
                                  isCompactOmr ? 'h-[18px]' : 'h-5'
                                } border border-slate-900 bg-white inline-flex items-center justify-center font-mono text-[9px] text-slate-400`}
                              >
                                {c}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            {/* Bottom Fiducials + Clean Sheet Reminder */}
            <div className="flex items-end justify-between gap-3 pt-0.5">
              <FiducialSquare
                compact={isCompactOmr}
                pattern={[1, 1, 0, 0, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1, 0, 0]}
              />
              <div className="text-center text-[10.5px] text-slate-600 leading-snug">
                Keep rough working on the Question Booklet — keep this Answer Sheet clean for
                Photo-Marking.
              </div>
              <FiducialSquare
                compact={isCompactOmr}
                pattern={[0, 0, 1, 1, 1, 1, 0, 0, 0, 1, 0, 1, 1, 0, 1, 0]}
              />
            </div>
          </section>
        </>
      )}

      {/* ================================================================= */}
      {/* PART 3: OPTIONAL CONFIDENTIAL PARENT MARK SCHEME                  */}
      {/* ================================================================= */}
      {includeMarkScheme && (
        <>
          {(includeBooklet || includeAnswerSheet) && (
            <PreviewPageBreakDivider label="Confidential Parent Mark Scheme" />
          )}
          <section
            id="print-preview-markscheme"
            className={`print-part-markscheme ${
              includeBooklet || includeAnswerSheet ? 'print-page-break' : ''
            } print-sheet-card border-2 border-slate-900 bg-white p-6 sm:p-7 print:p-5 space-y-5 print:space-y-4`}
          >
            <div className="border-b-2 border-slate-900 pb-3 flex flex-wrap items-end justify-between gap-3 print-keep-with-next">
              <div>
                <div className="font-mono text-[11px] font-bold text-red-700">
                  CONFIDENTIAL · PARENT MARK SCHEME (KEEP SEPARATE FROM BOOKLET)
                </div>
                <h3 className="font-display text-xl font-bold text-slate-900 mt-0.5">
                  {paper.title} — Answer Key & Explanations
                </h3>
              </div>
              <div className="font-mono text-xs font-semibold text-slate-700 tabular-nums">
                {paper.mockCode} · {paper.totalQuestions} Questions
              </div>
            </div>

            <div className="space-y-4">
              {paper.sections.map((section) => (
                <div key={section.sectionNumber} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-bold text-slate-900 bg-slate-100 border border-slate-300 px-3 py-1.5 print-keep-with-next">
                    <span>
                      Section {section.sectionNumber}: {section.title}
                    </span>
                    <span className="font-mono font-medium text-slate-600 tabular-nums">
                      Score: _____ / {section.questions.length}
                    </span>
                  </div>

                  <table className="print-markscheme-table w-full border border-slate-300 border-collapse text-[11px]">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-300 text-left text-slate-600">
                        <th className="py-1.5 px-2.5 w-10 font-semibold">Q#</th>
                        <th className="py-1.5 px-2.5 w-16 font-semibold">Answer</th>
                        <th className="py-1.5 px-2.5 w-40 font-semibold">Skill</th>
                        <th className="py-1.5 px-2.5 font-semibold">Rule / Teaching Note</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {section.questions.map(({ qNum, question }) => (
                        <tr key={qNum} className="align-top">
                          <td className="py-1.5 px-2.5 font-mono font-bold text-slate-900 tabular-nums">
                            {String(qNum).padStart(2, '0')}
                          </td>
                          <td className="py-1.5 px-2.5 font-mono font-bold text-emerald-800">
                            {question.correctOption}
                          </td>
                          <td className="py-1.5 px-2.5 text-slate-700 font-medium">
                            {question.archetypeName}
                          </td>
                          <td className="py-1.5 px-2.5 text-slate-600 leading-snug">
                            {question.verifiedSolution.ruleSummary ||
                              question.verifiedSolution.anchorRule}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ))}
            </div>

            <div className="border-t-2 border-slate-900 pt-3 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-700 print-avoid-break">
              <span>
                Tip: Use <strong>Photo-Mark Answer Sheet</strong> in Parent View to auto-mark this
                sheet and send any missed skills straight to his Fix-It List.
              </span>
              <span className="font-mono font-bold text-slate-900 tabular-nums">
                Total Score: ______ / {paper.totalQuestions}
              </span>
            </div>
          </section>
        </>
      )}
    </div>
  );
};
