/**
 * Curated & procedural Warwickshire 11+ micro-puzzle generators for the
 * 3 Brain-Boost Goofy Arcade games:
 *   1. Eraser Bounce Climb  -> Quick Mental Maths & Number Property Boost Pads
 *   2. Ink Splat Whack-a-Crab -> 11+ Vocabulary (Synonyms / Antonyms) & Number Fluency Targets
 *   3. Flappy Goofy Fish    -> Dual-Gate Sequences, Alphabet Steps, Halving & Odd-One-Out
 *
 * Every prompt is age-calibrated for Year 4–5 (9–10 year olds), guaranteed unambiguous,
 * and designed to be read in under 1.5 seconds mid-game.
 */

export interface TwoChoiceBrainPrompt {
  prompt: string;
  correctLabel: string;
  decoyLabel: string;
  tag: string;
}

export interface CrabTargetRule {
  id: string;
  cue: string;
  tag: string;
  targets: string[];
  decoys: string[];
}

function pickRandom<T>(items: readonly T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}

function randomInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

// ============================================================================
// 1. ERASER BOUNCE CLIMB — MENTAL MATHS & NUMBER PROPERTY BOOST PADS
// ============================================================================
const FACTOR_PROMPTS: TwoChoiceBrainPrompt[] = [
  { prompt: 'Factor of 36', correctLabel: '9', decoyLabel: '8', tag: 'Maths' },
  { prompt: 'Factor of 42', correctLabel: '7', decoyLabel: '8', tag: 'Maths' },
  { prompt: 'Factor of 48', correctLabel: '12', decoyLabel: '9', tag: 'Maths' },
  { prompt: 'Factor of 56', correctLabel: '8', decoyLabel: '9', tag: 'Maths' },
  { prompt: 'Factor of 60', correctLabel: '15', decoyLabel: '14', tag: 'Maths' },
  { prompt: 'Prime Number', correctLabel: '19', decoyLabel: '21', tag: 'Maths' },
  { prompt: 'Prime Number', correctLabel: '23', decoyLabel: '27', tag: 'Maths' },
  { prompt: 'Prime Number', correctLabel: '17', decoyLabel: '15', tag: 'Maths' },
  { prompt: 'Prime Number', correctLabel: '29', decoyLabel: '33', tag: 'Maths' },
  { prompt: 'Square Number', correctLabel: '64', decoyLabel: '54', tag: 'Maths' },
  { prompt: 'Square Number', correctLabel: '49', decoyLabel: '42', tag: 'Maths' },
  { prompt: 'Square Number', correctLabel: '81', decoyLabel: '72', tag: 'Maths' },
  { prompt: 'Multiple of 9', correctLabel: '63', decoyLabel: '64', tag: 'Maths' },
  { prompt: 'Multiple of 7', correctLabel: '56', decoyLabel: '54', tag: 'Maths' },
  { prompt: 'Multiple of 8', correctLabel: '72', decoyLabel: '76', tag: 'Maths' },
  { prompt: '¼ of 80 = ?', correctLabel: '20', decoyLabel: '25', tag: 'Maths' },
  { prompt: '⅓ of 36 = ?', correctLabel: '12', decoyLabel: '9', tag: 'Maths' },
  { prompt: '10% of 240 = ?', correctLabel: '24', decoyLabel: '12', tag: 'Maths' },
];

export function nextMathsBoostPrompt(lastPrompt?: string): TwoChoiceBrainPrompt {
  for (let attempt = 0; attempt < 6; attempt++) {
    const roll = Math.random();
    let candidate: TwoChoiceBrainPrompt;

    if (roll < 0.42) {
      // Quick times tables (3..12 x 4..12)
      const a = randomInt(3, 12);
      const b = randomInt(4, 12);
      const ans = a * b;
      const offsetChoices = [-a, a, -b, b, -2, 2, 4, -4].filter((d) => ans + d > 4 && d !== 0);
      const decoy = ans + pickRandom(offsetChoices);
      candidate = {
        prompt: `${a} × ${b} = ?`,
        correctLabel: String(ans),
        decoyLabel: String(decoy),
        tag: 'Maths',
      };
    } else if (roll < 0.68) {
      // Snappy mental add/sub or division
      if (Math.random() < 0.5) {
        const b = randomInt(4, 11);
        const q = randomInt(4, 12);
        const dividend = b * q;
        const decoy = q + (Math.random() < 0.5 ? 1 : -1) * randomInt(1, 2);
        candidate = {
          prompt: `${dividend} ÷ ${b} = ?`,
          correctLabel: String(q),
          decoyLabel: String(Math.max(2, decoy === q ? q + 2 : decoy)),
          tag: 'Maths',
        };
      } else {
        const base = randomInt(24, 68);
        const add = randomInt(13, 29);
        const ans = base + add;
        const decoy = ans + pickRandom([-10, 10, -2, 2, 4]);
        candidate = {
          prompt: `${base} + ${add} = ?`,
          correctLabel: String(ans),
          decoyLabel: String(decoy),
          tag: 'Maths',
        };
      }
    } else {
      candidate = pickRandom(FACTOR_PROMPTS);
    }

    if (candidate.prompt !== lastPrompt && candidate.correctLabel !== candidate.decoyLabel) {
      return candidate;
    }
  }
  return pickRandom(FACTOR_PROMPTS);
}

// ============================================================================
// 2. INK SPLAT WHACK-A-CRAB — 11+ VOCABULARY & NUMBER TARGET DECK
// ============================================================================
export const CRAB_TARGET_RULES: readonly CrabTargetRule[] = [
  {
    id: 'syn-brave',
    cue: 'Splat SYNONYMS of BRAVE',
    tag: '11+ Vocab',
    targets: ['BOLD', 'DARING', 'VALIANT', 'FEARLESS', 'GALLANT'],
    decoys: ['TIMID', 'SHY', 'WARY', 'GLOOMY', 'FRAIL'],
  },
  {
    id: 'syn-swift',
    cue: 'Splat SYNONYMS of SWIFT',
    tag: '11+ Vocab',
    targets: ['RAPID', 'BRISK', 'NIMBLE', 'FLEET', 'SPEEDY'],
    decoys: ['SLUGGISH', 'STILL', 'LATE', 'DULL', 'HEAVY'],
  },
  {
    id: 'ant-scarce',
    cue: 'Splat ANTONYMS of SCARCE',
    tag: '11+ Vocab',
    targets: ['AMPLE', 'PLENTY', 'LAVISH', 'ABUNDANT', 'COPIOUS'],
    decoys: ['RARE', 'SPARSE', 'MEAGRE', 'SCANT', 'TINY'],
  },
  {
    id: 'syn-clever',
    cue: 'Splat SYNONYMS of CLEVER',
    tag: '11+ Vocab',
    targets: ['SHREWD', 'ASTUTE', 'WITTY', 'BRIGHT', 'KEEN'],
    decoys: ['FOOLISH', 'BLUNT', 'VAGUE', 'DULL', 'CLUMSY'],
  },
  {
    id: 'ant-ancient',
    cue: 'Splat ANTONYMS of ANCIENT',
    tag: '11+ Vocab',
    targets: ['MODERN', 'RECENT', 'FRESH', 'CURRENT', 'NOVEL'],
    decoys: ['ANTIQUE', 'AGED', 'OLD', 'DUSTY', 'ELDER'],
  },
  {
    id: 'syn-calm',
    cue: 'Splat SYNONYMS of CALM',
    tag: '11+ Vocab',
    targets: ['SERENE', 'PLACID', 'TRANQUIL', 'STILL', 'MILD'],
    decoys: ['FIERCE', 'FRANTIC', 'WILD', 'ROWDY', 'ROUGH'],
  },
  {
    id: 'ant-generous',
    cue: 'Splat ANTONYMS of GENEROUS',
    tag: '11+ Vocab',
    targets: ['STINGY', 'MEAN', 'MISERLY', 'GREEDY', 'SELFISH'],
    decoys: ['KIND', 'NOBLE', 'GIVING', 'WARM', 'FAIR'],
  },
  {
    id: 'syn-hide',
    cue: 'Splat SYNONYMS of HIDE',
    tag: '11+ Vocab',
    targets: ['CONCEAL', 'CLOAK', 'VEIL', 'SHROUD', 'MASK'],
    decoys: ['REVEAL', 'SHOW', 'EXPOSE', 'GLOW', 'OPEN'],
  },
  {
    id: 'num-mult6',
    cue: 'Splat MULTIPLES of 6',
    tag: '11+ Maths',
    targets: ['12', '18', '24', '36', '42', '54'],
    decoys: ['14', '20', '28', '34', '46', '52'],
  },
  {
    id: 'num-primes',
    cue: 'Splat PRIME NUMBERS',
    tag: '11+ Maths',
    targets: ['7', '11', '13', '17', '19', '23', '29'],
    decoys: ['9', '15', '21', '25', '27', '33', '35'],
  },
  {
    id: 'num-squares',
    cue: 'Splat SQUARE NUMBERS',
    tag: '11+ Maths',
    targets: ['9', '16', '25', '36', '49', '64', '81'],
    decoys: ['12', '18', '24', '32', '48', '60', '72'],
  },
  {
    id: 'num-mult8',
    cue: 'Splat MULTIPLES of 8',
    tag: '11+ Maths',
    targets: ['16', '24', '32', '40', '56', '64', '72'],
    decoys: ['18', '28', '36', '44', '54', '62', '70'],
  },
];

export function nextCrabTargetRule(excludeIds: string[]): CrabTargetRule {
  const pool = CRAB_TARGET_RULES.filter((r) => !excludeIds.includes(r.id));
  return pickRandom(pool.length > 0 ? pool : CRAB_TARGET_RULES);
}

// ============================================================================
// 3. FLAPPY GOOFY FISH — DUAL-GATE SEQUENCES, VR & QUICK LOGIC
// ============================================================================
const STATIC_FLAPPY_GATES: readonly TwoChoiceBrainPrompt[] = [
  // Number Sequences
  { prompt: 'Next: 3, 6, 12, 24, ?', correctLabel: '48', decoyLabel: '36', tag: 'Sequence' },
  { prompt: 'Next: 5, 11, 17, 23, ?', correctLabel: '29', decoyLabel: '28', tag: 'Sequence' },
  { prompt: 'Next: 1, 4, 9, 16, ?', correctLabel: '25', decoyLabel: '24', tag: 'Sequence' },
  { prompt: 'Next: 40, 35, 30, 25, ?', correctLabel: '20', decoyLabel: '15', tag: 'Sequence' },
  { prompt: 'Next: 2, 5, 10, 17, ?', correctLabel: '26', decoyLabel: '24', tag: 'Sequence' },
  { prompt: 'Next: 80, 40, 20, ?', correctLabel: '10', decoyLabel: '15', tag: 'Sequence' },
  { prompt: 'Next: 7, 14, 21, 28, ?', correctLabel: '35', decoyLabel: '36', tag: 'Sequence' },
  { prompt: 'Next: 100, 91, 82, ?', correctLabel: '73', decoyLabel: '74', tag: 'Sequence' },
  // Verbal Reasoning Alphabet Steps
  { prompt: 'Letter (+2): C → E → G → ?', correctLabel: 'I', decoyLabel: 'H', tag: 'VR Code' },
  { prompt: 'Letter (+3): B → E → H → ?', correctLabel: 'K', decoyLabel: 'J', tag: 'VR Code' },
  { prompt: 'Letter (−2): Z → X → V → ?', correctLabel: 'T', decoyLabel: 'U', tag: 'VR Code' },
  { prompt: 'Letter (+2): M → O → Q → ?', correctLabel: 'S', decoyLabel: 'R', tag: 'VR Code' },
  { prompt: 'Letter (+3): D → G → J → ?', correctLabel: 'M', decoyLabel: 'L', tag: 'VR Code' },
  { prompt: 'Letter (−1): P → O → N → ?', correctLabel: 'M', decoyLabel: 'L', tag: 'VR Code' },
  // Quick Halving / Doubling / Odd-One-Out
  { prompt: 'Half of 74 = ?', correctLabel: '37', decoyLabel: '32', tag: 'Maths' },
  { prompt: 'Half of 96 = ?', correctLabel: '48', decoyLabel: '46', tag: 'Maths' },
  { prompt: 'Double 38 = ?', correctLabel: '76', decoyLabel: '74', tag: 'Maths' },
  { prompt: 'Double 47 = ?', correctLabel: '94', decoyLabel: '84', tag: 'Maths' },
  { prompt: 'Odd one out: Apple, Pear, Carrot', correctLabel: 'Carrot', decoyLabel: 'Pear', tag: 'VR Logic' },
  { prompt: 'Odd one out: Oak, Elm, Rose', correctLabel: 'Rose', decoyLabel: 'Elm', tag: 'VR Logic' },
  { prompt: 'Odd one out: Flute, Drum, Violin', correctLabel: 'Drum', decoyLabel: 'Flute', tag: 'VR Logic' },
  { prompt: 'Odd one out: 15, 25, 32, 40', correctLabel: '32', decoyLabel: '25', tag: 'Maths' },
  { prompt: 'Synonym of TINY', correctLabel: 'Minute', decoyLabel: 'Vast', tag: 'Vocab' },
  { prompt: 'Antonym of BRIGHT', correctLabel: 'Dim', decoyLabel: 'Vivid', tag: 'Vocab' },
];

export function nextFlappyGatePrompt(lastPrompt?: string): TwoChoiceBrainPrompt {
  for (let attempt = 0; attempt < 6; attempt++) {
    let candidate: TwoChoiceBrainPrompt;
    if (Math.random() < 0.35) {
      // Procedural linear sequence
      const start = randomInt(3, 18);
      const step = pickRandom([3, 4, 6, 7, 8, 9]);
      const n1 = start;
      const n2 = start + step;
      const n3 = start + step * 2;
      const ans = start + step * 3;
      const decoy = ans + pickRandom([-2, -1, 1, 2, 3]);
      candidate = {
        prompt: `Next: ${n1}, ${n2}, ${n3}, ?`,
        correctLabel: String(ans),
        decoyLabel: String(decoy),
        tag: 'Sequence',
      };
    } else {
      candidate = pickRandom(STATIC_FLAPPY_GATES);
    }

    if (candidate.prompt !== lastPrompt && candidate.correctLabel !== candidate.decoyLabel) {
      return candidate;
    }
  }
  return pickRandom(STATIC_FLAPPY_GATES);
}
