import {
  boolean,
  doublePrecision,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const candidateProfiles = pgTable('candidate_profiles', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  callsign: text('callsign').notNull().default('Vanguard-01'),
  activeSeason: integer('active_season').notNull().default(1),
  calibrationMode: text('calibration_mode').notNull().default('RUGBY_BASELINE'),
  parentPinHash: text('parent_pin_hash'),
  parentPinConfigured: boolean('parent_pin_configured').notNull().default(false),
  xpCipher: integer('xp_cipher').notNull().default(140),
  xpSpatial: integer('xp_spatial').notNull().default(155),
  xpEngine: integer('xp_engine').notNull().default(160),
  xpChronicle: integer('xp_chronicle').notNull().default(175),
  dailyActiveSeconds: integer('daily_active_seconds').notNull().default(0),
  dailyDate: text('daily_date').notNull().default('2026-12-30'),
  restedBonusArmed: boolean('rested_bonus_armed').notNull().default(false),
  restedBonusActiveDate: text('rested_bonus_active_date'),
  streakDays: integer('streak_days').notNull().default(4),
  lastSessionDate: text('last_session_date'),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const questions = pgTable('questions', {
  id: text('id').primaryKey(),
  domain: text('domain').notNull(), // ENGLISH | VR | MATHS | NVR_SPATIAL
  archetypeCode: text('archetype_code').notNull(),
  archetypeName: text('archetype_name').notNull(),
  stretchTier: integer('stretch_tier').notNull().default(1), // 1 = Rugby Core, 2 = Stratford Stretch
  targetSeconds: integer('target_seconds').notNull().default(40),
  omrFormat: text('omr_format').notNull().default('SINGLE_A_E'), // SINGLE_A_E | DUAL_ABC_XYZ
  stemPayload: jsonb('stem_payload').notNull(),
  optionsPayload: jsonb('options_payload').notNull(),
  correctOption: text('correct_option').notNull(),
  verifiedSolution: jsonb('verified_solution').notNull(),
  distractorMap: jsonb('distractor_map').notNull(),
  eloDifficulty: doublePrecision('elo_difficulty').notNull().default(1200),
});

export const skillMastery = pgTable(
  'skill_mastery',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    skillCode: text('skill_code').notNull(),
    domain: text('domain').notNull(),
    studentElo: doublePrecision('student_elo').notNull().default(1200),
    pLearned: doublePrecision('p_learned').notNull().default(0.35),
    medianSolveMs: integer('median_solve_ms'),
    attemptsCount: integer('attempts_count').notNull().default(0),
    correctCount: integer('correct_count').notNull().default(0),
    codexUnlocked: boolean('codex_unlocked').notNull().default(false),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('skill_mastery_user_skill_idx').on(table.userId, table.skillCode)],
);

export const attempts = pgTable('attempts', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  sessionId: text('session_id').notNull(),
  questionId: text('question_id')
    .references(() => questions.id, { onDelete: 'cascade' })
    .notNull(),
  domain: text('domain').notNull(),
  archetypeCode: text('archetype_code').notNull(),
  sourceMode: text('source_mode').notNull().default('DIGITAL_DAILY'), // DIGITAL_DAILY | AIRLOCK_RAID | GLITCH_FORGE | PAPER_OMR_SCAN
  selectedOption: text('selected_option'),
  isCorrect: boolean('is_correct').notNull().default(false),
  eliminatedOptions: jsonb('eliminated_options').$type<string[]>().notNull().default([]),
  placeholderUsed: boolean('placeholder_used').notNull().default(false),
  cleanErasesCount: integer('clean_erases_count').notNull().default(0),
  scannerFoulsCount: integer('scanner_fouls_count').notNull().default(0),
  responseTimeMs: integer('response_time_ms').notNull().default(0),
  diagnosticBucket: text('diagnostic_bucket').notNull(), // CLEAN_MASTERY | FRAGILE_SLOW_FLUENCY | CONCEPTUAL_DISTRACTOR_TRAP | CARELESS_SLIP | IMPULSIVE_TILT
  xpAwarded: integer('xp_awarded').notNull().default(0),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const glitchForgeCards = pgTable(
  'glitch_forge_cards',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    questionId: text('question_id')
      .references(() => questions.id, { onDelete: 'cascade' })
      .notNull(),
    fsrsStability: doublePrecision('fsrs_stability').notNull().default(2.0),
    fsrsDifficulty: doublePrecision('fsrs_difficulty').notNull().default(5.0),
    fsrsReps: integer('fsrs_reps').notNull().default(0),
    fsrsLapses: integer('fsrs_lapses').notNull().default(1),
    dueAt: timestamp('due_at').notNull(),
    consecutiveCleanSolves: integer('consecutive_clean_solves').notNull().default(0),
    lastCleanSolveDate: text('last_clean_solve_date'),
    retired: boolean('retired').notNull().default(false),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('glitch_forge_user_question_idx').on(table.userId, table.questionId)],
);

export const omrScans = pgTable('omr_scans', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  mockCode: text('mock_code').notNull(),
  mockTitle: text('mock_title').notNull(),
  totalQuestions: integer('total_questions').notNull(),
  score: integer('score').notNull(),
  faintMarksCount: integer('faint_marks_count').notNull().default(0),
  doubleMarksCount: integer('double_marks_count').notNull().default(0),
  blanksCount: integer('blanks_count').notNull().default(0),
  rowShiftSuspected: boolean('row_shift_suspected').notNull().default(false),
  findingsJson: jsonb('findings_json').notNull(),
  mintedShardIds: jsonb('minted_shard_ids').$type<string[]>().notNull().default([]),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const registrationMilestones = pgTable(
  'registration_milestones',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    code: text('code').notNull(),
    title: text('title').notNull(),
    targetDateLabel: text('target_date_label').notNull(),
    category: text('category').notNull(),
    completed: boolean('completed').notNull().default(false),
    notes: text('notes').notNull().default(''),
    sortOrder: integer('sort_order').notNull().default(0),
  },
  (table) => [uniqueIndex('milestones_user_code_idx').on(table.userId, table.code)],
);

export const vocabVaultCards = pgTable(
  'vocab_vault_cards',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    wordKey: text('word_key').notNull(),
    word: text('word').notNull(),
    sourcePassageTitle: text('source_passage_title'),
    fsrsStability: doublePrecision('fsrs_stability').notNull().default(1.8),
    fsrsDifficulty: doublePrecision('fsrs_difficulty').notNull().default(5.0),
    fsrsReps: integer('fsrs_reps').notNull().default(0),
    fsrsLapses: integer('fsrs_lapses').notNull().default(0),
    dueAt: timestamp('due_at').notNull(),
    mastered: boolean('mastered').notNull().default(false),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('vocab_vault_user_word_idx').on(table.userId, table.wordKey)],
);
