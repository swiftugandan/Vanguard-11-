import crypto from 'crypto';
import { and, desc, eq, gte, sql } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  attempts,
  candidateProfiles,
  glitchForgeCards,
  omrScans,
  questions,
  registrationMilestones,
  skillMastery,
  users,
  vocabVaultCards,
} from '../db/schema.ts';
import {
  ALL_48_SKILLS,
  DEFAULT_WARWICKSHIRE_MILESTONES,
} from '../data/codexCatalog.ts';
import { CURATED_EXPANSION_BANK } from '../data/curatedExpansionBank.ts';
import {
  buildInitialGeneratedQuestions,
  generateFreshVariant,
  hasGeneratorForArchetype,
} from '../data/questionGenerators.ts';
import { VERIFIED_QUESTION_BANK } from '../data/verifiedQuestionBank.ts';
import {
  findGlossaryEntry,
  STARTER_WORD_KEYS,
  VOCAB_GLOSSARY,
} from '../data/vocabGlossary.ts';
import {
  LINKED_PASSAGE_CATALOG,
  WARWICKSHIRE_EXTRA_PACK_QUESTIONS,
} from '../data/warwickshirePacks.ts';
import {
  classifyDiagnosticBucket,
  computeEliminationAwareMasteryUpdate,
  computeFsrsTransition,
  computeParentReadinessEstimate,
  computeVocabFsrsTransition,
  getDailyCapSeconds,
  selectAdaptiveQuestQueue,
} from './psychometrics.ts';
import type {
  CalibrationMode,
  DomainCode,
  QuestionDTO,
  SourceMode,
  VocabVaultCardDTO,
} from '../types/vanguard.ts';

let questionBankSeeded = false;
let questionBankSeedInFlight: Promise<void> | null = null;
let cachedCombinedBank: QuestionDTO[] | null = null;
const bootstrapInFlight = new Map<
  string,
  Promise<{
    user: typeof users.$inferSelect;
    profile: typeof candidateProfiles.$inferSelect;
  }>
>();

function getCombinedSeedBank(): QuestionDTO[] {
  if (!cachedCombinedBank) {
    cachedCombinedBank = [
      ...VERIFIED_QUESTION_BANK,
      ...CURATED_EXPANSION_BANK,
      ...WARWICKSHIRE_EXTRA_PACK_QUESTIONS,
      ...buildInitialGeneratedQuestions(4),
    ];
  }
  return cachedCombinedBank;
}

export function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

/**
 * Counts Monday–Friday weekdays strictly between two YYYY-MM-DD dates.
 */
function countMissedWeekdaysBetween(earlierIso: string, laterIso: string): number {
  const start = new Date(`${earlierIso}T00:00:00Z`);
  const end = new Date(`${laterIso}T00:00:00Z`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end <= start) {
    return 0;
  }
  let missed = 0;
  const cursor = new Date(start.getTime() + 24 * 60 * 60 * 1000);
  while (cursor < end) {
    const day = cursor.getUTCDay(); // 0=Sun, 6=Sat
    if (day >= 1 && day <= 5) {
      missed++;
    }
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return missed;
}

export function computeNextStreak(
  prevStreak: number,
  lastSessionDate: string | null,
  todayIso: string,
): number {
  if (!lastSessionDate) return 1;
  if (lastSessionDate === todayIso) return Math.max(1, prevStreak);
  if (lastSessionDate > todayIso) return Math.max(1, prevStreak);
  const missedWeekdays = countMissedWeekdaysBetween(lastSessionDate, todayIso);
  if (missedWeekdays === 0) {
    return Math.max(0, prevStreak) + 1;
  }
  return 1;
}

/**
 * Server-side salted scrypt PIN hashing (4-digit Parent Co-Pilot PIN)
 */
export function hashPin(pin: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(pin, salt, 32).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPinHash(pin: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const derived = crypto.scryptSync(pin, salt, 32);
  const storedBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

/**
 * Batch-upserts verified questions into PostgreSQL in fast 40-row chunks.
 */
export async function upsertQuestionsBatch(list: QuestionDTO[]): Promise<void> {
  const CHUNK_SIZE = 40;
  for (let i = 0; i < list.length; i += CHUNK_SIZE) {
    const chunk = list.slice(i, i + CHUNK_SIZE).map((q) => ({
      id: q.id,
      domain: q.domain,
      archetypeCode: q.archetypeCode,
      archetypeName: q.archetypeName,
      stretchTier: q.stretchTier,
      targetSeconds: q.targetSeconds,
      omrFormat: q.omrFormat,
      stemPayload: q.stemPayload,
      optionsPayload: q.optionsPayload,
      correctOption: q.correctOption,
      verifiedSolution: q.verifiedSolution,
      distractorMap: q.distractorMap,
      eloDifficulty: q.eloDifficulty,
    }));

    await db
      .insert(questions)
      .values(chunk)
      .onConflictDoUpdate({
        target: questions.id,
        set: {
          domain: sql`excluded.domain`,
          archetypeCode: sql`excluded.archetype_code`,
          archetypeName: sql`excluded.archetype_name`,
          stretchTier: sql`excluded.stretch_tier`,
          targetSeconds: sql`excluded.target_seconds`,
          omrFormat: sql`excluded.omr_format`,
          stemPayload: sql`excluded.stem_payload`,
          optionsPayload: sql`excluded.options_payload`,
          correctOption: sql`excluded.correct_option`,
          verifiedSolution: sql`excluded.verified_solution`,
          distractorMap: sql`excluded.distractor_map`,
          eloDifficulty: sql`excluded.elo_difficulty`,
        },
      });
  }
}

/**
 * Seeds the complete verified question bank (curated + generated variants) idempotently into PostgreSQL.
 * Uses a single-flight lock and only upserts missing rows to avoid concurrent write-lock contention on cold starts.
 */
export async function ensureQuestionBankSeeded(): Promise<void> {
  if (questionBankSeeded) return;
  if (questionBankSeedInFlight) {
    await questionBankSeedInFlight;
    return;
  }

  const runSeed = async () => {
    const bank = getCombinedSeedBank();
    const existingRows = await db.select({ id: questions.id }).from(questions);
    const existingIds = new Set(existingRows.map((r) => r.id));
    const missing = bank.filter((q) => !existingIds.has(q.id));

    if (missing.length > 0) {
      await upsertQuestionsBatch(missing);
    }
    questionBankSeeded = true;
  };

  questionBankSeedInFlight = runSeed();
  try {
    await questionBankSeedInFlight;
  } catch (error) {
    console.error('Failed to seed verified question bank:', error);
    throw new Error('Could not prepare the practice questions right now.', { cause: error });
  } finally {
    questionBankSeedInFlight = null;
  }
}

/**
 * Atomically upserts user and initializes a clean Day-1 Student Profile
 * (Stage 1 Learn the Tricks + Rugby Target), all 48 skills at baseline, and unchecked 2027 key dates.
 * Deduplicates concurrent calls per UID so parallel API requests never race on first login.
 */
export async function getOrBootstrapUser(
  uid: string,
  email: string,
  options?: { seedQuestions?: boolean },
) {
  const shouldSeedQuestions = options?.seedQuestions !== false;

  const runBootstrap = async () => {
    if (shouldSeedQuestions) {
      await ensureQuestionBankSeeded();
    }

    const existingUsers = await db.select().from(users).where(eq(users.uid, uid));
    let user = existingUsers[0];
    if (!user || user.email !== email) {
      const userRows = await db
        .insert(users)
        .values({ uid, email })
        .onConflictDoUpdate({
          target: users.uid,
          set: { email },
        })
        .returning();
      user = userRows[0];
    }

    const existingProfiles = await db
      .select()
      .from(candidateProfiles)
      .where(eq(candidateProfiles.userId, user.id));

    let profile = existingProfiles[0];
    if (!profile) {
      const today = todayIsoDate();
      const inserted = await db
        .insert(candidateProfiles)
        .values({
          userId: user.id,
          callsign: 'Vanguard-01',
          activeSeason: 1,
          calibrationMode: 'RUGBY_BASELINE',
          parentPinHash: null,
          parentPinConfigured: false,
          xpCipher: 0,
          xpSpatial: 0,
          xpEngine: 0,
          xpChronicle: 0,
          dailyActiveSeconds: 0,
          dailyDate: today,
          restedBonusArmed: false,
          restedBonusActiveDate: null,
          streakDays: 0,
          lastSessionDate: null,
        })
        .onConflictDoNothing()
        .returning();

      profile =
        inserted[0] ??
        (
          await db
            .select()
            .from(candidateProfiles)
            .where(eq(candidateProfiles.userId, user.id))
        )[0];

      // Bootstrap all 48 skills cleanly at Day-1 baseline
      const initialNodes = ALL_48_SKILLS.map((n) => ({
        userId: user.id,
        skillCode: n.code,
        domain: n.domain,
        studentElo: 1150,
        pLearned: 0.35,
        medianSolveMs: null,
        attemptsCount: 0,
        correctCount: 0,
        codexUnlocked: false,
      }));

      await db.insert(skillMastery).values(initialNodes).onConflictDoNothing();

      // Bootstrap Warwickshire 2027 Key Dates cleanly unchecked
      await db
        .insert(registrationMilestones)
        .values(
          DEFAULT_WARWICKSHIRE_MILESTONES.map((m) => ({
            userId: user.id,
            ...m,
            completed: false,
          })),
        )
        .onConflictDoNothing();
    }

    // Reset daily battery cleanly when calendar date rolls over & expire missed weekday streak
    const today = todayIsoDate();
    if (profile && profile.dailyDate !== today) {
      const restedActive = profile.restedBonusArmed ? today : profile.restedBonusActiveDate;
      const missedWeekdays = profile.lastSessionDate
        ? countMissedWeekdaysBetween(profile.lastSessionDate, today)
        : 0;
      const nextStreakDays = missedWeekdays > 0 ? 0 : profile.streakDays;
      const updated = await db
        .update(candidateProfiles)
        .set({
          dailyActiveSeconds: 0,
          dailyDate: today,
          restedBonusArmed: false,
          restedBonusActiveDate: restedActive,
          streakDays: nextStreakDays,
          updatedAt: new Date(),
        })
        .where(eq(candidateProfiles.userId, user.id))
        .returning();
      profile = updated[0] ?? profile;
    }

    return { user, profile };
  };

  try {
    const existing = bootstrapInFlight.get(uid);
    if (existing) {
      const result = await existing;
      if (shouldSeedQuestions) {
        await ensureQuestionBankSeeded();
      }
      return result;
    }

    const promise = runBootstrap();
    bootstrapInFlight.set(uid, promise);
    try {
      return await promise;
    } finally {
      bootstrapInFlight.delete(uid);
    }
  } catch (error) {
    console.error('Database user bootstrap failed:', error);
    throw new Error('Failed to load candidate profile.', { cause: error });
  }
}

export async function fetchAllQuestions(): Promise<QuestionDTO[]> {
  try {
    await ensureQuestionBankSeeded();
    const rows = await db.select().from(questions);
    return rows.map((r) => ({
      id: r.id,
      domain: r.domain as DomainCode,
      archetypeCode: r.archetypeCode,
      archetypeName: r.archetypeName,
      stretchTier: r.stretchTier,
      targetSeconds: r.targetSeconds,
      omrFormat: r.omrFormat as 'SINGLE_A_E' | 'DUAL_ABC_XYZ',
      stemPayload: r.stemPayload as QuestionDTO['stemPayload'],
      optionsPayload: r.optionsPayload as QuestionDTO['optionsPayload'],
      correctOption: r.correctOption,
      verifiedSolution: r.verifiedSolution as QuestionDTO['verifiedSolution'],
      distractorMap: r.distractorMap as QuestionDTO['distractorMap'],
      eloDifficulty: r.eloDifficulty,
    }));
  } catch (error) {
    console.error('Failed to fetch questions:', error);
    throw new Error('Could not load question bank.', { cause: error });
  }
}

export async function getWeeklyDomainBalance(userId: number) {
  try {
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const recentRows = await db
      .select({
        domain: attempts.domain,
        count: sql<number>`count(*)::int`,
      })
      .from(attempts)
      .where(and(eq(attempts.userId, userId), gte(attempts.createdAt, sevenDaysAgo)))
      .groupBy(attempts.domain);

    const counts: Record<DomainCode, number> = {
      ENGLISH: 0,
      VR: 0,
      MATHS: 0,
      NVR_SPATIAL: 0,
    };

    for (const r of recentRows) {
      const d = r.domain as DomainCode;
      if (d in counts) counts[d] = r.count;
    }

    const total = counts.ENGLISH + counts.VR + counts.MATHS + counts.NVR_SPATIAL;
    if (total === 0) {
      // Baseline seeded XP distribution reflects balanced start
      return {
        counts,
        englishPct: 28,
        vrPct: 22,
        verbalTotalPct: 50,
        mathsPct: 25,
        nvrSpatialPct: 25,
        totalAttempts: 0,
      };
    }

    const englishPct = Math.round((counts.ENGLISH / total) * 100);
    const vrPct = Math.round((counts.VR / total) * 100);
    const mathsPct = Math.round((counts.MATHS / total) * 100);
    const nvrSpatialPct = Math.max(0, 100 - englishPct - vrPct - mathsPct);

    return {
      counts,
      englishPct,
      vrPct,
      verbalTotalPct: englishPct + vrPct,
      mathsPct,
      nvrSpatialPct,
      totalAttempts: total,
    };
  } catch (error) {
    console.error('Failed to compute weekly balance:', error);
    throw new Error('Could not compute weekly balance.', { cause: error });
  }
}

export async function getHubState(userId: number) {
  try {
    const [profileRow] = await db
      .select()
      .from(candidateProfiles)
      .where(eq(candidateProfiles.userId, userId));

    const masteryRows = await db
      .select()
      .from(skillMastery)
      .where(eq(skillMastery.userId, userId));

    const forgeRows = await db
      .select({
        card: glitchForgeCards,
        question: questions,
      })
      .from(glitchForgeCards)
      .innerJoin(questions, eq(glitchForgeCards.questionId, questions.id))
      .where(and(eq(glitchForgeCards.userId, userId), eq(glitchForgeCards.retired, false)))
      .orderBy(glitchForgeCards.dueAt);

    const vocabRows = await db
      .select()
      .from(vocabVaultCards)
      .where(eq(vocabVaultCards.userId, userId))
      .orderBy(vocabVaultCards.dueAt);

    if (!profileRow) {
      throw new Error('Candidate profile not found after bootstrap.');
    }

    const balance = await getWeeklyDomainBalance(userId);
    const nowMs = Date.now();
    const today = todayIsoDate();
    const vocabDueCount = vocabRows.filter((v) => new Date(v.dueAt).getTime() <= nowMs).length;
    const vocabMasteredCount = vocabRows.filter((v) => v.mastered).length;
    const vocabCards = vocabRows
      .map((r) => toVocabCardDTO(r, nowMs))
      .filter((x): x is VocabVaultCardDTO => x !== null);

    return {
      profile: {
        callsign: profileRow.callsign,
        activeSeason: profileRow.activeSeason,
        calibrationMode: profileRow.calibrationMode as CalibrationMode,
        parentPinConfigured: profileRow.parentPinConfigured,
        xpCipher: profileRow.xpCipher,
        xpSpatial: profileRow.xpSpatial,
        xpEngine: profileRow.xpEngine,
        xpChronicle: profileRow.xpChronicle,
        dailyActiveSeconds: profileRow.dailyActiveSeconds,
        dailyCapSeconds: getDailyCapSeconds(profileRow.activeSeason),
        restedBonusArmed: profileRow.restedBonusArmed,
        restedBonusActive: profileRow.restedBonusActiveDate === today,
        streakDays: profileRow.streakDays,
        weeklyBalance: {
          englishPct: balance.englishPct,
          vrPct: balance.vrPct,
          verbalTotalPct: balance.verbalTotalPct,
          mathsPct: balance.mathsPct,
          nvrSpatialPct: balance.nvrSpatialPct,
          totalAttempts: balance.totalAttempts,
        },
      },
      vocabSummary: {
        savedCount: vocabRows.length,
        dueCount: vocabDueCount,
        masteredCount: vocabMasteredCount,
      },
      vocabCards,
      skillMastery: masteryRows.map((m) => ({
        skillCode: m.skillCode,
        domain: m.domain as DomainCode,
        studentElo: m.studentElo,
        pLearned: m.pLearned,
        medianSolveMs: m.medianSolveMs,
        attemptsCount: m.attemptsCount,
        correctCount: m.correctCount,
        codexUnlocked: m.codexUnlocked,
      })),
      glitchShards: forgeRows.map(({ card, question }) => {
        const dueDate = new Date(card.dueAt);
        const dueMs = dueDate.getTime();
        const isUnlocked = dueMs <= nowMs;
        const hoursUntilUnlock = isUnlocked
          ? 0
          : Math.max(1, Math.ceil((dueMs - nowMs) / (1000 * 60 * 60)));
        const stem = question.stemPayload as QuestionDTO['stemPayload'] | null;
        return {
          questionId: card.questionId,
          domain: question.domain as DomainCode,
          archetypeCode: question.archetypeCode,
          archetypeName: question.archetypeName,
          promptPreview: String(stem?.prompt ?? '').slice(0, 105),
          fsrsStability: card.fsrsStability,
          fsrsDifficulty: card.fsrsDifficulty,
          dueAt: dueDate.toISOString(),
          isUnlocked,
          hoursUntilUnlock,
          consecutiveCleanSolves: card.consecutiveCleanSolves,
          lastCleanSolveDate: card.lastCleanSolveDate,
          retired: card.retired,
        };
      }),
    };
  } catch (error) {
    console.error('Failed to fetch Hub state:', error);
    throw new Error('Could not load your home page right now.', { cause: error });
  }
}

/**
 * Swaps a Fix-It List question for a fresh unseen sibling variant of the SAME skill
 * (minting a fresh deterministic variant for algorithmic/visual skills when needed)
 * so spaced retries verify genuine skill transfer rather than rote memorisation.
 */
async function resolveSiblingVariantForFixIt(
  origQ: QuestionDTO,
  allQuestions: QuestionDTO[],
  recentQuestionTimestamps: Map<string, number>,
  usedSiblingIds: Set<string>,
): Promise<QuestionDTO> {
  const candidates = allQuestions
    .filter(
      (q) =>
        q.archetypeCode === origQ.archetypeCode &&
        q.id !== origQ.id &&
        !usedSiblingIds.has(q.id),
    )
    .sort((a, b) => {
      const seenA = recentQuestionTimestamps.get(a.id) ?? 0;
      const seenB = recentQuestionTimestamps.get(b.id) ?? 0;
      if (seenA !== seenB) return seenA - seenB;
      return Math.abs(a.eloDifficulty - origQ.eloDifficulty) - Math.abs(b.eloDifficulty - origQ.eloDifficulty);
    });

  // Prefer an unseen sibling already in PostgreSQL
  const unseenExisting = candidates.find((c) => !recentQuestionTimestamps.has(c.id));
  if (unseenExisting) {
    usedSiblingIds.add(unseenExisting.id);
    return {
      ...unseenExisting,
      linkedForgeQuestionId: origQ.id,
      isSiblingRetry: true,
    };
  }

  // If this skill has a deterministic procedural generator, mint a brand-new unseen variant!
  if (hasGeneratorForArchetype(origQ.archetypeCode)) {
    let maxVariant = 4;
    for (const q of allQuestions) {
      if (q.archetypeCode !== origQ.archetypeCode) continue;
      const m = /-V(\d+)$/.exec(q.id);
      if (m) {
        const num = Number(m[1]);
        if (num > maxVariant) maxVariant = num;
      }
    }
    const fresh = generateFreshVariant(origQ.archetypeCode, maxVariant + 1);
    if (fresh) {
      await upsertQuestionsBatch([fresh]);
      allQuestions.push(fresh);
      usedSiblingIds.add(fresh.id);
      return {
        ...fresh,
        linkedForgeQuestionId: origQ.id,
        isSiblingRetry: true,
      };
    }
  }

  // Fallback for qualitative skills: use the oldest-seen alternate item of the same skill if available
  if (candidates.length > 0) {
    usedSiblingIds.add(candidates[0].id);
    return {
      ...candidates[0],
      linkedForgeQuestionId: origQ.id,
      isSiblingRetry: true,
    };
  }

  return origQ;
}

export async function generateQuestForUser(params: {
  userId: number;
  mode: SourceMode;
  count: number;
  domainFilter?: DomainCode | null;
  archetypeFilter?: string | null;
  specificQuestionIds?: string[];
  excludeQuestionIds?: string[];
}) {
  try {
    const allQuestions = await fetchAllQuestions();

    // Fetch 30-day question history so unseen questions & sibling Fix-It variants always come first
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const recentAttemptRows = await db
      .select({
        questionId: attempts.questionId,
        createdAt: attempts.createdAt,
      })
      .from(attempts)
      .where(and(eq(attempts.userId, params.userId), gte(attempts.createdAt, thirtyDaysAgo)));

    const recentQuestionTimestamps = new Map<string, number>();
    for (const row of recentAttemptRows) {
      const ts = row.createdAt.getTime();
      const prev = recentQuestionTimestamps.get(row.questionId) ?? 0;
      if (ts > prev) recentQuestionTimestamps.set(row.questionId, ts);
    }

    if (params.specificQuestionIds && params.specificQuestionIds.length > 0) {
      const set = new Set(params.specificQuestionIds);
      const exactMatches = allQuestions.filter((q) => set.has(q.id));
      if (params.mode === 'GLITCH_FORGE') {
        const usedSiblings = new Set<string>();
        const swapped: QuestionDTO[] = [];
        for (const origQ of exactMatches) {
          swapped.push(
            await resolveSiblingVariantForFixIt(
              origQ,
              allQuestions,
              recentQuestionTimestamps,
              usedSiblings,
            ),
          );
        }
        return swapped;
      }
      return exactMatches;
    }

    const [profile] = await db
      .select()
      .from(candidateProfiles)
      .where(eq(candidateProfiles.userId, params.userId));

    const masteryRows = await db
      .select()
      .from(skillMastery)
      .where(eq(skillMastery.userId, params.userId));
    const masteryMap = new Map(
      masteryRows.map((m) => [m.skillCode, { studentElo: m.studentElo, pLearned: m.pLearned }]),
    );

    // If drilling a generated skill and the student has seen most variants, mint fresh deterministic variants!
    if (params.archetypeFilter && hasGeneratorForArchetype(params.archetypeFilter)) {
      const matching = allQuestions.filter((q) => q.archetypeCode === params.archetypeFilter);
      const unseenCount = matching.filter((q) => !recentQuestionTimestamps.has(q.id)).length;
      if (unseenCount < params.count) {
        let maxVariant = 4;
        for (const q of matching) {
          const m = /-V(\d+)$/.exec(q.id);
          if (m) {
            const num = Number(m[1]);
            if (num > maxVariant) maxVariant = num;
          }
        }
        const toMintCount = Math.min(8, params.count - unseenCount);
        const freshlyMinted: QuestionDTO[] = [];
        for (let i = 1; i <= toMintCount; i++) {
          const variant = generateFreshVariant(params.archetypeFilter, maxVariant + i);
          if (variant) freshlyMinted.push(variant);
        }
        if (freshlyMinted.length > 0) {
          await upsertQuestionsBatch(freshlyMinted);
          allQuestions.push(...freshlyMinted);
        }
      }
    }

    const balance = await getWeeklyDomainBalance(params.userId);
    const now = new Date();
    const activeCards = await db
      .select()
      .from(glitchForgeCards)
      .where(and(eq(glitchForgeCards.userId, params.userId), eq(glitchForgeCards.retired, false)));

    const unlockedForgeIds = activeCards
      .filter((c) => new Date(c.dueAt).getTime() <= now.getTime())
      .map((c) => c.questionId);
    const unlockedSet = new Set(unlockedForgeIds);

    if (params.mode === 'GLITCH_FORGE') {
      const targetIds = unlockedForgeIds.length > 0 ? unlockedForgeIds : activeCards.map((c) => c.questionId);
      const forgeSet = new Set(targetIds);
      const forgeQs = allQuestions.filter((q) => forgeSet.has(q.id)).slice(0, params.count);
      const usedSiblings = new Set<string>();
      const swapped: QuestionDTO[] = [];
      for (const origQ of forgeQs) {
        swapped.push(
          await resolveSiblingVariantForFixIt(
            origQ,
            allQuestions,
            recentQuestionTimestamps,
            usedSiblings,
          ),
        );
      }
      return swapped;
    }

    const queue = selectAdaptiveQuestQueue({
      allQuestions,
      masteryMap,
      recentDomainCounts: balance.counts,
      unlockedForgeQuestionIds: unlockedForgeIds,
      calibrationMode: (profile?.calibrationMode as CalibrationMode) ?? 'RUGBY_BASELINE',
      requestedCount: params.count,
      domainFilter: params.domainFilter,
      archetypeFilter: params.archetypeFilter,
      recentQuestionTimestamps,
      excludeQuestionIds: params.excludeQuestionIds,
    });

    // Also upgrade any unlocked Fix-It cards woven into Daily Practice to fresh sibling variants!
    const usedIds = new Set(queue.map((q) => q.id));
    const upgradedQueue: QuestionDTO[] = [];
    for (const q of queue) {
      if (unlockedSet.has(q.id)) {
        upgradedQueue.push(
          await resolveSiblingVariantForFixIt(q, allQuestions, recentQuestionTimestamps, usedIds),
        );
      } else {
        upgradedQueue.push(q);
      }
    }
    return upgradedQueue;
  } catch (error) {
    console.error('Failed to generate quest:', error);
    throw new Error('Could not prepare your practice questions right now.', { cause: error });
  }
}

/**
 * Generates a coherent 6-question GL Reading Comprehension Passage set
 * (keeping all 6 questions linked to one multi-paragraph passage in exact 1→6 order).
 */
export async function generateLinkedPassageSet(userId: number, requestedGroupId?: string | null) {
  try {
    const allQuestions = await fetchAllQuestions();
    const byId = new Map(allQuestions.map((q) => [q.id, q]));

    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const recentAttemptRows = await db
      .select({
        questionId: attempts.questionId,
        createdAt: attempts.createdAt,
      })
      .from(attempts)
      .where(and(eq(attempts.userId, userId), gte(attempts.createdAt, thirtyDaysAgo)));

    const lastSeenByQ = new Map<string, number>();
    for (const row of recentAttemptRows) {
      const ts = row.createdAt.getTime();
      if (ts > (lastSeenByQ.get(row.questionId) ?? 0)) {
        lastSeenByQ.set(row.questionId, ts);
      }
    }

    let chosenMeta = requestedGroupId
      ? LINKED_PASSAGE_CATALOG.find((p) => p.groupId === requestedGroupId)
      : undefined;

    if (!chosenMeta) {
      const scored = LINKED_PASSAGE_CATALOG.map((meta) => {
        const maxSeen = meta.questionIds.reduce(
          (max, qid) => Math.max(max, lastSeenByQ.get(qid) ?? 0),
          0,
        );
        return { meta, maxSeen };
      }).sort((a, b) => a.maxSeen - b.maxSeen);
      chosenMeta = scored[0].meta;
    }

    const passageQuestions = chosenMeta.questionIds
      .map((qid) => byId.get(qid))
      .filter((q): q is QuestionDTO => Boolean(q));

    return {
      passageMeta: chosenMeta,
      questions: passageQuestions,
    };
  } catch (error) {
    console.error('Failed to generate linked reading passage set:', error);
    throw new Error('Could not open the reading passage right now.', { cause: error });
  }
}

/**
 * Fetches the cleanest verified worked example question for any of the 48 Warwickshire GL skills.
 * Prefers Tier 1 (clear foundational example) so the child learns the exact method before drilling.
 */
export async function getTutorLessonWorkedExample(skillCode: string): Promise<QuestionDTO | null> {
  try {
    const allQuestions = await fetchAllQuestions();
    const matches = allQuestions.filter((q) => q.archetypeCode === skillCode);
    if (matches.length === 0) return null;
    matches.sort((a, b) => {
      if (a.stretchTier !== b.stretchTier) return a.stretchTier - b.stretchTier;
      return a.eloDifficulty - b.eloDifficulty;
    });
    return matches[0];
  } catch (error) {
    console.error('Failed to fetch worked example for skill:', skillCode, error);
    throw new Error('Could not load the worked example right now.', { cause: error });
  }
}

/**
 * Generates an authentic 4-section Warwickshire / West Midlands GL Assessment Mini-Paper:
 * Section 1: English Comprehension & SPaG (part of 50% Verbal)
 * Section 2: Verbal Reasoning (part of 50% Verbal)
 * Section 3: Mathematics (25% of total score)
 * Section 4: Non-Verbal & 3D Spatial Reasoning (25% of total score)
 * Each section includes its own GL practice worked example (never duplicated in the scored questions)
 * and an individual section countdown timer.
 */
export async function generateWarwickshireMiniPaper(userId: number) {
  try {
    const allQuestions = await fetchAllQuestions();
    const [profile] = await db
      .select()
      .from(candidateProfiles)
      .where(eq(candidateProfiles.userId, userId));

    const masteryRows = await db
      .select()
      .from(skillMastery)
      .where(eq(skillMastery.userId, userId));
    const masteryMap = new Map(
      masteryRows.map((m) => [m.skillCode, { studentElo: m.studentElo, pLearned: m.pLearned }]),
    );

    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const recentAttemptRows = await db
      .select({
        questionId: attempts.questionId,
        createdAt: attempts.createdAt,
      })
      .from(attempts)
      .where(and(eq(attempts.userId, userId), gte(attempts.createdAt, thirtyDaysAgo)));

    const recentQuestionTimestamps = new Map<string, number>();
    for (const row of recentAttemptRows) {
      const ts = row.createdAt.getTime();
      const prev = recentQuestionTimestamps.get(row.questionId) ?? 0;
      if (ts > prev) recentQuestionTimestamps.set(row.questionId, ts);
    }

    const balance = await getWeeklyDomainBalance(userId);
    const calibrationMode = (profile?.calibrationMode as CalibrationMode) ?? 'RUGBY_BASELINE';

    const sectionSpecs: Array<{
      domain: DomainCode;
      title: string;
      subtitle: string;
      officialWeightLabel: string;
      questionCount: number;
      durationSeconds: number;
    }> = [
      {
        domain: 'ENGLISH',
        title: 'Section 1: English',
        subtitle: 'Comprehension, Vocabulary & SPaG (Multiple Choice)',
        officialWeightLabel: 'Part of 50% Verbal Score',
        questionCount: 4,
        durationSeconds: 240, // 4 mins
      },
      {
        domain: 'VR',
        title: 'Section 2: Verbal Reasoning',
        subtitle: 'Letter Codes, Hidden Words, Synonyms & Logic',
        officialWeightLabel: 'Part of 50% Verbal Score',
        questionCount: 5,
        durationSeconds: 240, // 4 mins
      },
      {
        domain: 'MATHS',
        title: 'Section 3: Mathematics',
        subtitle: 'KS2 Fractions, Ratio, Word Problems & Geometry',
        officialWeightLabel: '25% of Warwickshire Score',
        questionCount: 4,
        durationSeconds: 240, // 4 mins
      },
      {
        domain: 'NVR_SPATIAL',
        title: 'Section 4: Shapes & 3D Spatial',
        subtitle: '2D Patterns, Cube Nets, Paper Folding & 3D Views',
        officialWeightLabel: '25% of Warwickshire Score',
        questionCount: 5,
        durationSeconds: 180, // 3 mins
      },
    ];

    const questionsById = new Map(allQuestions.map((q) => [q.id, q]));

    const sections = sectionSpecs.map((spec, idx) => {
      // Section 1: Serve a coherent 4-question linked GL reading passage!
      if (spec.domain === 'ENGLISH' && LINKED_PASSAGE_CATALOG.length > 0) {
        const leastRecentPassage = [...LINKED_PASSAGE_CATALOG].sort((a, b) => {
          const maxA = a.questionIds.reduce(
            (m, qid) => Math.max(m, recentQuestionTimestamps.get(qid) ?? 0),
            0,
          );
          const maxB = b.questionIds.reduce(
            (m, qid) => Math.max(m, recentQuestionTimestamps.get(qid) ?? 0),
            0,
          );
          return maxA - maxB;
        })[0];

        const linkedQuestions = leastRecentPassage.questionIds
          .map((qid) => questionsById.get(qid))
          .filter((q): q is QuestionDTO => Boolean(q))
          .slice(0, spec.questionCount);

        if (linkedQuestions.length === spec.questionCount) {
          const scoredIds = new Set(linkedQuestions.map((q) => q.id));
          const domainPool = allQuestions.filter((q) => q.domain === 'ENGLISH');
          const exampleQuestion =
            domainPool.find(
              (q) => !scoredIds.has(q.id) && !q.stemPayload.passageGroupId && q.stretchTier === 1,
            ) ??
            domainPool.find((q) => !scoredIds.has(q.id)) ??
            null;

          return {
            sectionIndex: idx,
            domain: spec.domain,
            title: spec.title,
            subtitle: `Linked Reading Passage: “${leastRecentPassage.title}”`,
            officialWeightLabel: spec.officialWeightLabel,
            durationSeconds: spec.durationSeconds,
            exampleQuestion,
            questions: linkedQuestions,
          };
        }
      }

      // Pick 1 extra question so index 0 (Tier 1 preferred) serves as the GL practice example
      const picked = selectAdaptiveQuestQueue({
        allQuestions,
        masteryMap,
        recentDomainCounts: balance.counts,
        unlockedForgeQuestionIds: [],
        calibrationMode,
        requestedCount: spec.questionCount + 1,
        domainFilter: spec.domain,
        recentQuestionTimestamps,
      });

      const domainPool = allQuestions.filter((q) => q.domain === spec.domain);
      const scoredQuestions = picked.slice(0, spec.questionCount);
      const scoredIds = new Set(scoredQuestions.map((q) => q.id));

      // Prefer a clean Tier-1 question from the same domain not in the scored list for the GL worked example
      const exampleQuestion =
        domainPool.find((q) => !scoredIds.has(q.id) && q.stretchTier === 1) ??
        domainPool.find((q) => !scoredIds.has(q.id)) ??
        picked[spec.questionCount] ??
        null;

      return {
        sectionIndex: idx,
        domain: spec.domain,
        title: spec.title,
        subtitle: spec.subtitle,
        officialWeightLabel: spec.officialWeightLabel,
        durationSeconds: spec.durationSeconds,
        exampleQuestion,
        questions: scoredQuestions,
      };
    });

    return {
      paperId: crypto.randomUUID(),
      title: 'Warwickshire GL 4-Section Mini-Paper',
      sections,
    };
  } catch (error) {
    console.error('Failed to generate Warwickshire 4-section paper:', error);
    throw new Error('Could not prepare the Warwickshire practice paper right now.', {
      cause: error,
    });
  }
}

export async function recordAttemptAndPsychometrics(params: {
  userId: number;
  sessionId: string;
  questionId: string;
  sourceMode: SourceMode;
  selectedOption: string | null;
  eliminatedOptions: string[];
  placeholderUsed: boolean;
  cleanErasesCount: number;
  scannerFoulsCount: number;
  responseTimeMs: number;
  hintUsed?: boolean;
  linkedForgeQuestionId?: string | null;
}) {
  try {
    const [questionRow] = await db
      .select()
      .from(questions)
      .where(eq(questions.id, params.questionId));
    if (!questionRow) {
      throw new Error('Question not found.');
    }

    const [profile] = await db
      .select()
      .from(candidateProfiles)
      .where(eq(candidateProfiles.userId, params.userId));

    const isCorrect =
      Boolean(params.selectedOption) &&
      params.selectedOption!.trim().toUpperCase() === questionRow.correctOption.trim().toUpperCase();
    const hintUsed = Boolean(params.hintUsed);

    const [existingSkill] = await db
      .select()
      .from(skillMastery)
      .where(
        and(
          eq(skillMastery.userId, params.userId),
          eq(skillMastery.skillCode, questionRow.archetypeCode),
        ),
      );

    const priorElo = existingSkill?.studentElo ?? 1200;
    const priorPLearned = existingSkill?.pLearned ?? 0.35;
    const distractorMap = questionRow.distractorMap as QuestionDTO['distractorMap'];
    const hasKnownTrap = Boolean(params.selectedOption && distractorMap[params.selectedOption]);

    const masteryUpdate = computeEliminationAwareMasteryUpdate({
      currentElo: priorElo,
      currentPLearned: priorPLearned,
      questionElo: questionRow.eloDifficulty,
      isCorrect,
      eliminatedCount: params.eliminatedOptions.length,
      hintUsed,
    });

    const bucket = classifyDiagnosticBucket({
      isCorrect,
      responseTimeMs: params.responseTimeMs,
      targetSeconds: questionRow.targetSeconds,
      priorPLearned,
      placeholderUsed: params.placeholderUsed,
      hasKnownDistractorTrap: hasKnownTrap,
    });

    const nextAttemptsCount = (existingSkill?.attemptsCount ?? 0) + 1;
    const nextCorrectCount = (existingSkill?.correctCount ?? 0) + (isCorrect ? 1 : 0);
    const prevMedian = existingSkill?.medianSolveMs ?? params.responseTimeMs;
    const nextMedian = Math.round(prevMedian * 0.65 + params.responseTimeMs * 0.35);
    const codexUnlocked =
      Boolean(existingSkill?.codexUnlocked) || (isCorrect && !hintUsed && masteryUpdate.nextPLearned >= 0.62);

    await db
      .insert(skillMastery)
      .values({
        userId: params.userId,
        skillCode: questionRow.archetypeCode,
        domain: questionRow.domain,
        studentElo: masteryUpdate.nextElo,
        pLearned: masteryUpdate.nextPLearned,
        medianSolveMs: nextMedian,
        attemptsCount: nextAttemptsCount,
        correctCount: nextCorrectCount,
        codexUnlocked,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: [skillMastery.userId, skillMastery.skillCode],
        set: {
          studentElo: masteryUpdate.nextElo,
          pLearned: masteryUpdate.nextPLearned,
          medianSolveMs: nextMedian,
          attemptsCount: nextAttemptsCount,
          correctCount: nextCorrectCount,
          codexUnlocked,
          updatedAt: new Date(),
        },
      });

    // Update FSRS Glitch Forge (crediting the original Fix-It card when solved via a sibling variant!)
    const forgeTargetQuestionId = params.linkedForgeQuestionId || params.questionId;
    const [existingCard] = await db
      .select()
      .from(glitchForgeCards)
      .where(
        and(
          eq(glitchForgeCards.userId, params.userId),
          eq(glitchForgeCards.questionId, forgeTargetQuestionId),
        ),
      );

    let shardEvent: 'MINTED' | 'PROGRESSED' | 'RETIRED' | null = null;
    const today = todayIsoDate();

    if (!isCorrect || existingCard) {
      // Hinted 2nd-try correct answers keep an active Fix-It card progressing gently without retiring
      // until the child proves independent 1st-try fluency.
      if (isCorrect && hintUsed && existingCard) {
        const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
        await db
          .update(glitchForgeCards)
          .set({
            dueAt: tomorrow,
            updatedAt: new Date(),
          })
          .where(
            and(
              eq(glitchForgeCards.userId, params.userId),
              eq(glitchForgeCards.questionId, forgeTargetQuestionId),
            ),
          );
        shardEvent = 'PROGRESSED';
      } else {
        const nextFsrs = computeFsrsTransition({
          existing: existingCard
            ? {
                fsrsStability: existingCard.fsrsStability,
                fsrsDifficulty: existingCard.fsrsDifficulty,
                fsrsReps: existingCard.fsrsReps,
                fsrsLapses: existingCard.fsrsLapses,
                consecutiveCleanSolves: existingCard.consecutiveCleanSolves,
                lastCleanSolveDate: existingCard.lastCleanSolveDate,
                retired: existingCard.retired,
              }
            : null,
          isCorrect,
          isSlow: bucket === 'FRAGILE_SLOW_FLUENCY',
          todayIso: today,
        });

        await db
          .insert(glitchForgeCards)
          .values({
            userId: params.userId,
            questionId: forgeTargetQuestionId,
            ...nextFsrs,
            updatedAt: new Date(),
          })
          .onConflictDoUpdate({
            target: [glitchForgeCards.userId, glitchForgeCards.questionId],
            set: {
              ...nextFsrs,
              updatedAt: new Date(),
            },
          });

        if (!isCorrect) {
          shardEvent = 'MINTED';
        } else if (nextFsrs.retired) {
          shardEvent = 'RETIRED';
        } else {
          shardEvent = 'PROGRESSED';
        }
      }
    }

    // Daily Goal & Points computation (Stage 4 uses 15-minute light cap)
    const dailyCap = getDailyCapSeconds(profile?.activeSeason ?? 1);
    const activeSecondsDelta = Math.min(180, Math.max(5, Math.round(params.responseTimeMs / 1000)));
    const nextDailySeconds = (profile?.dailyActiveSeconds ?? 0) + activeSecondsDelta;
    const batteryFullNow = nextDailySeconds >= dailyCap;
    const restedActive = profile?.restedBonusActiveDate === today;

    // Rewarded points capped cleanly once daily goal hits 100%
    let xpAwarded = 0;
    if ((profile?.dailyActiveSeconds ?? 0) < dailyCap) {
      const baseXp = isCorrect ? 30 : 8;
      const forgeMultiplier = params.sourceMode === 'GLITCH_FORGE' && isCorrect ? 2 : 1;
      const restedMultiplier = restedActive ? 1.25 : 1;
      xpAwarded = Math.round(baseXp * forgeMultiplier * restedMultiplier);
    }

    await db.insert(attempts).values({
      userId: params.userId,
      sessionId: params.sessionId,
      questionId: params.questionId,
      domain: questionRow.domain,
      archetypeCode: questionRow.archetypeCode,
      sourceMode: params.sourceMode,
      selectedOption: params.selectedOption,
      isCorrect,
      eliminatedOptions: params.eliminatedOptions,
      placeholderUsed: params.placeholderUsed,
      cleanErasesCount: params.cleanErasesCount,
      scannerFoulsCount: params.scannerFoulsCount,
      responseTimeMs: params.responseTimeMs,
      diagnosticBucket: bucket,
      xpAwarded,
    });

    // Update profile Guild XP + Daily Battery + Rested Bonus arming + Weekday Streak
    const nextStreakDays = computeNextStreak(
      profile?.streakDays ?? 0,
      profile?.lastSessionDate ?? null,
      today,
    );
    const xpPatch: Partial<typeof candidateProfiles.$inferInsert> = {
      dailyActiveSeconds: nextDailySeconds,
      dailyDate: today,
      restedBonusArmed: batteryFullNow || Boolean(profile?.restedBonusArmed),
      streakDays: nextStreakDays,
      lastSessionDate: today,
      updatedAt: new Date(),
    };

    if (questionRow.domain === 'VR') xpPatch.xpCipher = (profile?.xpCipher ?? 0) + xpAwarded;
    if (questionRow.domain === 'NVR_SPATIAL') xpPatch.xpSpatial = (profile?.xpSpatial ?? 0) + xpAwarded;
    if (questionRow.domain === 'MATHS') xpPatch.xpEngine = (profile?.xpEngine ?? 0) + xpAwarded;
    if (questionRow.domain === 'ENGLISH') xpPatch.xpChronicle = (profile?.xpChronicle ?? 0) + xpAwarded;

    await db
      .update(candidateProfiles)
      .set(xpPatch)
      .where(eq(candidateProfiles.userId, params.userId));

    // Check tilt guard: 3 consecutive wrong answers under 5 seconds each (Agent 2 guardrail)
    const last3 = await db
      .select()
      .from(attempts)
      .where(and(eq(attempts.userId, params.userId), eq(attempts.sessionId, params.sessionId)))
      .orderBy(desc(attempts.createdAt))
      .limit(3);

    const tiltTriggered =
      last3.length === 3 && last3.every((a) => !a.isCorrect && a.responseTimeMs < 5000);

    return {
      isCorrect,
      correctOption: questionRow.correctOption,
      diagnosticBucket: bucket,
      xpAwarded,
      shardEvent,
      codexNewlyUnlocked: !existingSkill?.codexUnlocked && codexUnlocked,
      tiltTriggered,
      batteryFullNow,
      pGuessUsed: masteryUpdate.pGuessUsed,
      nextPLearned: masteryUpdate.nextPLearned,
    };
  } catch (error) {
    console.error('Failed to record attempt:', error);
    throw new Error('Could not save your answer right now.', { cause: error });
  }
}

export async function getParentAnalytics(userId: number) {
  try {
    const [profile] = await db
      .select()
      .from(candidateProfiles)
      .where(eq(candidateProfiles.userId, userId));

    const masteryRows = await db
      .select()
      .from(skillMastery)
      .where(eq(skillMastery.userId, userId));

    const recentAttempts = await db
      .select()
      .from(attempts)
      .where(eq(attempts.userId, userId))
      .orderBy(desc(attempts.createdAt))
      .limit(100);

    const forgeCards = await db
      .select()
      .from(glitchForgeCards)
      .where(eq(glitchForgeCards.userId, userId));

    const scans = await db
      .select()
      .from(omrScans)
      .where(eq(omrScans.userId, userId))
      .orderBy(desc(omrScans.createdAt))
      .limit(15);

    const milestones = await db
      .select()
      .from(registrationMilestones)
      .where(eq(registrationMilestones.userId, userId))
      .orderBy(registrationMilestones.sortOrder);

    const balance = await getWeeklyDomainBalance(userId);
    const readiness = computeParentReadinessEstimate({
      masteryRows,
      calibrationMode: (profile?.calibrationMode as CalibrationMode) ?? 'RUGBY_BASELINE',
    });

    const bucketCounts: Record<string, number> = {
      CLEAN_MASTERY: 0,
      FRAGILE_SLOW_FLUENCY: 0,
      CONCEPTUAL_DISTRACTOR_TRAP: 0,
      CARELESS_SLIP: 0,
      IMPULSIVE_TILT: 0,
    };
    let totalCleanErases = 0;
    let totalScannerFouls = 0;
    let totalPlaceholders = 0;

    for (const a of recentAttempts) {
      bucketCounts[a.diagnosticBucket] = (bucketCounts[a.diagnosticBucket] ?? 0) + 1;
      totalCleanErases += a.cleanErasesCount;
      totalScannerFouls += a.scannerFoulsCount;
      if (a.placeholderUsed) totalPlaceholders++;
    }

    const vocabRows = await db
      .select()
      .from(vocabVaultCards)
      .where(eq(vocabVaultCards.userId, userId));

    const nowMs = Date.now();
    const totalForge = forgeCards.length;
    const retiredForge = forgeCards.filter((c) => c.retired).length;
    const forgeClearRate = totalForge > 0 ? Math.round((retiredForge / totalForge) * 100) : 100;

    return {
      profile: {
        callsign: profile.callsign,
        activeSeason: profile.activeSeason,
        calibrationMode: profile.calibrationMode as CalibrationMode,
        parentPinConfigured: profile.parentPinConfigured,
        streakDays: profile.streakDays,
        dailyActiveSeconds: profile.dailyActiveSeconds,
      },
      readiness,
      weeklyBalance: {
        englishPct: balance.englishPct,
        vrPct: balance.vrPct,
        verbalTotalPct: balance.verbalTotalPct,
        mathsPct: balance.mathsPct,
        nvrSpatialPct: balance.nvrSpatialPct,
        totalAttempts: balance.totalAttempts,
      },
      bucketCounts,
      omrHygiene: {
        totalCleanErases,
        totalScannerFouls,
        totalPlaceholders,
        recentScansCount: scans.length,
        zeroRowShiftPass: scans.every((s) => !s.rowShiftSuspected),
      },
      glitchForgeSummary: {
        activeCount: totalForge - retiredForge,
        retiredCount: retiredForge,
        clearRatePct: forgeClearRate,
        activeQuestionIds: forgeCards.filter((c) => !c.retired).map((c) => c.questionId),
      },
      vocabSummary: {
        savedCount: vocabRows.length,
        dueCount: vocabRows.filter((v) => new Date(v.dueAt).getTime() <= nowMs).length,
        masteredCount: vocabRows.filter((v) => v.mastered).length,
      },
      masteryNodes: masteryRows.map((m) => ({
        skillCode: m.skillCode,
        domain: m.domain as DomainCode,
        studentElo: Math.round(m.studentElo),
        pLearned: m.pLearned,
        medianSolveMs: m.medianSolveMs,
        attemptsCount: m.attemptsCount,
        correctCount: m.correctCount,
        codexUnlocked: m.codexUnlocked,
      })),
      omrScans: scans.map((s) => ({
        id: s.id,
        mockCode: s.mockCode,
        mockTitle: s.mockTitle,
        totalQuestions: s.totalQuestions,
        score: s.score,
        faintMarksCount: s.faintMarksCount,
        doubleMarksCount: s.doubleMarksCount,
        blanksCount: s.blanksCount,
        rowShiftSuspected: s.rowShiftSuspected,
        findingsJson: s.findingsJson,
        mintedShardIds: s.mintedShardIds,
        createdAt: s.createdAt.toISOString(),
      })),
      milestones,
    };
  } catch (error) {
    console.error('Failed to load parent analytics:', error);
    throw new Error('Could not load Parent View data.', { cause: error });
  }
}

// ============================================================================
// 11+ VOCABULARY WORD VAULT (FSRS SPACED RECALL)
// ============================================================================

function toVocabCardDTO(
  row: typeof vocabVaultCards.$inferSelect,
  nowMs: number,
): VocabVaultCardDTO | null {
  const entry = findGlossaryEntry(row.wordKey);
  if (!entry) return null;
  const dueDate = new Date(row.dueAt);
  const dueMs = dueDate.getTime();
  return {
    wordKey: entry.wordKey,
    word: entry.word,
    partOfSpeech: entry.partOfSpeech,
    definition: entry.definition,
    example: entry.example,
    synonyms: entry.synonyms,
    antonym: entry.antonym,
    tier: entry.tier,
    sourcePassageTitle: row.sourcePassageTitle,
    fsrsStability: row.fsrsStability,
    fsrsDifficulty: row.fsrsDifficulty,
    fsrsReps: row.fsrsReps,
    dueAt: dueDate.toISOString(),
    isDue: dueMs <= nowMs,
    mastered: row.mastered,
  };
}

export async function getVocabVault(userId: number): Promise<VocabVaultCardDTO[]> {
  try {
    const rows = await db
      .select()
      .from(vocabVaultCards)
      .where(eq(vocabVaultCards.userId, userId))
      .orderBy(vocabVaultCards.dueAt);

    const nowMs = Date.now();
    return rows
      .map((r) => toVocabCardDTO(r, nowMs))
      .filter((x): x is VocabVaultCardDTO => x !== null);
  } catch (error) {
    console.error('Failed to load Word Vault:', error);
    throw new Error('Could not load your Word Vault right now.', { cause: error });
  }
}

export async function saveWordToVocabVault(
  userId: number,
  wordKey: string,
  sourcePassageTitle?: string | null,
): Promise<VocabVaultCardDTO> {
  try {
    const entry = findGlossaryEntry(wordKey);
    if (!entry) {
      throw new Error('That word is not in the curated 11+ vocabulary glossary.');
    }

    const now = new Date();
    const inserted = await db
      .insert(vocabVaultCards)
      .values({
        userId,
        wordKey: entry.wordKey,
        word: entry.word,
        sourcePassageTitle: sourcePassageTitle ? sourcePassageTitle.slice(0, 120) : null,
        fsrsStability: 1.5,
        fsrsDifficulty: 5.0,
        fsrsReps: 0,
        fsrsLapses: 0,
        dueAt: now,
        mastered: false,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: [vocabVaultCards.userId, vocabVaultCards.wordKey],
        set: {
          sourcePassageTitle: sourcePassageTitle
            ? sourcePassageTitle.slice(0, 120)
            : sql`vocab_vault_cards.source_passage_title`,
          updatedAt: now,
        },
      })
      .returning();

    const dto = toVocabCardDTO(inserted[0], Date.now());
    if (!dto) throw new Error('Unable to save word to Word Vault.');
    return dto;
  } catch (error) {
    console.error('Failed to save Word Vault card:', error);
    throw new Error('Could not save that word right now.', { cause: error });
  }
}

export async function seedStarterVocabWords(userId: number): Promise<VocabVaultCardDTO[]> {
  try {
    const now = new Date();
    const validStarterEntries = STARTER_WORD_KEYS.map((k) =>
      VOCAB_GLOSSARY.find((g) => g.wordKey === k),
    ).filter((g): g is NonNullable<typeof g> => Boolean(g));

    if (validStarterEntries.length > 0) {
      await db
        .insert(vocabVaultCards)
        .values(
          validStarterEntries.map((entry) => ({
            userId,
            wordKey: entry.wordKey,
            word: entry.word,
            sourcePassageTitle: 'Warwickshire 11+ Starter Pack',
            fsrsStability: 1.5,
            fsrsDifficulty: 5.0,
            fsrsReps: 0,
            fsrsLapses: 0,
            dueAt: now,
            mastered: false,
            updatedAt: now,
          })),
        )
        .onConflictDoNothing();
    }

    return await getVocabVault(userId);
  } catch (error) {
    console.error('Failed to seed starter words:', error);
    throw new Error('Could not load starter 11+ words right now.', { cause: error });
  }
}

export async function reviewVocabCard(
  userId: number,
  wordKey: string,
  isCorrect: boolean,
): Promise<VocabVaultCardDTO> {
  try {
    const entry = findGlossaryEntry(wordKey);
    if (!entry) {
      throw new Error('Word not found in glossary.');
    }

    const [existing] = await db
      .select()
      .from(vocabVaultCards)
      .where(
        and(eq(vocabVaultCards.userId, userId), eq(vocabVaultCards.wordKey, entry.wordKey)),
      );

    const nextFsrs = computeVocabFsrsTransition({
      existing: existing
        ? {
            fsrsStability: existing.fsrsStability,
            fsrsDifficulty: existing.fsrsDifficulty,
            fsrsReps: existing.fsrsReps,
            fsrsLapses: existing.fsrsLapses,
          }
        : {
            fsrsStability: 1.5,
            fsrsDifficulty: 5.0,
            fsrsReps: 0,
            fsrsLapses: 0,
          },
      isCorrect,
    });

    const now = new Date();
    const updated = await db
      .insert(vocabVaultCards)
      .values({
        userId,
        wordKey: entry.wordKey,
        word: entry.word,
        sourcePassageTitle: existing?.sourcePassageTitle ?? '1-Minute Flash Drill',
        ...nextFsrs,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: [vocabVaultCards.userId, vocabVaultCards.wordKey],
        set: {
          ...nextFsrs,
          updatedAt: now,
        },
      })
      .returning();

    const dto = toVocabCardDTO(updated[0], Date.now());
    if (!dto) throw new Error('Could not update Word Vault card.');
    return dto;
  } catch (error) {
    console.error('Failed to review vocab card:', error);
    throw new Error('Could not save your vocabulary review right now.', { cause: error });
  }
}

/**
 * Resets demo/practice progress to a clean Day-1 state while preserving
 * Parent PIN, school target, study stage, nickname, and 2027 milestones.
 */
export async function resetCandidateProgress(userId: number): Promise<void> {
  try {
    const today = todayIsoDate();
    await db.transaction(async (tx) => {
      await tx.delete(attempts).where(eq(attempts.userId, userId));
      await tx.delete(glitchForgeCards).where(eq(glitchForgeCards.userId, userId));
      await tx.delete(omrScans).where(eq(omrScans.userId, userId));
      await tx.delete(vocabVaultCards).where(eq(vocabVaultCards.userId, userId));

      await tx
        .update(skillMastery)
        .set({
          studentElo: 1150,
          pLearned: 0.35,
          medianSolveMs: null,
          attemptsCount: 0,
          correctCount: 0,
          codexUnlocked: false,
          updatedAt: new Date(),
        })
        .where(eq(skillMastery.userId, userId));

      await tx
        .update(candidateProfiles)
        .set({
          xpCipher: 0,
          xpSpatial: 0,
          xpEngine: 0,
          xpChronicle: 0,
          dailyActiveSeconds: 0,
          dailyDate: today,
          restedBonusArmed: false,
          restedBonusActiveDate: null,
          streakDays: 0,
          lastSessionDate: null,
          updatedAt: new Date(),
        })
        .where(eq(candidateProfiles.userId, userId));
    });
  } catch (error) {
    console.error('Failed to reset candidate progress:', error);
    throw new Error('Could not reset progress right now.', { cause: error });
  }
}
