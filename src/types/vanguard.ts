export type DomainCode = 'ENGLISH' | 'VR' | 'MATHS' | 'NVR_SPATIAL';
export type GuildId = 'CIPHER' | 'SPATIAL' | 'ENGINE' | 'CHRONICLE';
export type CalibrationMode = 'RUGBY_BASELINE' | 'STRATFORD_STRETCH';
export type OmrFormat = 'SINGLE_A_E' | 'DUAL_ABC_XYZ';
export type SourceMode = 'DIGITAL_DAILY' | 'AIRLOCK_RAID' | 'GLITCH_FORGE' | 'PAPER_OMR_SCAN';
export type DiagnosticBucket =
  | 'CLEAN_MASTERY'
  | 'FRAGILE_SLOW_FLUENCY'
  | 'CONCEPTUAL_DISTRACTOR_TRAP'
  | 'CARELESS_SLIP'
  | 'IMPULSIVE_TILT';

export type NvrFeature =
  | 'SHAPE'
  | 'NUMBER'
  | 'SIZE'
  | 'SHADING'
  | 'POSITION'
  | 'ROTATION'
  | 'REFLECTION';

export interface NvrPrimitive {
  kind: 'polygon' | 'circle' | 'rect' | 'star' | 'arrow' | 'line' | 'dot' | 'net_cube' | 'fold_paper' | 'iso_blocks';
  sides?: number;
  cx?: number;
  cy?: number;
  size?: number;
  rotation?: number;
  shading?: 'none' | 'solid' | 'hatch' | 'dots' | 'gray';
  count?: number;
  flipX?: boolean;
  flipY?: boolean;
  label?: string;
  // For 3D cube net or fold paper or iso blocks
  faces?: string[];
  holes?: Array<{ x: number; y: number }>;
  foldAxis?: 'vertical' | 'horizontal' | 'diagonal';
  blocks?: Array<{ x: number; y: number; z: number }>;
}

export interface NvrPanel {
  caption?: string;
  primitives: NvrPrimitive[];
  isQuestionMark?: boolean;
  highlightFeatures?: Partial<Record<NvrFeature, string>>;
}

export interface StemPayload {
  prompt: string;
  instruction?: string;
  passageGroupId?: string;
  passageTitle?: string;
  passageAuthor?: string;
  passageParagraphs?: string[];
  highlightedExcerpt?: string;
  showAlphabetStrip?: boolean;
  mathDiagram?: {
    type: 'ratio_bar' | 'angle_triangle' | 'perimeter_rect' | 'coordinate_grid';
    labels: string[];
    values: number[];
  };
  nvrPanels?: NvrPanel[];
  nvrLayout?: 'sequence' | 'matrix_2x2' | 'analogy' | 'odd_one_out' | 'net_fold' | 'code_table';
  activeXrayFeatures?: NvrFeature[];
  xrayNotes?: Partial<Record<NvrFeature, string>>;
  dualGridLeftTitle?: string;
  dualGridRightTitle?: string;
}

export interface OptionItem {
  code: string; // 'A'|'B'|'C'|'D'|'E' or 'X'|'Y'|'Z'
  label: string;
  group?: 'LEFT' | 'RIGHT';
  nvrPanel?: NvrPanel;
}

export interface VerifiedSolution {
  ruleSummary: string;
  steps: string[];
  anchorRule: string;
  codexShortcut: string;
}

export interface DistractorDiagnostic {
  trapCode: string;
  trapLabel: string;
  socraticCue: string;
}

export interface QuestionDTO {
  id: string;
  domain: DomainCode;
  archetypeCode: string;
  archetypeName: string;
  stretchTier: number;
  targetSeconds: number;
  omrFormat: OmrFormat;
  stemPayload: StemPayload;
  optionsPayload: OptionItem[];
  correctOption: string;
  verifiedSolution: VerifiedSolution;
  distractorMap: Record<string, DistractorDiagnostic>;
  eloDifficulty: number;
  /** Present when a Fix-It List retry serves a fresh sibling variant of the missed skill */
  linkedForgeQuestionId?: string;
  isSiblingRetry?: boolean;
}

export interface CandidateProfileDTO {
  callsign: string;
  activeSeason: number;
  calibrationMode: CalibrationMode;
  parentPinConfigured: boolean;
  xpCipher: number;
  xpSpatial: number;
  xpEngine: number;
  xpChronicle: number;
  dailyActiveSeconds: number;
  dailyCapSeconds: number;
  restedBonusArmed: boolean;
  restedBonusActive: boolean;
  streakDays: number;
  weeklyBalance: {
    englishPct: number;
    vrPct: number;
    verbalTotalPct: number;
    mathsPct: number;
    nvrSpatialPct: number;
    totalAttempts: number;
  };
}

export interface SkillMasteryDTO {
  skillCode: string;
  domain: DomainCode;
  studentElo: number;
  pLearned: number;
  medianSolveMs: number | null;
  attemptsCount: number;
  correctCount: number;
  codexUnlocked: boolean;
}

export interface GlitchShardDTO {
  questionId: string;
  domain: DomainCode;
  archetypeCode: string;
  archetypeName: string;
  promptPreview: string;
  fsrsStability: number;
  fsrsDifficulty: number;
  dueAt: string;
  isUnlocked: boolean;
  hoursUntilUnlock: number;
  consecutiveCleanSolves: number;
  lastCleanSolveDate: string | null;
  retired: boolean;
}

export interface SocraticTurn {
  role: 'coach' | 'candidate';
  text: string;
  turnNumber: number;
  quickReplies?: string[];
  state?: 'DIAGNOSE' | 'SCAFFOLD' | 'ANCHOR_COMPLETE';
}

export interface MilestoneDTO {
  id: number;
  code: string;
  title: string;
  targetDateLabel: string;
  category: string;
  completed: boolean;
  notes: string;
  sortOrder: number;
}

export interface OmrScanDTO {
  id: number;
  mockCode: string;
  mockTitle: string;
  totalQuestions: number;
  score: number;
  faintMarksCount: number;
  doubleMarksCount: number;
  blanksCount: number;
  rowShiftSuspected: boolean;
  findingsJson: {
    summary: string;
    rows: Array<{
      qNum: number;
      detected: string | null;
      expected: string;
      status: 'CORRECT' | 'WRONG' | 'BLANK' | 'DOUBLE_MARK' | 'FAINT';
      note?: string;
    }>;
  };
  mintedShardIds: string[];
  createdAt: string;
}

export interface WarwickshirePaperSectionDTO {
  sectionIndex: number;
  domain: DomainCode;
  title: string;
  subtitle: string;
  officialWeightLabel: string;
  durationSeconds: number;
  exampleQuestion: QuestionDTO | null;
  questions: QuestionDTO[];
}

export interface WarwickshirePaperDTO {
  paperId: string;
  title: string;
  sections: WarwickshirePaperSectionDTO[];
}

export interface VocabGlossaryEntry {
  wordKey: string;
  word: string;
  partOfSpeech: 'noun' | 'verb' | 'adjective' | 'adverb';
  definition: string;
  example: string;
  synonyms: [string, string];
  antonym: string;
  tier: 1 | 2;
  /** Optional inflected forms matched inside reading passages (e.g. "reluctantly") */
  forms?: string[];
}

export interface VocabVaultCardDTO {
  wordKey: string;
  word: string;
  partOfSpeech: 'noun' | 'verb' | 'adjective' | 'adverb';
  definition: string;
  example: string;
  synonyms: [string, string];
  antonym: string;
  tier: 1 | 2;
  sourcePassageTitle: string | null;
  fsrsStability: number;
  fsrsDifficulty: number;
  fsrsReps: number;
  dueAt: string;
  isDue: boolean;
  mastered: boolean;
}


