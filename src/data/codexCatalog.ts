import type { DomainCode, GuildId } from '../types/vanguard.ts';

export interface GuildMeta {
  id: GuildId;
  domain: DomainCode;
  name: string;
  domainLabel: string;
  targetWeightPct: number;
  accentHex: string;
  imagePath: string;
  description: string;
}

export const GUILDS: GuildMeta[] = [
  {
    id: 'CHRONICLE',
    domain: 'ENGLISH',
    name: 'English',
    domainLabel: 'Reading, missing words & grammar',
    targetWeightPct: 28,
    accentHex: '#D97706',
    imagePath: '/src/assets/images/guild_chronicle_lore_1798627365280.jpg',
    description: 'Stories, missing words, and clear sentences.',
  },
  {
    id: 'CIPHER',
    domain: 'VR',
    name: 'Verbal Puzzles',
    domainLabel: 'Word codes & number patterns',
    targetWeightPct: 22,
    accentHex: '#0284C7',
    imagePath: '/src/assets/images/guild_cipher_code_1798627362192.jpg',
    description: 'Word links, letter codes, and number patterns.',
  },
  {
    id: 'ENGINE',
    domain: 'MATHS',
    name: 'Maths',
    domainLabel: 'Problem solving & quick numbers',
    targetWeightPct: 25,
    accentHex: '#059669',
    imagePath: '/src/assets/images/guild_engine_logic_1798627363495.jpg',
    description: 'Fractions, ratios, shapes, and word problems.',
  },
  {
    id: 'SPATIAL',
    domain: 'NVR_SPATIAL',
    name: 'Shapes & 3D',
    domainLabel: '2D patterns & 3D folding',
    targetWeightPct: 25,
    accentHex: '#2563EB',
    imagePath: '/src/assets/images/guild_spatial_architect_1798627362274.jpg',
    description: 'Shape sequences, cube nets, and paper folds.',
  },
];

export const HUB_BANNER_IMAGE = '/src/assets/images/hub_command_banner_1798627360695.jpg';

export interface SeasonConfig {
  season: number;
  name: string;
  windowLabel: string;
  summary: string;
  timedDefault: boolean;
  hideTopicHeaders: boolean;
  placeholderRuleActive: boolean;
  airlockAudioActive: boolean;
  heavyMocksLocked: boolean;
}

export const SEASONS: SeasonConfig[] = [
  {
    season: 1,
    name: 'Learn the Tricks',
    windowLabel: 'Jan–Mar 2027',
    summary: 'Untimed practice so you can learn each question type calmly.',
    timedDefault: false,
    hideTopicHeaders: false,
    placeholderRuleActive: false,
    airlockAudioActive: false,
    heavyMocksLocked: false,
  },
  {
    season: 2,
    name: 'Mixed Practice',
    windowLabel: 'Apr–Jun 2027',
    summary: 'Short mixed sets with a wall clock and real answer-sheet habits.',
    timedDefault: true,
    hideTopicHeaders: true,
    placeholderRuleActive: true,
    airlockAudioActive: true,
    heavyMocksLocked: false,
  },
  {
    season: 3,
    name: 'Exam Ready',
    windowLabel: 'Jul–Aug 2027',
    summary: 'Timed sets with spoken exam instructions and printable paper mocks.',
    timedDefault: true,
    hideTopicHeaders: true,
    placeholderRuleActive: true,
    airlockAudioActive: true,
    heavyMocksLocked: false,
  },
  {
    season: 4,
    name: 'Light & Fresh',
    windowLabel: 'Early Sept 2027',
    summary: 'Short 15-minute refreshers before test weekend. Heavy mocks paused.',
    timedDefault: false,
    hideTopicHeaders: true,
    placeholderRuleActive: true,
    airlockAudioActive: false,
    heavyMocksLocked: true,
  },
];

export interface CodexNodeMeta {
  code: string;
  number: number;
  domain: DomainCode;
  subGroup: 'ENG_4' | 'MATH_5' | 'VR_24' | 'NVR_2D_9' | 'SPATIAL_3D_6';
  name: string;
  /** Strictly under 20 words per FR-GAM-01 */
  shortcut: string;
  targetSeconds: number;
}

export const CODEX_39_NODES: CodexNodeMeta[] = [
  // 24 Verbal Puzzle Types
  { code: 'VR_HIDDEN_4LETTER', number: 1, domain: 'VR', subGroup: 'VR_24', name: 'Hidden Four-Letter Word', shortcut: 'Look where one word ends and the next begins. Split 2+2 or 3+1.', targetSeconds: 38 },
  { code: 'VR_LETTER_SERIES', number: 2, domain: 'VR', subGroup: 'VR_24', name: 'Letter Sequences', shortcut: 'Count jumps between first letters first, then do the second letters.', targetSeconds: 40 },
  { code: 'VR_LETTER_CODES', number: 3, domain: 'VR', subGroup: 'VR_24', name: 'Letter Codes', shortcut: 'Use the A–Z strip to count steps forward or back from code to word.', targetSeconds: 40 },
  { code: 'VR_WORD_NUMBER_CODES', number: 4, domain: 'VR', subGroup: 'VR_24', name: 'Word-to-Number Codes', shortcut: 'Spot matching digits in the same column to find shared letters fast.', targetSeconds: 45 },
  { code: 'VR_COMPOUND_WORDS', number: 5, domain: 'VR', subGroup: 'VR_24', name: 'Joined Words', shortcut: 'Join one left word with one right word. Check the spelling stays exact.', targetSeconds: 35 },
  { code: 'VR_CLOSEST_MEANING', number: 6, domain: 'VR', subGroup: 'VR_24', name: 'Closest Meaning', shortcut: 'Match the same type of word first (action to action), then pick closest meaning.', targetSeconds: 35 },
  { code: 'VR_OPPOSITE_MEANING', number: 7, domain: 'VR', subGroup: 'VR_24', name: 'Opposite Meaning', shortcut: 'Pick the true opposite of the same word type—watch out for near-matches.', targetSeconds: 35 },
  { code: 'VR_ODD_TWO_OUT', number: 8, domain: 'VR', subGroup: 'VR_24', name: 'Odd Two Words Out', shortcut: 'Group three words that belong together; the leftover two are the answer.', targetSeconds: 38 },
  { code: 'VR_ANALOGY_PAIRS', number: 9, domain: 'VR', subGroup: 'VR_24', name: 'Word Pairs', shortcut: 'Make one short sentence linking the first pair, then use it on the second.', targetSeconds: 38 },
  { code: 'VR_HOMONYMS', number: 10, domain: 'VR', subGroup: 'VR_24', name: 'Two-Meaning Words', shortcut: 'Try one word in both brackets—it may be a thing in one and an action in the other.', targetSeconds: 36 },
  { code: 'VR_MOVE_ONE_LETTER', number: 11, domain: 'VR', subGroup: 'VR_24', name: 'Move One Letter', shortcut: 'Take one letter out so word one stays real, then place it into word two.', targetSeconds: 42 },
  { code: 'VR_INSERT_A_LETTER', number: 12, domain: 'VR', subGroup: 'VR_24', name: 'Add One Letter', shortcut: 'Try common letters (S, T, E, R, N) to complete both word pairs.', targetSeconds: 38 },
  { code: 'VR_MISSING_3LETTER', number: 13, domain: 'VR', subGroup: 'VR_24', name: 'Missing Three-Letter Word', shortcut: 'Read the sentence for sense first, then drop in a real three-letter word.', targetSeconds: 40 },
  { code: 'VR_NUMBER_SERIES', number: 14, domain: 'VR', subGroup: 'VR_24', name: 'Number Sequences', shortcut: 'Write the jumps between numbers. If they go up and down, check every second number.', targetSeconds: 42 },
  { code: 'VR_COMPLETE_SUM', number: 15, domain: 'VR', subGroup: 'VR_24', name: 'Balance the Sum', shortcut: 'Work out the full side first, then work backwards to find the missing number.', targetSeconds: 42 },
  { code: 'VR_RELATED_NUMBERS', number: 16, domain: 'VR', subGroup: 'VR_24', name: 'Number Trios', shortcut: 'Test adding, taking away, multiplying, or halving the outer numbers on both examples.', targetSeconds: 45 },
  { code: 'VR_LETTER_EQUATIONS', number: 17, domain: 'VR', subGroup: 'VR_24', name: 'Letter Sums', shortcut: 'Swap letters for their numbers, solve the sum, then turn the answer back to a letter.', targetSeconds: 40 },
  { code: 'VR_LOGIC_DEDUCTION', number: 18, domain: 'VR', subGroup: 'VR_24', name: 'Logic Clues', shortcut: 'Draw a quick line or list in the margin and cross out clues that cannot work.', targetSeconds: 50 },
  { code: 'VR_WORD_CONNECTIONS', number: 19, domain: 'VR', subGroup: 'VR_24', name: 'Word Links', shortcut: 'Find what connects the pair—what it is made of, where it lives, or what it does.', targetSeconds: 38 },
  { code: 'VR_ANAGRAM_CLUE', number: 20, domain: 'VR', subGroup: 'VR_24', name: 'Jumbled Words', shortcut: 'Use the sentence clue to guess the word, then check every letter matches.', targetSeconds: 42 },
  { code: 'VR_WORD_MORPH', number: 21, domain: 'VR', subGroup: 'VR_24', name: 'Word Ladder', shortcut: 'Change one letter per step and get the vowels close to the target word early.', targetSeconds: 44 },
  { code: 'VR_ALPHABET_POSITIONS', number: 22, domain: 'VR', subGroup: 'VR_24', name: 'Mirror Alphabet', shortcut: 'Pair letters from opposite ends of the A–Z strip: A with Z, B with Y, C with X.', targetSeconds: 40 },
  { code: 'VR_SHUFFLED_SENTENCE', number: 23, domain: 'VR', subGroup: 'VR_24', name: 'Extra Word in Sentence', shortcut: 'Build the real sentence first; the one word that does not fit is the answer.', targetSeconds: 45 },
  { code: 'VR_CONCEPT_ORDER', number: 24, domain: 'VR', subGroup: 'VR_24', name: 'Put in Order', shortcut: 'Line items up smallest to biggest (or first to last) and pick the middle one.', targetSeconds: 35 },

  // 9 2D Shape Types
  { code: 'NVR_ODD_ONE_OUT', number: 25, domain: 'NVR_SPATIAL', subGroup: 'NVR_2D_9', name: 'Odd Shape Out', shortcut: 'Check Shape, Count, Size, Shading, Place, and Turn one by one.', targetSeconds: 30 },
  { code: 'NVR_SERIES', number: 26, domain: 'NVR_SPATIAL', subGroup: 'NVR_2D_9', name: 'Shape Sequences', shortcut: 'Follow one detail across the boxes, cross out wrong options, then check a second detail.', targetSeconds: 32 },
  { code: 'NVR_ANALOGY', number: 27, domain: 'NVR_SPATIAL', subGroup: 'NVR_2D_9', name: 'Shape Pairs', shortcut: 'Spot every change from A to B, then make those exact changes to C.', targetSeconds: 32 },
  { code: 'NVR_MATRICES', number: 28, domain: 'NVR_SPATIAL', subGroup: 'NVR_2D_9', name: 'Shape Grids', shortcut: 'Find the pattern across each row first, then check down each column too.', targetSeconds: 35 },
  { code: 'NVR_CODE_BREAK', number: 29, domain: 'NVR_SPATIAL', subGroup: 'NVR_2D_9', name: 'Shape Codes', shortcut: 'Compare two shapes that share a letter to see what that letter stands for.', targetSeconds: 34 },
  { code: 'NVR_LIKE_SHAPES', number: 30, domain: 'NVR_SPATIAL', subGroup: 'NVR_2D_9', name: 'Most Alike', shortcut: 'Find the one rule both shapes share—like number of sides, shading, or symmetry.', targetSeconds: 30 },
  { code: 'NVR_ROTATION_2D', number: 31, domain: 'NVR_SPATIAL', subGroup: 'NVR_2D_9', name: 'Turned Shapes', shortcut: 'Watch one pointed corner as it turns clockwise; cross out mirror flips.', targetSeconds: 30 },
  { code: 'NVR_REFLECTION_2D', number: 32, domain: 'NVR_SPATIAL', subGroup: 'NVR_2D_9', name: 'Mirror Shapes', shortcut: 'Parts close to the mirror stay close; arrows pointing at the mirror point back.', targetSeconds: 30 },
  { code: 'NVR_HIDDEN_SHAPE', number: 33, domain: 'NVR_SPATIAL', subGroup: 'NVR_2D_9', name: 'Hidden Shape', shortcut: 'Find the sharpest corner first and check the exact size without turning it.', targetSeconds: 32 },

  // 6 3D Shape Types
  { code: 'SPATIAL_CUBE_NET', number: 34, domain: 'NVR_SPATIAL', subGroup: 'SPATIAL_3D_6', name: 'Cube Nets', shortcut: 'Rule out opposite faces first—every second square in a row can never touch.', targetSeconds: 35 },
  { code: 'SPATIAL_PAPER_FOLD', number: 35, domain: 'NVR_SPATIAL', subGroup: 'SPATIAL_3D_6', name: 'Paper Folding', shortcut: 'Unfold one crease at a time backwards, mirroring each hole across the fold.', targetSeconds: 34 },
  { code: 'SPATIAL_BLOCK_COUNT', number: 36, domain: 'NVR_SPATIAL', subGroup: 'SPATIAL_3D_6', name: 'Block Counting', shortcut: 'Count each stack from top to bottom—remember hidden blocks holding up tall stacks.', targetSeconds: 35 },
  { code: 'SPATIAL_3D_ROTATION', number: 37, domain: 'NVR_SPATIAL', subGroup: 'SPATIAL_3D_6', name: '3D Shape Turns', shortcut: 'Follow the longest arm and which way the corner bends; cross out mirror flips.', targetSeconds: 35 },
  { code: 'SPATIAL_TOP_VIEW', number: 38, domain: 'NVR_SPATIAL', subGroup: 'SPATIAL_3D_6', name: 'Top & Side Views', shortcut: 'Imagine looking straight down from above—just count the squares, ignore height.', targetSeconds: 34 },
  { code: 'SPATIAL_COMPOSITE_FIT', number: 39, domain: 'NVR_SPATIAL', subGroup: 'SPATIAL_3D_6', name: 'Shape Jigsaw', shortcut: 'Count the total small squares first, then match the longest flat outside edge.', targetSeconds: 35 },
];

export const CORE_ACADEMIC_NODES: CodexNodeMeta[] = [
  {
    code: 'ENG_COMPREHENSION_INFERENCE',
    number: 40,
    domain: 'ENGLISH',
    subGroup: 'ENG_4',
    name: 'Reading & Clues',
    shortcut: 'Point straight to the line in the passage that proves your choice.',
    targetSeconds: 55,
  },
  {
    code: 'ENG_CLOZE_CONTEXT',
    number: 41,
    domain: 'ENGLISH',
    subGroup: 'ENG_4',
    name: 'Missing Words',
    shortcut: 'Read before and after the gap and guess your own word before checking choices.',
    targetSeconds: 45,
  },
  {
    code: 'ENG_SPAG_PRECISION',
    number: 42,
    domain: 'ENGLISH',
    subGroup: 'ENG_4',
    name: 'Spelling & Grammar',
    shortcut: 'Expand short words like it’s (it is) and test if both sides of a semicolon stand alone.',
    targetSeconds: 40,
  },
  {
    code: 'ENG_CLASSIC_LIT',
    number: 43,
    domain: 'ENGLISH',
    subGroup: 'ENG_4',
    name: 'Classic Stories',
    shortcut: 'Use the surrounding sentence to decode older words and notice the mood.',
    targetSeconds: 60,
  },
  {
    code: 'MATH_FRACTIONS_PCT',
    number: 44,
    domain: 'MATHS',
    subGroup: 'MATH_5',
    name: 'Fractions & Percentages',
    shortcut: 'Find 10% (divide by 10) or one unit part first, then build up to the answer.',
    targetSeconds: 55,
  },
  {
    code: 'MATH_RATIO_PROPORTION',
    number: 45,
    domain: 'MATHS',
    subGroup: 'MATH_5',
    name: 'Ratios & Scaling',
    shortcut: 'Add the ratio parts to find the value of 1 part, then multiply.',
    targetSeconds: 55,
  },
  {
    code: 'MATH_ALGEBRA_WORD',
    number: 46,
    domain: 'MATHS',
    subGroup: 'MATH_5',
    name: 'Word Problems & Algebra',
    shortcut: 'Undo each step backwards in reverse order and check your number back in the story.',
    targetSeconds: 60,
  },
  {
    code: 'MATH_GEOMETRY_MEASURE',
    number: 47,
    domain: 'MATHS',
    subGroup: 'MATH_5',
    name: 'Angles, Area & Time',
    shortcut: 'Angles in a triangle total 180°; count time forward in clean hour hops.',
    targetSeconds: 50,
  },
  {
    code: 'MATH_NUMBER_DATA',
    number: 48,
    domain: 'MATHS',
    subGroup: 'MATH_5',
    name: 'Primes, Factors & Charts',
    shortcut: 'Mean × count gives the total; check prime numbers only have two factors.',
    targetSeconds: 50,
  },
];

export const ALL_48_SKILLS: CodexNodeMeta[] = [...CODEX_39_NODES, ...CORE_ACADEMIC_NODES];

export const DEFAULT_WARWICKSHIRE_MILESTONES = [
  {
    code: 'WCC_FAMILIARISATION',
    title: 'Download the official Warwickshire practice booklet',
    targetDateLabel: 'Jan 2027',
    category: 'Prep',
    notes: 'Check the horizontal pencil-line answer sheet rules and exam hall guidelines.',
    sortOrder: 1,
  },
  {
    code: 'WCC_PORTAL_OPEN',
    title: 'Warwickshire 11+ registration opens (expected)',
    targetDateLabel: 'May 2027',
    category: 'Registration',
    notes: 'Create your Warwickshire Admissions account and check priority-area address proof.',
    sortOrder: 2,
  },
  {
    code: 'WCC_ACCESS_ARRANGEMENTS',
    title: 'Apply for any extra time or exam support (if needed)',
    targetDateLabel: 'Early Jun 2027',
    category: 'Registration',
    notes: 'Check Warwickshire County Council’s deadline if your child needs access adjustments.',
    sortOrder: 3,
  },
  {
    code: 'WCC_REG_DEADLINE',
    title: '11+ registration closes (expected)',
    targetDateLabel: 'Late Jun 2027',
    category: 'Registration',
    notes: 'Tick the West Midlands score-sharing box if considering Birmingham or nearby schools.',
    sortOrder: 4,
  },
  {
    code: 'WCC_SUMMER_MOCKS',
    title: 'Sit 4 printed timed practice papers over summer',
    targetDateLabel: 'Jul–Aug 2027',
    category: 'Practice',
    notes: 'Use the Print & Scan tab to check for skipped rows or blank answers.',
    sortOrder: 5,
  },
  {
    code: 'WCC_TEST_WEEKEND',
    title: 'Warwickshire 11+ Exam Weekend',
    targetDateLabel: 'Mid-Sept 2027',
    category: 'Exam Day',
    notes: 'Pack 2 sharpened HB pencils, a clean rubber, water bottle, and silent wristwatch.',
    sortOrder: 6,
  },
  {
    code: 'WCC_RESULTS_CAF',
    title: 'Receive results & submit school choices (CAF)',
    targetDateLabel: 'Oct 2027',
    category: 'Admissions',
    notes: 'Compare results with published Warwickshire score ranges before the 31 October deadline.',
    sortOrder: 7,
  },
];
