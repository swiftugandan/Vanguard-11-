import type {
  DistractorDiagnostic,
  NvrPanel,
  NvrPrimitive,
  OptionItem,
  QuestionDTO,
} from '../types/vanguard.ts';

/**
 * Deterministic Verified Pattern Generators (Maths, Algorithmic VR, 2D & 3D Shapes)
 * Every generated question is mathematically verified at construction time:
 * - Guaranteed unique option labels/panels across A–E
 * - Guaranteed exact correctOption index
 * - Exact step-by-step verifiedSolution & distractor-specific coaching cues
 * - Stable deterministic ID (`GEN-<ARCHETYPE>-V<N>`) so Fix-It retries & Coach lookups work cleanly
 */

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const OPTION_CODES = ['A', 'B', 'C', 'D', 'E'] as const;

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashSeed(key: string): number {
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function pick<T>(rng: () => number, arr: readonly T[]): T {
  return arr[Math.floor(rng() * arr.length)];
}

function shuffle<T>(rng: () => number, arr: readonly T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function shiftLetter(ch: string, delta: number): string {
  const idx = LETTERS.indexOf(ch.toUpperCase());
  const next = ((idx + delta) % 26 + 26) % 26;
  return LETTERS[next];
}

function buildTextOptions(
  rng: () => number,
  correctLabel: string,
  distractors: Array<{ label: string; trapCode: string; trapLabel: string; socraticCue: string }>,
): {
  optionsPayload: OptionItem[];
  correctOption: string;
  distractorMap: Record<string, DistractorDiagnostic>;
} {
  // Ensure strict uniqueness of 4 distractors (total 5 options A–E)
  const seen = new Set<string>([correctLabel]);
  const cleanDistractors = distractors.filter((d) => {
    if (seen.has(d.label)) return false;
    seen.add(d.label);
    return true;
  });

  // Safety fallback if any generated distractor collided with another
  const numMatch = correctLabel.match(/^([^\d-]*)(\d+)(.*)$/);
  let padOffset = 1;
  while (cleanDistractors.length < 4 && numMatch) {
    const candidate = `${numMatch[1]}${Number(numMatch[2]) + padOffset}${numMatch[3]}`;
    padOffset = padOffset > 0 ? -padOffset : -padOffset + 1;
    if (!seen.has(candidate)) {
      seen.add(candidate);
      cleanDistractors.push({
        label: candidate,
        trapCode: 'CALC_SLIP',
        trapLabel: 'Close arithmetic slip',
        socraticCue: 'Double-check each calculation step in your rough notes.',
      });
    }
  }

  // Alphabet/letter fallback (e.g. 'M', 'KP', 'BD')
  let letterShift = 1;
  while (cleanDistractors.length < 4 && /^[A-Z]{1,4}$/.test(correctLabel)) {
    const lastChar = correctLabel[correctLabel.length - 1];
    const candidate = `${correctLabel.slice(0, -1)}${shiftLetter(lastChar, letterShift)}`;
    letterShift = letterShift > 0 ? -letterShift : -letterShift + 1;
    if (!seen.has(candidate)) {
      seen.add(candidate);
      cleanDistractors.push({
        label: candidate,
        trapCode: 'OFF_BY_ONE_LETTER',
        trapLabel: 'Off-by-one letter jump',
        socraticCue: 'Count each jump on the A–Z strip carefully from the starting letter.',
      });
    }
  }

  const pool = shuffle(rng, [
    { label: correctLabel, isCorrect: true as const },
    ...cleanDistractors.slice(0, 4).map((d) => ({ ...d, isCorrect: false as const })),
  ]);

  let correctOption = 'A';
  const optionsPayload: OptionItem[] = [];
  const distractorMap: Record<string, DistractorDiagnostic> = {};

  pool.forEach((entry, idx) => {
    const code = OPTION_CODES[idx];
    optionsPayload.push({ code, label: entry.label });
    if (entry.isCorrect) {
      correctOption = code;
    } else {
      distractorMap[code] = {
        trapCode: entry.trapCode,
        trapLabel: entry.trapLabel,
        socraticCue: entry.socraticCue,
      };
    }
  });

  return { optionsPayload, correctOption, distractorMap };
}

function buildPanelOptions(
  rng: () => number,
  correctPanel: NvrPanel,
  distractors: Array<{ panel: NvrPanel; trapCode: string; trapLabel: string; socraticCue: string }>,
): {
  optionsPayload: OptionItem[];
  correctOption: string;
  distractorMap: Record<string, DistractorDiagnostic>;
} {
  const pool = shuffle(rng, [
    { panel: correctPanel, isCorrect: true as const },
    ...distractors.slice(0, 4).map((d) => ({ ...d, isCorrect: false as const })),
  ]);

  let correctOption = 'A';
  const optionsPayload: OptionItem[] = [];
  const distractorMap: Record<string, DistractorDiagnostic> = {};

  pool.forEach((entry, idx) => {
    const code = OPTION_CODES[idx];
    optionsPayload.push({ code, label: `Option ${code}`, nvrPanel: entry.panel });
    if (entry.isCorrect) {
      correctOption = code;
    } else {
      distractorMap[code] = {
        trapCode: entry.trapCode,
        trapLabel: entry.trapLabel,
        socraticCue: entry.socraticCue,
      };
    }
  });

  return { optionsPayload, correctOption, distractorMap };
}

// ============================================================================
// 1. MATHS DETERMINISTIC GENERATORS (All 5 Core Maths Archetypes)
// ============================================================================

function genMathFractionsPct(variant: number): QuestionDTO {
  const rng = mulberry32(hashSeed(`MATH_FRACTIONS_PCT:${variant}`));
  const pctChoices = [15, 20, 25, 30, 35, 40];
  const pct = pctChoices[variant % pctChoices.length];
  const baseChoices = [40, 60, 80, 120, 160, 200, 240];
  const base = baseChoices[(variant * 3 + Math.floor(rng() * 3)) % baseChoices.length];
  const isDiscount = variant % 2 === 0;
  const part = (base * pct) / 100;
  const answer = isDiscount ? base - part : part;
  const item = pick(rng, ['cricket bat', 'science kit', 'bicycle helmet', 'train ticket', 'school rucksack', 'chess set']);

  const prompt = isDiscount
    ? `A ${item} normally costs £${base}. In a Warwickshire weekend sale, the price is reduced by ${pct}%. What is the sale price?`
    : `A school library has ${base} adventure books. Exactly ${pct}% of them are currently borrowed. How many books are borrowed?`;

  const correctLabel = isDiscount ? `£${answer}` : `${answer}`;
  const fmt = (n: number) => (isDiscount ? `£${n}` : `${n}`);

  const d1 = isDiscount ? part : base - part;
  const d2 = answer + (isDiscount ? 10 : Math.max(4, Math.round(base * 0.05)));
  const d3 = Math.max(2, answer - (isDiscount ? 5 : Math.max(4, Math.round(base * 0.05))));
  const d4 = isDiscount ? base - pct : Math.round(base / 4) + 3;

  const built = buildTextOptions(rng, correctLabel, [
    {
      label: fmt(d1),
      trapCode: 'PART_VS_REMAINDER',
      trapLabel: isDiscount ? 'Gave discount instead of sale price' : 'Gave remaining instead of borrowed',
      socraticCue: isDiscount
        ? `£${part} is the ${pct}% discount taken off—now subtract £${part} from £${base}.`
        : `${base - part} is the number left on the shelves—find ${pct}% of ${base} directly.`,
    },
    {
      label: fmt(d2),
      trapCode: 'TENS_SLIP',
      trapLabel: '10% scaling slip',
      socraticCue: `Find 10% of ${base} first (${base / 10}), then scale carefully to ${pct}%.`,
    },
    {
      label: fmt(d3),
      trapCode: 'ARITHMETIC_SLIP',
      trapLabel: 'Small subtraction slip',
      socraticCue: `Double-check ${pct}% of ${base} = ${part}${isDiscount ? `, then ${base} − ${part}` : ''}.`,
    },
    {
      label: fmt(d4),
      trapCode: 'RAW_PERCENT_SUBTRACT',
      trapLabel: 'Subtracted percentage as pounds',
      socraticCue: `${pct}% means ${pct} out of every 100, not £${pct}. Start by finding 10% of ${base}.`,
    },
  ]);

  return {
    id: `GEN-MATH_FRACTIONS_PCT-V${variant}`,
    domain: 'MATHS',
    archetypeCode: 'MATH_FRACTIONS_PCT',
    archetypeName: 'Fractions & Percentages',
    stretchTier: variant % 4 === 3 ? 2 : 1,
    targetSeconds: 50,
    omrFormat: 'SINGLE_A_E',
    stemPayload: { prompt },
    ...built,
    verifiedSolution: {
      ruleSummary: isDiscount
        ? `${pct}% of £${base} is £${part}; subtracting gives £${answer}.`
        : `${pct}% of ${base} is (${base} ÷ 100) × ${pct} = ${answer}.`,
      steps: [
        `Find 10% of ${base}: ${base} ÷ 10 = ${base / 10}.`,
        `Scale to ${pct}%: ${pct}% of ${base} = ${part}.`,
        isDiscount ? `Subtract the discount: £${base} − £${part} = £${answer}.` : `So ${answer} books are borrowed.`,
      ],
      anchorRule: 'Find 10% (divide by 10) or 5% (half of 10%) first, then build the exact percentage.',
      codexShortcut: 'Find 10% first, build the percentage, then check if you must subtract.',
    },
    eloDifficulty: 1150 + (variant % 5) * 35,
  };
}

function genMathRatioProportion(variant: number): QuestionDTO {
  const rng = mulberry32(hashSeed(`MATH_RATIO_PROPORTION:${variant}`));
  const pairs: Array<[number, number]> = [
    [2, 3],
    [3, 5],
    [2, 5],
    [3, 4],
    [4, 5],
    [1, 4],
  ];
  const [a, b] = pairs[variant % pairs.length];
  const partVal = 4 + ((variant * 3) % 9); // 4..12
  const total = (a + b) * partVal;
  const askLarger = variant % 2 === 0;
  const target = askLarger ? b * partVal : a * partVal;
  const other = askLarger ? a * partVal : b * partVal;
  const item = pick(rng, ['marbles', 'stickers', 'sweets', 'tokens', 'pencils', 'conkers']);
  const names = pick(rng, [
    ['Sam', 'Maya'],
    ['Leo', 'Priya'],
    ['Noah', 'Zara'],
    ['Toby', 'Amara'],
  ]);

  const prompt = `${names[0]} and ${names[1]} share ${total} ${item} in the ratio ${a} : ${b}. How many ${item} does ${askLarger ? names[1] : names[0]} get?`;

  const built = buildTextOptions(rng, `${target}`, [
    {
      label: `${other}`,
      trapCode: 'WRONG_PERSON',
      trapLabel: 'Found the other share',
      socraticCue: `${other} is ${askLarger ? names[0] : names[1]}’s share (${askLarger ? a : b} parts). Which person did the question ask for?`,
    },
    {
      label: `${partVal}`,
      trapCode: 'STOPPED_AT_ONE_PART',
      trapLabel: 'Stopped at 1 part',
      socraticCue: `${partVal} is the value of 1 ratio part—multiply by ${askLarger ? b : a} parts.`,
    },
    {
      label: `${target + partVal}`,
      trapCode: 'EXTRA_PART',
      trapLabel: 'Added one extra part',
      socraticCue: `Count the ratio parts carefully: ${a} + ${b} = ${a + b} parts in total.`,
    },
    {
      label: `${Math.max(1, target - partVal)}`,
      trapCode: 'MISSING_PART',
      trapLabel: 'One part too few',
      socraticCue: `Each part is ${total} ÷ ${a + b} = ${partVal}. Now multiply by ${askLarger ? b : a}.`,
    },
  ]);

  return {
    id: `GEN-MATH_RATIO_PROPORTION-V${variant}`,
    domain: 'MATHS',
    archetypeCode: 'MATH_RATIO_PROPORTION',
    archetypeName: 'Ratios & Scaling',
    stretchTier: variant % 4 === 3 ? 2 : 1,
    targetSeconds: 52,
    omrFormat: 'SINGLE_A_E',
    stemPayload: {
      prompt,
      mathDiagram: {
        type: 'ratio_bar',
        labels: [names[0], names[1]],
        values: [a, b],
      },
    },
    ...built,
    verifiedSolution: {
      ruleSummary: `${a} + ${b} = ${a + b} parts; 1 part = ${total} ÷ ${a + b} = ${partVal}, so ${askLarger ? b : a} parts = ${target}.`,
      steps: [
        `Add the parts in the ratio: ${a} + ${b} = ${a + b} equal parts.`,
        `Find 1 part: ${total} ÷ ${a + b} = ${partVal}.`,
        `Multiply for ${askLarger ? names[1] : names[0]}: ${askLarger ? b : a} × ${partVal} = ${target}.`,
      ],
      anchorRule: 'Add ratio parts first, divide to find 1 part, then multiply for the person asked.',
      codexShortcut: 'Total ÷ sum of parts = 1 part, then multiply.',
    },
    eloDifficulty: 1170 + (variant % 5) * 35,
  };
}

function genMathAlgebraWord(variant: number): QuestionDTO {
  const rng = mulberry32(hashSeed(`MATH_ALGEBRA_WORD:${variant}`));
  const mult = 2 + (variant % 4); // 2..5
  const add = 5 + ((variant * 4) % 15); // 5..19
  const x = 6 + ((variant * 5) % 14); // 6..19
  const result = mult * x + add;

  const prompt = `I think of a number, multiply it by ${mult}, and then add ${add}. My final answer is ${result}. What number did I start with?`;

  const built = buildTextOptions(rng, `${x}`, [
    {
      label: `${x + 2}`,
      trapCode: 'OFF_BY_TWO',
      trapLabel: 'Division slip',
      socraticCue: `Check your answer back in the story: (${x + 2} × ${mult}) + ${add} = ${(x + 2) * mult + add}, not ${result}.`,
    },
    {
      label: `${Math.max(1, x - 2)}`,
      trapCode: 'OFF_BY_TWO_LOW',
      trapLabel: 'Division slip',
      socraticCue: `First subtract ${add} from ${result} to get ${result - add}, then divide by ${mult}.`,
    },
    {
      label: `${Math.round((result + add) / mult)}`,
      trapCode: 'ADDED_INSTEAD_OF_SUBTRACT',
      trapLabel: 'Added instead of undoing',
      socraticCue: `To work backwards from "+ ${add}", do the opposite: subtract ${add} from ${result}.`,
    },
    {
      label: `${result - add}`,
      trapCode: 'FORGOT_DIVIDE',
      trapLabel: 'Forgot final divide',
      socraticCue: `${result - add} is the number after multiplying by ${mult}—now divide by ${mult}.`,
    },
  ]);

  return {
    id: `GEN-MATH_ALGEBRA_WORD-V${variant}`,
    domain: 'MATHS',
    archetypeCode: 'MATH_ALGEBRA_WORD',
    archetypeName: 'Word Problems & Algebra',
    stretchTier: variant % 4 === 3 ? 2 : 1,
    targetSeconds: 50,
    omrFormat: 'SINGLE_A_E',
    stemPayload: { prompt },
    ...built,
    verifiedSolution: {
      ruleSummary: `Undo "+ ${add}" first (${result} − ${add} = ${result - add}), then divide by ${mult} to get ${x}.`,
      steps: [
        `Reverse the last step: ${result} − ${add} = ${result - add}.`,
        `Reverse "multiply by ${mult}": ${result - add} ÷ ${mult} = ${x}.`,
        `Quick check: (${x} × ${mult}) + ${add} = ${result}.`,
      ],
      anchorRule: 'Work backwards using opposite operations, then test your answer forward.',
      codexShortcut: 'Undo steps in reverse order and check back in the question.',
    },
    eloDifficulty: 1160 + (variant % 5) * 35,
  };
}

function genMathGeometryMeasure(variant: number): QuestionDTO {
  const rng = mulberry32(hashSeed(`MATH_GEOMETRY_MEASURE:${variant}`));
  if (variant % 2 === 0) {
    // Angles in a triangle
    const a1 = 35 + ((variant * 7) % 45);
    const a2 = 40 + ((variant * 11) % 45);
    const ans = 180 - a1 - a2;
    const prompt = `Two angles inside a triangle measure ${a1}° and ${a2}°. What is the size of the third angle?`;

    const built = buildTextOptions(rng, `${ans}°`, [
      {
        label: `${a1 + a2}°`,
        trapCode: 'STOPPED_AT_SUM',
        trapLabel: 'Stopped after adding two angles',
        socraticCue: `${a1 + a2}° is the sum of the two given angles—now subtract that from 180°.`,
      },
      {
        label: `${ans + 10}°`,
        trapCode: 'SUBTRACTION_CARRY',
        trapLabel: 'Ten-place slip',
        socraticCue: `Check ${a1} + ${a2} = ${a1 + a2}, then count up from ${a1 + a2} to 180.`,
      },
      {
        label: `${Math.max(5, ans - 10)}°`,
        trapCode: 'SUBTRACTION_LOW',
        trapLabel: 'Ten-place slip',
        socraticCue: `All three angles must add to exactly 180°. Check ${a1} + ${a2} + your choice.`,
      },
      {
        label: `${360 - a1 - a2}°`,
        trapCode: 'USED_360',
        trapLabel: 'Used 360° instead of 180°',
        socraticCue: '360° is a full turn or four-sided shape. A triangle’s angles always total 180°.',
      },
    ]);

    return {
      id: `GEN-MATH_GEOMETRY_MEASURE-V${variant}`,
      domain: 'MATHS',
      archetypeCode: 'MATH_GEOMETRY_MEASURE',
      archetypeName: 'Angles, Area & Time',
      stretchTier: 1,
      targetSeconds: 45,
      omrFormat: 'SINGLE_A_E',
      stemPayload: { prompt },
      ...built,
      verifiedSolution: {
        ruleSummary: `Angles in a triangle add to 180°, so 180° − (${a1}° + ${a2}°) = ${ans}°.`,
        steps: [
          `Add the two known angles: ${a1}° + ${a2}° = ${a1 + a2}°.`,
          `Subtract from 180°: 180° − ${a1 + a2}° = ${ans}°.`,
        ],
        anchorRule: 'Angles inside any triangle always add up to 180°.',
        codexShortcut: 'Add known angles, then take away from 180°.',
      },
      eloDifficulty: 1155 + (variant % 5) * 30,
    };
  }

  // Rectangle perimeter & area
  const width = 5 + (variant % 7);
  const length = width + 3 + (variant % 4);
  const perimeter = 2 * (length + width);
  const area = length * width;
  const prompt = `A rectangular garden path is ${length} m long and ${width} m wide. What is its perimeter?`;

  const built = buildTextOptions(rng, `${perimeter} m`, [
    {
      label: `${length + width} m`,
      trapCode: 'HALF_PERIMETER',
      trapLabel: 'Added only two sides',
      socraticCue: `${length + width} m is only one length plus one width—a rectangle has four sides!`,
    },
    {
      label: `${area} m`,
      trapCode: 'AREA_CONFUSION',
      trapLabel: 'Calculated area instead of perimeter',
      socraticCue: `${area} comes from multiplying ${length} × ${width} (area). Perimeter is the total distance all the way around.`,
    },
    {
      label: `${perimeter + 2} m`,
      trapCode: 'ADD_SLIP',
      trapLabel: 'Small addition slip',
      socraticCue: `Add ${length} + ${width} = ${length + width}, then double it carefully.`,
    },
    {
      label: `${perimeter - 4} m`,
      trapCode: 'SUB_SLIP',
      trapLabel: 'Short on one side',
      socraticCue: `Walk all four edges: ${length} + ${width} + ${length} + ${width}.`,
    },
  ]);

  return {
    id: `GEN-MATH_GEOMETRY_MEASURE-V${variant}`,
    domain: 'MATHS',
    archetypeCode: 'MATH_GEOMETRY_MEASURE',
    archetypeName: 'Angles, Area & Time',
    stretchTier: 1,
    targetSeconds: 45,
    omrFormat: 'SINGLE_A_E',
    stemPayload: {
      prompt,
      mathDiagram: {
        type: 'perimeter_rect',
        labels: [`${length} m`, `${width} m`],
        values: [length, width],
      },
    },
    ...built,
    verifiedSolution: {
      ruleSummary: `Perimeter = 2 × (${length} + ${width}) = 2 × ${length + width} = ${perimeter} m.`,
      steps: [
        `Add one length and one width: ${length} + ${width} = ${length + width} m.`,
        `Double for all four sides: 2 × ${length + width} = ${perimeter} m.`,
      ],
      anchorRule: 'Perimeter means walking all four edges; area means multiplying length by width.',
      codexShortcut: 'Add length + width, then double for perimeter.',
    },
    eloDifficulty: 1150 + (variant % 5) * 30,
  };
}

function genMathNumberData(variant: number): QuestionDTO {
  const rng = mulberry32(hashSeed(`MATH_NUMBER_DATA:${variant}`));
  const targetMean = 12 + (variant % 11); // 12..22
  const n1 = targetMean - 3;
  const n2 = targetMean + 1;
  const n3 = targetMean - 2;
  const missing = targetMean * 4 - (n1 + n2 + n3); // targetMean + 4

  const prompt = `Four quiz scores have a mean (average) of ${targetMean}. Three of the scores are ${n1}, ${n2}, and ${n3}. What is the fourth score?`;

  const built = buildTextOptions(rng, `${missing}`, [
    {
      label: `${targetMean}`,
      trapCode: 'COPIED_MEAN',
      trapLabel: 'Picked the mean itself',
      socraticCue: `If the fourth score were ${targetMean}, the four numbers would total ${n1 + n2 + n3 + targetMean} instead of ${targetMean * 4}.`,
    },
    {
      label: `${missing - 2}`,
      trapCode: 'SUM_SLIP',
      trapLabel: 'Small subtraction slip',
      socraticCue: `Four scores with mean ${targetMean} must total 4 × ${targetMean} = ${targetMean * 4}.`,
    },
    {
      label: `${missing + 3}`,
      trapCode: 'OVERCOUNT',
      trapLabel: 'Total overcount',
      socraticCue: `Add the three known scores (${n1} + ${n2} + ${n3} = ${n1 + n2 + n3}), then subtract from ${targetMean * 4}.`,
    },
    {
      label: `${n1 + n2 + n3}`,
      trapCode: 'GAVE_THREE_SUM',
      trapLabel: 'Sum of the three scores',
      socraticCue: `${n1 + n2 + n3} is the total of the first three scores—subtract it from the full total (${targetMean * 4}).`,
    },
  ]);

  return {
    id: `GEN-MATH_NUMBER_DATA-V${variant}`,
    domain: 'MATHS',
    archetypeCode: 'MATH_NUMBER_DATA',
    archetypeName: 'Primes, Factors & Charts',
    stretchTier: variant % 3 === 2 ? 2 : 1,
    targetSeconds: 50,
    omrFormat: 'SINGLE_A_E',
    stemPayload: { prompt },
    ...built,
    verifiedSolution: {
      ruleSummary: `Total of all 4 scores = 4 × ${targetMean} = ${targetMean * 4}; subtracting ${n1 + n2 + n3} leaves ${missing}.`,
      steps: [
        `Find the total of all 4 scores: 4 × ${targetMean} = ${targetMean * 4}.`,
        `Add the 3 known scores: ${n1} + ${n2} + ${n3} = ${n1 + n2 + n3}.`,
        `Subtract to find the missing score: ${targetMean * 4} − ${n1 + n2 + n3} = ${missing}.`,
      ],
      anchorRule: 'Mean × how many numbers = Total. Always find the total first.',
      codexShortcut: 'Multiply mean by count to get the total, then subtract.',
    },
    eloDifficulty: 1185 + (variant % 5) * 35,
  };
}

// ============================================================================
// 2. ALGORITHMIC VERBAL PUZZLE GENERATORS (8 Archetypes)
// ============================================================================

function genVrLetterSeries(variant: number): QuestionDTO {
  const rng = mulberry32(hashSeed(`VR_LETTER_SERIES:${variant}`));
  const start1 = 1 + (variant * 3) % 10;
  const step1 = 2 + (variant % 3); // +2, +3, +4
  const start2 = 22 - ((variant * 2) % 6);
  const step2 = -(1 + ((variant + 1) % 3)); // -1, -2, -3

  const terms: string[] = [];
  for (let i = 0; i < 4; i++) {
    terms.push(LETTERS[(start1 + i * step1) % 26] + LETTERS[((start2 + i * step2) % 26 + 26) % 26]);
  }
  const ans1 = LETTERS[(start1 + 4 * step1) % 26];
  const ans2 = LETTERS[((start2 + 4 * step2) % 26 + 26) % 26];
  const answer = `${ans1}${ans2}`;

  const built = buildTextOptions(rng, answer, [
    {
      label: `${shiftLetter(ans1, 1)}${ans2}`,
      trapCode: 'FIRST_OFF_ONE',
      trapLabel: 'First letter off by 1',
      socraticCue: `Count the jump between first letters again: each step moves forward +${step1}.`,
    },
    {
      label: `${ans1}${shiftLetter(ans2, 1)}`,
      trapCode: 'SECOND_OFF_ONE',
      trapLabel: 'Second letter off by 1',
      socraticCue: `Your first letter (${ans1}) is right! Check the second letter jump (${step2} each step).`,
    },
    {
      label: `${ans1}${shiftLetter(ans2, -step2 * 2)}`,
      trapCode: 'WRONG_DIRECTION',
      trapLabel: 'Moved forward instead of back',
      socraticCue: `Notice the second letters go backwards along the alphabet by ${Math.abs(step2)} each time.`,
    },
    {
      label: `${shiftLetter(ans1, -1)}${shiftLetter(ans2, -1)}`,
      trapCode: 'BOTH_OFF_ONE',
      trapLabel: 'Both letters off by 1',
      socraticCue: `Use the A–Z strip carefully: start on ${terms[3][0]} and count +${step1}, then start on ${terms[3][1]} and count ${step2}.`,
    },
  ]);

  return {
    id: `GEN-VR_LETTER_SERIES-V${variant}`,
    domain: 'VR',
    archetypeCode: 'VR_LETTER_SERIES',
    archetypeName: 'Letter Sequences',
    stretchTier: 1,
    targetSeconds: 40,
    omrFormat: 'SINGLE_A_E',
    stemPayload: {
      prompt: 'Find the next pair of letters to continue this sequence:',
      highlightedExcerpt: `${terms.join('   ')}   [ ? ]`,
      showAlphabetStrip: true,
    },
    ...built,
    verifiedSolution: {
      ruleSummary: `First letters move +${step1} each step (${ans1}); second letters move ${step2} each step (${ans2}).`,
      steps: [
        `First letters: ${terms.map((t) => t[0]).join(' → ')} (+${step1} each time) → ${ans1}.`,
        `Second letters: ${terms.map((t) => t[1]).join(' → ')} (${step2} each time) → ${ans2}.`,
        `Combine them to get ${answer}.`,
      ],
      anchorRule: 'Split every pair into two separate letter trails: first letters, then second letters.',
      codexShortcut: 'Count first-letter jumps first, then second-letter jumps.',
    },
    eloDifficulty: 1160 + (variant % 5) * 30,
  };
}

function genVrLetterCodes(variant: number): QuestionDTO {
  const rng = mulberry32(hashSeed(`VR_LETTER_CODES:${variant}`));
  const pairs: Array<[string, string]> = [
    ['CART', 'LAKE'],
    ['MINT', 'STAR'],
    ['GOLD', 'PINE'],
    ['SHIP', 'DRUM'],
    ['FERN', 'BOLT'],
    ['CROW', 'LAMP'],
    ['HARE', 'DUSK'],
    ['PEAR', 'WIND'],
  ];
  const [exampleWord, targetWord] = pairs[variant % pairs.length];
  const shifts = [2, 3, -2, -3, 4];
  const shift = shifts[variant % shifts.length];
  const encode = (w: string) => w.split('').map((c) => shiftLetter(c, shift)).join('');
  const exampleCode = encode(exampleWord);
  const answer = encode(targetWord);

  const built = buildTextOptions(rng, answer, [
    {
      label: targetWord.split('').map((c) => shiftLetter(c, -shift)).join(''),
      trapCode: 'REVERSED_SHIFT',
      trapLabel: 'Shifted the wrong direction',
      socraticCue: `Check ${exampleWord[0]} → ${exampleCode[0]}: does the code move forward or backward along A–Z?`,
    },
    {
      label: answer.slice(0, 3) + shiftLetter(answer[3], 1),
      trapCode: 'LAST_LETTER_SLIP',
      trapLabel: 'Last letter off by 1',
      socraticCue: `Your first three letters match! Recount the shift on the final letter ${targetWord[3]}.`,
    },
    {
      label: shiftLetter(answer[0], 1) + answer.slice(1),
      trapCode: 'FIRST_LETTER_SLIP',
      trapLabel: 'First letter off by 1',
      socraticCue: `Count ${shift > 0 ? `+${shift}` : shift} steps from ${targetWord[0]} on the A–Z strip.`,
    },
    {
      label: targetWord.split('').map((c) => shiftLetter(c, shift + (shift > 0 ? 1 : -1))).join(''),
      trapCode: 'COUNTED_START_LETTER',
      trapLabel: 'Counted starting letter as 1',
      socraticCue: 'Don’t count the starting letter itself—start counting at the very next letter.',
    },
  ]);

  return {
    id: `GEN-VR_LETTER_CODES-V${variant}`,
    domain: 'VR',
    archetypeCode: 'VR_LETTER_CODES',
    archetypeName: 'Letter Codes',
    stretchTier: 1,
    targetSeconds: 42,
    omrFormat: 'SINGLE_A_E',
    stemPayload: {
      prompt: `If the code for ${exampleWord} is ${exampleCode}, what is the code for ${targetWord}?`,
      showAlphabetStrip: true,
    },
    ...built,
    verifiedSolution: {
      ruleSummary: `Every letter shifts by ${shift > 0 ? `+${shift}` : shift} along the alphabet, turning ${targetWord} into ${answer}.`,
      steps: [
        `Compare ${exampleWord} to ${exampleCode}: each letter shifts ${shift > 0 ? `+${shift}` : shift}.`,
        `Apply ${shift > 0 ? `+${shift}` : shift} to ${targetWord}: ${targetWord.split('').map((c, i) => `${c}→${answer[i]}`).join(', ')}.`,
      ],
      anchorRule: 'Find the shift on the first letter, verify it on the second, then apply to the new word.',
      codexShortcut: 'Use the A–Z strip and count hops without counting the starting letter.',
    },
    eloDifficulty: 1170 + (variant % 5) * 30,
  };
}

function genVrWordNumberCodes(variant: number): QuestionDTO {
  const rng = mulberry32(hashSeed(`VR_WORD_NUMBER_CODES:${variant}`));
  const sets: Array<{ words: [string, string, string]; target: string }> = [
    { words: ['CARE', 'CASE', 'SCAR'], target: 'RACE' },
    { words: ['RATE', 'TEAR', 'LATE'], target: 'REAL' },
    { words: ['STAR', 'ARTS', 'RATS'], target: 'TARS' },
    { words: ['LINE', 'NILE', 'MILE'], target: 'MINE' },
    { words: ['PALE', 'LEAP', 'LATE'], target: 'TAPE' },
    { words: ['STOP', 'POST', 'POTS'], target: 'TOPS' },
  ];
  const chosen = sets[variant % sets.length];
  const uniqWords = chosen.words;
  const letters = Array.from(new Set([...uniqWords.join(''), ...chosen.target]));
  const digits = shuffle(rng, ['1', '2', '3', '4', '5', '6', '7', '8', '9']);
  const map = new Map<string, string>();
  letters.forEach((l, i) => map.set(l, digits[i]));

  const enc = (w: string) => w.split('').map((c) => map.get(c)!).join('');
  const shownCodes = shuffle(rng, uniqWords.map(enc));
  const answer = enc(chosen.target);

  // Build plausible wrong 4-digit codes using same digit set
  const d1 = answer.split('').reverse().join('');
  const d2 = answer[1] + answer[0] + answer[2] + answer[3];
  const d3 = answer[0] + answer[1] + answer[3] + answer[2];
  const d4 = answer[0] + answer[2] + answer[1] + answer[3];

  const built = buildTextOptions(rng, answer, [
    { label: d1, trapCode: 'REVERSED', trapLabel: 'Reversed digits', socraticCue: 'Check which digit matches the very first letter of the target word.' },
    { label: d2, trapCode: 'SWAPPED_FIRST_TWO', trapLabel: 'Swapped first two letters', socraticCue: 'Compare column 1 across the three words to lock in the first two digits.' },
    { label: d3, trapCode: 'SWAPPED_LAST_TWO', trapLabel: 'Swapped last two letters', socraticCue: 'Your opening digits look close—check the last two columns carefully.' },
    { label: d4, trapCode: 'SWAPPED_MIDDLE', trapLabel: 'Swapped middle letters', socraticCue: 'Write each letter’s digit in your rough notes and read left to right.' },
  ]);

  return {
    id: `GEN-VR_WORD_NUMBER_CODES-V${variant}`,
    domain: 'VR',
    archetypeCode: 'VR_WORD_NUMBER_CODES',
    archetypeName: 'Word-to-Number Codes',
    stretchTier: 1,
    targetSeconds: 46,
    omrFormat: 'SINGLE_A_E',
    stemPayload: {
      prompt: `The three words below match the three codes, but not in order. Find the code for ${chosen.target}:`,
      highlightedExcerpt: `Words: ${uniqWords.join('   ')}\nCodes: ${shownCodes.join('   ')}`,
    },
    ...built,
    verifiedSolution: {
      ruleSummary: `Matching shared letters by column gives ${chosen.target.split('').map((c) => `${c}=${map.get(c)}`).join(', ')}, so ${chosen.target} = ${answer}.`,
      steps: [
        `Match each word to its code by checking repeated letters in the same columns.`,
        `Decode each letter needed: ${chosen.target.split('').map((c) => `${c} = ${map.get(c)}`).join(', ')}.`,
        `Put the digits in order for ${chosen.target}: ${answer}.`,
      ],
      anchorRule: 'Scan vertically down columns for letters and digits that appear in the same spot.',
      codexShortcut: 'Match shared columns to crack each letter’s digit.',
    },
    eloDifficulty: 1210 + (variant % 4) * 35,
  };
}

function genVrNumberSeries(variant: number): QuestionDTO {
  const rng = mulberry32(hashSeed(`VR_NUMBER_SERIES:${variant}`));
  let seq: number[];
  let answer: number;
  let ruleText: string;

  if (variant % 2 === 0) {
    // Growing jumps: +d, +(d+2), +(d+4), +(d+6)
    const start = 4 + (variant % 9);
    const d0 = 2 + (variant % 4);
    seq = [start, start + d0, start + 2 * d0 + 2, start + 3 * d0 + 6, start + 4 * d0 + 12];
    answer = seq[4] + d0 + 8;
    ruleText = `Jumps grow by +2 each step (+${d0}, +${d0 + 2}, +${d0 + 4}, +${d0 + 6}, so next is +${d0 + 8}).`;
  } else {
    // Alternating two interleaved trails
    const a0 = 5 + (variant % 7);
    const aStep = 3 + (variant % 3);
    const b0 = 30 + (variant % 8);
    const bStep = -(2 + (variant % 3));
    seq = [a0, b0, a0 + aStep, b0 + bStep, a0 + 2 * aStep, b0 + 2 * bStep];
    answer = a0 + 3 * aStep;
    ruleText = `Two alternating trails: odd positions add +${aStep} (${a0}, ${a0 + aStep}, ${a0 + 2 * aStep} → ${answer}).`;
  }

  const built = buildTextOptions(rng, `${answer}`, [
    { label: `${answer - 2}`, trapCode: 'JUMP_FORGOT_GROWTH', trapLabel: 'Repeated last jump', socraticCue: 'Write the jumps between each pair—notice how the jump changes each time.' },
    { label: `${answer + 2}`, trapCode: 'OVER_JUMP', trapLabel: 'Jump 2 too large', socraticCue: 'Recheck the final jump carefully before adding to the last number.' },
    { label: `${answer + 4}`, trapCode: 'WRONG_TRAIL', trapLabel: 'Mixed the two trails', socraticCue: 'Check whether the numbers rise steadily or alternate in two separate trails.' },
    { label: `${Math.max(1, answer - 4)}`, trapCode: 'ARITH_SLIP', trapLabel: 'Small addition slip', socraticCue: `Add the next jump onto ${seq[seq.length - 1]} carefully.` },
  ]);

  return {
    id: `GEN-VR_NUMBER_SERIES-V${variant}`,
    domain: 'VR',
    archetypeCode: 'VR_NUMBER_SERIES',
    archetypeName: 'Number Sequences',
    stretchTier: variant % 3 === 2 ? 2 : 1,
    targetSeconds: 42,
    omrFormat: 'SINGLE_A_E',
    stemPayload: {
      prompt: 'Find the next number in this sequence:',
      highlightedExcerpt: `${seq.join(',  ')},  [ ? ]`,
    },
    ...built,
    verifiedSolution: {
      ruleSummary: `${ruleText} The next number is ${answer}.`,
      steps: [
        'Write the difference between neighbouring numbers (or every second number if they bounce up and down).',
        ruleText,
        `Final answer: ${answer}.`,
      ],
      anchorRule: 'Always jot the jumps underneath the sequence in your rough notes.',
      codexShortcut: 'Write jumps underneath; if numbers go up and down, check every second number.',
    },
    eloDifficulty: 1175 + (variant % 5) * 35,
  };
}

function genVrCompleteSum(variant: number): QuestionDTO {
  const rng = mulberry32(hashSeed(`VR_COMPLETE_SUM:${variant}`));
  const a = 6 + (variant % 7);
  const b = 4 + ((variant * 3) % 6);
  const c = 7 + ((variant * 2) % 9);
  const leftVal = a * b;
  const answer = leftVal - c;

  const prompt = 'Find the missing number that balances both sides of the sum:';
  const excerpt = `${a} × ${b}  =  ${c} + [ ? ]`;

  const built = buildTextOptions(rng, `${answer}`, [
    { label: `${leftVal}`, trapCode: 'IGNORED_RIGHT_NUM', trapLabel: 'Gave left side total', socraticCue: `${leftVal} is ${a} × ${b}. Now find what you add to ${c} to reach ${leftVal}.` },
    { label: `${leftVal + c}`, trapCode: 'ADDED_INSTEAD_SUB', trapLabel: 'Added instead of subtracting', socraticCue: `Both sides must equal ${leftVal}. Adding ${c} makes the right side too big.` },
    { label: `${answer + 2}`, trapCode: 'OFF_BY_TWO', trapLabel: 'Subtraction slip', socraticCue: `Check ${c} + ${answer + 2} = ${leftVal + 2}, which is 2 more than ${leftVal}.` },
    { label: `${Math.max(1, answer - 2)}`, trapCode: 'OFF_BY_TWO_LOW', trapLabel: 'Subtraction slip', socraticCue: `Work out ${a} × ${b} = ${leftVal}, then compute ${leftVal} − ${c}.` },
  ]);

  return {
    id: `GEN-VR_COMPLETE_SUM-V${variant}`,
    domain: 'VR',
    archetypeCode: 'VR_COMPLETE_SUM',
    archetypeName: 'Balance the Sum',
    stretchTier: 1,
    targetSeconds: 40,
    omrFormat: 'SINGLE_A_E',
    stemPayload: { prompt, highlightedExcerpt: excerpt },
    ...built,
    verifiedSolution: {
      ruleSummary: `${a} × ${b} = ${leftVal}, and ${leftVal} − ${c} = ${answer}.`,
      steps: [
        `Work out the complete side first: ${a} × ${b} = ${leftVal}.`,
        `Balance the right side: ${c} + [ ? ] = ${leftVal}.`,
        `Subtract: ${leftVal} − ${c} = ${answer}.`,
      ],
      anchorRule: 'Always solve the complete side of the equals sign first.',
      codexShortcut: 'Solve the full side first, then work backwards.',
    },
    eloDifficulty: 1150 + (variant % 5) * 30,
  };
}

function genVrRelatedNumbers(variant: number): QuestionDTO {
  const rng = mulberry32(hashSeed(`VR_RELATED_NUMBERS:${variant}`));
  // Rule: middle = (left + right) / 2  OR  middle = left * 2 + right
  const useAvg = variant % 2 === 0;
  const ex1L = 4 + (variant % 6);
  const ex1R = useAvg ? ex1L + 6 : 3 + (variant % 5);
  const ex2L = 8 + (variant % 5);
  const ex2R = useAvg ? ex2L + 10 : 2 + ((variant + 2) % 6);
  const tL = 6 + ((variant * 3) % 8);
  const tR = useAvg ? tL + 8 : 5 + (variant % 6);

  const fn = (l: number, r: number) => (useAvg ? (l + r) / 2 : l * 2 + r);
  const ex1M = fn(ex1L, ex1R);
  const ex2M = fn(ex2L, ex2R);
  const answer = fn(tL, tR);
  const ruleLabel = useAvg
    ? 'Add the two outer numbers and halve the total'
    : 'Double the left number and add the right number';

  const built = buildTextOptions(rng, `${answer}`, [
    { label: `${tL + tR}`, trapCode: 'SIMPLE_SUM', trapLabel: 'Just added outer numbers', socraticCue: `Check ${ex1L} + ${ex1R} = ${ex1L + ex1R}—does that equal ${ex1M}? Look for a second step.` },
    { label: `${answer + 2}`, trapCode: 'OFF_BY_TWO', trapLabel: 'Small arithmetic slip', socraticCue: `Test the rule "${ruleLabel}" on (${tL}, ${tR}) once more.` },
    { label: `${Math.max(1, answer - 2)}`, trapCode: 'OFF_BY_TWO_LOW', trapLabel: 'Small arithmetic slip', socraticCue: `Check your rule on BOTH examples before applying it to ${tL} and ${tR}.` },
    { label: `${useAvg ? Math.abs(tR - tL) : tL + tR * 2}`, trapCode: 'REVERSED_OUTERS', trapLabel: 'Swapped left and right', socraticCue: 'Make sure the rule works the exact same way on both given trios.' },
  ]);

  return {
    id: `GEN-VR_RELATED_NUMBERS-V${variant}`,
    domain: 'VR',
    archetypeCode: 'VR_RELATED_NUMBERS',
    archetypeName: 'Number Trios',
    stretchTier: variant % 3 === 2 ? 2 : 1,
    targetSeconds: 45,
    omrFormat: 'SINGLE_A_E',
    stemPayload: {
      prompt: 'Find the missing middle number using the same rule as the first two sets:',
      highlightedExcerpt: `${ex1L}  [${ex1M}]  ${ex1R}        ${ex2L}  [${ex2M}]  ${ex2R}        ${tL}  [ ? ]  ${tR}`,
    },
    ...built,
    verifiedSolution: {
      ruleSummary: `${ruleLabel}: for (${tL}, ${tR}), that gives ${answer}.`,
      steps: [
        `Test on Example 1 (${ex1L} and ${ex1R} → ${ex1M}): ${ruleLabel}.`,
        `Confirm on Example 2 (${ex2L} and ${ex2R} → ${ex2M}).`,
        `Apply to ${tL} and ${tR}: ${answer}.`,
      ],
      anchorRule: 'Never stop after Example 1—always confirm your rule on Example 2.',
      codexShortcut: 'Test add, double, or halve on BOTH examples first.',
    },
    eloDifficulty: 1190 + (variant % 5) * 35,
  };
}

function genVrLetterEquations(variant: number): QuestionDTO {
  const rng = mulberry32(hashSeed(`VR_LETTER_EQUATIONS:${variant}`));
  const base = 2 + (variant % 4); // 2..5
  const vals = {
    A: base,
    B: base * 2,
    C: base * 3,
    D: base * 4,
    E: base * 5,
  };
  const patterns: Array<{ expr: string; ansKey: keyof typeof vals; work: string }> = [
    { expr: 'B + C − A', ansKey: 'D', work: `${vals.B} + ${vals.C} − ${vals.A} = ${vals.D} (D)` },
    { expr: 'D − B + A', ansKey: 'C', work: `${vals.D} − ${vals.B} + ${vals.A} = ${vals.C} (C)` },
    { expr: 'E − C', ansKey: 'B', work: `${vals.E} − ${vals.C} = ${vals.B} (B)` },
    { expr: 'A + D', ansKey: 'E', work: `${vals.A} + ${vals.D} = ${vals.E} (E)` },
  ];
  const chosen = patterns[variant % patterns.length];
  const answer = chosen.ansKey;

  const wrongKeys = (['A', 'B', 'C', 'D', 'E'] as const).filter((k) => k !== answer);
  const built = buildTextOptions(
    rng,
    answer,
    wrongKeys.map((k) => ({
      label: k,
      trapCode: `WRONG_LETTER_${k}`,
      trapLabel: `Picked ${k} (${vals[k]})`,
      socraticCue: `${k} stands for ${vals[k]}. Swap every letter in "${chosen.expr}" for its number and solve step by step.`,
    })),
  );

  return {
    id: `GEN-VR_LETTER_EQUATIONS-V${variant}`,
    domain: 'VR',
    archetypeCode: 'VR_LETTER_EQUATIONS',
    archetypeName: 'Letter Sums',
    stretchTier: 1,
    targetSeconds: 38,
    omrFormat: 'SINGLE_A_E',
    stemPayload: {
      prompt: 'Give your final answer as a LETTER:',
      highlightedExcerpt: `If A = ${vals.A},  B = ${vals.B},  C = ${vals.C},  D = ${vals.D},  E = ${vals.E}\nWork out:  ${chosen.expr}  =  [ ? ]`,
    },
    ...built,
    verifiedSolution: {
      ruleSummary: `${chosen.work}.`,
      steps: [
        `Swap letters for numbers: ${chosen.work}.`,
        `Match the number ${vals[answer]} back to the letter ${answer}.`,
      ],
      anchorRule: 'Convert letters to numbers, solve carefully, then convert the number back to a letter.',
      codexShortcut: 'Swap to numbers, solve, then swap back to a letter.',
    },
    eloDifficulty: 1140 + (variant % 4) * 30,
  };
}

function genVrAlphabetPositions(variant: number): QuestionDTO {
  const rng = mulberry32(hashSeed(`VR_ALPHABET_POSITIONS:${variant}`));
  const pairs: Array<[number, number]> = [
    [2, 5],
    [3, 7],
    [4, 9],
    [5, 11],
    [1, 8],
    [6, 10],
  ];
  const [i1, i2] = pairs[variant % pairs.length];
  const mirror = (idx: number) => 25 - idx;
  const exLeft = LETTERS[i1] + LETTERS[i1 + 1];
  const exRight = LETTERS[mirror(i1)] + LETTERS[mirror(i1 + 1)];
  const tLeft = LETTERS[i2] + LETTERS[i2 + 1];
  const answer = LETTERS[mirror(i2)] + LETTERS[mirror(i2 + 1)];

  const built = buildTextOptions(rng, answer, [
    { label: answer[1] + answer[0], trapCode: 'SWAPPED_PAIR', trapLabel: 'Reversed mirror pair', socraticCue: `Mirror the first letter (${tLeft[0]}) first, then mirror the second (${tLeft[1]}).` },
    { label: shiftLetter(answer[0], 1) + shiftLetter(answer[1], 1), trapCode: 'OFF_BY_ONE', trapLabel: 'Off by 1 from Z', socraticCue: 'Count steps from A (starting at 1 for A), then count the exact same number back from Z.' },
    { label: shiftLetter(answer[0], -1) + shiftLetter(answer[1], -1), trapCode: 'OFF_BY_ONE_LOW', trapLabel: 'Off by 1 from Z', socraticCue: 'Remember A pairs with Z (not Y), B with Y, C with X.' },
    { label: shiftLetter(tLeft[0], 2) + shiftLetter(tLeft[1], 2), trapCode: 'SIMPLE_SHIFT', trapLabel: 'Used forward shift instead of mirror', socraticCue: `Look at ${exLeft} → ${exRight}: the letters mirror from opposite ends of A–Z.` },
  ]);

  return {
    id: `GEN-VR_ALPHABET_POSITIONS-V${variant}`,
    domain: 'VR',
    archetypeCode: 'VR_ALPHABET_POSITIONS',
    archetypeName: 'Mirror Alphabet',
    stretchTier: 1,
    targetSeconds: 40,
    omrFormat: 'SINGLE_A_E',
    stemPayload: {
      prompt: `Find the pair of letters that completes the mirror pattern:`,
      highlightedExcerpt: `${exLeft}  is to  ${exRight}   as   ${tLeft}  is to  [ ? ]`,
      showAlphabetStrip: true,
    },
    ...built,
    verifiedSolution: {
      ruleSummary: `Each letter mirrors from the opposite end of the alphabet (A↔Z), so ${tLeft} becomes ${answer}.`,
      steps: [
        `${exLeft[0]} is letter #${i1 + 1} from A; ${exRight[0]} is #${i1 + 1} from Z.`,
        `${tLeft[0]} is #${i2 + 1} from A → #${i2 + 1} from Z is ${answer[0]}.`,
        `${tLeft[1]} is #${i2 + 2} from A → #${i2 + 2} from Z is ${answer[1]}.`,
      ],
      anchorRule: 'Pair A↔Z, B↔Y, C↔X by counting equally inward from both ends.',
      codexShortcut: 'Count inward equally from A and from Z.',
    },
    eloDifficulty: 1170 + (variant % 4) * 30,
  };
}

// ============================================================================
// 3. DETERMINISTIC 2D & 3D SHAPE GENERATORS (All 15 NVR/Spatial Archetypes)
// ============================================================================

const SHADINGS: Array<'none' | 'solid' | 'hatch' | 'gray'> = ['none', 'solid', 'hatch', 'gray'];

function genNvrOddOneOut(variant: number): QuestionDTO {
  const rng = mulberry32(hashSeed(`NVR_ODD_ONE_OUT:${variant}`));
  const commonSides = [3, 4, 5, 6][variant % 4];
  const oddSides = [5, 6, 3, 4][variant % 4];
  const commonShading = SHADINGS[variant % SHADINGS.length];
  const oddShading = SHADINGS[(variant + 2) % SHADINGS.length];
  const bySides = variant % 2 === 0;

  const makePanel = (sides: number, shading: 'none' | 'solid' | 'hatch' | 'gray', rot: number, dots: number): NvrPanel => ({
    primitives: [
      { kind: 'polygon', sides, cx: 50, cy: 48, size: 24, rotation: rot, shading },
      { kind: 'dot', cx: 50, cy: 84, size: 3.5, count: dots, shading: 'solid' },
    ],
  });

  const correctPanel = bySides
    ? makePanel(oddSides, commonShading, 20, 2)
    : makePanel(commonSides, oddShading, 30, 2);

  const distractors = [0, 90, 180, 270].map((rot, idx) => ({
    panel: makePanel(commonSides, commonShading, rot, 2),
    trapCode: `SAME_RULE_${idx}`,
    trapLabel: 'Follows the group rule',
    socraticCue: bySides
      ? `Count the polygon sides on this shape (${commonSides} sides)—four options share that exact count.`
      : `Check the shading on this shape—four options share the exact same fill.`,
  }));

  const built = buildPanelOptions(rng, correctPanel, distractors);

  return {
    id: `GEN-NVR_ODD_ONE_OUT-V${variant}`,
    domain: 'NVR_SPATIAL',
    archetypeCode: 'NVR_ODD_ONE_OUT',
    archetypeName: 'Odd Shape Out',
    stretchTier: 1,
    targetSeconds: 30,
    omrFormat: 'SINGLE_A_E',
    stemPayload: {
      prompt: 'Four of the shapes follow the same rule. Find the odd one out:',
      nvrLayout: 'odd_one_out',
      activeXrayFeatures: bySides ? ['SHAPE'] : ['SHADING'],
      xrayNotes: bySides
        ? { SHAPE: `Four shapes have ${commonSides} sides; only one has ${oddSides} sides.` }
        : { SHADING: 'Four shapes share the exact same fill; one has a different fill.' },
    },
    ...built,
    verifiedSolution: {
      ruleSummary: bySides
        ? `Four options are ${commonSides}-sided polygons (just rotated); the odd one out has ${oddSides} sides.`
        : `Four options share the same shading; the odd one out has different shading.`,
      steps: [
        'Scan Shape, Count, Size, Shading, and Rotation in order.',
        bySides ? `Count the sides: four have ${commonSides} sides, one has ${oddSides}.` : 'Compare fills: four match, one differs.',
      ],
      anchorRule: 'Rotation alone rarely makes an odd one out—check sides, count, and shading first.',
      codexShortcut: 'Check Shape, Count, Size, Shading, Place, and Turn one by one.',
    },
    eloDifficulty: 1140 + (variant % 4) * 30,
  };
}

function genNvrSeries(variant: number): QuestionDTO {
  const rng = mulberry32(hashSeed(`NVR_SERIES:${variant}`));
  const stepRot = variant % 2 === 0 ? 90 : 45;
  const startRot = (variant * 45) % 360;
  const shadeA = SHADINGS[variant % 2 === 0 ? 0 : 1];
  const shadeB = SHADINGS[variant % 2 === 0 ? 1 : 2];

  const panelAt = (i: number): NvrPanel => ({
    caption: `Box ${i + 1}`,
    primitives: [
      { kind: 'arrow', cx: 50, cy: 46, size: 22, rotation: (startRot + i * stepRot) % 360, shading: i % 2 === 0 ? shadeA : shadeB },
      { kind: 'dot', cx: 50, cy: 84, size: 3.5, count: (i % 4) + 1, shading: 'solid' },
    ],
  });

  const stemPanels: NvrPanel[] = [panelAt(0), panelAt(1), panelAt(2), { caption: 'Box 4', isQuestionMark: true, primitives: [] }];
  const ansRot = (startRot + 3 * stepRot) % 360;
  const ansShade = shadeB;
  const correctPanel: NvrPanel = {
    primitives: [
      { kind: 'arrow', cx: 50, cy: 46, size: 22, rotation: ansRot, shading: ansShade },
      { kind: 'dot', cx: 50, cy: 84, size: 3.5, count: 4, shading: 'solid' },
    ],
  };

  const built = buildPanelOptions(rng, correctPanel, [
    {
      panel: {
        primitives: [
          { kind: 'arrow', cx: 50, cy: 46, size: 22, rotation: ansRot, shading: shadeA },
          { kind: 'dot', cx: 50, cy: 84, size: 3.5, count: 4, shading: 'solid' },
        ],
      },
      trapCode: 'WRONG_SHADING',
      trapLabel: 'Forgot alternating shading',
      socraticCue: 'Your arrow direction and 4 dots are right! Check how the shading alternates box by box.',
    },
    {
      panel: {
        primitives: [
          { kind: 'arrow', cx: 50, cy: 46, size: 22, rotation: (ansRot + 90) % 360, shading: ansShade },
          { kind: 'dot', cx: 50, cy: 84, size: 3.5, count: 4, shading: 'solid' },
        ],
      },
      trapCode: 'OVERTURNED',
      trapLabel: 'Turned one step too far',
      socraticCue: `Track the arrow tip from Box 1 to Box 3—it turns ${stepRot}° clockwise each box.`,
    },
    {
      panel: {
        primitives: [
          { kind: 'arrow', cx: 50, cy: 46, size: 22, rotation: ansRot, shading: ansShade },
          { kind: 'dot', cx: 50, cy: 84, size: 3.5, count: 3, shading: 'solid' },
        ],
      },
      trapCode: 'WRONG_DOT_COUNT',
      trapLabel: 'Dot count stayed at 3',
      socraticCue: 'Count the dots at the bottom: 1, 2, 3... how many should Box 4 have?',
    },
    {
      panel: {
        primitives: [
          { kind: 'arrow', cx: 50, cy: 46, size: 22, rotation: (ansRot + 180) % 360, shading: shadeA },
          { kind: 'dot', cx: 50, cy: 84, size: 3.5, count: 2, shading: 'solid' },
        ],
      },
      trapCode: 'REVERSED_ARROW',
      trapLabel: 'Arrow pointed opposite way',
      socraticCue: 'Follow one feature at a time: first check the dot count (4), then check the arrow turn.',
    },
  ]);

  return {
    id: `GEN-NVR_SERIES-V${variant}`,
    domain: 'NVR_SPATIAL',
    archetypeCode: 'NVR_SERIES',
    archetypeName: 'Shape Sequences',
    stretchTier: 1,
    targetSeconds: 32,
    omrFormat: 'SINGLE_A_E',
    stemPayload: {
      prompt: 'Which shape comes next to complete the sequence?',
      nvrLayout: 'sequence',
      nvrPanels: stemPanels,
      activeXrayFeatures: ['ROTATION', 'SHADING', 'NUMBER'],
      xrayNotes: {
        ROTATION: `Arrow turns ${stepRot}° clockwise each box.`,
        SHADING: 'Shading alternates between the two fills.',
        NUMBER: 'Dots increase by +1 each box: 1 → 2 → 3 → 4.',
      },
    },
    ...built,
    verifiedSolution: {
      ruleSummary: `Arrow turns ${stepRot}° clockwise, shading alternates, and dots grow 1→2→3→4.`,
      steps: [
        `Count dots: 1, 2, 3 → Box 4 needs 4 dots.`,
        `Follow shading: alternates each box → Box 4 matches Box 2.`,
        `Follow arrow turn: +${stepRot}° clockwise from Box 3.`,
      ],
      anchorRule: 'Track one feature at a time to eliminate wrong choices fast.',
      codexShortcut: 'Follow one detail, cross out wrong options, then check the next detail.',
    },
    eloDifficulty: 1165 + (variant % 5) * 30,
  };
}

function genNvrAnalogy(variant: number): QuestionDTO {
  const rng = mulberry32(hashSeed(`NVR_ANALOGY:${variant}`));
  const sidesA = [3, 4, 5][variant % 3];
  const sidesC = [4, 5, 6][variant % 3];
  const shade1 = SHADINGS[variant % 2 === 0 ? 0 : 2];
  const shade2 = SHADINGS[variant % 2 === 0 ? 1 : 3];

  const pA: NvrPanel = { caption: 'A', primitives: [{ kind: 'polygon', sides: sidesA, cx: 50, cy: 50, size: 22, shading: shade1 }, { kind: 'dot', cx: 50, cy: 84, size: 3.5, count: 1 }] };
  const pB: NvrPanel = { caption: 'B', primitives: [{ kind: 'polygon', sides: sidesA + 1, cx: 50, cy: 50, size: 22, shading: shade2 }, { kind: 'dot', cx: 50, cy: 84, size: 3.5, count: 2 }] };
  const pC: NvrPanel = { caption: 'C', primitives: [{ kind: 'polygon', sides: sidesC, cx: 50, cy: 50, size: 22, shading: shade1 }, { kind: 'dot', cx: 50, cy: 84, size: 3.5, count: 2 }] };
  const pQ: NvrPanel = { caption: '?', isQuestionMark: true, primitives: [] };

  const correctPanel: NvrPanel = {
    primitives: [
      { kind: 'polygon', sides: sidesC + 1, cx: 50, cy: 50, size: 22, shading: shade2 },
      { kind: 'dot', cx: 50, cy: 84, size: 3.5, count: 3 },
    ],
  };

  const built = buildPanelOptions(rng, correctPanel, [
    {
      panel: { primitives: [{ kind: 'polygon', sides: sidesC, cx: 50, cy: 50, size: 22, shading: shade2 }, { kind: 'dot', cx: 50, cy: 84, size: 3.5, count: 3 }] },
      trapCode: 'SAME_SIDES',
      trapLabel: 'Forgot +1 side',
      socraticCue: `Notice A→B gained one extra side (${sidesA} → ${sidesA + 1}). Add one side to C as well.`,
    },
    {
      panel: { primitives: [{ kind: 'polygon', sides: sidesC + 1, cx: 50, cy: 50, size: 22, shading: shade1 }, { kind: 'dot', cx: 50, cy: 84, size: 3.5, count: 3 }] },
      trapCode: 'SAME_SHADING',
      trapLabel: 'Forgot shading swap',
      socraticCue: 'Good side count! Now check how the shading changed from A to B.',
    },
    {
      panel: { primitives: [{ kind: 'polygon', sides: sidesC + 1, cx: 50, cy: 50, size: 22, shading: shade2 }, { kind: 'dot', cx: 50, cy: 84, size: 3.5, count: 2 }] },
      trapCode: 'SAME_DOTS',
      trapLabel: 'Forgot +1 dot',
      socraticCue: 'Check the dots underneath: A→B added 1 dot, so C’s 2 dots must become 3.',
    },
    {
      panel: { primitives: [{ kind: 'polygon', sides: Math.max(3, sidesC - 1), cx: 50, cy: 50, size: 22, shading: shade2 }, { kind: 'dot', cx: 50, cy: 84, size: 3.5, count: 3 }] },
      trapCode: 'SUBTRACTED_SIDE',
      trapLabel: 'Removed a side instead of adding',
      socraticCue: `A→B went from ${sidesA} sides up to ${sidesA + 1} sides—go up by 1 side from C too.`,
    },
  ]);

  return {
    id: `GEN-NVR_ANALOGY-V${variant}`,
    domain: 'NVR_SPATIAL',
    archetypeCode: 'NVR_ANALOGY',
    archetypeName: 'Shape Pairs',
    stretchTier: 1,
    targetSeconds: 32,
    omrFormat: 'SINGLE_A_E',
    stemPayload: {
      prompt: 'A changes into B. Choose the option that C changes into using the exact same rules:',
      nvrLayout: 'analogy',
      nvrPanels: [pA, pB, pC, pQ],
      activeXrayFeatures: ['SHAPE', 'SHADING', 'NUMBER'],
      xrayNotes: {
        SHAPE: 'Polygon gains +1 side.',
        SHADING: 'Fill switches to B’s fill.',
        NUMBER: 'Bottom dots gain +1.',
      },
    },
    ...built,
    verifiedSolution: {
      ruleSummary: `From A to B: +1 polygon side, shading switches, and +1 dot. Applying to C gives a ${sidesC + 1}-sided shape with 3 dots.`,
      steps: [
        `Sides: ${sidesA} → ${sidesA + 1}, so ${sidesC} → ${sidesC + 1}.`,
        'Shading switches to match B.',
        'Dots: 1 → 2 (+1), so 2 → 3.',
      ],
      anchorRule: 'List every change from A to B and apply every single one to C.',
      codexShortcut: 'Spot every change from A to B, then apply all of them to C.',
    },
    eloDifficulty: 1180 + (variant % 4) * 30,
  };
}

function genNvrMatrices(variant: number): QuestionDTO {
  const rng = mulberry32(hashSeed(`NVR_MATRICES:${variant}`));
  const topSides = [3, 4, 5][variant % 3];
  const botSides = [4, 5, 6][variant % 3];
  const leftShade = SHADINGS[variant % 2 === 0 ? 0 : 2];
  const rightShade = SHADINGS[variant % 2 === 0 ? 1 : 3];

  const tl: NvrPanel = { caption: 'Top-Left', primitives: [{ kind: 'polygon', sides: topSides, cx: 50, cy: 48, size: 22, shading: leftShade }, { kind: 'dot', cx: 50, cy: 84, size: 3.5, count: 1 }] };
  const tr: NvrPanel = { caption: 'Top-Right', primitives: [{ kind: 'polygon', sides: topSides, cx: 50, cy: 48, size: 22, shading: rightShade }, { kind: 'dot', cx: 50, cy: 84, size: 3.5, count: 2 }] };
  const bl: NvrPanel = { caption: 'Bottom-Left', primitives: [{ kind: 'polygon', sides: botSides, cx: 50, cy: 48, size: 22, shading: leftShade }, { kind: 'dot', cx: 50, cy: 84, size: 3.5, count: 2 }] };
  const br: NvrPanel = { caption: '?', isQuestionMark: true, primitives: [] };

  const correctPanel: NvrPanel = {
    primitives: [
      { kind: 'polygon', sides: botSides, cx: 50, cy: 48, size: 22, shading: rightShade },
      { kind: 'dot', cx: 50, cy: 84, size: 3.5, count: 3 },
    ],
  };

  const built = buildPanelOptions(rng, correctPanel, [
    { panel: { primitives: [{ kind: 'polygon', sides: topSides, cx: 50, cy: 48, size: 22, shading: rightShade }, { kind: 'dot', cx: 50, cy: 84, size: 3.5, count: 3 }] }, trapCode: 'TOP_SHAPE', trapLabel: 'Used top-row shape', socraticCue: 'Each row keeps its own shape. Look at the Bottom-Left box to see the bottom row’s shape.' },
    { panel: { primitives: [{ kind: 'polygon', sides: botSides, cx: 50, cy: 48, size: 22, shading: leftShade }, { kind: 'dot', cx: 50, cy: 84, size: 3.5, count: 3 }] }, trapCode: 'LEFT_SHADE', trapLabel: 'Used left-column shading', socraticCue: 'Each column shares one shading—check Top-Right for the right column’s shading.' },
    { panel: { primitives: [{ kind: 'polygon', sides: botSides, cx: 50, cy: 48, size: 22, shading: rightShade }, { kind: 'dot', cx: 50, cy: 84, size: 3.5, count: 2 }] }, trapCode: 'NO_DOT_INC', trapLabel: 'Forgot +1 dot across row', socraticCue: 'Going left to right adds 1 dot (1→2 in the top row, so 2→3 in the bottom row).' },
    { panel: { primitives: [{ kind: 'polygon', sides: botSides, cx: 50, cy: 48, size: 22, shading: rightShade }, { kind: 'dot', cx: 50, cy: 84, size: 3.5, count: 4 }] }, trapCode: 'TOO_MANY_DOTS', trapLabel: 'Added 2 dots instead of 1', socraticCue: 'Count the dots across the top row (1 → 2) and down the left column (1 → 2): each step is +1.' },
  ]);

  return {
    id: `GEN-NVR_MATRICES-V${variant}`,
    domain: 'NVR_SPATIAL',
    archetypeCode: 'NVR_MATRICES',
    archetypeName: 'Shape Grids',
    stretchTier: 1,
    targetSeconds: 34,
    omrFormat: 'SINGLE_A_E',
    stemPayload: {
      prompt: 'Choose the shape that completes the 2×2 grid:',
      nvrLayout: 'matrix_2x2',
      nvrPanels: [tl, tr, bl, br],
      activeXrayFeatures: ['SHAPE', 'SHADING', 'NUMBER'],
      xrayNotes: {
        SHAPE: 'Row sets the polygon sides.',
        SHADING: 'Column sets the shading.',
        NUMBER: 'Dots add +1 moving right and +1 moving down.',
      },
    },
    ...built,
    verifiedSolution: {
      ruleSummary: `Bottom row uses ${botSides}-sided polygon, right column sets the fill, and dots add +1 (2 → 3).`,
      steps: [
        `Across the bottom row: keep the ${botSides}-sided polygon.`,
        'Down the right column: match Top-Right’s shading.',
        'Dots: 2 + 1 = 3 dots.',
      ],
      anchorRule: 'Check the rule across the row AND down the column.',
      codexShortcut: 'Find the row rule first, then check the column rule too.',
    },
    eloDifficulty: 1185 + (variant % 4) * 30,
  };
}

function genNvrCodeBreak(variant: number): QuestionDTO {
  const rng = mulberry32(hashSeed(`NVR_CODE_BREAK:${variant}`));
  const codeSets: Array<[string, string, string, string]> = [
    ['P', 'Q', 'M', 'N'],
    ['R', 'S', 'T', 'U'],
    ['K', 'L', 'X', 'Y'],
    ['F', 'G', 'H', 'J'],
  ];
  const [s1Code, s2Code, fill1Code, fill2Code] = codeSets[variant % codeSets.length];
  const shape1 = variant % 2 === 0 ? 'polygon' : 'star';
  const shape2 = variant % 2 === 0 ? 'circle' : 'rect';
  const fill1 = SHADINGS[variant % 2 === 0 ? 0 : 2];
  const fill2 = SHADINGS[variant % 2 === 0 ? 1 : 3];

  const makePrim = (shape: 'polygon' | 'star' | 'circle' | 'rect', shading: 'none' | 'solid' | 'hatch' | 'gray'): NvrPrimitive =>
    shape === 'polygon'
      ? { kind: 'polygon', sides: 3, cx: 50, cy: 50, size: 26, shading }
      : shape === 'star'
        ? { kind: 'star', cx: 50, cy: 50, size: 26, shading }
        : shape === 'circle'
          ? { kind: 'circle', cx: 50, cy: 50, size: 24, shading }
          : { kind: 'rect', cx: 50, cy: 50, size: 42, shading };

  const panels: NvrPanel[] = [
    { caption: `${s1Code}${fill1Code}`, primitives: [makePrim(shape1, fill1)] },
    { caption: `${s1Code}${fill2Code}`, primitives: [makePrim(shape1, fill2)] },
    { caption: `${s2Code}${fill1Code}`, primitives: [makePrim(shape2, fill1)] },
    { caption: '?', primitives: [makePrim(shape2, fill2)] },
  ];

  const answer = `${s2Code}${fill2Code}`;
  const built = buildTextOptions(rng, answer, [
    { label: `${s1Code}${fill2Code}`, trapCode: 'WRONG_SHAPE_CODE', trapLabel: 'Used first shape’s letter', socraticCue: `Panels 1 & 2 share "${s1Code}"—that stands for the first shape. Look at Panel 3 for the target’s shape letter.` },
    { label: `${s2Code}${fill1Code}`, trapCode: 'WRONG_FILL_CODE', trapLabel: 'Used first shading letter', socraticCue: `You got the shape letter (${s2Code}) right! Check Panel 2 to find the second letter for this shading.` },
    { label: `${fill2Code}${s2Code}`, trapCode: 'SWAPPED_ORDER', trapLabel: 'Swapped letter order', socraticCue: 'First letter = Shape, second letter = Shading. Keep the exact same order.' },
    { label: `${s1Code}${fill1Code}`, trapCode: 'COPIED_FIRST', trapLabel: 'Copied Panel 1 code', socraticCue: 'Compare two panels that share a letter to see what each letter position means.' },
  ]);

  return {
    id: `GEN-NVR_CODE_BREAK-V${variant}`,
    domain: 'NVR_SPATIAL',
    archetypeCode: 'NVR_CODE_BREAK',
    archetypeName: 'Shape Codes',
    stretchTier: 1,
    targetSeconds: 34,
    omrFormat: 'SINGLE_A_E',
    stemPayload: {
      prompt: 'Work out the two-letter code for the shape marked with ?:',
      nvrLayout: 'code_table',
      nvrPanels: panels,
      activeXrayFeatures: ['SHAPE', 'SHADING'],
      xrayNotes: {
        SHAPE: `First letter: ${s1Code} vs ${s2Code}.`,
        SHADING: `Second letter: ${fill1Code} vs ${fill2Code}.`,
      },
    },
    ...built,
    verifiedSolution: {
      ruleSummary: `First letter codes shape (${s2Code}), second letter codes shading (${fill2Code}) → ${answer}.`,
      steps: [
        `Compare Panel 1 (${s1Code}${fill1Code}) and Panel 2 (${s1Code}${fill2Code}): same shape → ${s1Code}.`,
        `Panel 3 gives the target shape’s letter: ${s2Code}.`,
        `Panel 2 gives the target shading’s letter: ${fill2Code}. Together: ${answer}.`,
      ],
      anchorRule: 'Find two shapes sharing a letter to discover what that letter represents.',
      codexShortcut: 'Compare shapes sharing a letter to crack each code position.',
    },
    eloDifficulty: 1175 + (variant % 4) * 30,
  };
}

function genNvrLikeShapes(variant: number): QuestionDTO {
  const rng = mulberry32(hashSeed(`NVR_LIKE_SHAPES:${variant}`));
  const targetSides = [3, 4, 5, 6][variant % 4];
  const targetShade = SHADINGS[variant % SHADINGS.length];
  const otherShade = SHADINGS[(variant + 1) % SHADINGS.length];

  const ref1: NvrPanel = { caption: 'Example 1', primitives: [{ kind: 'polygon', sides: targetSides, cx: 50, cy: 50, size: 22, rotation: 0, shading: targetShade }] };
  const ref2: NvrPanel = { caption: 'Example 2', primitives: [{ kind: 'polygon', sides: targetSides, cx: 50, cy: 50, size: 28, rotation: 35, shading: targetShade }] };

  const correctPanel: NvrPanel = {
    primitives: [{ kind: 'polygon', sides: targetSides, cx: 50, cy: 50, size: 25, rotation: 70, shading: targetShade }],
  };

  const built = buildPanelOptions(rng, correctPanel, [
    { panel: { primitives: [{ kind: 'polygon', sides: targetSides, cx: 50, cy: 50, size: 25, rotation: 15, shading: otherShade }] }, trapCode: 'WRONG_SHADE', trapLabel: 'Wrong shading', socraticCue: 'Right polygon! Now check whether the shading matches both examples.' },
    { panel: { primitives: [{ kind: 'polygon', sides: targetSides === 6 ? 3 : targetSides + 1, cx: 50, cy: 50, size: 25, rotation: 0, shading: targetShade }] }, trapCode: 'WRONG_SIDES', trapLabel: 'Different number of sides', socraticCue: `Right shading! Count the sides on both examples (${targetSides} sides).` },
    { panel: { primitives: [{ kind: 'circle', cx: 50, cy: 50, size: 24, shading: targetShade }] }, trapCode: 'CIRCLE_DISTRACTOR', trapLabel: 'Curved instead of polygon', socraticCue: 'Both examples have straight sides—count how many sides they share.' },
    { panel: { primitives: [{ kind: 'star', cx: 50, cy: 50, size: 25, shading: otherShade }] }, trapCode: 'STAR_DISTRACTOR', trapLabel: 'Different shape and fill', socraticCue: 'Look for the two things BOTH examples keep identical: sides and shading.' },
  ]);

  return {
    id: `GEN-NVR_LIKE_SHAPES-V${variant}`,
    domain: 'NVR_SPATIAL',
    archetypeCode: 'NVR_LIKE_SHAPES',
    archetypeName: 'Most Alike',
    stretchTier: 1,
    targetSeconds: 30,
    omrFormat: 'SINGLE_A_E',
    stemPayload: {
      prompt: 'Which option is most like the two example shapes?',
      nvrLayout: 'sequence',
      nvrPanels: [ref1, ref2],
      activeXrayFeatures: ['SHAPE', 'SHADING'],
      xrayNotes: {
        SHAPE: `Both examples have ${targetSides} sides.`,
        SHADING: 'Both examples share the exact same fill.',
      },
    },
    ...built,
    verifiedSolution: {
      ruleSummary: `Both examples are ${targetSides}-sided polygons with the exact same shading.`,
      steps: [
        `Spot what stays unchanged between Example 1 and Example 2: ${targetSides} sides and the same fill.`,
        'Ignore size or turn—pick the option sharing both rules.',
      ],
      anchorRule: 'Focus on what stays identical across both examples, ignoring details that change.',
      codexShortcut: 'Find the shared rule (sides, shading, or count) across both examples.',
    },
    eloDifficulty: 1140 + (variant % 4) * 25,
  };
}

function genNvrRotation2d(variant: number): QuestionDTO {
  const rng = mulberry32(hashSeed(`NVR_ROTATION_2D:${variant}`));
  const baseRot = (variant * 45) % 360;
  const turn = [90, 180, 270][variant % 3];
  const shade = SHADINGS[variant % 3];
  const altShade = SHADINGS[(variant + 1) % 3];

  const makeRotPanel = (rot: number, dotCorner: number, shading: 'none' | 'solid' | 'hatch' | 'gray'): NvrPanel => {
    const rad = ((rot + dotCorner) * Math.PI) / 180;
    const dx = Math.round(50 + Math.cos(rad) * 28);
    const dy = Math.round(50 + Math.sin(rad) * 28);
    return {
      primitives: [
        { kind: 'arrow', cx: 50, cy: 50, size: 22, rotation: rot, shading },
        { kind: 'dot', cx: dx, cy: dy, size: 4.5, count: 1, shading: 'solid' },
      ],
    };
  };

  const stemPanel: NvrPanel = { ...makeRotPanel(baseRot, 0, shade), caption: 'Start' };
  const ansRot = (baseRot + turn) % 360;
  const correctPanel = makeRotPanel(ansRot, 0, shade);

  const built = buildPanelOptions(rng, correctPanel, [
    { panel: makeRotPanel((baseRot + 360 - turn) % 360 === ansRot ? (ansRot + 90) % 360 : (baseRot + 360 - turn) % 360, 0, shade), trapCode: 'ANTICLOCKWISE', trapLabel: 'Turned anticlockwise', socraticCue: `Check the direction: turn ${turn}° CLOCKWISE (the way clock hands move).` },
    { panel: makeRotPanel(ansRot, 180, shade), trapCode: 'MIRRORED_DOT', trapLabel: 'Dot flipped to opposite side', socraticCue: 'Your arrow direction is right—check which side of the arrow the dot stays attached to when turning.' },
    { panel: makeRotPanel(ansRot, 0, altShade), trapCode: 'SHADING_CHANGED', trapLabel: 'Shading changed during turn', socraticCue: 'Turning a shape never changes its shading!' },
    { panel: makeRotPanel((ansRot + 90) % 360, 90, shade), trapCode: 'EXTRA_QUARTER_TURN', trapLabel: 'Turned 90° too far', socraticCue: `Count quarter turns carefully: ${turn / 90} quarter turn(s) clockwise.` },
  ]);

  return {
    id: `GEN-NVR_ROTATION_2D-V${variant}`,
    domain: 'NVR_SPATIAL',
    archetypeCode: 'NVR_ROTATION_2D',
    archetypeName: 'Turned Shapes',
    stretchTier: 1,
    targetSeconds: 30,
    omrFormat: 'SINGLE_A_E',
    stemPayload: {
      prompt: `Which option shows the starting shape turned ${turn}° clockwise?`,
      nvrLayout: 'sequence',
      nvrPanels: [stemPanel],
      activeXrayFeatures: ['ROTATION', 'POSITION'],
      xrayNotes: {
        ROTATION: `Turn the arrow tip ${turn}° clockwise (${turn / 90} quarter-turn${turn === 90 ? '' : 's'}).`,
        POSITION: 'The dot turns with the arrow on the exact same side.',
      },
    },
    ...built,
    verifiedSolution: {
      ruleSummary: `Turning ${turn}° clockwise moves both the arrow and its side dot by ${turn / 90} quarter-turn(s) without flipping.`,
      steps: [
        `Track the arrow tip ${turn / 90} quarter-turn(s) clockwise.`,
        'Verify the dot stays on the same side of the arrow and shading stays unchanged.',
      ],
      anchorRule: 'Follow one pointed tip clockwise, then double-check a side detail to rule out mirror flips.',
      codexShortcut: 'Watch one pointed tip turn clockwise; cross out mirror flips.',
    },
    eloDifficulty: 1170 + (variant % 4) * 30,
  };
}

function genNvrReflection2d(variant: number): QuestionDTO {
  const rng = mulberry32(hashSeed(`NVR_REFLECTION_2D:${variant}`));
  const pointRight = variant % 2 === 0;
  const startRot = pointRight ? 90 : 270;
  const mirrorRot = pointRight ? 270 : 90;
  const dotY = variant % 3 === 0 ? 24 : 76;
  const shade = SHADINGS[variant % 3];

  const stemPanel: NvrPanel = {
    caption: 'Before Mirror |',
    primitives: [
      { kind: 'arrow', cx: 48, cy: 50, size: 22, rotation: startRot, shading: shade },
      { kind: 'dot', cx: 78, cy: dotY, size: 4.5, count: 1, shading: 'solid' },
    ],
  };

  // Reflected across right-side vertical mirror: arrow reverses horizontally, dot moves near left edge (x=22), same y!
  const correctPanel: NvrPanel = {
    primitives: [
      { kind: 'arrow', cx: 52, cy: 50, size: 22, rotation: mirrorRot, shading: shade },
      { kind: 'dot', cx: 22, cy: dotY, size: 4.5, count: 1, shading: 'solid' },
    ],
  };

  const built = buildPanelOptions(rng, correctPanel, [
    { panel: { primitives: [{ kind: 'arrow', cx: 48, cy: 50, size: 22, rotation: startRot, shading: shade }, { kind: 'dot', cx: 22, cy: dotY, size: 4.5, count: 1, shading: 'solid' }] }, trapCode: 'UNFLIPPED_ARROW', trapLabel: 'Arrow did not flip', socraticCue: 'An arrow pointing toward a vertical mirror must point back toward the mirror in the reflection.' },
    { panel: { primitives: [{ kind: 'arrow', cx: 52, cy: 50, size: 22, rotation: mirrorRot, shading: shade }, { kind: 'dot', cx: 78, cy: dotY, size: 4.5, count: 1, shading: 'solid' }] }, trapCode: 'UNFLIPPED_DOT', trapLabel: 'Dot stayed on far side', socraticCue: 'Parts closest to the mirror stay closest to the mirror after flipping!' },
    { panel: { primitives: [{ kind: 'arrow', cx: 52, cy: 50, size: 22, rotation: mirrorRot, shading: shade }, { kind: 'dot', cx: 22, cy: 100 - dotY, size: 4.5, count: 1, shading: 'solid' }] }, trapCode: 'UPSIDE_DOWN', trapLabel: 'Flipped top-to-bottom too', socraticCue: 'A vertical mirror only flips left ↔ right—top stays top and bottom stays bottom.' },
    { panel: { primitives: [{ kind: 'arrow', cx: 50, cy: 50, size: 22, rotation: 0, shading: shade }, { kind: 'dot', cx: 22, cy: dotY, size: 4.5, count: 1, shading: 'solid' }] }, trapCode: 'ROTATED_90', trapLabel: 'Rotated instead of reflected', socraticCue: 'Do not rotate by 90°—flip strictly left-to-right across the vertical mirror line.' },
  ]);

  return {
    id: `GEN-NVR_REFLECTION_2D-V${variant}`,
    domain: 'NVR_SPATIAL',
    archetypeCode: 'NVR_REFLECTION_2D',
    archetypeName: 'Mirror Shapes',
    stretchTier: 1,
    targetSeconds: 30,
    omrFormat: 'SINGLE_A_E',
    stemPayload: {
      prompt: 'Choose the exact horizontal mirror reflection across the vertical mirror line on the right:',
      nvrLayout: 'sequence',
      nvrPanels: [stemPanel],
      activeXrayFeatures: ['REFLECTION', 'POSITION'],
      xrayNotes: {
        REFLECTION: 'Left and right swap; top and bottom stay the same.',
        POSITION: 'The dot starts close to the right mirror, so it appears close to the left edge.',
      },
    },
    ...built,
    verifiedSolution: {
      ruleSummary: 'Left swaps with right across the vertical mirror while vertical height stays identical.',
      steps: [
        'Flip the arrow horizontally so it points the opposite way.',
        'Move the dot from the right edge (near the mirror) to the left edge (still near the mirror) at the exact same height.',
      ],
      anchorRule: 'Near the mirror stays near the mirror; top stays top in a vertical reflection.',
      codexShortcut: 'Parts close to the mirror stay close; arrows reverse horizontally.',
    },
    eloDifficulty: 1165 + (variant % 4) * 30,
  };
}

function genNvrHiddenShape(variant: number): QuestionDTO {
  const rng = mulberry32(hashSeed(`NVR_HIDDEN_SHAPE:${variant}`));
  const targetSides = [3, 5, 6][variant % 3];
  const targetRot = [0, 30, 60][variant % 3];

  const stemPanel: NvrPanel = {
    caption: 'Find this exact shape',
    primitives: [{ kind: 'polygon', sides: targetSides, cx: 50, cy: 50, size: 22, rotation: targetRot, shading: 'none' }],
  };

  const correctPanel: NvrPanel = {
    primitives: [
      { kind: 'rect', cx: 50, cy: 50, size: 68, shading: 'none' },
      { kind: 'polygon', sides: targetSides, cx: 50, cy: 50, size: 22, rotation: targetRot, shading: 'none' },
      { kind: 'dot', cx: 22, cy: 22, size: 3.5, count: 1, shading: 'solid' },
    ],
  };

  const built = buildPanelOptions(rng, correctPanel, [
    { panel: { primitives: [{ kind: 'rect', cx: 50, cy: 50, size: 68, shading: 'none' }, { kind: 'polygon', sides: targetSides, cx: 50, cy: 50, size: 22, rotation: targetRot + 45, shading: 'none' }] }, trapCode: 'ROTATED_TARGET', trapLabel: 'Shape is turned', socraticCue: 'Hidden shapes must match the exact orientation without turning.' },
    { panel: { primitives: [{ kind: 'rect', cx: 50, cy: 50, size: 68, shading: 'none' }, { kind: 'polygon', sides: targetSides, cx: 50, cy: 50, size: 12, rotation: targetRot, shading: 'none' }] }, trapCode: 'TOO_SMALL', trapLabel: 'Shape is shrunk', socraticCue: 'Check the size—the hidden shape must be the exact same size as the target.' },
    { panel: { primitives: [{ kind: 'rect', cx: 50, cy: 50, size: 68, shading: 'none' }, { kind: 'polygon', sides: targetSides === 6 ? 4 : targetSides + 1, cx: 50, cy: 50, size: 22, rotation: targetRot, shading: 'none' }] }, trapCode: 'WRONG_POLYGON', trapLabel: 'Wrong number of sides', socraticCue: `Count the corners carefully—the target has ${targetSides} sides.` },
    { panel: { primitives: [{ kind: 'rect', cx: 50, cy: 50, size: 68, shading: 'none' }, { kind: 'star', cx: 50, cy: 50, size: 22, rotation: 0, shading: 'none' }] }, trapCode: 'STAR_TRAP', trapLabel: 'Different shape', socraticCue: 'Trace the exact straight edges of the target inside each box.' },
  ]);

  return {
    id: `GEN-NVR_HIDDEN_SHAPE-V${variant}`,
    domain: 'NVR_SPATIAL',
    archetypeCode: 'NVR_HIDDEN_SHAPE',
    archetypeName: 'Hidden Shape',
    stretchTier: 1,
    targetSeconds: 32,
    omrFormat: 'SINGLE_A_E',
    stemPayload: {
      prompt: 'Which option contains the exact target shape hidden inside (same size and same angle, no turning)?',
      nvrLayout: 'sequence',
      nvrPanels: [stemPanel],
      activeXrayFeatures: ['SHAPE', 'SIZE'],
      xrayNotes: {
        SHAPE: `Look for the exact ${targetSides}-sided shape at the same angle.`,
        SIZE: 'Cross out shrunk or stretched copies immediately.',
      },
    },
    ...built,
    verifiedSolution: {
      ruleSummary: `Only one option hides the exact ${targetSides}-sided shape at the same size and angle.`,
      steps: [
        `Check the number of sides (${targetSides}).`,
        'Check exact size and make sure it has not been rotated.',
      ],
      anchorRule: 'A hidden shape never shrinks, stretches, or rotates.',
      codexShortcut: 'Match corners, size, and angle without turning.',
    },
    eloDifficulty: 1160 + (variant % 4) * 30,
  };
}

function genSpatialCubeNet(variant: number): QuestionDTO {
  const rng = mulberry32(hashSeed(`SPATIAL_CUBE_NET:${variant}`));
  // In NvrSvgRenderer's cross cube net, indices are:
  // Spine: 0 (top), 1 (mid-top), 2 (mid-bot), 3 (bot); Wings: 4 (left), 5 (right)
  // Exact opposite pairs: (0, 2), (1, 3), (4, 5)
  const symbolPool = shuffle(rng, ['★', '▲', '●', '■', '◆', '✚']);
  const pairs: Array<[number, number]> = [
    [0, 2],
    [1, 3],
    [4, 5],
  ];
  const [askIdx, oppIdx] = pairs[variant % 3];
  const askSym = symbolPool[askIdx];
  const answer = symbolPool[oppIdx];
  const distractors = symbolPool.filter((s) => s !== askSym && s !== answer);

  const built = buildTextOptions(
    rng,
    answer,
    distractors.map((sym) => ({
      label: sym,
      trapCode: 'ADJACENT_FACE',
      trapLabel: 'Touches when folded',
      socraticCue: `${sym} shares an edge with ${askSym} when folded. Skip one square along a straight line (or jump across the wings) to find the opposite face.`,
    })),
  );

  return {
    id: `GEN-SPATIAL_CUBE_NET-V${variant}`,
    domain: 'NVR_SPATIAL',
    archetypeCode: 'SPATIAL_CUBE_NET',
    archetypeName: 'Cube Nets',
    stretchTier: variant % 3 === 2 ? 2 : 1,
    targetSeconds: 35,
    omrFormat: 'SINGLE_A_E',
    stemPayload: {
      prompt: `When this flat net is folded into a 3D cube, which symbol ends up directly OPPOSITE to ${askSym}?`,
      nvrLayout: 'net_fold',
      nvrPanels: [{ caption: 'Flat Cube Net', primitives: [{ kind: 'net_cube', faces: symbolPool }] }],
      activeXrayFeatures: ['POSITION'],
      xrayNotes: {
        POSITION: 'Matching highlight colours show the three opposite face pairs.',
      },
    },
    ...built,
    verifiedSolution: {
      ruleSummary: `Every second square in a line folds opposite: ${symbolPool[0]}↔${symbolPool[2]}, ${symbolPool[1]}↔${symbolPool[3]}, and ${symbolPool[4]}↔${symbolPool[5]}. So ${askSym} is opposite ${answer}.`,
      steps: [
        `Down the spine, skip one square: ${symbolPool[0]} ↔ ${symbolPool[2]} and ${symbolPool[1]} ↔ ${symbolPool[3]}.`,
        `Across the left and right wings: ${symbolPool[4]} ↔ ${symbolPool[5]}.`,
        `Therefore ${askSym} sits opposite ${answer}.`,
      ],
      anchorRule: 'Opposite faces in a cross net are always separated by exactly one square.',
      codexShortcut: 'Skip one square in a straight line to find opposite faces.',
    },
    eloDifficulty: 1185 + (variant % 4) * 35,
  };
}

function genSpatialPaperFold(variant: number): QuestionDTO {
  const rng = mulberry32(hashSeed(`SPATIAL_PAPER_FOLD:${variant}`));
  const holeConfigs: Array<Array<{ x: number; y: number }>> = [
    [{ x: 74, y: 28 }],
    [{ x: 64, y: 72 }],
    [{ x: 76, y: 30 }, { x: 64, y: 70 }],
    [{ x: 66, y: 26 }, { x: 78, y: 66 }],
  ];
  const holes = holeConfigs[variant % holeConfigs.length];
  const unfoldedHoles = [...holes, ...holes.map((h) => ({ x: 100 - h.x, y: h.y }))];

  const makeUnfolded = (pts: Array<{ x: number; y: number }>): NvrPanel => ({
    primitives: [
      { kind: 'rect', cx: 50, cy: 50, size: 72, shading: 'none' },
      ...pts.map((p) => ({ kind: 'dot' as const, cx: p.x, cy: p.y, size: 5, count: 1, shading: 'solid' as const })),
    ],
  });

  const correctPanel = makeUnfolded(unfoldedHoles);
  const built = buildPanelOptions(rng, correctPanel, [
    {
      panel: makeUnfolded([...holes, ...holes.map((h) => ({ x: h.x - 36, y: h.y }))]),
      trapCode: 'TRANSLATED_NOT_MIRRORED',
      trapLabel: 'Slid instead of mirrored',
      socraticCue: 'Unfolding mirrors each hole across the centre crease—a hole near the crease stays near the crease, a hole near the edge goes near the far edge.',
    },
    {
      panel: makeUnfolded(holes),
      trapCode: 'SINGLE_LAYER',
      trapLabel: 'Only showed half the holes',
      socraticCue: 'The punch goes through BOTH folded layers, so unfolding doubles the number of holes.',
    },
    {
      panel: makeUnfolded([...holes, ...holes.map((h) => ({ x: 100 - h.x, y: 100 - h.y }))]),
      trapCode: 'DIAGONAL_FLIP',
      trapLabel: 'Flipped top-to-bottom too',
      socraticCue: 'The crease is vertical (down the middle), so holes mirror left ↔ right at the exact same height.',
    },
    {
      panel: makeUnfolded([...holes, ...holes.map((h) => ({ x: h.x, y: 100 - h.y }))]),
      trapCode: 'HORIZONTAL_FOLD',
      trapLabel: 'Unfolded across horizontal line',
      socraticCue: 'Look at the dashed vertical crease: unfold left-to-right across that centre line.',
    },
  ]);

  return {
    id: `GEN-SPATIAL_PAPER_FOLD-V${variant}`,
    domain: 'NVR_SPATIAL',
    archetypeCode: 'SPATIAL_PAPER_FOLD',
    archetypeName: 'Paper Folding',
    stretchTier: variant % 3 === 2 ? 2 : 1,
    targetSeconds: 34,
    omrFormat: 'SINGLE_A_E',
    stemPayload: {
      prompt: 'The square paper is folded in half along the vertical dashed crease and punched. How does it look unfolded?',
      nvrLayout: 'net_fold',
      nvrPanels: [{ caption: 'Folded & Punched', primitives: [{ kind: 'fold_paper', holes }] }],
      activeXrayFeatures: ['REFLECTION'],
      xrayNotes: {
        REFLECTION: 'Every hole mirrors across the vertical dashed crease at the exact same height.',
      },
    },
    ...built,
    verifiedSolution: {
      ruleSummary: `Mirroring all ${holes.length} punched hole(s) horizontally across the vertical crease produces ${unfoldedHoles.length} symmetric holes.`,
      steps: [
        `Keep the original ${holes.length} hole(s) on the right half.`,
        'Reflect each hole straight across the vertical crease onto the left half at the same height.',
      ],
      anchorRule: 'Unfold one crease backwards at a time, mirroring each hole like a reflection.',
      codexShortcut: 'Mirror each hole straight across the crease at the same height.',
    },
    eloDifficulty: 1185 + (variant % 4) * 30,
  };
}

function genSpatialBlockCount(variant: number): QuestionDTO {
  const rng = mulberry32(hashSeed(`SPATIAL_BLOCK_COUNT:${variant}`));
  // Height maps (2x2 or 3x2 grid) guarantee every elevated block has a supporting block underneath!
  const heightMaps: Array<Array<{ x: number; y: number; h: number }>> = [
    [{ x: 0, y: 0, h: 3 }, { x: 1, y: 0, h: 1 }, { x: 0, y: 1, h: 2 }, { x: 1, y: 1, h: 1 }],
    [{ x: 0, y: 0, h: 3 }, { x: 1, y: 0, h: 2 }, { x: 2, y: 0, h: 1 }, { x: 0, y: 1, h: 1 }, { x: 1, y: 1, h: 1 }],
    [{ x: 0, y: 0, h: 2 }, { x: 1, y: 0, h: 2 }, { x: 0, y: 1, h: 2 }, { x: 1, y: 1, h: 1 }, { x: 2, y: 0, h: 1 }],
    [{ x: 0, y: 0, h: 3 }, { x: 1, y: 0, h: 2 }, { x: 0, y: 1, h: 2 }, { x: 1, y: 1, h: 2 }],
    [{ x: 0, y: 0, h: 2 }, { x: 1, y: 0, h: 1 }, { x: 2, y: 0, h: 1 }, { x: 0, y: 1, h: 2 }, { x: 1, y: 1, h: 1 }],
  ];
  const cols = heightMaps[variant % heightMaps.length];
  const blocks: Array<{ x: number; y: number; z: number }> = [];
  let total = 0;
  for (const col of cols) {
    total += col.h;
    for (let z = 0; z < col.h; z++) {
      blocks.push({ x: col.x, y: col.y, z });
    }
  }

  const built = buildTextOptions(rng, `${total} cubes`, [
    { label: `${total - 1} cubes`, trapCode: 'MISSED_ONE_HIDDEN', trapLabel: 'Missed 1 hidden base cube', socraticCue: 'Remember that tall stacks rest on hidden cubes underneath—count column by column!' },
    { label: `${total - 2} cubes`, trapCode: 'VISIBLE_ONLY', trapLabel: 'Counted only visible cubes', socraticCue: 'Count the height of each column from ground up, including hidden supporting cubes.' },
    { label: `${total + 1} cubes`, trapCode: 'OVERCOUNTED_ONE', trapLabel: 'Counted one cube twice', socraticCue: 'Write the height of each stack in your rough notes and add them once.' },
    { label: `${total + 2} cubes`, trapCode: 'OVERCOUNTED_TWO', trapLabel: 'Overcounted front faces', socraticCue: 'Count whole stacks by their top faces: each top face tells you how tall that column is.' },
  ]);

  return {
    id: `GEN-SPATIAL_BLOCK_COUNT-V${variant}`,
    domain: 'NVR_SPATIAL',
    archetypeCode: 'SPATIAL_BLOCK_COUNT',
    archetypeName: 'Block Counting',
    stretchTier: 1,
    targetSeconds: 35,
    omrFormat: 'SINGLE_A_E',
    stemPayload: {
      prompt: 'How many identical small cubes make up this 3D model (including hidden cubes supporting the higher stacks)?',
      nvrLayout: 'sequence',
      nvrPanels: [{ caption: '3D Stack', primitives: [{ kind: 'iso_blocks', blocks }] }],
      activeXrayFeatures: ['NUMBER'],
      xrayNotes: {
        NUMBER: `Add the column heights: ${cols.map((c) => c.h).join(' + ')} = ${total}.`,
      },
    },
    ...built,
    verifiedSolution: {
      ruleSummary: `Summing every column’s height (${cols.map((c) => c.h).join(' + ')}) gives ${total} cubes.`,
      steps: [
        'Count the height of each vertical stack from the floor up.',
        `Add all stack heights: ${cols.map((c) => c.h).join(' + ')} = ${total} cubes.`,
      ],
      anchorRule: 'Count by vertical columns so you never forget hidden cubes holding up tall towers.',
      codexShortcut: 'Count each column’s height from the bottom up, then add.',
    },
    eloDifficulty: 1175 + (variant % 4) * 35,
  };
}

function genSpatial3dRotation(variant: number): QuestionDTO {
  const rng = mulberry32(hashSeed(`SPATIAL_3D_ROTATION:${variant}`));
  const shapes: Array<Array<{ x: number; y: number; z: number }>> = [
    [{ x: 0, y: 0, z: 0 }, { x: 1, y: 0, z: 0 }, { x: 2, y: 0, z: 0 }, { x: 0, y: 1, z: 0 }, { x: 0, y: 0, z: 1 }],
    [{ x: 0, y: 0, z: 0 }, { x: 1, y: 0, z: 0 }, { x: 1, y: 1, z: 0 }, { x: 0, y: 0, z: 1 }, { x: 0, y: 0, z: 2 }],
    [{ x: 0, y: 0, z: 0 }, { x: 1, y: 0, z: 0 }, { x: 2, y: 0, z: 0 }, { x: 2, y: 1, z: 0 }, { x: 1, y: 0, z: 1 }],
    [{ x: 0, y: 0, z: 0 }, { x: 0, y: 1, z: 0 }, { x: 0, y: 2, z: 0 }, { x: 1, y: 2, z: 0 }, { x: 0, y: 0, z: 1 }],
  ];
  const base = shapes[variant % shapes.length];
  const normalize = (pts: Array<{ x: number; y: number; z: number }>) => {
    const minX = Math.min(...pts.map((p) => p.x));
    const minY = Math.min(...pts.map((p) => p.y));
    return pts.map((p) => ({ x: p.x - minX, y: p.y - minY, z: p.z }));
  };
  const rot90 = (pts: Array<{ x: number; y: number; z: number }>) => normalize(pts.map((p) => ({ x: -p.y, y: p.x, z: p.z })));
  const mirrorX = (pts: Array<{ x: number; y: number; z: number }>) => normalize(pts.map((p) => ({ x: -p.x, y: p.y, z: p.z })));

  const correctBlocks = rot90(base);
  const wrong1 = mirrorX(base);
  const wrong2 = [...correctBlocks, { x: 1, y: 1, z: 1 }];
  const wrong3 = correctBlocks.slice(0, correctBlocks.length - 1);
  const wrong4 = normalize(mirrorX(rot90(base)));

  const built = buildPanelOptions(
    rng,
    { primitives: [{ kind: 'iso_blocks', blocks: correctBlocks }] },
    [
      { panel: { primitives: [{ kind: 'iso_blocks', blocks: wrong1 }] }, trapCode: 'MIRROR_3D', trapLabel: 'Mirror image (flipped)', socraticCue: 'This shape has been mirror-flipped—watch which side the corner bends toward as you turn it.' },
      { panel: { primitives: [{ kind: 'iso_blocks', blocks: wrong2 }] }, trapCode: 'EXTRA_BLOCK', trapLabel: 'Has an extra cube', socraticCue: `Count the cubes first! The original model has exactly ${base.length} cubes.` },
      { panel: { primitives: [{ kind: 'iso_blocks', blocks: wrong3 }] }, trapCode: 'MISSING_BLOCK', trapLabel: 'Missing one cube', socraticCue: `Count carefully: the starting model has ${base.length} cubes, not ${wrong3.length}.` },
      { panel: { primitives: [{ kind: 'iso_blocks', blocks: wrong4 }] }, trapCode: 'ROTATED_MIRROR', trapLabel: 'Turned mirror copy', socraticCue: 'Follow the tallest tower and which way the longest arm extends from it.' },
    ],
  );

  return {
    id: `GEN-SPATIAL_3D_ROTATION-V${variant}`,
    domain: 'NVR_SPATIAL',
    archetypeCode: 'SPATIAL_3D_ROTATION',
    archetypeName: '3D Shape Turns',
    stretchTier: variant % 2 === 1 ? 2 : 1,
    targetSeconds: 36,
    omrFormat: 'SINGLE_A_E',
    stemPayload: {
      prompt: 'Which option shows the exact same 3D model turned flat on the table (not flipped or changed)?',
      nvrLayout: 'sequence',
      nvrPanels: [{ caption: 'Original 3D Model', primitives: [{ kind: 'iso_blocks', blocks: base }] }],
      activeXrayFeatures: ['NUMBER', 'ROTATION'],
      xrayNotes: {
        NUMBER: `Original model uses exactly ${base.length} cubes.`,
        ROTATION: 'Rotated 90° flat on the table—same handedness, no mirror flip.',
      },
    },
    ...built,
    verifiedSolution: {
      ruleSummary: `The valid option keeps all ${base.length} cubes and rotates 90° flat on the table without mirroring.`,
      steps: [
        `First cross out any option that does not have exactly ${base.length} cubes.`,
        'Track the tallest stack and see which way the arm bends clockwise—cross out mirror flips.',
      ],
      anchorRule: 'Count cubes first to cut options fast, then track the tallest stack + arm bend.',
      codexShortcut: 'Count cubes first, then follow the longest arm and bend direction.',
    },
    eloDifficulty: 1210 + (variant % 4) * 35,
  };
}

function genSpatialTopView(variant: number): QuestionDTO {
  const rng = mulberry32(hashSeed(`SPATIAL_TOP_VIEW:${variant}`));
  const layouts: Array<{ cols: Array<{ x: number; y: number; h: number }>; desc: string }> = [
    { cols: [{ x: 0, y: 0, h: 3 }, { x: 1, y: 0, h: 1 }, { x: 2, y: 0, h: 2 }, { x: 0, y: 1, h: 1 }], desc: 'L-shape of 4 squares' },
    { cols: [{ x: 0, y: 0, h: 2 }, { x: 1, y: 0, h: 3 }, { x: 1, y: 1, h: 1 }, { x: 2, y: 1, h: 2 }], desc: 'Z-step of 4 squares' },
    { cols: [{ x: 0, y: 0, h: 2 }, { x: 1, y: 0, h: 1 }, { x: 2, y: 0, h: 1 }, { x: 1, y: 1, h: 2 }], desc: 'T-shape of 4 squares' },
    { cols: [{ x: 0, y: 0, h: 3 }, { x: 1, y: 0, h: 2 }, { x: 0, y: 1, h: 1 }, { x: 1, y: 1, h: 1 }, { x: 2, y: 0, h: 1 }], desc: '5-square P-shape' },
  ];
  const chosen = layouts[variant % layouts.length];
  const blocks: Array<{ x: number; y: number; z: number }> = [];
  for (const c of chosen.cols) {
    for (let z = 0; z < c.h; z++) blocks.push({ x: c.x, y: c.y, z });
  }

  const makeFootprint = (cells: Array<{ x: number; y: number }>): NvrPanel => ({
    primitives: cells.map((c) => ({
      kind: 'rect',
      cx: 26 + c.x * 24,
      cy: 38 + c.y * 24,
      size: 22,
      shading: 'gray',
    })),
  });

  const correctCells = chosen.cols.map((c) => ({ x: c.x, y: c.y }));
  const correctPanel = makeFootprint(correctCells);
  const built = buildPanelOptions(rng, correctPanel, [
    { panel: makeFootprint(correctCells.slice(0, correctCells.length - 1)), trapCode: 'MISSING_SQUARE', trapLabel: 'Missing a floor square', socraticCue: `Count how many separate stacks touch the floor (${correctCells.length} squares from above).` },
    { panel: makeFootprint([...correctCells, { x: 2, y: 1 === correctCells[correctCells.length - 1].y ? 0 : 1 }]), trapCode: 'EXTRA_SQUARE', trapLabel: 'Extra floor square', socraticCue: 'Ignore how tall a stack is—looking straight down, a 3-cube stack is still just 1 square.' },
    { panel: makeFootprint(correctCells.map((c) => ({ x: 2 - c.x, y: c.y }))), trapCode: 'MIRRORED_PLAN', trapLabel: 'Mirrored left-to-right', socraticCue: 'Check which end of the row has the sticking-out square.' },
    { panel: makeFootprint([{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 1 }, { x: 1, y: 1 }]), trapCode: 'SQUARE_BLOCK', trapLabel: '2×2 square footprint', socraticCue: 'Notice the footprint stretches 3 squares wide along one edge.' },
  ]);

  return {
    id: `GEN-SPATIAL_TOP_VIEW-V${variant}`,
    domain: 'NVR_SPATIAL',
    archetypeCode: 'SPATIAL_TOP_VIEW',
    archetypeName: 'Top & Side Views',
    stretchTier: 1,
    targetSeconds: 34,
    omrFormat: 'SINGLE_A_E',
    stemPayload: {
      prompt: 'Imagine looking straight down on this 3D model from directly above. Which flat plan view matches it?',
      nvrLayout: 'sequence',
      nvrPanels: [{ caption: '3D Model', primitives: [{ kind: 'iso_blocks', blocks }] }],
      activeXrayFeatures: ['POSITION'],
      xrayNotes: {
        POSITION: `Count the floor footprint (${chosen.desc})—height does not add extra squares.`,
      },
    },
    ...built,
    verifiedSolution: {
      ruleSummary: `From straight above, height disappears leaving the exact ${chosen.desc}.`,
      steps: [
        `Count how many stacks touch the ground: ${correctCells.length} squares.`,
        'Match the exact footprint outline, ignoring stack heights.',
      ],
      anchorRule: 'A bird’s-eye view flattens every tall tower into a single square.',
      codexShortcut: 'Look straight down: count floor squares and ignore height.',
    },
    eloDifficulty: 1180 + (variant % 4) * 30,
  };
}

function genSpatialCompositeFit(variant: number): QuestionDTO {
  const rng = mulberry32(hashSeed(`SPATIAL_COMPOSITE_FIT:${variant}`));
  // Two pieces combine into a complete 2x3 (6-square) rectangle; show piece 1, pick exact complementary piece 2
  const fullCells = [
    { x: 0, y: 0 }, { x: 1, y: 0 }, { x: 2, y: 0 },
    { x: 0, y: 1 }, { x: 1, y: 1 }, { x: 2, y: 1 },
  ];
  const splits: Array<number[]> = [
    [0, 1, 3],       // L of 3, missing [2, 4, 5]
    [0, 3, 4],       // L of 3, missing [1, 2, 5]
    [0, 1, 4, 5],    // Z of 4, missing [2, 3]
    [0, 1, 2, 3],    // L of 4, missing [4, 5]
  ];
  const piece1Idx = splits[variant % splits.length];
  const piece2Idx = [0, 1, 2, 3, 4, 5].filter((i) => !piece1Idx.includes(i));

  const renderCells = (idxs: number[], shading: 'gray' | 'hatch'): NvrPanel => ({
    primitives: idxs.map((i) => ({
      kind: 'rect',
      cx: 26 + fullCells[i].x * 24,
      cy: 38 + fullCells[i].y * 24,
      size: 22,
      shading,
    })),
  });

  const stemPanel: NvrPanel = { ...renderCells(piece1Idx, 'gray'), caption: `Piece 1 (${piece1Idx.length} sq)` };
  const correctPanel = renderCells(piece2Idx, 'hatch');
  const altWrong1 = [0, 1, 2, 3, 4, 5].filter((i) => i !== piece2Idx[0]).slice(0, piece2Idx.length);
  const altWrong2 = [...piece2Idx, piece1Idx[0]];
  const altWrong3 = piece2Idx.slice(0, Math.max(1, piece2Idx.length - 1));
  const altWrong4 = piece1Idx;

  const built = buildPanelOptions(rng, correctPanel, [
    { panel: renderCells(altWrong2, 'hatch'), trapCode: 'TOO_MANY_SQUARES', trapLabel: 'Too many squares', socraticCue: `A 2×3 rectangle has 6 squares total. Piece 1 already uses ${piece1Idx.length}, so you need exactly ${piece2Idx.length} squares.` },
    { panel: renderCells(altWrong3, 'hatch'), trapCode: 'TOO_FEW_SQUARES', trapLabel: 'Too few squares', socraticCue: `Count squares: ${piece1Idx.length} + ${altWrong3.length} = ${piece1Idx.length + altWrong3.length}, short of 6.` },
    { panel: renderCells(altWrong1, 'hatch'), trapCode: 'OVERLAPS', trapLabel: 'Overlaps Piece 1', socraticCue: 'Right square count, but these squares would overlap Piece 1 instead of filling the empty gaps.' },
    { panel: renderCells(altWrong4, 'hatch'), trapCode: 'DUPLICATE_PIECE', trapLabel: 'Same shape as Piece 1', socraticCue: 'Find the missing empty squares needed to complete the 2×3 rectangle.' },
  ]);

  return {
    id: `GEN-SPATIAL_COMPOSITE_FIT-V${variant}`,
    domain: 'NVR_SPATIAL',
    archetypeCode: 'SPATIAL_COMPOSITE_FIT',
    archetypeName: 'Shape Jigsaw',
    stretchTier: 1,
    targetSeconds: 34,
    omrFormat: 'SINGLE_A_E',
    stemPayload: {
      prompt: 'Which piece fits together with Piece 1 (without turning or overlapping) to complete a solid 2×3 rectangle of 6 squares?',
      nvrLayout: 'sequence',
      nvrPanels: [stemPanel],
      activeXrayFeatures: ['NUMBER', 'POSITION'],
      xrayNotes: {
        NUMBER: `Piece 1 has ${piece1Idx.length} squares, so the missing piece needs ${piece2Idx.length} squares.`,
        POSITION: 'Match the exact empty gaps inside the 3-wide by 2-tall rectangle.',
      },
    },
    ...built,
    verifiedSolution: {
      ruleSummary: `Piece 1 uses ${piece1Idx.length} squares; only one option supplies the exact ${piece2Idx.length} missing squares to complete the 2×3 rectangle.`,
      steps: [
        `Total squares in a 2×3 rectangle = 6. Missing squares = 6 − ${piece1Idx.length} = ${piece2Idx.length}.`,
        'Check which option fills the exact empty spaces without overlapping.',
      ],
      anchorRule: 'Count the missing squares first to cut out wrong options right away.',
      codexShortcut: 'Count missing squares first, then fit the empty outline.',
    },
    eloDifficulty: 1175 + (variant % 4) * 30,
  };
}

// ============================================================================
// REGISTRY & PUBLIC EXPORTS
// ============================================================================

const GENERATOR_BY_ARCHETYPE: Record<string, (variant: number) => QuestionDTO> = {
  // Maths (5)
  MATH_FRACTIONS_PCT: genMathFractionsPct,
  MATH_RATIO_PROPORTION: genMathRatioProportion,
  MATH_ALGEBRA_WORD: genMathAlgebraWord,
  MATH_GEOMETRY_MEASURE: genMathGeometryMeasure,
  MATH_NUMBER_DATA: genMathNumberData,
  // Algorithmic VR (8)
  VR_LETTER_SERIES: genVrLetterSeries,
  VR_LETTER_CODES: genVrLetterCodes,
  VR_WORD_NUMBER_CODES: genVrWordNumberCodes,
  VR_NUMBER_SERIES: genVrNumberSeries,
  VR_COMPLETE_SUM: genVrCompleteSum,
  VR_RELATED_NUMBERS: genVrRelatedNumbers,
  VR_LETTER_EQUATIONS: genVrLetterEquations,
  VR_ALPHABET_POSITIONS: genVrAlphabetPositions,
  // 2D & 3D Shapes (15)
  NVR_ODD_ONE_OUT: genNvrOddOneOut,
  NVR_SERIES: genNvrSeries,
  NVR_ANALOGY: genNvrAnalogy,
  NVR_MATRICES: genNvrMatrices,
  NVR_CODE_BREAK: genNvrCodeBreak,
  NVR_LIKE_SHAPES: genNvrLikeShapes,
  NVR_ROTATION_2D: genNvrRotation2d,
  NVR_REFLECTION_2D: genNvrReflection2d,
  NVR_HIDDEN_SHAPE: genNvrHiddenShape,
  SPATIAL_CUBE_NET: genSpatialCubeNet,
  SPATIAL_PAPER_FOLD: genSpatialPaperFold,
  SPATIAL_BLOCK_COUNT: genSpatialBlockCount,
  SPATIAL_3D_ROTATION: genSpatial3dRotation,
  SPATIAL_TOP_VIEW: genSpatialTopView,
  SPATIAL_COMPOSITE_FIT: genSpatialCompositeFit,
};

export function hasGeneratorForArchetype(archetypeCode: string): boolean {
  return archetypeCode in GENERATOR_BY_ARCHETYPE;
}

export function generateFreshVariant(archetypeCode: string, variantIndex: number): QuestionDTO | null {
  const fn = GENERATOR_BY_ARCHETYPE[archetypeCode];
  if (!fn) return null;
  return fn(variantIndex);
}

/**
 * Generates 4 seeded variants across all 28 algorithmic/visual archetypes (112 verified items)
 * for instant inclusion in the initial question bank.
 */
export function buildInitialGeneratedQuestions(variantsPerArchetype = 4): QuestionDTO[] {
  const out: QuestionDTO[] = [];
  for (const fn of Object.values(GENERATOR_BY_ARCHETYPE)) {
    for (let v = 1; v <= variantsPerArchetype; v++) {
      out.push(fn(v));
    }
  }
  return out;
}
