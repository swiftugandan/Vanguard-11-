import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  FileText,
  Printer,
  Scissors,
  Shuffle,
  Upload,
} from 'lucide-react';
import { authFetch } from '../lib/firebase.ts';
import { NvrSvgRenderer } from './NvrSvgRenderer.tsx';
import type { OmrScanDTO, QuestionDTO } from '../types/vanguard.ts';

interface PaperBridgeStudioProps {
  parentToken: string;
  allQuestions: QuestionDTO[];
  scanHistory: OmrScanDTO[];
  onScanSaved: () => void;
  onParentSessionExpired?: () => void;
}

type PrintPackType = 'MINI_12' | 'FULL_20' | 'TACTILE_3D_NETS';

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

const FiducialSquare: React.FC<{ pattern: number[] }> = ({ pattern }) => (
  <svg width="36" height="36" viewBox="0 0 6 6" className="shrink-0">
    <rect x="0" y="0" width="6" height="6" fill="#0F172A" />
    {pattern.map((bit, idx) => {
      const r = Math.floor(idx / 4) + 1;
      const c = (idx % 4) + 1;
      return <rect key={idx} x={c} y={r} width="1" height="1" fill={bit ? '#FFFFFF' : '#0F172A'} />;
    })}
  </svg>
);

function pickRotated<T>(items: T[], count: number, setIndex: number): T[] {
  if (items.length === 0) return [];
  const take = Math.min(count, items.length);
  const start = (setIndex * take) % items.length;
  const out: T[] = [];
  for (let i = 0; i < take; i++) {
    out.push(items[(start + i) % items.length]);
  }
  return out;
}

export const PaperBridgeStudio: React.FC<PaperBridgeStudioProps> = ({
  parentToken,
  allQuestions,
  scanHistory,
  onScanSaved,
  onParentSessionExpired,
}) => {
  const [packType, setPackType] = useState<PrintPackType>('MINI_12');
  const [packSetIndex, setPackSetIndex] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [selectedScanId, setSelectedScanId] = useState<number | null>(scanHistory[0]?.id ?? null);
  const [justUploadedScan, setJustUploadedScan] = useState<OmrScanDTO | null>(null);

  useEffect(() => {
    if (scanHistory.length > 0 && selectedScanId === null) {
      setSelectedScanId(scanHistory[0].id);
    }
  }, [scanHistory, selectedScanId]);

  const activeScan =
    scanHistory.find((s) => s.id === selectedScanId) ?? justUploadedScan ?? scanHistory[0] ?? null;

  const selectedPackQuestions = useMemo(() => {
    const eng = allQuestions.filter((q) => q.domain === 'ENGLISH');
    const vr = allQuestions.filter((q) => q.domain === 'VR');
    const math = allQuestions.filter((q) => q.domain === 'MATHS');
    const nvr = allQuestions.filter((q) => q.domain === 'NVR_SPATIAL');

    if (packType === 'MINI_12') {
      return [
        ...pickRotated(eng, 3, packSetIndex),
        ...pickRotated(vr, 3, packSetIndex),
        ...pickRotated(math, 3, packSetIndex),
        ...pickRotated(nvr, 3, packSetIndex),
      ];
    }
    return [
      ...pickRotated(eng, 5, packSetIndex),
      ...pickRotated(vr, 5, packSetIndex),
      ...pickRotated(math, 5, packSetIndex),
      ...pickRotated(nvr, 5, packSetIndex),
    ];
  }, [allQuestions, packType, packSetIndex]);

  const setLabel = `Set ${packSetIndex + 1}`;
  const packTitle =
    packType === 'MINI_12'
      ? `Warwickshire Mini Paper (12 Questions · ${setLabel})`
      : packType === 'FULL_20'
        ? `Warwickshire Practice Paper (20 Questions · ${setLabel})`
        : '3D Cut-Out Shapes & Folding Sheet';

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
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
          mockCode:
            packType === 'FULL_20'
              ? `MOCK-FULL-20-S${packSetIndex + 1}`
              : `MOCK-MINI-12-S${packSetIndex + 1}`,
          mockTitle: packTitle,
          questionIds: selectedPackQuestions.map((q) => q.id),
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

  return (
    <div className="space-y-8">
      {/* Screen-Only Two-Step Controls */}
      <div className="no-print grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Step 1: Print */}
        <div className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-7 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h2 className="font-display text-lg font-semibold text-slate-900">
                1. Print a Practice Paper
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                Prints a clean question booklet plus a matching horizontal-line answer sheet.
              </p>
            </div>

            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 rounded-xl bg-[#0284C7] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#0369A1] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Printer className="w-4 h-4" />
              <span>Print / Save PDF</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5 p-1 rounded-xl bg-slate-100 w-fit">
              {(
                [
                  ['MINI_12', 'Mini Paper (12 Qs)'],
                  ['FULL_20', 'Practice Paper (20 Qs)'],
                  ['TACTILE_3D_NETS', '3D Cut-Out Shapes'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setPackType(key)}
                  className={`px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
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
                onClick={() => setPackSetIndex((n) => n + 1)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
              >
                <Shuffle className="w-3.5 h-3.5 text-[#0284C7]" />
                <span>New Question Set</span>
              </button>
            )}
          </div>

          <div className="rounded-xl border border-slate-200 bg-[#F7F8FA] p-4 space-y-1.5 text-xs text-slate-600">
            <div className="font-semibold text-slate-900 flex items-center gap-2">
              {packType === 'TACTILE_3D_NETS' ? (
                <Scissors className="w-4 h-4 text-[#0284C7]" />
              ) : (
                <FileText className="w-4 h-4 text-[#0284C7]" />
              )}
              <span>{packTitle}</span>
            </div>
            <p className="leading-relaxed">
              {packType === 'TACTILE_3D_NETS'
                ? 'Cut out and fold the cube net and hole-punch paper sheet to build 3D shape skills hands-on.'
                : `Includes ${selectedPackQuestions.length} mixed questions across English, Verbal Puzzles, Maths, and Shapes, followed by a separate answer sheet.`}
            </p>
          </div>
        </div>

        {/* Step 2: Photo Mark */}
        <div className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-7 space-y-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900">
              2. Photo-Mark Answer Sheet
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Upload a photo of his finished answer sheet to mark it and send missed questions to his Fix-It List.
            </p>
          </div>

          <label className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 bg-[#F7F8FA] hover:bg-slate-100 hover:border-slate-400 p-6 text-center cursor-pointer transition-colors">
            <input
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handlePhotoUpload}
              disabled={uploading || packType === 'TACTILE_3D_NETS'}
              className="hidden"
            />
            {uploading ? (
              <div className="space-y-2">
                <Camera className="w-7 h-7 text-[#0284C7] mx-auto" />
                <p className="text-xs font-semibold text-slate-900">
                  Reading pencil marks...
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                <Upload className="w-7 h-7 text-slate-400 mx-auto" />
                <p className="text-xs font-semibold text-slate-900">
                  Upload or take a photo
                </p>
                <p className="text-[11px] text-slate-500">
                  Marking: {packType === 'FULL_20' ? `Practice Paper (20 Qs · ${setLabel})` : `Mini Paper (12 Qs · ${setLabel})`}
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
                <span className="font-semibold text-slate-900">{activeScan.mockTitle}</span>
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

      {/* PRINTABLE A4 PREVIEW */}
      <div className="rounded-2xl border border-slate-200 bg-white p-8 space-y-8">
        {packType === 'TACTILE_3D_NETS' ? (
          <div className="space-y-8">
            <div className="border-b border-slate-200 pb-4 flex items-center justify-between">
              <div>
                <h3 className="font-display text-xl font-bold text-slate-900">
                  3D Cut-Out Shapes & Folding Sheet
                </h3>
                <p className="text-xs text-slate-600 mt-1">
                  Cut along the solid outer lines, fold on the inner lines, and check which faces sit opposite each other.
                </p>
              </div>
              <span className="text-xs text-slate-500">Hands-On 3D Practice</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <div className="border border-slate-300 rounded-xl p-6 flex flex-col items-center space-y-4 print-avoid-break">
                <div className="text-sm font-semibold text-slate-900">
                  1. Cross Cube Net
                </div>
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
                  <rect x="10" y="10" width="180" height="180" fill="#FFFFFF" stroke="#0F172A" strokeWidth="2" />
                  <line x1="100" y1="10" x2="100" y2="190" stroke="#0F172A" strokeWidth="1.4" strokeDasharray="6 4" />
                  <line x1="10" y1="100" x2="190" y2="100" stroke="#0F172A" strokeWidth="1.4" strokeDasharray="6 4" />
                  <line x1="10" y1="10" x2="190" y2="190" stroke="#64748B" strokeWidth="1" strokeDasharray="3 4" />
                  <circle cx="145" cy="55" r="9" fill="none" stroke="#0F172A" strokeWidth="2" />
                  <text x="145" y="80" textAnchor="middle" fontSize="10" fill="#334155">
                    Punch Here
                  </text>
                </svg>
                <p className="text-xs text-slate-600 text-center">
                  Fold on the dashed lines, punch the circle, and guess where all 4 holes will land before opening.
                </p>
              </div>
            </div>
          </div>
        ) : (
          <>
            {/* PART 1: PRINTABLE QUESTION BOOKLET */}
            <div className="space-y-6">
              <div className="border-b-2 border-slate-900 pb-4 flex items-end justify-between">
                <div>
                  <div className="text-xs text-slate-500 font-medium">
                    Warwickshire 11+ Practice Booklet
                  </div>
                  <h3 className="font-display text-xl font-bold text-slate-900 mt-1">
                    {packTitle}
                  </h3>
                </div>
                <div className="text-right text-xs text-slate-600">
                  <div>Use an HB pencil · Do working in the margins</div>
                  <div>Mark answers on the separate Answer Sheet</div>
                </div>
              </div>

              <div className="space-y-6">
                {selectedPackQuestions.map((q, idx) => (
                  <div
                    key={q.id}
                    className="border-b border-slate-200 pb-5 space-y-2.5 print-avoid-break"
                  >
                    <div className="flex items-center justify-between text-xs font-mono text-slate-500">
                      <span>Question {idx + 1}</span>
                      <span>{q.omrFormat === 'DUAL_ABC_XYZ' ? 'Mark A–C and X–Z' : 'Mark A–E'}</span>
                    </div>

                    {q.stemPayload.passageParagraphs && (
                      <div className="rounded-lg bg-slate-50 border border-slate-200 p-3.5 text-xs leading-relaxed text-slate-800 space-y-2">
                        <div className="font-semibold">{q.stemPayload.passageTitle}</div>
                        {q.stemPayload.passageParagraphs.map((p, i) => (
                          <p key={i}>{p}</p>
                        ))}
                      </div>
                    )}

                    <p className="text-sm font-semibold text-slate-900">{q.stemPayload.prompt}</p>

                    {q.stemPayload.highlightedExcerpt && (
                      <div className="font-mono text-xs bg-slate-50 border border-slate-200 px-3 py-2 whitespace-pre-line">
                        {q.stemPayload.highlightedExcerpt}
                      </div>
                    )}

                    {q.stemPayload.nvrPanels && q.stemPayload.nvrPanels.length > 0 && (
                      <div className="flex flex-wrap gap-3 py-1">
                        {q.stemPayload.nvrPanels.map((p, i) => (
                          <NvrSvgRenderer key={i} panel={p} size={84} />
                        ))}
                      </div>
                    )}

                    <div className="flex flex-wrap gap-x-6 gap-y-2 pt-1 text-xs text-slate-800">
                      {q.optionsPayload.map((opt) => (
                        <div key={opt.code} className="inline-flex items-center gap-1.5">
                          <span className="font-mono font-bold">{opt.code}.</span>
                          {opt.nvrPanel ? (
                            <NvrSvgRenderer panel={opt.nvrPanel} size={64} />
                          ) : (
                            <span>{opt.label}</span>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* PART 2: SEPARATE-PAGE ANSWER SHEET WITH CORNER ALIGNMENT SQUARES */}
            <div className="print-page-break border-2 border-slate-900 p-6 space-y-6 bg-[#FAF9F5]">
              <div className="flex items-start justify-between gap-4">
                <FiducialSquare pattern={[1, 0, 1, 1, 0, 1, 0, 0, 1, 1, 0, 1, 0, 0, 1, 0]} />
                <div className="text-center space-y-1">
                  <div className="font-display text-lg font-bold text-slate-900">
                    Warwickshire Answer Sheet · {setLabel}
                  </div>
                  <div className="text-xs text-slate-700">
                    Draw ONE clear flat pencil line inside your chosen box: <span className="font-mono font-bold">[ — ]</span> · Rub out cleanly to change.
                  </div>
                </div>
                <FiducialSquare pattern={[0, 1, 1, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1, 1, 0, 1]} />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-2.5">
                {selectedPackQuestions.map((q, idx) => (
                  <div
                    key={q.id}
                    className="flex items-center justify-between gap-3 border-b border-slate-300 py-1.5"
                  >
                    <span className="font-mono text-xs font-bold text-slate-900 w-7 tabular-nums">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    {q.omrFormat === 'DUAL_ABC_XYZ' ? (
                      <div className="flex items-center gap-3">
                        <div className="flex items-center gap-1">
                          {['A', 'B', 'C'].map((c) => (
                            <span
                              key={c}
                              className="w-8 h-6 border border-slate-800 bg-white inline-flex items-center justify-center font-mono text-[10px] text-slate-500"
                            >
                              {c}
                            </span>
                          ))}
                        </div>
                        <span className="text-xs text-slate-400">+</span>
                        <div className="flex items-center gap-1">
                          {['X', 'Y', 'Z'].map((c) => (
                            <span
                              key={c}
                              className="w-8 h-6 border border-slate-800 bg-white inline-flex items-center justify-center font-mono text-[10px] text-slate-500"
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
                            className="w-10 h-6 border border-slate-800 bg-white inline-flex items-center justify-center font-mono text-[10px] text-slate-500"
                          >
                            {c}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>

              <div className="flex items-end justify-between pt-2">
                <FiducialSquare pattern={[1, 1, 0, 0, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1, 0, 0]} />
                <div className="text-xs text-slate-600">
                  Keep rough working on the Question Booklet—keep this Answer Sheet clean.
                </div>
                <FiducialSquare pattern={[0, 0, 1, 1, 1, 1, 0, 0, 0, 1, 0, 1, 1, 0, 1, 0]} />
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
