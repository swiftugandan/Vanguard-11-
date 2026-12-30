import { GoogleGenAI } from '@google/genai';
import type { QuestionDTO, SocraticTurn } from '../types/vanguard.ts';

let aiClient: GoogleGenAI | null = null;
let audioAiClient: GoogleGenAI | null = null;

function getAi(): GoogleGenAI {
  if (!aiClient) {
    aiClient = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
  }
  return aiClient;
}

function getAudioAi(): GoogleGenAI {
  if (!audioAiClient) {
    audioAiClient = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      apiVersion: 'v1beta',
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
  }
  return audioAiClient;
}

function parseJsonResponse<T>(raw: string): T {
  const cleaned = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  return JSON.parse(cleaned) as T;
}

const ttsCache = new Map<string, string>();

/**
 * Agent 1: Socratic Sidekick (3-Turn Finite State Machine)
 * Hard Guardrails (PRD §4.1 & NFR-PRIV-01):
 * - Max 28 words per turn
 * - Grounded strictly in verifiedSolution + distractorMap
 * - 3-state FSM: DIAGNOSE (Turn 1) -> SCAFFOLD (Turn 2) -> ANCHOR_COMPLETE (Turn 3)
 * - Zero child PII in prompt
 */
export async function runSocraticSidekickTurn(params: {
  question: QuestionDTO;
  selectedOption: string | null;
  turnNumber: 1 | 2 | 3;
  candidateMessage?: string;
  history: SocraticTurn[];
}): Promise<{
  coachText: string;
  quickReplies: string[];
  state: 'DIAGNOSE' | 'SCAFFOLD' | 'ANCHOR_COMPLETE';
}> {
  const { question, selectedOption, turnNumber, candidateMessage, history } = params;
  const distractor = selectedOption ? question.distractorMap[selectedOption] : undefined;

  const fsmState: 'DIAGNOSE' | 'SCAFFOLD' | 'ANCHOR_COMPLETE' =
    turnNumber === 1 ? 'DIAGNOSE' : turnNumber === 2 ? 'SCAFFOLD' : 'ANCHOR_COMPLETE';

  const systemInstruction = `You are a calm, encouraging 11+ study coach helping a Year 5 boy (age 9–10) preparing for Warwickshire grammar school entrance papers.
STRICT RULES:
1. Maximum 28 words in coachText. Count carefully and stay strictly under 28 words.
2. Use plain everyday English—respect his intelligence, never babyish, no technical or exam jargon.
3. Base EVERY hint strictly on the verified solution and trap provided. Never invent maths or change the verified answer (${question.correctOption}).
4. Current Coaching Step: ${fsmState}
   - DIAGNOSE (Step 1): The child has already checked the answer and can see the right letter above. Gently point out why their chosen option was a trap (or ask one clear noticing question about the key clue).
   - SCAFFOLD (Step 2): Give one clear next-step clue walking through the verified method without lecturing.
   - ANCHOR_COMPLETE (Step 3): Confirm how the verified method lands on (${question.correctOption}) and share one short trick he can reuse next time.
5. Provide 2–3 short quickReplies (3–6 words each) in natural kid-friendly language for his next tap (empty array on Step 3).`;

  const promptPayload = JSON.stringify({
    archetype: question.archetypeName,
    stemPrompt: question.stemPayload.prompt,
    selectedOption: selectedOption ?? 'NONE',
    correctOption: question.correctOption,
    distractorTrap: distractor ?? null,
    verifiedRule: question.verifiedSolution.ruleSummary,
    verifiedSteps: question.verifiedSolution.steps,
    anchorRule: question.verifiedSolution.anchorRule,
    priorTurns: history.slice(-4).map((t) => `${t.role}: ${t.text}`),
    latestCandidateReply: candidateMessage ?? '',
  });

  const interaction = await getAi().interactions.create({
    model: 'gemini-3.5-flash-lite',
    input: promptPayload,
    system_instruction: systemInstruction,
    generation_config: { thinking_level: 'minimal' },
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          coachText: { type: 'string' },
          quickReplies: {
            type: 'array',
            items: { type: 'string' },
          },
        },
        required: ['coachText', 'quickReplies'],
      },
    },
  });

  const raw = interaction.output_text?.trim();
  if (!raw) {
    throw new Error('Coach hint returned an empty response.');
  }

  const parsed = parseJsonResponse<{ coachText: string; quickReplies: string[] }>(raw);
  // Enforce strict 28-word ceiling
  const words = parsed.coachText.trim().split(/\s+/);
  const clamped = words.length > 28 ? `${words.slice(0, 28).join(' ')}…` : parsed.coachText.trim();

  return {
    coachText: clamped,
    quickReplies: turnNumber === 3 ? [] : (parsed.quickReplies ?? []).slice(0, 3),
    state: fsmState,
  };
}

/**
 * Agent 3: Parent Co-Pilot Weekly Synthesis (PRD §4.1)
 * Synthesises telemetry into a 3-bullet parent brief + 1 offline car/dinner game.
 */
export async function generateParentWeeklyBrief(params: {
  calibrationMode: string;
  activeSeason: number;
  weeklyBalance: {
    englishPct: number;
    vrPct: number;
    mathsPct: number;
    nvrSpatialPct: number;
    totalAttempts: number;
  };
  bucketCounts: Record<string, number>;
  weakestNodes: Array<{ name: string; domain: string; pLearned: number; medianMs: number | null }>;
  strongestNodes: Array<{ name: string; domain: string; pLearned: number }>;
  glitchForgeActiveCount: number;
}) {
  const systemInstruction = `You are a calm, practical study adviser writing a short weekly summary for a busy parent of a Year 5 boy preparing for the Warwickshire 11+.
RULES:
- Use plain everyday English only. Never use technical terms like BKT, Elo, FSRS, OMR, telemetry, archetypes, or Agent names.
- Produce exactly 3 short, reassuring bullets covering: (1) tricky topics vs. rushed guesses, (2) accuracy and pacing, and (3) this week's subject mix compared to the 50% English & Verbal / 25% Maths / 25% Shapes goal.
- Produce 1 fun, screen-free 5-minute car or dinner-table game targeting the topic that currently needs the most practice.
- Never use real child names or stressful exam language.`;

  const interaction = await getAi().interactions.create({
    model: 'gemini-3.5-flash-lite',
    input: JSON.stringify(params),
    system_instruction: systemInstruction,
    generation_config: { thinking_level: 'low' },
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          headline: { type: 'string' },
          bullets: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                category: { type: 'string' },
                insight: { type: 'string' },
                action: { type: 'string' },
              },
              required: ['category', 'insight', 'action'],
            },
          },
          offlineGame: {
            type: 'object',
            properties: {
              title: { type: 'string' },
              targetSkill: { type: 'string' },
              durationLabel: { type: 'string' },
              howToPlay: { type: 'string' },
            },
            required: ['title', 'targetSkill', 'durationLabel', 'howToPlay'],
          },
        },
        required: ['headline', 'bullets', 'offlineGame'],
      },
    },
  });

  const raw = interaction.output_text?.trim();
  if (!raw) {
    throw new Error('Weekly summary returned an empty response.');
  }
  return parseJsonResponse(raw);
}

/**
 * Airlock Audio Invigilator (FR-UI-05)
 * Generates calm British English (en-GB) WAV invigilator announcements via gemini-3.8-flash-lite-tts.
 */
export async function generateAirlockInvigilatorWav(params: {
  clipKey: string;
  scriptText: string;
}): Promise<string> {
  const cached = ttsCache.get(params.clipKey);
  if (cached) return cached;

  const interaction = await getAudioAi().interactions.create({
    model: 'gemini-3.8-flash-lite-tts',
    input: [
      {
        type: 'text',
        text: params.scriptText,
        annotations: [
          {
            type: 'speech_metadata',
            style: 'Calm, clear British English school exam invigilator, measured pacing',
          },
        ],
      },
    ],
    response_format: { type: 'audio' },
    generation_config: {
      speech_config: [
        {
          language: 'en-GB',
          voice: 'Charon',
        },
      ],
    },
    store: false,
  });

  const base64Wav = interaction.output_audio?.data;
  if (!base64Wav) {
    throw new Error('Airlock TTS failed to produce audio data.');
  }
  ttsCache.set(params.clipKey, base64Wav);
  return base64Wav;
}

/**
 * Paper-Bridge OMR Vision Grader (FR-PPR-02)
 * Inspects a photographed Warwickshire horizontal-strike OMR sheet against the mock answer key,
 * flagging faint marks, incomplete erasures (double marks), blanks, and suspected off-by-one row shifts.
 */
export async function gradeOmrSheetImage(params: {
  imageBase64: string;
  mimeType: string;
  mockTitle: string;
  answerKey: Array<{ qNum: number; questionId: string; correctOption: string }>;
}) {
  const systemInstruction = `You are an accurate Warwickshire 11+ answer-sheet marker.
Examine the uploaded photo of a completed horizontal-line HB-pencil answer sheet.
For each numbered row in the answer key (1..${params.answerKey.length}):
- Detect which option box (A, B, C, D, E, or dual like A+X) has a horizontal pencil line.
- Flag sheet-marking issues explicitly:
  * BLANK if no box is marked.
  * DOUBLE_MARK if two boxes appear marked or an old mark was not rubbed out cleanly.
  * FAINT if the pencil line is too light for a scanner to read clearly.
- Check whether answers match the key shifted by +1 or -1 row (rowShiftSuspected = true if >= 3 consecutive rows match an off-by-one shift).
- Write the summary in 1–2 short, plain everyday English sentences for a parent (avoid technical jargon).
Return strict JSON matching the schema.`;

  const interaction = await getAi().interactions.create({
    model: 'gemini-3.5-flash-lite',
    input: [
      {
        type: 'image',
        mime_type: params.mimeType,
        data: params.imageBase64,
      },
      {
        type: 'text',
        text: `Grade this OMR sheet for "${params.mockTitle}" against this exact answer key: ${JSON.stringify(
          params.answerKey.map((k) => ({ qNum: k.qNum, expected: k.correctOption })),
        )}`,
      },
    ],
    system_instruction: systemInstruction,
    generation_config: { thinking_level: 'low' },
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          summary: { type: 'string' },
          rowShiftSuspected: { type: 'boolean' },
          rows: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                qNum: { type: 'integer' },
                detected: { type: 'string' },
                status: { type: 'string' },
                note: { type: 'string' },
              },
              required: ['qNum', 'detected', 'status'],
            },
          },
        },
        required: ['summary', 'rowShiftSuspected', 'rows'],
      },
    },
  });

  const raw = interaction.output_text?.trim();
  if (!raw) {
    throw new Error('Answer-sheet marker returned an empty response.');
  }
  return parseJsonResponse<{
    summary: string;
    rowShiftSuspected: boolean;
    rows: Array<{
      qNum: number;
      detected: string;
      status: string;
      note?: string;
    }>;
  }>(raw);
}
