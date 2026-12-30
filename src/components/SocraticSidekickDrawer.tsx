import React, { useEffect, useRef, useState } from 'react';
import { MessageSquare, Send, X } from 'lucide-react';
import { authFetch } from '../lib/firebase.ts';
import type { QuestionDTO, SocraticTurn } from '../types/vanguard.ts';
import { DoodleBuddy } from './DoodleBuddy.tsx';

interface SocraticSidekickDrawerProps {
  question: QuestionDTO;
  selectedOption: string | null;
  onClose: () => void;
}

export const SocraticSidekickDrawer: React.FC<SocraticSidekickDrawerProps> = ({
  question,
  selectedOption,
  onClose,
}) => {
  const [turns, setTurns] = useState<SocraticTurn[]>([]);
  const [currentTurn, setCurrentTurn] = useState<1 | 2 | 3>(1);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const activeReqIdRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);

  const requestCoachTurn = async (
    turnNum: 1 | 2 | 3,
    candidateMsg?: string,
    baseTurns?: SocraticTurn[],
  ) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const reqId = ++activeReqIdRef.current;

    setLoading(true);
    setError(null);
    const seedTurns = baseTurns ?? turns;
    const updatedHistory: SocraticTurn[] = candidateMsg
      ? [...seedTurns, { role: 'candidate', text: candidateMsg, turnNumber: turnNum }]
      : seedTurns;
    if (candidateMsg) {
      setTurns(updatedHistory);
      setInput('');
    }

    const timeoutId = window.setTimeout(() => controller.abort(), 15000);

    try {
      const res = await authFetch('/api/socratic', {
        method: 'POST',
        signal: controller.signal,
        body: JSON.stringify({
          questionId: question.id,
          selectedOption,
          turnNumber: turnNum,
          candidateMessage: candidateMsg ?? '',
          history: updatedHistory,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (reqId !== activeReqIdRef.current) return;

      if (!res.ok || typeof data.coachText !== 'string') {
        throw new Error(data.error || 'Coach hints are unavailable right now.');
      }

      setTurns((prev) => [
        ...prev,
        {
          role: 'coach',
          text: data.coachText,
          turnNumber: turnNum,
          quickReplies: Array.isArray(data.quickReplies) ? data.quickReplies : [],
          state: data.state,
        },
      ]);
      setCurrentTurn(turnNum);
    } catch (err: unknown) {
      if (reqId !== activeReqIdRef.current) return;
      if (err instanceof DOMException && err.name === 'AbortError') {
        setError('That took too long. Tap Try again for a fresh clue.');
      } else {
        setError(err instanceof Error ? err.message : 'Coach hints are unavailable right now.');
      }
    } finally {
      window.clearTimeout(timeoutId);
      if (reqId === activeReqIdRef.current) {
        setLoading(false);
      }
    }
  };

  useEffect(() => {
    setTurns([]);
    setCurrentTurn(1);
    requestCoachTurn(1, undefined, []);
    return () => {
      abortRef.current?.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [question.id]);

  const latestCoachTurn = [...turns].reverse().find((t) => t.role === 'coach');
  const isComplete = latestCoachTurn?.state === 'ANCHOR_COMPLETE' || currentTurn >= 3;

  const handleSend = (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || loading || isComplete) return;
    const nextTurn = Math.min(3, currentTurn + 1) as 1 | 2 | 3;
    requestCoachTurn(nextTurn, trimmed);
  };

  return (
    <div className="sketch-card rounded-2xl bg-white overflow-hidden">
      <div className="flex items-center justify-between px-5 py-3 bg-[#E0F2FE] border-b-2 border-[#1E293B]">
        <div className="flex items-center gap-2.5">
          <DoodleBuddy mood={isComplete ? 'cheer' : 'think'} size={38} />
          <span className="font-display text-sm font-bold text-slate-900">Coach Hint</span>
          <span className="text-xs font-mono text-slate-600 tabular-nums">
            · Step {currentTurn} of 3
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-2 rounded-xl hover:bg-white/70 text-slate-600 hover:text-slate-900 cursor-pointer"
          aria-label="Close coach hint"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="p-5 space-y-3.5 max-h-72 overflow-y-auto">
        {turns.map((turn, idx) => (
          <div
            key={idx}
            className={`flex ${turn.role === 'candidate' ? 'justify-end' : 'justify-start'}`}
          >
            <div
              className={`max-w-[85%] rounded-xl px-4 py-2.5 text-sm leading-relaxed ${
                turn.role === 'candidate'
                  ? 'bg-[#0284C7] text-white border-2 border-[#1E293B]'
                  : 'bg-[#FDFBF4] text-slate-900 border-2 border-[#1E293B]'
              }`}
            >
              {turn.text}
            </div>
          </div>
        ))}

        {loading && (
          <div className="flex items-center gap-2 text-xs text-slate-600">
            <MessageSquare className="w-3.5 h-3.5 text-[#0284C7]" />
            <span>Thinking of a helpful clue...</span>
          </div>
        )}

        {error && (
          <div className="rounded-xl border-2 border-red-300 bg-red-50 px-3.5 py-2.5 text-xs text-red-700 flex items-center justify-between gap-3">
            <span>{error}</span>
            <button
              type="button"
              onClick={() => requestCoachTurn(currentTurn)}
              className="font-semibold text-red-900 hover:underline cursor-pointer shrink-0"
            >
              Try again
            </button>
          </div>
        )}

        {isComplete && !loading && (
          <div className="rounded-xl border-2 border-[#1E293B] bg-[#DCFCE7] p-4 space-y-1">
            <div className="text-xs font-bold text-emerald-950">
              Remember This Trick · Answer {question.correctOption}
            </div>
            <p className="text-sm text-emerald-950 leading-relaxed">
              {question.verifiedSolution.anchorRule}
            </p>
          </div>
        )}
      </div>

      {!isComplete && !loading && (
        <div className="px-5 pb-5 pt-3 border-t-2 border-slate-200 space-y-3">
          {latestCoachTurn?.quickReplies && latestCoachTurn.quickReplies.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {latestCoachTurn.quickReplies.map((qr) => (
                <button
                  key={qr}
                  type="button"
                  onClick={() => handleSend(qr)}
                  className="sketch-btn-secondary rounded-xl px-3.5 py-2 text-xs font-semibold cursor-pointer"
                >
                  {qr}
                </button>
              ))}
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend(input);
            }}
            className="flex items-center gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Type a short reply..."
              maxLength={120}
              className="flex-1 rounded-xl border-2 border-[#1E293B] bg-white px-3.5 py-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none"
            />
            <button
              type="submit"
              disabled={!input.trim()}
              className="sketch-btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-semibold disabled:opacity-40 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Send</span>
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
