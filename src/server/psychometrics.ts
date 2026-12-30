import { createEmptyCard, fsrs, Rating, type Card } from 'ts-fsrs';
import type {
  CalibrationMode,
  DiagnosticBucket,
  DomainCode,
  QuestionDTO,
} from '../types/vanguard.ts';

const scheduler = fsrs({ enable_fuzz: false });

export const DAILY_BATTERY_CAP_SECONDS = 25 * 60; // 25 minutes (1500s) for Stages 1-3
export const STAGE_4_BATTERY_CAP_SECONDS = 15 * 60; // 15 minutes (900s) for Stage 4 Light & Fresh

export function getDailyCapSeconds(activeSeason: number): number {
  return activeSeason === 4 ? STAGE_4_BATTERY_CAP_SECONDS : DAILY_BATTERY_CAP_SECONDS;
}

export const WARWICKSHIRE_TARGET_WEIGHTS: Record<DomainCode, number> = {
  ENGLISH: 0.28,
  VR: 0.22,
  MATHS: 0.25,
  NVR_SPATIAL: 0.25,
};

/**
 * Elimination-Aware Dynamic-Guessing Elo-BKT Update (PRD §4.2)
 * P(G) = 1 / k_remaining where k_remaining reflects booklet decoy strikethroughs.
 */
export function computeEliminationAwareMasteryUpdate(params: {
  currentElo: number;
  currentPLearned: number;
  questionElo: number;
  isCorrect: boolean;
  eliminatedCount: number;
  totalOptions?: number;
  hintUsed?: boolean;
}) {
  const {
    currentElo,
    currentPLearned,
    questionElo,
    isCorrect,
    eliminatedCount,
    totalOptions = 5,
    hintUsed = false,
  } = params;

  const kRemaining = Math.max(1, Math.min(totalOptions, totalOptions - eliminatedCount));
  const pGuess = Math.min(0.65, 1 / kRemaining);
  const pSlip = 0.08;
  // Calibrated learning transit: strong on clean unassisted solves, moderated on hinted 2nd tries,
  // and minimal (0.02) on misses so repeated errors never drift mastery upward near the floor.
  const pTransit = isCorrect ? (hintUsed ? 0.06 : 0.14) : 0.02;

  const prior = Math.max(0.05, Math.min(0.98, currentPLearned));

  let posterior: number;
  if (isCorrect) {
    const effectiveSlip = hintUsed ? 0.18 : pSlip;
    const num = prior * (1 - effectiveSlip);
    const den = num + (1 - prior) * pGuess;
    posterior = den > 0 ? num / den : prior;
  } else {
    const num = prior * pSlip;
    const den = num + (1 - prior) * (1 - pGuess);
    posterior = den > 0 ? num / den : prior;
    // Partial strategic credit when candidate eliminated >= 2 decoys before hitting trap
    if (eliminatedCount >= 2) {
      posterior = Math.min(0.95, posterior + 0.03);
    }
  }

  const nextPLearned = Math.max(
    0.08,
    Math.min(0.99, posterior + (1 - posterior) * pTransit),
  );

  const expectedCorrect = 1 / (1 + Math.pow(10, (questionElo - currentElo) / 400));
  const strategicBonus = !isCorrect && eliminatedCount >= 3 ? 0.2 : 0;
  const actualScore = isCorrect ? (hintUsed ? 0.72 : 1) : strategicBonus;
  const kFactor = 28;
  const nextElo = Math.round(
    Math.max(850, Math.min(1650, currentElo + kFactor * (actualScore - expectedCorrect))),
  );

  return {
    nextElo,
    nextPLearned: Number(nextPLearned.toFixed(4)),
    pGuessUsed: Number(pGuess.toFixed(3)),
    kRemaining,
  };
}

/**
 * Latency × Error Diagnostic Taxonomy (PRD §4.2)
 */
export function classifyDiagnosticBucket(params: {
  isCorrect: boolean;
  responseTimeMs: number;
  targetSeconds: number;
  priorPLearned: number;
  placeholderUsed: boolean;
  hasKnownDistractorTrap: boolean;
}): DiagnosticBucket {
  const {
    isCorrect,
    responseTimeMs,
    targetSeconds,
    priorPLearned,
    placeholderUsed,
    hasKnownDistractorTrap,
  } = params;

  const targetMs = targetSeconds * 1000;

  if (isCorrect) {
    if (responseTimeMs > targetMs * 1.5) {
      return 'FRAGILE_SLOW_FLUENCY';
    }
    return 'CLEAN_MASTERY';
  }

  // Incorrect attempt buckets
  if (responseTimeMs < 8000) {
    return 'IMPULSIVE_TILT';
  }
  if (placeholderUsed || (priorPLearned >= 0.78 && responseTimeMs < targetMs * 0.6)) {
    return 'CARELESS_SLIP';
  }
  if (hasKnownDistractorTrap) {
    return 'CONCEPTUAL_DISTRACTOR_TRAP';
  }
  return 'CARELESS_SLIP';
}

/**
 * FSRS Glitch Forge Card Transition (FR-GAM-02)
 * - Incorrect answer: mints or resets shard locked for 48 hours.
 * - Correct timed solve on unlocked shard: advances consecutiveCleanSolves;
 *   requires 2 consecutive clean solves across SEPARATE calendar days to retire.
 */
export function computeFsrsTransition(params: {
  existing: {
    fsrsStability: number;
    fsrsDifficulty: number;
    fsrsReps: number;
    fsrsLapses: number;
    consecutiveCleanSolves: number;
    lastCleanSolveDate: string | null;
    retired: boolean;
  } | null;
  isCorrect: boolean;
  isSlow: boolean;
  todayIso: string;
}) {
  const now = new Date();
  const baseCard: Card = createEmptyCard(now);
  if (params.existing) {
    baseCard.stability = params.existing.fsrsStability;
    baseCard.difficulty = params.existing.fsrsDifficulty;
    baseCard.reps = params.existing.fsrsReps;
    baseCard.lapses = params.existing.fsrsLapses;
  }

  const rating = !params.isCorrect
    ? Rating.Again
    : params.isSlow
      ? Rating.Hard
      : Rating.Good;

  const scheduled = scheduler.repeat(baseCard, now)[rating].card;

  if (!params.isCorrect) {
    // 48-hour lock on newly minted or lapsed Glitch Shards
    const locked48h = new Date(now.getTime() + 48 * 60 * 60 * 1000);
    return {
      fsrsStability: Number(Math.max(1.5, scheduled.stability || 2.0).toFixed(3)),
      fsrsDifficulty: Number(Math.min(10, Math.max(1, scheduled.difficulty || 5.5)).toFixed(3)),
      fsrsReps: scheduled.reps,
      fsrsLapses: (params.existing?.fsrsLapses ?? 0) + 1,
      dueAt: locked48h,
      consecutiveCleanSolves: 0,
      lastCleanSolveDate: params.existing?.lastCleanSolveDate ?? null,
      retired: false,
    };
  }

  // Correct solve on an active Glitch Forge card
  const prevSolves = params.existing?.consecutiveCleanSolves ?? 0;
  const lastDate = params.existing?.lastCleanSolveDate;
  const isSeparateDay = !lastDate || lastDate !== params.todayIso;
  const nextCleanSolves = isSeparateDay ? prevSolves + 1 : Math.max(1, prevSolves);
  const retired = nextCleanSolves >= 2 && isSeparateDay && prevSolves >= 1;

  // Next due date: at least 24h later if still needing a separate-day confirmation solve
  const minTomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  const nextDue = scheduled.due > minTomorrow ? scheduled.due : minTomorrow;

  return {
    fsrsStability: Number(Math.max(2.0, scheduled.stability || 3.2).toFixed(3)),
    fsrsDifficulty: Number(Math.min(10, Math.max(1, scheduled.difficulty || 4.8)).toFixed(3)),
    fsrsReps: scheduled.reps,
    fsrsLapses: params.existing?.fsrsLapses ?? 0,
    dueAt: nextDue,
    consecutiveCleanSolves: nextCleanSolves,
    lastCleanSolveDate: params.todayIso,
    retired,
  };
}

/**
 * FSRS Word Vault Transition for 11+ Vocabulary Flash Drills.
 * - Correct recall: schedules next review via FSRS Good (min 24h), marks mastered after 3 reps & stability >= 4.0.
 * - Missed recall: resets interval to 12 hours so the word resurfaces soon without overwhelming the child.
 */
export function computeVocabFsrsTransition(params: {
  existing: {
    fsrsStability: number;
    fsrsDifficulty: number;
    fsrsReps: number;
    fsrsLapses: number;
  };
  isCorrect: boolean;
}) {
  const now = new Date();
  const baseCard: Card = createEmptyCard(now);
  baseCard.stability = params.existing.fsrsStability;
  baseCard.difficulty = params.existing.fsrsDifficulty;
  baseCard.reps = params.existing.fsrsReps;
  baseCard.lapses = params.existing.fsrsLapses;

  const rating = params.isCorrect ? Rating.Good : Rating.Again;
  const scheduled = scheduler.repeat(baseCard, now)[rating].card;

  if (!params.isCorrect) {
    const retryIn12h = new Date(now.getTime() + 12 * 60 * 60 * 1000);
    return {
      fsrsStability: Number(Math.max(1.0, scheduled.stability || 1.2).toFixed(3)),
      fsrsDifficulty: Number(Math.min(10, Math.max(1, scheduled.difficulty || 5.8)).toFixed(3)),
      fsrsReps: 0,
      fsrsLapses: params.existing.fsrsLapses + 1,
      dueAt: retryIn12h,
      mastered: false,
    };
  }

  const nextReps = params.existing.fsrsReps + 1;
  const nextStability = Number(Math.max(1.8, scheduled.stability || 2.4).toFixed(3));
  const minTomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  const nextDue = scheduled.due > minTomorrow ? scheduled.due : minTomorrow;
  const mastered = nextReps >= 3 && nextStability >= 4.0;

  return {
    fsrsStability: nextStability,
    fsrsDifficulty: Number(Math.min(10, Math.max(1, scheduled.difficulty || 4.5)).toFixed(3)),
    fsrsReps: nextReps,
    fsrsLapses: params.existing.fsrsLapses,
    dueAt: nextDue,
    mastered,
  };
}

/**
 * Agent 2 Deterministic Quest Queue Selector (PRD §3.1, §4.1)
 * Enforces:
 * - Rolling 7-day 50/25/25 domain budget (28% English, 22% VR, 25% Maths, 25% NVR/Spatial)
 * - 15% Warmup, 65% Frontier (target P(correct) ≈ 0.78), 20% Unlocked Glitch Forge
 * - Calibration ceiling (Rugby Core Tier 1 vs Stratford Stretch Tier 2)
 */
export function selectAdaptiveQuestQueue(params: {
  allQuestions: QuestionDTO[];
  masteryMap: Map<string, { studentElo: number; pLearned: number }>;
  recentDomainCounts: Record<DomainCode, number>;
  unlockedForgeQuestionIds: string[];
  calibrationMode: CalibrationMode;
  requestedCount: number;
  domainFilter?: DomainCode | null;
  archetypeFilter?: string | null;
  recentQuestionTimestamps?: Map<string, number>;
  excludeQuestionIds?: string[];
}): QuestionDTO[] {
  const {
    allQuestions,
    masteryMap,
    recentDomainCounts,
    unlockedForgeQuestionIds,
    calibrationMode,
    requestedCount,
    domainFilter,
    archetypeFilter,
    recentQuestionTimestamps,
    excludeQuestionIds,
  } = params;

  const excludedSet = new Set(excludeQuestionIds ?? []);
  const getLastSeen = (qid: string): number => recentQuestionTimestamps?.get(qid) ?? 0;

  // Deterministic-per-call light jitter map so equal-recency / close-Elo items rotate naturally
  const jitterById = new Map<string, number>();
  for (const q of allQuestions) {
    jitterById.set(q.id, (Math.random() - 0.5) * 0.08);
  }

  // Filter by explicit drill target first if requested
  if (archetypeFilter) {
    const exact = allQuestions
      .filter((q) => q.archetypeCode === archetypeFilter)
      .sort((a, b) => {
        const exA = excludedSet.has(a.id) ? 1 : 0;
        const exB = excludedSet.has(b.id) ? 1 : 0;
        if (exA !== exB) return exA - exB; // Push just-viewed worked example to the back
        const seenA = getLastSeen(a.id);
        const seenB = getLastSeen(b.id);
        if (seenA !== seenB) return seenA - seenB; // Unseen (0) first, then oldest-seen
        return (jitterById.get(a.id) ?? 0) - (jitterById.get(b.id) ?? 0);
      });
    if (exact.length > 0) {
      return exact.slice(0, requestedCount);
    }
  }

  let pool = allQuestions.filter((q) => {
    if (domainFilter && q.domain !== domainFilter) return false;
    if (q.stretchTier === 1) return true;
    // Tier 2 (Stratford Stretch): allowed when parent selects STRATFORD_STRETCH
    // OR when candidate core mastery on this node exceeds 0.85
    if (calibrationMode === 'STRATFORD_STRETCH') return true;
    const node = masteryMap.get(q.archetypeCode);
    return (node?.pLearned ?? 0.35) >= 0.85;
  });

  if (pool.length === 0) {
    pool = allQuestions;
  }

  const selected: QuestionDTO[] = [];
  const usedIds = new Set<string>();

  const takeQuestion = (q: QuestionDTO | undefined) => {
    if (q && !usedIds.has(q.id)) {
      selected.push(q);
      usedIds.add(q.id);
    }
  };

  // 1) 20% Unlocked Fix-It items (when running mixed daily practice)
  if (!domainFilter && unlockedForgeQuestionIds.length > 0) {
    const forgeTarget = Math.max(1, Math.round(requestedCount * 0.2));
    for (const qid of unlockedForgeQuestionIds) {
      if (selected.length >= forgeTarget) break;
      takeQuestion(pool.find((q) => q.id === qid));
    }
  }

  // 2) Compute domain deficits against Warwickshire 28/22/25/25 target
  const totalRecent = Math.max(
    1,
    recentDomainCounts.ENGLISH +
      recentDomainCounts.VR +
      recentDomainCounts.MATHS +
      recentDomainCounts.NVR_SPATIAL,
  );

  const domainPriority = (['ENGLISH', 'VR', 'MATHS', 'NVR_SPATIAL'] as DomainCode[]).sort((a, b) => {
    const deficitA = WARWICKSHIRE_TARGET_WEIGHTS[a] - recentDomainCounts[a] / totalRecent;
    const deficitB = WARWICKSHIRE_TARGET_WEIGHTS[b] - recentDomainCounts[b] / totalRecent;
    return deficitB - deficitA;
  });

  // 3) 15% Warmup (unseen first, then easiest items with gentle variety)
  const warmupCount = Math.max(1, Math.round(requestedCount * 0.15));
  const sortedByEasy = [...pool]
    .filter((q) => !usedIds.has(q.id))
    .sort((a, b) => {
      const seenA = getLastSeen(a.id);
      const seenB = getLastSeen(b.id);
      const unseenA = seenA === 0 ? 0 : 1;
      const unseenB = seenB === 0 ? 0 : 1;
      if (unseenA !== unseenB) return unseenA - unseenB;
      if (seenA !== seenB) return seenA - seenB;
      return (
        a.eloDifficulty +
        (jitterById.get(a.id) ?? 0) * 600 -
        (b.eloDifficulty + (jitterById.get(b.id) ?? 0) * 600)
      );
    });
  for (let i = 0; i < warmupCount && selected.length < requestedCount; i++) {
    takeQuestion(sortedByEasy[i]);
  }

  // 4) 65% Frontier targeting P(correct) ≈ 0.78 across deficit-ordered domains, strictly favouring unseen items
  let domainCursor = 0;
  let guard = 0;
  while (selected.length < requestedCount && guard < 160) {
    guard++;
    const targetDomain = domainFilter ?? domainPriority[domainCursor % domainPriority.length];
    domainCursor++;

    const candidates = pool
      .filter((q) => !usedIds.has(q.id) && q.domain === targetDomain)
      .sort((a, b) => {
        const seenA = getLastSeen(a.id);
        const seenB = getLastSeen(b.id);
        const unseenA = seenA === 0 ? 0 : 1;
        const unseenB = seenB === 0 ? 0 : 1;
        if (unseenA !== unseenB) return unseenA - unseenB;
        if (seenA !== seenB) return seenA - seenB;
        const eloA = masteryMap.get(a.archetypeCode)?.studentElo ?? 1150;
        const eloB = masteryMap.get(b.archetypeCode)?.studentElo ?? 1150;
        const pA = 1 / (1 + Math.pow(10, (a.eloDifficulty - eloA) / 400));
        const pB = 1 / (1 + Math.pow(10, (b.eloDifficulty - eloB) / 400));
        const scoreA = Math.abs(pA - 0.78) + (jitterById.get(a.id) ?? 0);
        const scoreB = Math.abs(pB - 0.78) + (jitterById.get(b.id) ?? 0);
        return scoreA - scoreB;
      });

    if (candidates.length > 0) {
      takeQuestion(candidates[0]);
    } else {
      // Fallback to any unused question in pool (unseen first)
      const remaining = pool
        .filter((q) => !usedIds.has(q.id))
        .sort((a, b) => getLastSeen(a.id) - getLastSeen(b.id))[0];
      if (!remaining) break;
      takeQuestion(remaining);
    }
  }

  return selected;
}

/**
 * Computes Parent-Only Warwickshire Standardised Age Score (SAS) Projection Band
 * Strictly isolated to Parent Co-Pilot endpoints — never returned to Candidate Hub!
 */
export function computeParentReadinessEstimate(params: {
  masteryRows: Array<{ domain: string; studentElo: number; pLearned: number }>;
  calibrationMode: CalibrationMode;
}) {
  const byDomain: Record<DomainCode, number[]> = {
    ENGLISH: [],
    VR: [],
    MATHS: [],
    NVR_SPATIAL: [],
  };

  for (const row of params.masteryRows) {
    const d = row.domain as DomainCode;
    if (byDomain[d]) {
      byDomain[d].push(row.pLearned);
    }
  }

  const avg = (arr: number[]) =>
    arr.length > 0 ? arr.reduce((a, b) => a + b, 0) / arr.length : 0.45;

  const verbalScore = avg(byDomain.ENGLISH) * 0.56 + avg(byDomain.VR) * 0.44;
  const mathsScore = avg(byDomain.MATHS);
  const nvrScore = avg(byDomain.NVR_SPATIAL);

  // Warwickshire combined composite (50% Verbal/English, 25% Maths, 25% NVR)
  const composite = verbalScore * 0.5 + mathsScore * 0.25 + nvrScore * 0.25;
  // Illustrative readiness scale aligned with Warwickshire AQS bands (180–265)
  const projectedAqs = Math.round(178 + composite * 78);

  const targetBand =
    params.calibrationMode === 'STRATFORD_STRETCH'
      ? { label: 'Stratford Stretch (Alcester / K.E.S.)', min: 225, max: 239 }
      : { label: 'Rugby Baseline (Ashlawn / Lawrence Sheriff)', min: 208, max: 213 };

  return {
    projectedAqs,
    targetBand,
    domainReadiness: {
      englishPct: Math.round(avg(byDomain.ENGLISH) * 100),
      vrPct: Math.round(avg(byDomain.VR) * 100),
      mathsPct: Math.round(avg(byDomain.MATHS) * 100),
      nvrSpatialPct: Math.round(avg(byDomain.NVR_SPATIAL) * 100),
    },
  };
}
