import type { ArcadeGameId } from '../components/SubjectDoodles.tsx';

export interface ArcadeBestScores {
  bubblePop: number;
  fishFlop: number;
  paperPlane: number;
  eraserBounce: number;
  crabSplat: number;
  flappyFish: number;
}

export interface ArcadeState {
  tokens: number;
  bestScores: ArcadeBestScores;
  totalRunsPlayed: number;
  soundMuted: boolean;
  arcadeEnabled: boolean;
  awardedSessionIds: string[];
  lastDailyBonusDate: string | null;
}

const DEFAULT_ARCADE_STATE: ArcadeState = {
  tokens: 1, // 1 starter Welcome Token so the child can try a game right away
  bestScores: {
    bubblePop: 0,
    fishFlop: 0,
    paperPlane: 0,
    eraserBounce: 0,
    crabSplat: 0,
    flappyFish: 0,
  },
  totalRunsPlayed: 0,
  soundMuted: false,
  arcadeEnabled: true,
  awardedSessionIds: [],
  lastDailyBonusDate: null,
};

function storageKey(uid: string): string {
  return `vanguard_goofy_arcade_v1_${uid || 'default'}`;
}

function todayDateKey(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate(),
  ).padStart(2, '0')}`;
}

export function loadArcadeState(uid: string): ArcadeState {
  if (typeof window === 'undefined') return { ...DEFAULT_ARCADE_STATE };
  try {
    const raw = window.localStorage.getItem(storageKey(uid));
    if (!raw) return { ...DEFAULT_ARCADE_STATE, bestScores: { ...DEFAULT_ARCADE_STATE.bestScores } };
    const parsed = JSON.parse(raw) as Partial<ArcadeState>;
    return {
      tokens: typeof parsed.tokens === 'number' && parsed.tokens >= 0 ? Math.floor(parsed.tokens) : 1,
      bestScores: {
        bubblePop: Number(parsed.bestScores?.bubblePop) || 0,
        fishFlop: Number(parsed.bestScores?.fishFlop) || 0,
        paperPlane: Number(parsed.bestScores?.paperPlane) || 0,
        eraserBounce: Number(parsed.bestScores?.eraserBounce) || 0,
        crabSplat: Number(parsed.bestScores?.crabSplat) || 0,
        flappyFish: Number(parsed.bestScores?.flappyFish) || 0,
      },
      totalRunsPlayed: Number(parsed.totalRunsPlayed) || 0,
      soundMuted: Boolean(parsed.soundMuted),
      arcadeEnabled: parsed.arcadeEnabled !== false,
      awardedSessionIds: Array.isArray(parsed.awardedSessionIds)
        ? parsed.awardedSessionIds.filter((s): s is string => typeof s === 'string').slice(-40)
        : [],
      lastDailyBonusDate: typeof parsed.lastDailyBonusDate === 'string' ? parsed.lastDailyBonusDate : null,
    };
  } catch {
    return { ...DEFAULT_ARCADE_STATE, bestScores: { ...DEFAULT_ARCADE_STATE.bestScores } };
  }
}

export function saveArcadeState(uid: string, state: ArcadeState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(storageKey(uid), JSON.stringify(state));
  } catch {
    // Ignore quota/storage errors
  }
}

export function awardSessionToken(
  uid: string,
  prev: ArcadeState,
  sessionId: string,
  count = 1,
): { next: ArcadeState; awarded: boolean } {
  if (!sessionId || prev.awardedSessionIds.includes(sessionId)) {
    return { next: prev, awarded: false };
  }
  const safeCount = Math.max(1, Math.min(5, Math.floor(count)));
  const next: ArcadeState = {
    ...prev,
    tokens: prev.tokens + safeCount,
    awardedSessionIds: [...prev.awardedSessionIds.slice(-39), sessionId],
  };
  saveArcadeState(uid, next);
  return { next, awarded: true };
}

export function awardDailyGoalBonusToken(
  uid: string,
  prev: ArcadeState,
): { next: ArcadeState; awarded: boolean } {
  const today = todayDateKey();
  if (prev.lastDailyBonusDate === today) {
    return { next: prev, awarded: false };
  }
  const next: ArcadeState = {
    ...prev,
    tokens: prev.tokens + 1,
    lastDailyBonusDate: today,
  };
  saveArcadeState(uid, next);
  return { next, awarded: true };
}

export function spendArcadeToken(
  uid: string,
  prev: ArcadeState,
): { next: ArcadeState; ok: boolean } {
  if (prev.tokens <= 0) {
    return { next: prev, ok: false };
  }
  const next: ArcadeState = {
    ...prev,
    tokens: prev.tokens - 1,
    totalRunsPlayed: prev.totalRunsPlayed + 1,
  };
  saveArcadeState(uid, next);
  return { next, ok: true };
}

export function recordArcadeScore(
  uid: string,
  prev: ArcadeState,
  gameId: ArcadeGameId,
  score: number,
): { next: ArcadeState; isNewBest: boolean } {
  const currentBest = prev.bestScores[gameId] ?? 0;
  const cleanScore = Math.max(0, Math.round(score));
  const isNewBest = cleanScore > currentBest;
  if (!isNewBest) {
    return { next: prev, isNewBest: false };
  }
  const next: ArcadeState = {
    ...prev,
    bestScores: {
      ...prev.bestScores,
      [gameId]: cleanScore,
    },
  };
  saveArcadeState(uid, next);
  return { next, isNewBest: true };
}

export function updateArcadePreferences(
  uid: string,
  prev: ArcadeState,
  patch: Partial<Pick<ArcadeState, 'soundMuted' | 'arcadeEnabled'>>,
): ArcadeState {
  const next: ArcadeState = { ...prev, ...patch };
  saveArcadeState(uid, next);
  return next;
}
