import 'dotenv/config';
import crypto from 'crypto';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { and, eq } from 'drizzle-orm';
import { createServer as createViteServer } from 'vite';
import { requireAuth, type AuthRequest } from './src/middleware/auth.ts';
import { db } from './src/db/index.ts';
import {
  candidateProfiles,
  glitchForgeCards,
  omrScans,
  questions,
  registrationMilestones,
} from './src/db/schema.ts';
import {
  fetchAllQuestions,
  generateLinkedPassageSet,
  generateQuestForUser,
  generateWarwickshireMiniPaper,
  getHubState,
  getOrBootstrapUser,
  getParentAnalytics,
  getTutorLessonWorkedExample,
  getVocabVault,
  hashPin,
  recordAttemptAndPsychometrics,
  resetCandidateProgress,
  reviewVocabCard,
  saveWordToVocabVault,
  seedStarterVocabWords,
  verifyPinHash,
} from './src/server/dbService.ts';
import {
  generateAirlockInvigilatorWav,
  generateParentWeeklyBrief,
  gradeOmrSheetImage,
  runSocraticSidekickTurn,
} from './src/server/geminiAgents.ts';
import { ALL_48_SKILLS, CODEX_39_NODES, CORE_ACADEMIC_NODES } from './src/data/codexCatalog.ts';
import { getTutorLessonGuide } from './src/data/tutorLessons.ts';
import type { CalibrationMode, DomainCode, QuestionDTO, SocraticTurn, SourceMode } from './src/types/vanguard.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Restart-resilient HMAC-SHA256 Parent View session tokens (2-hour expiry).
// Keyed off server secret or the user's persisted PIN hash in PostgreSQL, so:
// 1. Tokens survive server restarts automatically.
// 2. Changing or resetting the Parent PIN immediately invalidates previous tokens.
const fallbackBootSecret = crypto.randomBytes(32).toString('hex');

function getParentSigningSecret(pinHash: string | null): string {
  const envSecret = process.env['PARENT_SESSION_SECRET']?.trim();
  if (envSecret && envSecret.length >= 16) {
    return `${envSecret}:${pinHash ?? 'env-override'}`;
  }
  const envPin = process.env['PARENT_PIN_OVERRIDE']?.trim();
  if (envPin) {
    return crypto.createHash('sha256').update(`vanguard-env-pin:${envPin}`).digest('hex');
  }
  return pinHash || fallbackBootSecret;
}

function issueParentToken(uid: string, pinHash: string | null): string {
  const expiresAt = Date.now() + 2 * 60 * 60 * 1000;
  const payload = `${uid}:${expiresAt}`;
  const sig = crypto
    .createHmac('sha256', getParentSigningSecret(pinHash))
    .update(payload)
    .digest('hex');
  return `${expiresAt}.${sig}`;
}

function isValidParentToken(uid: string, pinHash: string | null, headerVal: string | undefined): boolean {
  if (!headerVal || !headerVal.includes('.')) return false;
  const [expStr, sigHex] = headerVal.split('.');
  const expiresAt = Number(expStr);
  if (!Number.isFinite(expiresAt) || expiresAt < Date.now() || !sigHex) return false;
  const expectedHex = crypto
    .createHmac('sha256', getParentSigningSecret(pinHash))
    .update(`${uid}:${expiresAt}`)
    .digest('hex');
  const a = Buffer.from(sigHex, 'utf8');
  const b = Buffer.from(expectedHex, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function isGeminiKeyError(error: unknown): boolean {
  const msg = error instanceof Error ? error.message : String(error);
  return /API_KEY|GEMINI_API_KEY|PERMISSION_DENIED|UNAUTHENTICATED|401|403/i.test(msg);
}

function isTransientDbWakeError(error: unknown): boolean {
  let cursor: unknown = error;
  for (let depth = 0; depth < 5 && cursor; depth++) {
    const rec = cursor as { code?: unknown; message?: unknown; cause?: unknown };
    const code = typeof rec.code === 'string' ? rec.code : '';
    const msg = typeof rec.message === 'string' ? rec.message : '';
    if (
      ['57P03', '57P01', '57P02', '08001', '08006', 'ECONNREFUSED', 'ENOENT', 'ETIMEDOUT', 'ECONNRESET'].includes(
        code,
      ) ||
      /timeout exceeded when trying to connect|the database system is starting up|connection terminated unexpectedly/i.test(
        msg,
      )
    ) {
      return true;
    }
    cursor = rec.cause;
  }
  return false;
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '10mb' }));

  // Health endpoint
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  // =========================================================================
  // CANDIDATE HUB & PROFILE ROUTES
  // =========================================================================
  app.get('/api/hub', requireAuth, async (req: AuthRequest, res) => {
    try {
      const { user } = await getOrBootstrapUser(req.user!.uid, req.user!.email ?? '');
      const state = await getHubState(user.id);
      res.json(state);
    } catch (error: unknown) {
      console.error('GET /api/hub error:', error);
      if (isTransientDbWakeError(error)) {
        res.status(503).json({
          error: 'The study database is waking up. Please tap Try again in a few seconds.',
        });
        return;
      }
      res.status(500).json({ error: 'Could not load your home page right now.' });
    }
  });

  app.get('/api/questions', requireAuth, async (_req: AuthRequest, res) => {
    try {
      const list = await fetchAllQuestions();
      res.json({ questions: list });
    } catch (error: unknown) {
      console.error('GET /api/questions error:', error);
      res.status(500).json({ error: 'Could not load practice questions right now.' });
    }
  });

  app.post('/api/quests/generate', requireAuth, async (req: AuthRequest, res) => {
    try {
      const { user, profile } = await getOrBootstrapUser(req.user!.uid, req.user!.email ?? '');
      const mode = (req.body?.mode as SourceMode) || 'DIGITAL_DAILY';
      const defaultCount = mode === 'DIGITAL_DAILY' && profile.activeSeason === 4 ? 5 : 8;
      const count = Math.min(20, Math.max(1, Number(req.body?.count) || defaultCount));
      const domainFilter = (req.body?.domainFilter as DomainCode | null) ?? null;
      const archetypeFilter = (req.body?.archetypeFilter as string | null) ?? null;
      const specificQuestionIds = Array.isArray(req.body?.specificQuestionIds)
        ? (req.body.specificQuestionIds as unknown[]).filter((x): x is string => typeof x === 'string')
        : undefined;
      const excludeQuestionIds = Array.isArray(req.body?.excludeQuestionIds)
        ? (req.body.excludeQuestionIds as unknown[]).filter((x): x is string => typeof x === 'string')
        : undefined;

      const questQuestions = await generateQuestForUser({
        userId: user.id,
        mode,
        count,
        domainFilter,
        archetypeFilter,
        specificQuestionIds,
        excludeQuestionIds,
      });

      res.json({
        sessionId: crypto.randomUUID(),
        mode,
        questions: questQuestions,
      });
    } catch (error: unknown) {
      console.error('POST /api/quests/generate error:', error);
      res.status(500).json({ error: 'Could not prepare your practice questions right now.' });
    }
  });

  // =========================================================================
  // WARWICKSHIRE GL TUTOR LESSONS & 4-SECTION TIMED PAPER SIMULATOR
  // =========================================================================
  app.post('/api/tutor/lesson', requireAuth, async (req: AuthRequest, res) => {
    try {
      await getOrBootstrapUser(req.user!.uid, req.user!.email ?? '');
      const skillCode = typeof req.body?.skillCode === 'string' ? req.body.skillCode.trim() : '';
      const skill = ALL_48_SKILLS.find((s) => s.code === skillCode);
      if (!skill) {
        res.status(400).json({ error: 'Please select a valid Warwickshire 11+ skill.' });
        return;
      }

      const guide = getTutorLessonGuide(skill.code);
      const exampleQuestion = await getTutorLessonWorkedExample(skill.code);
      res.json({ skill, guide, exampleQuestion });
    } catch (error: unknown) {
      console.error('POST /api/tutor/lesson error:', error);
      res.status(500).json({ error: 'Could not open this tutor lesson right now.' });
    }
  });

  app.post('/api/paper/generate', requireAuth, async (req: AuthRequest, res) => {
    try {
      const { user } = await getOrBootstrapUser(req.user!.uid, req.user!.email ?? '');
      const paper = await generateWarwickshireMiniPaper(user.id);
      res.json(paper);
    } catch (error: unknown) {
      console.error('POST /api/paper/generate error:', error);
      res.status(500).json({ error: 'Could not prepare your Warwickshire practice paper right now.' });
    }
  });

  app.post('/api/passages/generate', requireAuth, async (req: AuthRequest, res) => {
    try {
      const { user } = await getOrBootstrapUser(req.user!.uid, req.user!.email ?? '');
      const groupId = typeof req.body?.groupId === 'string' ? req.body.groupId.trim() : null;
      const result = await generateLinkedPassageSet(user.id, groupId);
      res.json({
        sessionId: crypto.randomUUID(),
        mode: 'DIGITAL_DAILY' as SourceMode,
        passageMeta: result.passageMeta,
        questions: result.questions,
      });
    } catch (error: unknown) {
      console.error('POST /api/passages/generate error:', error);
      res.status(500).json({ error: 'Could not open this reading passage right now.' });
    }
  });

  // =========================================================================
  // 11+ VOCABULARY WORD VAULT ROUTES
  // =========================================================================
  app.get('/api/vocab', requireAuth, async (req: AuthRequest, res) => {
    try {
      const { user } = await getOrBootstrapUser(req.user!.uid, req.user!.email ?? '', {
        seedQuestions: false,
      });
      const cards = await getVocabVault(user.id);
      res.json({ cards });
    } catch (error: unknown) {
      console.error('GET /api/vocab error:', error);
      if (isTransientDbWakeError(error)) {
        res.status(503).json({
          error: 'The study database is waking up. Please try again in a few seconds.',
        });
        return;
      }
      res.status(500).json({ error: 'Could not load your Word Vault right now.' });
    }
  });

  app.post('/api/vocab/save', requireAuth, async (req: AuthRequest, res) => {
    try {
      const { user } = await getOrBootstrapUser(req.user!.uid, req.user!.email ?? '', {
        seedQuestions: false,
      });
      const wordKey = typeof req.body?.wordKey === 'string' ? req.body.wordKey.trim().toLowerCase() : '';
      const sourcePassageTitle =
        typeof req.body?.sourcePassageTitle === 'string' ? req.body.sourcePassageTitle.trim() : null;
      if (!wordKey || wordKey.length > 40) {
        res.status(400).json({ error: 'Please provide a valid vocabulary word.' });
        return;
      }
      const card = await saveWordToVocabVault(user.id, wordKey, sourcePassageTitle);
      res.json({ card });
    } catch (error: unknown) {
      console.error('POST /api/vocab/save error:', error);
      res.status(400).json({ error: 'Could not save that word to your Word Vault.' });
    }
  });

  app.post('/api/vocab/seed-starters', requireAuth, async (req: AuthRequest, res) => {
    try {
      const { user } = await getOrBootstrapUser(req.user!.uid, req.user!.email ?? '', {
        seedQuestions: false,
      });
      const cards = await seedStarterVocabWords(user.id);
      res.json({ cards });
    } catch (error: unknown) {
      console.error('POST /api/vocab/seed-starters error:', error);
      res.status(500).json({ error: 'Could not load starter 11+ words right now.' });
    }
  });

  app.post('/api/vocab/review', requireAuth, async (req: AuthRequest, res) => {
    try {
      const { user } = await getOrBootstrapUser(req.user!.uid, req.user!.email ?? '', {
        seedQuestions: false,
      });
      const wordKey = typeof req.body?.wordKey === 'string' ? req.body.wordKey.trim().toLowerCase() : '';
      if (!wordKey || typeof req.body?.isCorrect !== 'boolean') {
        res.status(400).json({ error: 'Valid wordKey and isCorrect boolean required.' });
        return;
      }
      const card = await reviewVocabCard(user.id, wordKey, req.body.isCorrect);
      res.json({ card });
    } catch (error: unknown) {
      console.error('POST /api/vocab/review error:', error);
      res.status(500).json({ error: 'Could not save your flash drill result right now.' });
    }
  });

  app.post('/api/attempts', requireAuth, async (req: AuthRequest, res) => {
    try {
      const { user } = await getOrBootstrapUser(req.user!.uid, req.user!.email ?? '');
      const body = req.body ?? {};
      if (typeof body.questionId !== 'string' || typeof body.sessionId !== 'string') {
        res.status(400).json({ error: 'Invalid attempt payload.' });
        return;
      }

      const result = await recordAttemptAndPsychometrics({
        userId: user.id,
        sessionId: body.sessionId,
        questionId: body.questionId,
        sourceMode: (body.sourceMode as SourceMode) || 'DIGITAL_DAILY',
        selectedOption: typeof body.selectedOption === 'string' ? body.selectedOption : null,
        eliminatedOptions: Array.isArray(body.eliminatedOptions)
          ? body.eliminatedOptions.filter((x: unknown): x is string => typeof x === 'string')
          : [],
        placeholderUsed: Boolean(body.placeholderUsed),
        cleanErasesCount: Math.max(0, Number(body.cleanErasesCount) || 0),
        scannerFoulsCount: Math.max(0, Number(body.scannerFoulsCount) || 0),
        responseTimeMs: Math.max(500, Math.min(600000, Number(body.responseTimeMs) || 15000)),
        hintUsed: Boolean(body.hintUsed),
        linkedForgeQuestionId:
          typeof body.linkedForgeQuestionId === 'string' ? body.linkedForgeQuestionId : null,
      });

      res.json(result);
    } catch (error: unknown) {
      console.error('POST /api/attempts error:', error);
      res.status(500).json({ error: 'Unable to record attempt.' });
    }
  });

  // =========================================================================
  // AGENT 1: SOCRATIC SIDEKICK (3-Turn FSM) & AIRLOCK BRITISH ENGLISH TTS
  // =========================================================================
  app.post('/api/socratic', requireAuth, async (req: AuthRequest, res) => {
    try {
      const { questionId, selectedOption, turnNumber, candidateMessage, history } = req.body ?? {};
      if (typeof questionId !== 'string' || ![1, 2, 3].includes(Number(turnNumber))) {
        res.status(400).json({ error: 'Valid questionId and turnNumber (1–3) required.' });
        return;
      }

      const [qRow] = await db.select().from(questions).where(eq(questions.id, questionId));
      if (!qRow) {
        res.status(404).json({ error: 'Question not found.' });
        return;
      }

      const question: QuestionDTO = {
        id: qRow.id,
        domain: qRow.domain as DomainCode,
        archetypeCode: qRow.archetypeCode,
        archetypeName: qRow.archetypeName,
        stretchTier: qRow.stretchTier,
        targetSeconds: qRow.targetSeconds,
        omrFormat: qRow.omrFormat as 'SINGLE_A_E' | 'DUAL_ABC_XYZ',
        stemPayload: qRow.stemPayload as QuestionDTO['stemPayload'],
        optionsPayload: qRow.optionsPayload as QuestionDTO['optionsPayload'],
        correctOption: qRow.correctOption,
        verifiedSolution: qRow.verifiedSolution as QuestionDTO['verifiedSolution'],
        distractorMap: qRow.distractorMap as QuestionDTO['distractorMap'],
        eloDifficulty: qRow.eloDifficulty,
      };

      const reply = await runSocraticSidekickTurn({
        question,
        selectedOption: typeof selectedOption === 'string' ? selectedOption : null,
        turnNumber: Number(turnNumber) as 1 | 2 | 3,
        candidateMessage: typeof candidateMessage === 'string' ? candidateMessage.slice(0, 140) : '',
        history: Array.isArray(history) ? (history as SocraticTurn[]) : [],
      });

      res.json(reply);
    } catch (error: unknown) {
      console.error('POST /api/socratic error:', error);
      res.status(500).json({
        error: isGeminiKeyError(error)
          ? 'Coach hints need a Gemini API key in Settings > Secrets.'
          : 'Could not load a hint just now. Please try again in a moment.',
      });
    }
  });

  app.post('/api/airlock/tts', requireAuth, async (req: AuthRequest, res) => {
    try {
      const { clipKey, scriptText } = req.body ?? {};
      if (typeof clipKey !== 'string' || typeof scriptText !== 'string' || scriptText.length > 500) {
        res.status(400).json({ error: 'Invalid voice request.' });
        return;
      }

      const base64Wav = await generateAirlockInvigilatorWav({ clipKey, scriptText });
      res.json({ audioBase64: base64Wav, mimeType: 'audio/wav' });
    } catch (error: unknown) {
      console.error('POST /api/airlock/tts error:', error);
      res.status(500).json({ error: 'Voice announcement could not be played right now.' });
    }
  });

  // =========================================================================
  // PARENT CO-PILOT PIN GATE & ISOLATED DIAGNOSTIC ROUTES
  // =========================================================================
  app.get('/api/parent/pin-status', requireAuth, async (req: AuthRequest, res) => {
    try {
      const { profile } = await getOrBootstrapUser(req.user!.uid, req.user!.email ?? '');
      const envOverride = Boolean(process.env['PARENT_PIN_OVERRIDE']?.trim());
      res.json({
        configured: envOverride || profile.parentPinConfigured,
        envOverride,
      });
    } catch (error: unknown) {
      console.error('GET /api/parent/pin-status error:', error);
      res.status(500).json({ error: 'Unable to check Parent PIN status.' });
    }
  });

  app.post('/api/parent/claim-pin', requireAuth, async (req: AuthRequest, res) => {
    try {
      const { user, profile } = await getOrBootstrapUser(req.user!.uid, req.user!.email ?? '');
      const pin = String(req.body?.pin ?? '').trim();
      if (!/^\d{4}$/.test(pin)) {
        res.status(400).json({ error: 'Parent PIN must be exactly 4 digits.' });
        return;
      }
      if (process.env['PARENT_PIN_OVERRIDE']?.trim()) {
        res.status(403).json({ error: 'Parent PIN is managed via server configuration.' });
        return;
      }
      if (profile.parentPinConfigured) {
        res.status(409).json({ error: 'Parent PIN is already configured. Unlock with your existing PIN to change it.' });
        return;
      }

      const newPinHash = hashPin(pin);
      await db
        .update(candidateProfiles)
        .set({
          parentPinHash: newPinHash,
          parentPinConfigured: true,
          updatedAt: new Date(),
        })
        .where(eq(candidateProfiles.userId, user.id));

      const parentToken = issueParentToken(req.user!.uid, newPinHash);
      res.json({ unlocked: true, parentToken });
    } catch (error: unknown) {
      console.error('POST /api/parent/claim-pin error:', error);
      res.status(500).json({ error: 'Could not save your Parent PIN right now.' });
    }
  });

  app.post('/api/parent/reset-pin', requireAuth, async (req: AuthRequest, res) => {
    try {
      if (process.env['PARENT_PIN_OVERRIDE']?.trim()) {
        res.status(403).json({ error: 'Parent PIN is managed via server configuration.' });
        return;
      }
      const { user } = await getOrBootstrapUser(req.user!.uid, req.user!.email ?? '');
      await db
        .update(candidateProfiles)
        .set({
          parentPinHash: null,
          parentPinConfigured: false,
          updatedAt: new Date(),
        })
        .where(eq(candidateProfiles.userId, user.id));

      res.json({ reset: true });
    } catch (error: unknown) {
      console.error('POST /api/parent/reset-pin error:', error);
      res.status(500).json({ error: 'Could not reset your Parent PIN right now.' });
    }
  });

  app.post('/api/parent/verify-pin', requireAuth, async (req: AuthRequest, res) => {
    try {
      const { profile } = await getOrBootstrapUser(req.user!.uid, req.user!.email ?? '');
      const pin = String(req.body?.pin ?? '').trim();
      if (!/^\d{4}$/.test(pin)) {
        res.status(400).json({ error: 'Enter a 4-digit PIN.' });
        return;
      }

      const envPin = process.env['PARENT_PIN_OVERRIDE']?.trim();
      let valid = false;
      if (envPin) {
        const a = Buffer.from(pin);
        const b = Buffer.from(envPin);
        valid = a.length === b.length && crypto.timingSafeEqual(a, b);
      } else if (profile.parentPinHash) {
        valid = verifyPinHash(pin, profile.parentPinHash);
      }

      if (!valid) {
        res.status(401).json({ error: 'Incorrect Parent PIN.' });
        return;
      }

      const parentToken = issueParentToken(req.user!.uid, profile.parentPinHash);
      res.json({ unlocked: true, parentToken });
    } catch (error: unknown) {
      console.error('POST /api/parent/verify-pin error:', error);
      res.status(500).json({ error: 'Could not check your Parent PIN right now.' });
    }
  });

  // Helper guard for all Parent View private endpoints
  const requireParentPin = async (
    req: AuthRequest,
    res: express.Response,
    next: express.NextFunction,
  ) => {
    try {
      const token = req.headers['x-parent-token'] as string | undefined;
      if (!req.user || !token) {
        res.status(403).json({
          error: 'Please enter your 4-digit Parent PIN to continue.',
          code: 'PARENT_PIN_REQUIRED',
        });
        return;
      }
      const { profile } = await getOrBootstrapUser(req.user.uid, req.user.email ?? '');
      if (!isValidParentToken(req.user.uid, profile.parentPinHash, token)) {
        res.status(403).json({
          error: 'Please enter your 4-digit Parent PIN to continue.',
          code: 'PARENT_PIN_REQUIRED',
        });
        return;
      }
      next();
    } catch (error) {
      console.error('Parent PIN middleware error:', error);
      res.status(500).json({ error: 'Could not verify Parent View access.' });
    }
  };

  app.get('/api/parent/dashboard', requireAuth, requireParentPin, async (req: AuthRequest, res) => {
    try {
      const { user } = await getOrBootstrapUser(req.user!.uid, req.user!.email ?? '');
      const data = await getParentAnalytics(user.id);
      res.json(data);
    } catch (error: unknown) {
      console.error('GET /api/parent/dashboard error:', error);
      res.status(500).json({ error: 'Could not load Parent View data right now.' });
    }
  });

  app.patch('/api/parent/config', requireAuth, requireParentPin, async (req: AuthRequest, res) => {
    try {
      const { user } = await getOrBootstrapUser(req.user!.uid, req.user!.email ?? '');
      const patch: Partial<typeof candidateProfiles.$inferInsert> = { updatedAt: new Date() };
      let nextPinHash: string | null = null;

      if (typeof req.body?.callsign === 'string' && req.body.callsign.trim().length >= 2) {
        patch.callsign = req.body.callsign.trim().slice(0, 24);
      }
      if ([1, 2, 3, 4].includes(Number(req.body?.activeSeason))) {
        patch.activeSeason = Number(req.body.activeSeason);
      }
      if (['RUGBY_BASELINE', 'STRATFORD_STRETCH'].includes(req.body?.calibrationMode)) {
        patch.calibrationMode = req.body.calibrationMode as CalibrationMode;
      }
      if (typeof req.body?.newPin === 'string' && /^\d{4}$/.test(req.body.newPin.trim())) {
        nextPinHash = hashPin(req.body.newPin.trim());
        patch.parentPinHash = nextPinHash;
        patch.parentPinConfigured = true;
      }

      const updated = await db
        .update(candidateProfiles)
        .set(patch)
        .where(eq(candidateProfiles.userId, user.id))
        .returning();

      res.json({
        callsign: updated[0].callsign,
        activeSeason: updated[0].activeSeason,
        calibrationMode: updated[0].calibrationMode,
        parentToken: nextPinHash ? issueParentToken(req.user!.uid, nextPinHash) : undefined,
      });
    } catch (error: unknown) {
      console.error('PATCH /api/parent/config error:', error);
      res.status(500).json({ error: 'Could not save your settings right now.' });
    }
  });

  app.post('/api/parent/reset-progress', requireAuth, requireParentPin, async (req: AuthRequest, res) => {
    try {
      if (req.body?.confirm !== true) {
        res.status(400).json({ error: 'Confirmation required to reset progress.' });
        return;
      }
      const { user } = await getOrBootstrapUser(req.user!.uid, req.user!.email ?? '');
      await resetCandidateProgress(user.id);
      res.json({ reset: true });
    } catch (error: unknown) {
      console.error('POST /api/parent/reset-progress error:', error);
      res.status(500).json({ error: 'Unable to reset progress right now.' });
    }
  });

  app.patch('/api/parent/milestones/:id', requireAuth, requireParentPin, async (req: AuthRequest, res) => {
    try {
      const { user } = await getOrBootstrapUser(req.user!.uid, req.user!.email ?? '');
      const milestoneId = Number(req.params.id);
      if (!Number.isInteger(milestoneId)) {
        res.status(400).json({ error: 'Invalid milestone ID.' });
        return;
      }

      const updated = await db
        .update(registrationMilestones)
        .set({ completed: Boolean(req.body?.completed) })
        .where(
          and(
            eq(registrationMilestones.id, milestoneId),
            eq(registrationMilestones.userId, user.id),
          ),
        )
        .returning();

      if (updated.length === 0) {
        res.status(404).json({ error: 'Milestone not found.' });
        return;
      }
      res.json({ milestone: updated[0] });
    } catch (error: unknown) {
      console.error('PATCH /api/parent/milestones error:', error);
      res.status(500).json({ error: 'Unable to update registration milestone.' });
    }
  });

  app.post('/api/parent/weekly-brief', requireAuth, requireParentPin, async (req: AuthRequest, res) => {
    try {
      const { user } = await getOrBootstrapUser(req.user!.uid, req.user!.email ?? '');
      const analytics = await getParentAnalytics(user.id);

      const nodeNames = new Map<string, string>([
        ...CODEX_39_NODES.map((n) => [n.code, n.name] as const),
        ...CORE_ACADEMIC_NODES.map((n) => [n.code, n.name] as const),
      ]);

      const sorted = [...analytics.masteryNodes].sort((a, b) => a.pLearned - b.pLearned);
      const weakestNodes = sorted.slice(0, 4).map((n) => ({
        name: nodeNames.get(n.skillCode) ?? n.skillCode,
        domain: n.domain,
        pLearned: n.pLearned,
        medianMs: n.medianSolveMs,
      }));
      const strongestNodes = sorted.slice(-3).map((n) => ({
        name: nodeNames.get(n.skillCode) ?? n.skillCode,
        domain: n.domain,
        pLearned: n.pLearned,
      }));

      const brief = await generateParentWeeklyBrief({
        calibrationMode: analytics.profile.calibrationMode,
        activeSeason: analytics.profile.activeSeason,
        weeklyBalance: analytics.weeklyBalance,
        bucketCounts: analytics.bucketCounts,
        weakestNodes,
        strongestNodes,
        glitchForgeActiveCount: analytics.glitchForgeSummary.activeCount,
      });

      res.json(brief);
    } catch (error: unknown) {
      console.error('POST /api/parent/weekly-brief error:', error);
      res.status(500).json({
        error: isGeminiKeyError(error)
          ? 'Weekly summary needs a Gemini API key in Settings > Secrets.'
          : 'Could not create the weekly summary right now. Please try again.',
      });
    }
  });

  app.post('/api/parent/omr-scan', requireAuth, requireParentPin, async (req: AuthRequest, res) => {
    try {
      const { user } = await getOrBootstrapUser(req.user!.uid, req.user!.email ?? '');
      const { imageBase64, mimeType, mockCode, mockTitle, questionIds } = req.body ?? {};

      if (
        typeof imageBase64 !== 'string' ||
        typeof mimeType !== 'string' ||
        !Array.isArray(questionIds) ||
        questionIds.length === 0
      ) {
        res.status(400).json({ error: 'Please upload an answer-sheet photo and choose a practice paper.' });
        return;
      }

      const allQs = await fetchAllQuestions();
      const qMap = new Map(allQs.map((q) => [q.id, q]));
      const answerKey = (questionIds as string[])
        .map((qid, idx) => {
          const q = qMap.get(qid);
          return q ? { qNum: idx + 1, questionId: q.id, correctOption: q.correctOption } : null;
        })
        .filter((x): x is { qNum: number; questionId: string; correctOption: string } => x !== null);

      const vision = await gradeOmrSheetImage({
        imageBase64,
        mimeType,
        mockTitle: String(mockTitle || 'Warwickshire Paper-Bridge Mock'),
        answerKey,
      });

      let score = 0;
      let faintMarksCount = 0;
      let doubleMarksCount = 0;
      let blanksCount = 0;
      const mintedShardIds: string[] = [];

      const enrichedRows = answerKey.map((keyItem) => {
        const match = vision.rows.find((r) => r.qNum === keyItem.qNum);
        const detected = match?.detected?.trim().toUpperCase() || null;
        const rawStatus = (match?.status || 'BLANK').toUpperCase();
        const isCorrect =
          detected === keyItem.correctOption.toUpperCase() &&
          rawStatus !== 'DOUBLE_MARK' &&
          rawStatus !== 'BLANK';

        let status: 'CORRECT' | 'WRONG' | 'BLANK' | 'DOUBLE_MARK' | 'FAINT' = isCorrect
          ? 'CORRECT'
          : 'WRONG';
        if (rawStatus === 'BLANK' || !detected || detected === 'NONE') {
          status = 'BLANK';
          blanksCount++;
        } else if (rawStatus === 'DOUBLE_MARK') {
          status = 'DOUBLE_MARK';
          doubleMarksCount++;
        } else if (rawStatus === 'FAINT') {
          status = isCorrect ? 'FAINT' : 'WRONG';
          faintMarksCount++;
          if (isCorrect) score++;
        } else if (isCorrect) {
          score++;
        }

        if (!isCorrect) {
          mintedShardIds.push(keyItem.questionId);
        }

        return {
          qNum: keyItem.qNum,
          detected,
          expected: keyItem.correctOption,
          status,
          note: match?.note,
        };
      });

      // Auto-mint every missed paper item into the child's digital Glitch Forge (48h FSRS lock)
      const lockDueAt = new Date(Date.now() + 48 * 60 * 60 * 1000);
      for (const qid of mintedShardIds) {
        await db
          .insert(glitchForgeCards)
          .values({
            userId: user.id,
            questionId: qid,
            fsrsStability: 2.0,
            fsrsDifficulty: 5.5,
            fsrsReps: 0,
            fsrsLapses: 1,
            dueAt: lockDueAt,
            consecutiveCleanSolves: 0,
            lastCleanSolveDate: null,
            retired: false,
            updatedAt: new Date(),
          })
          .onConflictDoUpdate({
            target: [glitchForgeCards.userId, glitchForgeCards.questionId],
            set: {
              dueAt: lockDueAt,
              consecutiveCleanSolves: 0,
              retired: false,
              updatedAt: new Date(),
            },
          });
      }

      const [savedScan] = await db
        .insert(omrScans)
        .values({
          userId: user.id,
          mockCode: String(mockCode || 'MOCK-MINI-01'),
          mockTitle: String(mockTitle || 'Warwickshire Mini-Mock'),
          totalQuestions: answerKey.length,
          score,
          faintMarksCount,
          doubleMarksCount,
          blanksCount,
          rowShiftSuspected: Boolean(vision.rowShiftSuspected),
          findingsJson: {
            summary: vision.summary,
            rows: enrichedRows,
          },
          mintedShardIds,
        })
        .returning();

      res.json({ scan: savedScan });
    } catch (error: unknown) {
      console.error('POST /api/parent/omr-scan error:', error);
      res.status(500).json({
        error: isGeminiKeyError(error)
          ? 'Photo marking needs a Gemini API key in Settings > Secrets.'
          : 'Could not read that answer sheet photo. Please try a clearer, well-lit picture.',
      });
    }
  });

  // Unmatched API routes return clean JSON 404 instead of SPA HTML
  app.all('/api/*', (_req, res) => {
    res.status(404).json({ error: 'API route not found.' });
  });

  // =========================================================================
  // SEO CRAWLER ENDPOINTS (/robots.txt & /sitemap.xml)
  // =========================================================================
  const resolveAppOrigin = (req: express.Request): string => {
    const configured = process.env['APP_URL']?.trim().replace(/\/+$/, '');
    if (configured && /^https?:\/\//i.test(configured)) {
      return configured;
    }
    const host = req.get('host');
    if (host) {
      return `${req.protocol}://${host}`;
    }
    return 'http://localhost:3000';
  };

  app.get('/robots.txt', (req, res) => {
    const origin = resolveAppOrigin(req);
    res
      .type('text/plain; charset=utf-8')
      .send(
        [
          'User-agent: *',
          'Allow: /',
          'Disallow: /api/',
          '',
          `Sitemap: ${origin}/sitemap.xml`,
          '',
        ].join('\n'),
      );
  });

  app.get('/sitemap.xml', (req, res) => {
    const origin = resolveAppOrigin(req);
    const lastmod = new Date().toISOString().slice(0, 10);
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>${origin}/</loc>
    <lastmod>${lastmod}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>1.0</priority>
  </url>
</urlset>
`;
    res.type('application/xml; charset=utf-8').send(xml);
  });

  // =========================================================================
  // VITE MIDDLEWARE (DEV) OR STATIC BUNDLE (PROD)
  // =========================================================================
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    const indexHtmlPath = path.join(distPath, 'index.html');
    const rawIndexHtml = fs.existsSync(indexHtmlPath)
      ? fs.readFileSync(indexHtmlPath, 'utf-8')
      : null;

    app.use(express.static(distPath, { index: false }));
    app.get('*', (req, res) => {
      if (!rawIndexHtml) {
        res.sendFile(indexHtmlPath);
        return;
      }
      const origin = resolveAppOrigin(req);
      const canonicalUrl = `${origin}${req.path === '/' ? '/' : req.path}`;
      const ogImageUrl = `${origin}/src/assets/images/vanguard_og_card_1798645879623.jpg`;
      const hydratedHtml = rawIndexHtml
        .replace(/<!-- CANONICAL_LINK -->/, `<link rel="canonical" href="${canonicalUrl}" />`)
        .replace(/<meta property="og:url" content="\/"\s*\/>/, `<meta property="og:url" content="${canonicalUrl}" />`)
        .replace(
          /<meta property="og:image" content="\/src\/assets\/images\/vanguard_og_card_1798645879623\.jpg"\s*\/>/,
          `<meta property="og:image" content="${ogImageUrl}" />`,
        )
        .replace(
          /<meta name="twitter:image" content="\/src\/assets\/images\/vanguard_og_card_1798645879623\.jpg"\s*\/>/,
          `<meta name="twitter:image" content="${ogImageUrl}" />`,
        )
        .replace(/"url": "\/"/, `"url": "${origin}/"`)
        .replace(
          /"image": "\/src\/assets\/images\/vanguard_og_card_1798645879623\.jpg"/,
          `"image": "${ogImageUrl}"`,
        );

      res.type('text/html; charset=utf-8').send(hydratedHtml);
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`Vanguard 11+ server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Vanguard 11+ server:', err);
  process.exit(1);
});
