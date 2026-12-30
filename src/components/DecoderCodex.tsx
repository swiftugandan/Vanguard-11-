import React, { useMemo, useState } from 'react';
import { CheckCircle2, GraduationCap, Lock, Play, Search } from 'lucide-react';
import { ALL_48_SKILLS, type CodexNodeMeta } from '../data/codexCatalog.ts';
import type { DomainCode, SkillMasteryDTO } from '../types/vanguard.ts';
import { DoodleBuddy } from './DoodleBuddy.tsx';

interface DecoderCodexProps {
  skillMastery: SkillMasteryDTO[];
  onDrillArchetype: (archetypeCode: string) => void;
  onOpenTutorLesson: (archetypeCode: string) => void;
}

type CodexFilter = 'ALL' | 'ENG_4' | 'VR_24' | 'MATH_5' | 'NVR_2D_9' | 'SPATIAL_3D_6';

const DOMAIN_SHORT_LABELS: Record<DomainCode, string> = {
  ENGLISH: 'English',
  VR: 'Words',
  MATHS: 'Maths',
  NVR_SPATIAL: 'Shapes',
};

export const DecoderCodex: React.FC<DecoderCodexProps> = ({
  skillMastery,
  onDrillArchetype,
  onOpenTutorLesson,
}) => {
  const [filter, setFilter] = useState<CodexFilter>('ALL');
  const [search, setSearch] = useState('');
  const [selectedNode, setSelectedNode] = useState<CodexNodeMeta | null>(ALL_48_SKILLS[0]);

  const masteryByCode = useMemo(
    () => new Map(skillMastery.map((m) => [m.skillCode, m])),
    [skillMastery],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return ALL_48_SKILLS.filter((node) => {
      if (filter !== 'ALL' && node.subGroup !== filter) return false;
      if (q && !node.name.toLowerCase().includes(q) && !node.shortcut.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [filter, search]);

  const unlockedTotal = ALL_48_SKILLS.filter(
    (n) => masteryByCode.get(n.code)?.codexUnlocked,
  ).length;

  const selectedMastery = selectedNode ? masteryByCode.get(selectedNode.code) : undefined;
  const selectedUnlocked = Boolean(selectedMastery?.codexUnlocked);

  return (
    <div className="mx-auto max-w-[1120px] px-4 sm:px-6 py-6 sm:py-8 space-y-8">
      {/* Header Banner with Detective Stick-Figure Buddy */}
      <div className="sketch-card rounded-2xl bg-[#E0F2FE] p-6 sm:p-7 flex flex-wrap items-center justify-between gap-6">
        <div className="flex items-center gap-4">
          <DoodleBuddy mood="search" size={74} />
          <div className="space-y-1">
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              Skill Guide
            </h1>
            <p className="text-sm text-slate-700">
              Step-by-step tutor lessons &amp; quick tricks for all 48 Warwickshire GL skills ·{' '}
              <span className="font-mono text-slate-900 font-bold tabular-nums">
                {unlockedTotal} of 48 unlocked
              </span>
            </p>
          </div>
        </div>

        {/* Sketchbook Filter Tabs + Search */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-white border-2 border-[#1E293B]">
            {(
              [
                ['ALL', 'All'],
                ['ENG_4', 'English'],
                ['VR_24', 'Word Puzzles'],
                ['MATH_5', 'Maths'],
                ['NVR_2D_9', '2D Shapes'],
                ['SPATIAL_3D_6', '3D Shapes'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  filter === key
                    ? 'bg-[#FEF9C3] text-slate-900 border border-[#1E293B]'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Find a skill..."
              className="rounded-xl border-2 border-[#1E293B] bg-white pl-9 pr-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none"
            />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Sketchbook Skill Cards */}
        <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
          {filtered.length === 0 ? (
            <div className="col-span-full sketch-card rounded-2xl bg-white p-8 text-center text-sm text-slate-600">
              No skills match “{search}”. Try clearing your search.
            </div>
          ) : (
            filtered.map((node) => {
              const m = masteryByCode.get(node.code);
              const unlocked = Boolean(m?.codexUnlocked);
              const pPct = Math.round((m?.pLearned ?? 0.35) * 100);
              const isSelected = selectedNode?.code === node.code;

              return (
                <button
                  key={node.code}
                  type="button"
                  onClick={() => setSelectedNode(node)}
                  className={`text-left rounded-2xl p-5 transition-all cursor-pointer space-y-3 border-2 ${
                    isSelected
                      ? 'border-[#1E293B] bg-[#FEF9C3] shadow-[3px_3px_0_#1E293B]'
                      : 'border-[#1E293B] bg-white shadow-[2px_2px_0_#1E293B] hover:-translate-y-0.5'
                  }`}
                >
                  <div className="flex items-center justify-between text-[11px] text-slate-600 font-mono tabular-nums">
                    <span className="font-bold">#{String(node.number).padStart(2, '0')}</span>
                    {unlocked ? (
                      <span className="inline-flex items-center gap-1 text-emerald-700 font-sans font-bold">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Unlocked
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-slate-400 font-sans">
                        <Lock className="w-3 h-3" /> Locked
                      </span>
                    )}
                  </div>

                  <h3 className="font-display text-sm font-bold text-slate-900 leading-snug">
                    {node.name}
                  </h3>

                  <div className="space-y-1.5 pt-1">
                    <div className="h-2 w-full rounded-full bg-slate-100 border border-[#1E293B] overflow-hidden">
                      <div
                        className={`h-full rounded-full ${unlocked ? 'bg-emerald-500' : 'bg-[#0284C7]'}`}
                        style={{ width: `${pPct}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-slate-600">
                      <span>{DOMAIN_SHORT_LABELS[node.domain]}</span>
                      <span className="font-mono tabular-nums">~{node.targetSeconds}s</span>
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Right: Sketchbook Tip Card */}
        <aside className="lg:col-span-4 lg:sticky lg:top-20 sketch-card rounded-2xl bg-white p-7 space-y-6">
          {selectedNode ? (
            <>
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs text-slate-600 font-mono tabular-nums">
                  <span>Tip {selectedNode.number} of 48</span>
                  <span>Aim for ~{selectedNode.targetSeconds}s</span>
                </div>
                <h2 className="font-display text-2xl font-bold text-slate-900">
                  {selectedNode.name}
                </h2>
              </div>

              <div className="rounded-xl bg-[#FEFCE8] border-2 border-[#1E293B] p-5 space-y-2">
                <div className="text-xs font-bold text-[#0284C7]">Quick Trick</div>
                <p className="text-[15px] text-slate-900 leading-relaxed font-medium">
                  {selectedNode.shortcut}
                </p>
                {!selectedUnlocked && (
                  <p className="text-xs text-slate-600 pt-2 border-t border-amber-200">
                    Get one right in practice to tick this tip off your guide!
                  </p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-4 text-xs">
                <div className="rounded-xl bg-[#FDFBF4] border-2 border-[#1E293B] p-4">
                  <div className="text-slate-600">Got right</div>
                  <div className="font-mono text-lg font-bold text-slate-900 tabular-nums mt-1">
                    {selectedMastery?.correctCount ?? 0} / {selectedMastery?.attemptsCount ?? 0}
                  </div>
                </div>
                <div className="rounded-xl bg-[#FDFBF4] border-2 border-[#1E293B] p-4">
                  <div className="text-slate-600">Your usual time</div>
                  <div className="font-mono text-lg font-bold text-slate-900 tabular-nums mt-1">
                    {selectedMastery?.medianSolveMs
                      ? `${Math.round(selectedMastery.medianSolveMs / 1000)}s`
                      : '—'}
                  </div>
                </div>
              </div>

              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={() => onOpenTutorLesson(selectedNode.code)}
                  className="sketch-btn-primary w-full inline-flex items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold cursor-pointer"
                >
                  <GraduationCap className="w-4 h-4" />
                  <span>Learn This Skill (2-Min Lesson)</span>
                </button>

                <button
                  type="button"
                  onClick={() => onDrillArchetype(selectedNode.code)}
                  className="sketch-btn-secondary w-full inline-flex items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-xs font-semibold cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5 text-[#0284C7]" />
                  <span>Jump Straight to Practice</span>
                </button>
              </div>
            </>
          ) : (
            <p className="text-sm text-slate-500">Pick any skill card to see its quick trick.</p>
          )}
        </aside>
      </div>
    </div>
  );
};
