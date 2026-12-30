import React from 'react';
import { Clock, Play, RotateCcw } from 'lucide-react';
import type { DomainCode, GlitchShardDTO } from '../types/vanguard.ts';
import { DoodleBuddy } from './DoodleBuddy.tsx';

interface GlitchForgeProps {
  shards: GlitchShardDTO[];
  onLaunchForgeRun: (questionIds?: string[]) => void;
  busy?: boolean;
}

const DOMAIN_NAMES: Record<DomainCode, string> = {
  ENGLISH: 'English',
  VR: 'Verbal Puzzles',
  MATHS: 'Maths',
  NVR_SPATIAL: 'Shapes & 3D',
};

export const GlitchForge: React.FC<GlitchForgeProps> = ({
  shards,
  onLaunchForgeRun,
  busy = false,
}) => {
  const readyShards = shards.filter((s) => s.isUnlocked);
  const waitingShards = shards.filter((s) => !s.isUnlocked);

  return (
    <div className="mx-auto max-w-[1120px] px-6 py-8 space-y-10">
      <div className="sketch-card rounded-2xl bg-[#FEF9C3] p-6 sm:p-8 flex flex-wrap items-center justify-between gap-6">
        <div className="flex items-center gap-5">
          <DoodleBuddy mood={readyShards.length > 0 ? 'fix' : 'cheer'} size={76} />
          <div className="space-y-1.5">
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              Fix-It List
            </h1>
            <p className="text-sm text-slate-700 max-w-xl">
              Retry tricky questions after two days for double points. Get one right twice on separate days to clear it for good!
            </p>
          </div>
        </div>

        <button
          type="button"
          disabled={busy || readyShards.length === 0}
          onClick={() => onLaunchForgeRun(readyShards.map((s) => s.questionId))}
          className="sketch-btn-primary inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold cursor-pointer disabled:opacity-40 whitespace-nowrap shrink-0"
        >
          <RotateCcw className="w-4 h-4" />
          <span>Retry Ready Questions ({readyShards.length})</span>
        </button>
      </div>

      {/* Ready to Retry */}
      <section className="space-y-5">
        <div className="flex items-center justify-between border-b-2 border-[#1E293B] pb-3">
          <h2 className="font-display text-lg font-bold text-slate-900">
            Ready to Retry (Double Points)
          </h2>
          <span className="font-mono text-xs font-semibold text-slate-600 tabular-nums">
            {readyShards.length} ready
          </span>
        </div>

        {readyShards.length === 0 ? (
          <div className="sketch-card rounded-2xl bg-white p-10 text-center space-y-3">
            <div className="flex justify-center">
              <DoodleBuddy mood="cheer" size={76} />
            </div>
            <p className="font-display text-lg font-bold text-slate-900">All caught up!</p>
            <p className="text-sm text-slate-600 max-w-md mx-auto">
              No questions are ready to retry right now. Any waiting questions below will open in two days.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {readyShards.map((shard) => (
              <div
                key={shard.questionId}
                className="sketch-card rounded-2xl bg-white p-6 flex flex-col justify-between space-y-5"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between text-xs text-slate-600">
                    <span className="font-bold text-amber-800">
                      {DOMAIN_NAMES[shard.domain] ?? shard.domain}
                    </span>
                    <span className="font-mono tabular-nums">
                      {shard.consecutiveCleanSolves} of 2 cleared
                    </span>
                  </div>
                  <h3 className="font-display text-base font-bold text-slate-900">
                    {shard.archetypeName}
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed line-clamp-3">
                    {shard.promptPreview}
                  </p>
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-slate-200">
                  <span className="text-xs font-bold text-amber-800 font-mono tabular-nums">
                    +60 pts
                  </span>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => onLaunchForgeRun([shard.questionId])}
                    className="sketch-btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5" />
                    <span>Retry Now</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Waiting to Unlock */}
      <section className="space-y-5">
        <div className="flex items-center justify-between border-b-2 border-[#1E293B] pb-3">
          <h2 className="font-display text-lg font-bold text-slate-900">
            Resting Before Next Try
          </h2>
          <span className="font-mono text-xs font-semibold text-slate-600 tabular-nums">
            {waitingShards.length} waiting
          </span>
        </div>

        {waitingShards.length === 0 ? (
          <p className="text-sm text-slate-600">No questions are waiting right now.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {waitingShards.map((shard) => (
              <div
                key={shard.questionId}
                className="rounded-2xl border-2 border-dashed border-slate-400 bg-white/80 p-6 space-y-3"
              >
                <div className="flex items-center justify-between text-xs text-slate-600">
                  <span className="font-semibold">{DOMAIN_NAMES[shard.domain] ?? shard.domain}</span>
                  <span className="inline-flex items-center gap-1 font-mono tabular-nums text-[#0284C7] font-semibold">
                    <Clock className="w-3.5 h-3.5" />
                    Ready in {shard.hoursUntilUnlock}h
                  </span>
                </div>
                <h3 className="font-display text-base font-bold text-slate-800">
                  {shard.archetypeName}
                </h3>
                <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                  {shard.promptPreview}
                </p>
                <div className="text-xs text-slate-500 font-mono tabular-nums pt-2 border-t border-slate-200">
                  Cleared {shard.consecutiveCleanSolves} of 2 times
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
