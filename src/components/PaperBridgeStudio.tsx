import React, { useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Download,
  FileCheck2,
  FileText,
  Printer,
  RefreshCw,
  Scissors,
  Shuffle,
  Target,
  Upload,
} from 'lucide-react';
import { authFetch } from '../lib/firebase.ts';
import {
  buildPrintableMockPaper,
  type MasteryNodeBrief,
  type PrintPackType,
} from '../lib/mockPaperBuilder.ts';
import { downloadStandalonePrintableHtml } from '../lib/printableHtmlExport.ts';
import { PrintableMockSheet } from './PrintableMockSheet.tsx';
import type { OmrScanDTO, QuestionDTO } from '../types/vanguard.ts';

interface PaperBridgeStudioProps {
  parentToken: string;
  candidateName?: string;
  allQuestions: QuestionDTO[];
  questionsError?: string | null;
  onReloadQuestions?: () => void;
  masteryNodes?: MasteryNodeBrief[];
  activeForgeQuestionIds?: string[];
  scanHistory: OmrScanDTO[];
  onScanSaved: () => void;
  onParentSessionExpired?: () => void;
}

const SCAN_ROW_STATUS: Record<
  'CORRECT' | 'WRONG' | 'BLANK' | 'DOUBLE_MARK' | 'FAINT',
  { label: string; cls: string }
> = {
  CORRECT: { label: 'Correct', cls: 'text-emerald-700' },
  WRONG: { label: 'Wrong', cls: 'text-red-700' },
  BLANK: { label: 'Blank', cls: 'text-slate-500' },
  DOUBLE_MARK: { label: 'Double Mark', cls: 'text-red-700' },
  FAINT: { label: 'Faint Mark', cls: 'text-amber-700' },
};

async function compressImageToJpegBase64(
  file: File,
  maxDim = 1600,
  quality = 0.82,
): Promise<{ base64: string; mimeType: string }> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please choose a photo (JPG or PNG) of the answer sheet.');
  }

  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const scale = Math.min(1, maxDim / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
        const width = Math.max(1, Math.round(img.naturalWidth * scale));
        const height = Math.max(1, Math.round(img.naturalHeight * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          throw new Error('Could not prepare photo for upload.');
        }
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        const commaIdx = dataUrl.indexOf(',');
        resolve({
          base64: commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl,
          mimeType: 'image/jpeg',
        });
      } catch (err) {
        reject(err instanceof Error ? err : new Error('Could not prepare photo for upload.'));
      } finally {
        URL.revokeObjectURL(objectUrl);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Could not open that photo. Please try a JPG or PNG image.'));
    };
    img.src = objectUrl;
  });
}

function getDefaultUkDateLabel(): string {
  return new Date().toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export const PaperBridgeStudio: React.FC<PaperBridgeStudioProps> = ({
  parentToken,
  candidateName = '',
  allQuestions,
  questionsError = null,
  onReloadQuestions,
  masteryNodes = [],
  activeForgeQuestionIds = [],
  scanHistory,
  onScanSaved,
  onParentSessionExpired,
}) => {
  const [packType, setPackType] = useState<PrintPackType>('STANDARD_24');
  const [packSetIndex, setPackSetIndex] = useState(0);

  // Printable stationery customisation
  const [candidateField, setCandidateField] = useState(candidateName);
  const [examDateField, setExamDateField] = useState(getDefaultUkDateLabel);
  const [includeBooklet, setIncludeBooklet] = useState(true);
  const [includeStopPages, setIncludeStopPages] = useState(true);
  const [includeAnswerSheet, setIncludeAnswerSheet] = useState(true);
  const [includeMarkScheme, setIncludeMarkScheme] = useState(false);

  // Print feedback & DOM ref for standalone HTML export
  const printContainerRef = useRef<HTMLDivElement | null>(null);
  const [printNotice, setPrintNotice] = useState<{
    message: string;
    answerSheetOnly?: boolean;
  } | null>(null);
  const [setNotice, setSetNotice] = useState<string | null>(null);

  // Photo-mark state
  const [uploading, setUploading] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [selectedScanId, setSelectedScanId] = useState<number | null>(scanHistory[0]?.id ?? null);
  const [justUploadedScan, setJustUploadedScan] = useState<OmrScanDTO | null>(null);

  useEffect(() => {
    if (candidateName && !candidateField) {
      setCandidateField(candidateName);
    }
  }, [candidateName, candidateField]);

  useEffect(() => {
    if (scanHistory.length > 0 && selectedScanId === null) {
      setSelectedScanId(scanHistory[0].id);
    }
  }, [scanHistory, selectedScanId]);

  useEffect(() => {
    const clearPrintMode = () => {
      delete document.documentElement.dataset.printMode;
    };
    window.addEventListener('afterprint', clearPrintMode);
    return () => {
      window.removeEventListener('afterprint', clearPrintMode);
      clearPrintMode();
    };
  }, []);

  const activeScan =
    scanHistory.find((s) => s.id === selectedScanId) ?? justUploadedScan ?? scanHistory[0] ?? null;

  const builtPaper = useMemo(() => {
    if (packType === 'TACTILE_3D_NETS') return null;
    if (allQuestions.length === 0) return null;
    return buildPrintableMockPaper({
      packType,
      allQuestions,
      setIndex: packSetIndex,
      masteryNodes,
      activeForgeQuestionIds,
    });
  }, [packType, allQuestions, packSetIndex, masteryNodes, activeForgeQuestionIds]);

  const checkedCount =
    (includeBooklet ? 1 : 0) + (includeAnswerSheet ? 1 : 0) + (includeMarkScheme ? 1 : 0);

  const togglePacketPart = (part: 'booklet' | 'answerSheet' | 'markScheme') => {
    const nextBooklet = part === 'booklet' ? !includeBooklet : includeBooklet;
    const nextSheet = part === 'answerSheet' ? !includeAnswerSheet : includeAnswerSheet;
    const nextKey = part === 'markScheme' ? !includeMarkScheme : includeMarkScheme;
    if (!nextBooklet && !nextSheet && !nextKey) return;
    setIncludeBooklet(nextBooklet);
    setIncludeAnswerSheet(nextSheet);
    setIncludeMarkScheme(nextKey);
  };

  const scrollToPreviewPart = (elementId: string) => {
    const target = document.getElementById(elementId);
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleShuffleSet = () => {
    const nextIdx = packSetIndex + 1;
    setPackSetIndex(nextIdx);
    setSetNotice(`Loaded Set ${nextIdx + 1} with fresh passages and questions.`);
    window.setTimeout(() => setSetNotice(null), 2600);
  };

  const handleDownloadPrintable = (answerSheetOnly = false) => {
    if (answerSheetOnly && !includeAnswerSheet) {
      flushSync(() => setIncludeAnswerSheet(true));
    }
    const container = printContainerRef.current;
    if (!container) return;

    const baseCode = builtPaper ? builtPaper.mockCode : 'WARKS-3D-CUTOUTS';
    const fileSuffix = answerSheetOnly ? '-AnswerSheet' : '';
    const title = builtPaper
      ? answerSheetOnly
        ? `${builtPaper.title} — OMR Answer Sheet`
        : builtPaper.title
      : '3D Cut-Out Shapes & Folding Sheet';

    const ok = downloadStandalonePrintableHtml({
      sourceElement: container,
      filename: `${baseCode}${fileSuffix}.html`,
      documentTitle: title,
      answerSheetOnly,
    });

    if (ok) {
      setPrintNotice({
        message: `Downloaded ${baseCode}${fileSuffix}.html — open it in your browser and click Print / Save as PDF.`,
        answerSheetOnly,
      });
    } else {
      setPrintNotice({
        message: 'Could not download the printable file right now. Please try Print / Save PDF.',
        answerSheetOnly,
      });
    }
  };

  const handlePrintSelected = () => {
    delete document.documentElement.dataset.printMode;
    try {
      window.print();
    } catch {
      // Handled by fallback notice below
    }
    setPrintNotice({
      message:
        'Sent to your browser print dialog. If an embedded preview blocks printing, click Download Printable (.html) to open and print or save as PDF.',
      answerSheetOnly: false,
    });
  };

  const handlePrintAnswerSheetOnly = () => {
    if (!includeAnswerSheet) {
      flushSync(() => setIncludeAnswerSheet(true));
    }
    document.documentElement.dataset.printMode = 'answer-sheet-only';
    try {
      window.print();
    } catch {
      // Handled by fallback notice below
    }
    // Safety cleanup in case afterprint doesn't fire when blocked by iframe sandbox
    window.setTimeout(() => {
      delete document.documentElement.dataset.printMode;
    }, 600);
    setPrintNotice({
      message:
        'Requested Answer Sheet Only print. If your browser preview blocks printing, use Download Answer Sheet (.html) on the right.',
      answerSheetOnly: true,
    });
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !builtPaper) return;
    setUploading(true);
    setScanError(null);

    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 30000);

    try {
      const { base64, mimeType } = await compressImageToJpegBase64(file, 1600, 0.82);

      const res = await authFetch('/api/parent/omr-scan', {
        method: 'POST',
        headers: { 'x-parent-token': parentToken },
        signal: controller.signal,
        body: JSON.stringify({
          imageBase64: base64,
          mimeType,
          mockCode: builtPaper.mockCode,
          mockTitle: builtPaper.title,
          questionIds: builtPaper.orderedQuestions.map((q) => q.id),
        }),
      });
      if (res.status === 403) {
        onParentSessionExpired?.();
        return;
      }
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Could not mark the answer sheet photo.');
      }

      setJustUploadedScan(data.scan);
      setSelectedScanId(data.scan.id);
      onScanSaved();
    } catch (err: unknown) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        setScanError('Marking took too long — please try a clearer, well-lit photo.');
      } else {
        setScanError(err instanceof Error ? err.message : 'Could not mark the answer sheet photo.');
      }
    } finally {
      window.clearTimeout(timeoutId);
      setUploading(false);
      e.target.value = '';
    }
  };

  const canPrintMock = packType === 'TACTILE_3D_NETS' || Boolean(builtPaper);

  return (
    <div className="space-y-8 print:space-y-0">
      {/* SCREEN-ONLY TWO-STEP PRINT & PHOTO-MARK CONTROLS */}
      <div className="no-print grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Step 1: Realistic Mock Paper Studio */}
        <div className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-7 space-y-5">
          <div className="space-y-1">
            <h2 className="font-display text-lg font-semibold text-slate-900">
              1. Print a Realistic Warwickshire Mock
            </h2>
            <p className="text-xs text-slate-500">
              Authentic GL-style A4 cover page, timed sections with STOP breaks, and a single-page
              OMR answer sheet.
            </p>
          </div>

          {/* Primary Print & Download Action Row */}
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={!canPrintMock}
              onClick={handlePrintSelected}
              className="inline-flex items-center gap-2 rounded-xl bg-[#0284C7] px-4 min-h-[40px] text-xs font-semibold text-white hover:bg-[#0369A1] disabled:opacity-45 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Printer className="w-4 h-4 shrink-0" />
              <span>Print / Save PDF</span>
            </button>

            <button
              type="button"
              disabled={!canPrintMock}
              onClick={() => handleDownloadPrintable(false)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 min-h-[40px] text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-45 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5 text-[#0284C7] shrink-0" />
              <span>Download Printable (.html)</span>
            </button>

            {packType !== 'TACTILE_3D_NETS' && (
              <button
                type="button"
                disabled={!builtPaper}
                onClick={handlePrintAnswerSheetOnly}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 min-h-[40px] text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-45 transition-colors cursor-pointer whitespace-nowrap"
              >
                <FileCheck2 className="w-3.5 h-3.5 text-slate-600 shrink-0" />
                <span>Answer Sheet Only</span>
              </button>
            )}
          </div>

          {printNotice && (
            <div className="rounded-xl border border-sky-200 bg-sky-50/80 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-sky-950">
              <span className="leading-relaxed flex-1 min-w-[200px]">{printNotice.message}</span>
              <button
                type="button"
                onClick={() => handleDownloadPrintable(Boolean(printNotice.answerSheetOnly))}
                className="inline-flex items-center gap-1.5 rounded-lg bg-white border border-sky-300 px-3 py-1.5 text-xs font-semibold text-[#0284C7] hover:bg-sky-100 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                <span>
                  {printNotice.answerSheetOnly
                    ? 'Download Answer Sheet (.html)'
                    : 'Download Printable (.html)'}
                </span>
              </button>
            </div>
          )}

          {/* Paper Type Segmented Bar + Set Shuffler */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1 p-1 rounded-xl bg-slate-100">
              {(
                [
                  ['STANDARD_24', '4-Section Mock (24 Qs)'],
                  ['FULL_40', 'Full Mock (40 Qs)'],
                  ['WEAK_SPOT_16', 'Weak-Spot & Fix-It (16 Qs)'],
                  ['TACTILE_3D_NETS', '3D Cut-Outs'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    setPackType(key);
                    setPrintNotice(null);
                  }}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                    packType === key
                      ? 'bg-white text-slate-900 shadow-xs font-semibold'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {packType !== 'TACTILE_3D_NETS' && (
              <button
                type="button"
                disabled={!builtPaper}
                onClick={handleShuffleSet}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-45 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Shuffle className="w-3.5 h-3.5 text-[#0284C7]" />
                <span>New Set (Set {packSetIndex + 1})</span>
              </button>
            )}
          </div>

          {setNotice && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-medium text-emerald-900">
              {setNotice}
            </div>
          )}

          {/* Candidate Header Inputs & Printable Parts Selector */}
          {packType !== 'TACTILE_3D_NETS' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
              <label className="space-y-1 text-xs">
                <span className="font-medium text-slate-700">Candidate Name on Cover & Sheet</span>
                <input
                  type="text"
                  value={candidateField}
                  onChange={(e) => setCandidateField(e.target.value)}
                  placeholder="Leave blank to write in pencil"
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400"
                />
              </label>

              <label className="space-y-1 text-xs">
                <span className="font-medium text-slate-700">Exam Date</span>
                <input
                  type="text"
                  value={examDateField}
                  onChange={(e) => setExamDateField(e.target.value)}
                  placeholder="e.g. Saturday 14 Nov"
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400"
                />
              </label>
            </div>
          )}

          {packType !== 'TACTILE_3D_NETS' && (
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-slate-100 pt-4 text-xs text-slate-700">
              <span className="font-semibold text-slate-900">Include in print:</span>
              <label
                title={
                  includeBooklet && checkedCount === 1
                    ? 'Keep at least one part selected to print'
                    : undefined
                }
                className={`inline-flex items-center gap-2 select-none ${
                  includeBooklet && checkedCount === 1 ? 'opacity-65 cursor-not-allowed' : 'cursor-pointer'
                }`}
              >
                <input
                  type="checkbox"
                  checked={includeBooklet}
                  disabled={includeBooklet && checkedCount === 1}
                  onChange={() => togglePacketPart('booklet')}
                  className="h-4 w-4 rounded border-slate-300 text-[#0284C7] focus:ring-[#0284C7]"
                />
                <span>Question Booklet</span>
              </label>
              <label
                title={
                  includeAnswerSheet && checkedCount === 1
                    ? 'Keep at least one part selected to print'
                    : undefined
                }
                className={`inline-flex items-center gap-2 select-none ${
                  includeAnswerSheet && checkedCount === 1
                    ? 'opacity-65 cursor-not-allowed'
                    : 'cursor-pointer'
                }`}
              >
                <input
                  type="checkbox"
                  checked={includeAnswerSheet}
                  disabled={includeAnswerSheet && checkedCount === 1}
                  onChange={() => togglePacketPart('answerSheet')}
                  className="h-4 w-4 rounded border-slate-300 text-[#0284C7] focus:ring-[#0284C7]"
                />
                <span>OMR Answer Sheet</span>
              </label>
              <label
                title={
                  includeMarkScheme && checkedCount === 1
                    ? 'Keep at least one part selected to print'
                    : undefined
                }
                className={`inline-flex items-center gap-2 select-none ${
                  includeMarkScheme && checkedCount === 1
                    ? 'opacity-65 cursor-not-allowed'
                    : 'cursor-pointer'
                }`}
              >
                <input
                  type="checkbox"
                  checked={includeMarkScheme}
                  disabled={includeMarkScheme && checkedCount === 1}
                  onChange={() => togglePacketPart('markScheme')}
                  className="h-4 w-4 rounded border-slate-300 text-[#0284C7] focus:ring-[#0284C7]"
                />
                <span>Parent Mark Scheme</span>
              </label>
              {includeBooklet && (
                <label
                  title="Insert a dedicated full-A4 STOP page after each timed section (uncheck for compact paper-saving STOP banners)"
                  className="inline-flex items-center gap-2 select-none cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={includeStopPages}
                    onChange={(e) => setIncludeStopPages(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-[#0284C7] focus:ring-[#0284C7]"
                  />
                  <span>Full-Page STOP Sheets</span>
                </label>
              )}
            </div>
          )}

          {/* Quiet Paper Manifest Summary */}
          <div className="rounded-xl border border-slate-200 bg-[#F7F8FA] p-4 space-y-1.5 text-xs text-slate-600">
            <div className="font-semibold text-slate-900 flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 min-w-0">
                {packType === 'TACTILE_3D_NETS' ? (
                  <Scissors className="w-4 h-4 text-[#0284C7] shrink-0" />
                ) : packType === 'WEAK_SPOT_16' ? (
                  <Target className="w-4 h-4 text-[#0284C7] shrink-0" />
                ) : (
                  <FileText className="w-4 h-4 text-[#0284C7] shrink-0" />
                )}
                <span className="truncate">
                  {packType === 'TACTILE_3D_NETS'
                    ? '3D Cut-Out Shapes & Folding Sheet'
                    : builtPaper
                      ? builtPaper.title
                      : 'Loading question bank...'}
                </span>
              </span>
              {builtPaper && (
                <span className="font-mono text-[11px] text-slate-500 tabular-nums shrink-0">
                  {builtPaper.mockCode}
                </span>
              )}
            </div>

            {packType === 'TACTILE_3D_NETS' ? (
              <p className="leading-relaxed">
                Cut out and fold the cube net and hole-punch paper sheet to build 3D shape skills
                hands-on.
              </p>
            ) : builtPaper ? (
              <div className="space-y-1">
                <p className="leading-relaxed tabular-nums">
                  {builtPaper.totalQuestions} questions · {builtPaper.totalMinutes} minutes across{' '}
                  {builtPaper.sections.length} timed sections (
                  {builtPaper.sections
                    .map((s) => `${s.title.split(' ')[0]} ${s.questions.length}Q`)
                    .join(' · ')}
                  ).
                </p>
                {builtPaper.weakSpotSummary && (
                  <p className="text-slate-700 leading-relaxed">
                    Targeted mix: <strong>{builtPaper.weakSpotSummary.fixItCount}</strong> fresh
                    Fix-It retry variants +{' '}
                    <strong>{builtPaper.weakSpotSummary.weakSkillCount}</strong> lowest-confidence
                    skills
                    {builtPaper.weakSpotSummary.targetedSkillNames.length > 0
                      ? ` (${builtPaper.weakSpotSummary.targetedSkillNames.slice(0, 3).join(', ')})`
                      : ''}
                    .
                  </p>
                )}
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <span className="text-red-700">
                  {questionsError || 'Could not load the question bank for printing.'}
                </span>
                {onReloadQuestions && (
                  <button
                    type="button"
                    onClick={onReloadQuestions}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer"
                  >
                    <RefreshCw className="w-3 h-3" />
                    <span>Retry</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Step 2: Photo Mark */}
        <div className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-7 space-y-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900">
              2. Photo-Mark Answer Sheet
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Upload one clear photo of his completed A4 Answer Sheet to mark it and send missed
              questions straight to his Fix-It List.
            </p>
          </div>

          <label
            className={`flex flex-col items-center justify-center rounded-2xl border-2 border-dashed p-6 text-center transition-colors ${
              packType === 'TACTILE_3D_NETS' || !builtPaper
                ? 'border-slate-200 bg-slate-50 opacity-60 cursor-not-allowed'
                : 'border-slate-300 bg-[#F7F8FA] hover:bg-slate-100 hover:border-slate-400 cursor-pointer'
            }`}
          >
            <input
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handlePhotoUpload}
              disabled={uploading || packType === 'TACTILE_3D_NETS' || !builtPaper}
              className="hidden"
            />
            {uploading ? (
              <div className="space-y-2">
                <Camera className="w-7 h-7 text-[#0284C7] mx-auto" />
                <p className="text-xs font-semibold text-slate-900">Reading pencil marks...</p>
              </div>
            ) : (
              <div className="space-y-2">
                <Upload className="w-7 h-7 text-slate-400 mx-auto" />
                <p className="text-xs font-semibold text-slate-900">Upload or take a photo</p>
                <p className="text-[11px] text-slate-500 font-mono tabular-nums">
                  {builtPaper
                    ? `Matched key: ${builtPaper.mockCode} (${builtPaper.totalQuestions} Qs)`
                    : 'Select a mock paper to photo-mark'}
                </p>
              </div>
            )}
          </label>

          {scanError && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
              {scanError}
            </div>
          )}

          {activeScan && (
            <div className="rounded-xl border border-slate-200 bg-[#F7F8FA] p-4 space-y-3">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-slate-900 truncate">{activeScan.mockTitle}</span>
                <span className="font-mono font-semibold text-slate-900 tabular-nums shrink-0">
                  {activeScan.score} / {activeScan.totalQuestions}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 text-[11px] font-mono tabular-nums">
                <div className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5">
                  Light marks: {activeScan.faintMarksCount}
                </div>
                <div className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5">
                  Double marks: {activeScan.doubleMarksCount}
                </div>
                <div className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5">
                  Blanks: {activeScan.blanksCount}
                </div>
                <div
                  className={`rounded-lg border px-2.5 py-1.5 font-semibold ${
                    activeScan.rowShiftSuspected
                      ? 'border-red-300 bg-red-50 text-red-800'
                      : 'border-emerald-200 bg-emerald-50 text-emerald-800'
                  }`}
                >
                  Row shifts: {activeScan.rowShiftSuspected ? 'Check' : 'None'}
                </div>
              </div>

              {activeScan.findingsJson?.summary && (
                <p className="text-xs text-slate-600 leading-relaxed">
                  {activeScan.findingsJson.summary}
                </p>
              )}

              {activeScan.mintedShardIds.length > 0 ? (
                <p className="text-xs text-amber-800 inline-flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    Added {activeScan.mintedShardIds.length} missed question(s) to his Fix-It List.
                  </span>
                </p>
              ) : (
                <p className="text-xs text-emerald-800 inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  <span>Clean answer sheet and full marks!</span>
                </p>
              )}

              {activeScan.findingsJson?.rows && activeScan.findingsJson.rows.length > 0 && (
                <div className="pt-2 border-t border-slate-200 space-y-2">
                  <div className="text-[11px] font-semibold text-slate-700">
                    Question-by-Question Breakdown
                  </div>
                  <div className="max-h-56 overflow-y-auto rounded-lg border border-slate-200 bg-white">
                    <table className="w-full text-left border-collapse text-[11px]">
                      <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-slate-500">
                        <tr>
                          <th className="py-1.5 px-2.5 font-semibold">Q#</th>
                          <th className="py-1.5 px-2 font-semibold">Marked</th>
                          <th className="py-1.5 px-2 font-semibold">Key</th>
                          <th className="py-1.5 px-2.5 font-semibold text-right">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {activeScan.findingsJson.rows.map((row) => {
                          const meta = SCAN_ROW_STATUS[row.status] ?? {
                            label: row.status,
                            cls: 'text-slate-600',
                          };
                          return (
                            <tr key={row.qNum} className="align-top">
                              <td className="py-1.5 px-2.5 font-mono tabular-nums text-slate-700">
                                {String(row.qNum).padStart(2, '0')}
                              </td>
                              <td className="py-1.5 px-2 font-mono font-semibold text-slate-900">
                                {row.detected || '—'}
                              </td>
                              <td className="py-1.5 px-2 font-mono text-slate-600">
                                {row.expected}
                              </td>
                              <td className={`py-1.5 px-2.5 text-right font-semibold ${meta.cls}`}>
                                <div>{meta.label}</div>
                                {row.note && (
                                  <div className="text-[10px] font-normal text-slate-500 mt-0.5">
                                    {row.note}
                                  </div>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}

          {scanHistory.length > 1 && (
            <div className="space-y-2 pt-2 border-t border-slate-100">
              <div className="text-xs font-semibold text-slate-700">Past Marked Sheets</div>
              <div className="space-y-1.5 max-h-36 overflow-y-auto">
                {scanHistory.map((scan) => {
                  const selected = activeScan?.id === scan.id;
                  const dateText = new Date(scan.createdAt).toLocaleDateString('en-GB', {
                    day: 'numeric',
                    month: 'short',
                  });
                  return (
                    <button
                      key={scan.id}
                      type="button"
                      onClick={() => setSelectedScanId(scan.id)}
                      className={`w-full flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-left text-xs transition-colors cursor-pointer ${
                        selected
                          ? 'border-[#0284C7] bg-sky-50/70 text-slate-900'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <span className="truncate font-medium">
                        {dateText} · {scan.mockTitle}
                      </span>
                      <span className="font-mono tabular-nums font-semibold shrink-0">
                        {scan.score}/{scan.totalQuestions}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* PRINTABLE A4 PREVIEW BAR + QUICK JUMP CONTROLS (SCREEN ONLY) */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3 px-1">
        <div className="text-xs font-semibold text-slate-700">Live A4 Print Preview</div>
        {packType !== 'TACTILE_3D_NETS' && builtPaper && (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="text-slate-500">Jump to:</span>
            {includeBooklet && (
              <button
                type="button"
                onClick={() => scrollToPreviewPart('print-preview-booklet')}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Cover &amp; Booklet
              </button>
            )}
            {includeAnswerSheet && (
              <button
                type="button"
                onClick={() => scrollToPreviewPart('print-preview-omr')}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                OMR Answer Sheet
              </button>
            )}
            {includeMarkScheme && (
              <button
                type="button"
                onClick={() => scrollToPreviewPart('print-preview-markscheme')}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Parent Mark Scheme
              </button>
            )}
          </div>
        )}
      </div>

      {/* PRINTABLE A4 SHEET STACK */}
      <div
        ref={printContainerRef}
        className="print-sheet-wrapper rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 space-y-8 print:space-y-0"
      >
        {packType === 'TACTILE_3D_NETS' ? (
          <div className="space-y-8">
            <div className="border-b-2 border-slate-900 pb-4 flex items-center justify-between">
              <div>
                <h3 className="font-display text-xl font-bold text-slate-900">
                  3D Cut-Out Shapes & Folding Sheet
                </h3>
                <p className="text-xs text-slate-600 mt-1">
                  Cut along the solid outer lines, fold on the inner lines, and check which faces
                  sit opposite each other.
                </p>
              </div>
              <span className="text-xs text-slate-500">Hands-On 3D Practice</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 print:grid-cols-2 gap-8">
              <div className="border border-slate-300 rounded-xl p-6 flex flex-col items-center space-y-4 print-avoid-break">
                <div className="text-sm font-semibold text-slate-900">1. Cross Cube Net</div>
                <svg width="240" height="300" viewBox="0 0 180 240">
                  {[
                    { x: 60, y: 10, label: '★' },
                    { x: 60, y: 65, label: '▲' },
                    { x: 60, y: 120, label: '●' },
                    { x: 60, y: 175, label: '■' },
                    { x: 5, y: 65, label: '◆' },
                    { x: 115, y: 65, label: '✚' },
                  ].map((sq, i) => (
                    <g key={i}>
                      <rect
                        x={sq.x}
                        y={sq.y}
                        width={55}
                        height={55}
                        fill="#FFFFFF"
                        stroke="#0F172A"
                        strokeWidth={1.6}
                      />
                      <text
                        x={sq.x + 27.5}
                        y={sq.y + 34}
                        textAnchor="middle"
                        fontSize="22"
                        fontWeight="700"
                        fill="#0F172A"
                      >
                        {sq.label}
                      </text>
                    </g>
                  ))}
                </svg>
                <p className="text-xs text-slate-600 text-center">
                  Guess opposite sides before folding: ★ ↔ ___, ▲ ↔ ___, ◆ ↔ ___
                </p>
              </div>

              <div className="border border-slate-300 rounded-xl p-6 flex flex-col items-center space-y-4 print-avoid-break">
                <div className="text-sm font-semibold text-slate-900">
                  2. Paper Folding & Hole Punch
                </div>
                <svg width="240" height="240" viewBox="0 0 200 200">
                  <rect
                    x="10"
                    y="10"
                    width="180"
                    height="180"
                    fill="#FFFFFF"
                    stroke="#0F172A"
                    strokeWidth="2"
                  />
                  <line
                    x1="100"
                    y1="10"
                    x2="100"
                    y2="190"
                    stroke="#0F172A"
                    strokeWidth="1.4"
                    strokeDasharray="6 4"
                  />
                  <line
                    x1="10"
                    y1="100"
                    x2="190"
                    y2="100"
                    stroke="#0F172A"
                    strokeWidth="1.4"
                    strokeDasharray="6 4"
                  />
                  <line
                    x1="10"
                    y1="10"
                    x2="190"
                    y2="190"
                    stroke="#64748B"
                    strokeWidth="1"
                    strokeDasharray="3 4"
                  />
                  <circle
                    cx="145"
                    cy="55"
                    r="9"
                    fill="none"
                    stroke="#0F172A"
                    strokeWidth="2"
                  />
                  <text x="145" y="80" textAnchor="middle" fontSize="10" fill="#334155">
                    Punch Here
                  </text>
                </svg>
                <p className="text-xs text-slate-600 text-center">
                  Fold on the dashed lines, punch the circle, and guess where all 4 holes will land
                  before opening.
                </p>
              </div>
            </div>
          </div>
        ) : builtPaper ? (
          <PrintableMockSheet
            paper={builtPaper}
            candidateName={candidateField}
            examDateLabel={examDateField}
            includeBooklet={includeBooklet}
            includeStopPages={includeStopPages}
            includeAnswerSheet={includeAnswerSheet}
            includeMarkScheme={includeMarkScheme}
          />
        ) : (
          <div className="py-12 text-center space-y-3 text-sm text-slate-600">
            <p>{questionsError || 'Questions are still loading for the printable mock.'}</p>
            {onReloadQuestions && (
              <button
                type="button"
                onClick={onReloadQuestions}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#0284C7] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0369A1] cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Reload Questions</span>
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
