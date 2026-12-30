import { ALL_48_SKILLS, type CodexNodeMeta } from './codexCatalog.ts';
import type { DomainCode, SkillMasteryDTO } from '../types/vanguard.ts';

export interface TutorLessonGuide {
  skillCode: string;
  whatItTests: string;
  steps: [string, string, string];
  commonTrap: string;
  examPaceTip: string;
}

/**
 * Warwickshire / West Midlands GL Assessment 11+ Tutor Guides
 * Tailored step-by-step teaching methods and GL trap warnings for all 48 skills.
 */
export const TUTOR_LESSON_GUIDES: Record<string, Omit<TutorLessonGuide, 'skillCode'>> = {
  // === 24 VERBAL REASONING SKILLS (Part of 50% Verbal Score) ===
  VR_HIDDEN_4LETTER: {
    whatItTests: 'Spotting a real 4-letter word hidden across the end of one word and the start of the next.',
    steps: [
      'Ignore the middle of long words—put your finger right on the gap between each pair of words.',
      'Test a 2+2 split first (last 2 letters + first 2 letters), then try 3+1 and 1+3.',
      'Say the 4-letter word aloud in your head to check it is a real, everyday English word.',
    ],
    commonTrap: 'Picking a word that sits inside ONE word only—GL hidden words must bridge TWO neighbouring words.',
    examPaceTip: 'Scan left-to-right across the sentence gaps in under 35 seconds.',
  },
  VR_LETTER_SERIES: {
    whatItTests: 'Finding the jumping rule in a sequence of letter pairs using the A–Z alphabet.',
    steps: [
      'Split the problem in half: only look at the FIRST letter of each pair first.',
      'Count forward or backward jumps on the A–Z strip (+2, +3, or alternating +2 / -1).',
      'Cross out wrong options immediately after finding letter 1, then check the SECOND letter.',
    ],
    commonTrap: 'Forgetting that the alphabet wraps around from Z back to A (and A back to Z).',
    examPaceTip: 'Finding the first letter alone usually eliminates 3 of the 5 choices in 15 seconds.',
  },
  VR_LETTER_CODES: {
    whatItTests: 'Cracking a secret letter-shift code and applying it forwards or backwards.',
    steps: [
      'Check the direction carefully: are you turning a WORD into a CODE, or decoding a CODE back into a WORD?',
      'Use the A–Z strip to write the jump under each letter (e.g., +2, -1, +2, -1).',
      'Apply the exact same jumps (or reverse them if decoding!) letter by letter.',
    ],
    commonTrap: 'Shifting in the wrong direction when the question asks you to DECODE back into the original word!',
    examPaceTip: 'Check just the first and last letters to eliminate options rapidly.',
  },
  VR_WORD_NUMBER_CODES: {
    whatItTests: 'Matching words to 4-digit codes by spotting shared letters in the same columns.',
    steps: [
      'Line up the given words and look for two words that share the SAME letter in the same column.',
      'Match that column pattern to the number codes that share the same digit in that column.',
      'Once you crack 3–4 letters, decode the target word—watch for repeated letters!',
    ],
    commonTrap: 'Assuming the codes are listed in the same order as the words—GL always shuffles them!',
    examPaceTip: 'Start with a word that has a DOUBLE letter (like TREE) if there is one—it stands out instantly.',
  },
  VR_COMPOUND_WORDS: {
    whatItTests: 'Joining one word from the left group and one from the right group to form one real word.',
    steps: [
      'Start with the first left-hand word (A) and try bolting it onto X, Y, and Z in turn.',
      'Check that BOTH halves keep their exact spelling—no extra letters added or dropped.',
      'Make sure the joined word is a real single compound word (like SUN + LIGHT = SUNLIGHT).',
    ],
    commonTrap: 'Choosing two words that sound nice together as a phrase (like BLUE + SKY) instead of one real compound word.',
    examPaceTip: 'Only 9 combinations exist (3 × 3)—test systematically A, then B, then C.',
  },
  VR_CLOSEST_MEANING: {
    whatItTests: 'Finding one word from Group 1 and one from Group 2 that mean almost the exact same thing.',
    steps: [
      'Check word types first: match a verb to a verb, an adjective to an adjective, or a noun to a noun.',
      'Put your chosen pair into the same simple sentence—both words must fit naturally.',
      'Double-check there isn’t a closer, more exact synonym hiding in the other pair.',
    ],
    commonTrap: 'Picking two words that belong to the same topic (like DOCTOR and HOSPITAL) instead of the same meaning.',
    examPaceTip: 'If you know 2 words don’t match anything, cross them out immediately to narrow the pair.',
  },
  VR_OPPOSITE_MEANING: {
    whatItTests: 'Finding two words—one from each group—with completely opposite meanings.',
    steps: [
      'Pick a clear word in Group 1 and think of its exact opposite BEFORE looking at Group 2.',
      'Check if that opposite (or a close synonym of it) sits in Group 2.',
      'Confirm both words are the same part of speech (e.g., both describing words or both doing words).',
    ],
    commonTrap: 'Accidentally picking a SYNONYM (closest meaning) because you read the instructions too fast!',
    examPaceTip: 'Underline the word OPPOSITE in the prompt before you start.',
  },
  VR_ODD_TWO_OUT: {
    whatItTests: 'Spotting the three words that belong to one clear group so the leftover two stand out.',
    steps: [
      'Don’t look for the odd ones first—hunt for THREE words that share one crisp rule.',
      'Test meaning groups (e.g., all types of weather, all synonyms for fast, all metals).',
      'Check the remaining two words have no sneaky link to the group of three.',
    ],
    commonTrap: 'Grouping by spelling or starting letter instead of meaning—GL odd-two-out is almost always about meaning.',
    examPaceTip: 'Cross out the 3 matching words on screen so the 2 odd words jump out cleanly.',
  },
  VR_ANALOGY_PAIRS: {
    whatItTests: 'Completing a word relationship where Pair 2 matches the exact logic of Pair 1.',
    steps: [
      'Turn Pair 1 into a tight bridge sentence (e.g., “A PUPPY grows into a DOG”).',
      'Keep the exact same order (left → right) and test your sentence on Pair 2.',
      'If two answers fit, make your bridge sentence even more specific.',
    ],
    commonTrap: 'Reversing the order of Pair 2 (matching child→adult with adult→child).',
    examPaceTip: 'Write a 4-word bridge phrase in your head and lock the direction.',
  },
  VR_HOMONYMS: {
    whatItTests: 'Finding one single word with TWO different meanings that fits both pairs of brackets.',
    steps: [
      'Think of words that mean BOTH things in Pair 1 (e.g., tree skin / dog noise → BARK).',
      'Test that exact spelling in Pair 2—remember one meaning might be a noun and the other a verb.',
      'Check every option A–E against BOTH brackets before marking.',
    ],
    commonTrap: 'Picking a word that fits Pair 1 brilliantly but only vaguely fits Pair 2.',
    examPaceTip: 'Start with the bracket pair that has the narrower, more unusual clue.',
  },
  VR_MOVE_ONE_LETTER: {
    whatItTests: 'Removing one letter from Word 1 and inserting it into Word 2 so both remain real words.',
    steps: [
      'Test removing each letter of Word 1 one by one—usually only 1 or 2 letters leave a real word behind!',
      'Take that spare letter and slide it into every gap (front, middle, end) of Word 2.',
      'Check both resulting words are real, correctly spelled English words.',
    ],
    commonTrap: 'Rearranging the remaining letters like an anagram—the other letters MUST stay in their original order!',
    examPaceTip: 'Write the 2 possible letters you can remove from Word 1 in the margin.',
  },
  VR_INSERT_A_LETTER: {
    whatItTests: 'Finding one single letter that ends the first word and starts the second word in BOTH pairs.',
    steps: [
      'Look at Pair 1: list the letters that can finish Word 1A and start Word 1B.',
      'Test those exact candidate letters in Pair 2 right away.',
      'Common GL bridge letters are S, T, E, R, N, D, and K—check those early.',
    ],
    commonTrap: 'Forgetting to test the letter in all FOUR words—it must make all four words real!',
    examPaceTip: 'Start with whichever word has the fewest possible endings (like ending in _K or _P).',
  },
  VR_MISSING_3LETTER: {
    whatItTests: 'Spotting a real 3-letter word missing from inside a capitalised word in a sentence.',
    steps: [
      'Read the whole sentence first to guess what word makes complete sense in that spot.',
      'Compare your guessed word to the capital letters given—check the leftover 3 letters form a real word.',
      'Double-check the spelling of both the full word and the 3-letter word inside it.',
    ],
    commonTrap: 'Inserting 3 letters that complete the big word nicely, even though those 3 letters aren’t a real standalone word.',
    examPaceTip: 'Context is king here—reading the sentence first solves 90% of these in 20 seconds.',
  },
  VR_NUMBER_SERIES: {
    whatItTests: 'Finding the next number in a sequence by uncovering the arithmetic rule.',
    steps: [
      'Write the difference (+ or −) between every neighbouring pair right in Rough Notes.',
      'If jumps change cleanly (+2, +4, +6) or double (×2), apply the next jump carefully.',
      'If numbers go up and down, check TWO interleaved sequences (1st, 3rd, 5th vs. 2nd, 4th, 6th).',
    ],
    commonTrap: 'Assuming a simple + rule when it is actually two alternating patterns hiding together.',
    examPaceTip: 'Always jot the jumps above the numbers—mental arithmetic slips cost easy marks.',
  },
  VR_COMPLETE_SUM: {
    whatItTests: 'Balancing both sides of an equals sign to find the missing number.',
    steps: [
      'Solve the COMPLETE side of the equals sign first (remember × and ÷ before + and −).',
      'Now treat that total as your target for the incomplete side.',
      'Work backwards from the target to find the missing number, then plug it back in to check.',
    ],
    commonTrap: 'Ignoring order of operations or accidentally adding instead of subtracting when working backwards.',
    examPaceTip: 'Always do a 3-second plug-in check before marking your answer.',
  },
  VR_RELATED_NUMBERS: {
    whatItTests: 'Discovering the hidden rule linking outer numbers to the middle number across two examples.',
    steps: [
      'Compare the outer numbers to the middle number in Trio 1: try +, −, ×, ÷, or doubling.',
      'IMMEDIATELY test your rule on Trio 2—it MUST work identically on BOTH examples!',
      'Apply that verified rule to Trio 3 to get the missing middle number.',
    ],
    commonTrap: 'Stopping after a rule works on Trio 1 without proving it also works on Trio 2.',
    examPaceTip: 'If the middle number is much bigger, think × or squaring; if smaller, think − or ÷.',
  },
  VR_LETTER_EQUATIONS: {
    whatItTests: 'Solving a maths sum where A–E stand for numbers, then converting the answer back to a letter.',
    steps: [
      'Swap every letter in the sum for its given number in Rough Notes.',
      'Calculate carefully using standard order of operations.',
      'Match your final number back to its letter—check twice you didn’t pick the wrong row!',
    ],
    commonTrap: 'Selecting the right number mentally, then accidentally marking the wrong letter code.',
    examPaceTip: 'Write the small number right above each letter so your eyes never lose track.',
  },
  VR_LOGIC_DEDUCTION: {
    whatItTests: 'Combining short clues (heights, ages, positions, days) to deduce one guaranteed truth.',
    steps: [
      'Draw a quick horizontal line or short table in Rough Notes (e.g., Tallest → Shortest).',
      'Place the clearest “anchor” clues first, then fit the relative clues around them.',
      'Test each statement A–E against your diagram—pick the one that MUST be true.',
    ],
    commonTrap: 'Picking a statement that COULD be true instead of the one that MUST be true.',
    examPaceTip: 'Never solve 4-person logic puzzles in your head—a 5-second margin sketch guarantees 100%.',
  },
  VR_WORD_CONNECTIONS: {
    whatItTests: 'Spotting the precise category or function linking two words and mirroring it.',
    steps: [
      'Ask: “How does Word 1 connect to Word 2?” (Tool→Job, Animal→Home, Part→Whole, Material→Object).',
      'Test every choice against that exact link, keeping the order identical.',
      'Cross out answers that are merely related by theme rather than the same relationship.',
    ],
    commonTrap: 'Falling for an associated word (like BREAD and BUTTER) when the pattern is Ingredient→Product.',
    examPaceTip: 'Name the link in 2–3 words before scanning options A–E.',
  },
  VR_ANAGRAM_CLUE: {
    whatItTests: 'Unscrambling a jumbled word that matches a clear definition clue.',
    steps: [
      'Read the clue first—guess 1 or 2 real words that fit the meaning.',
      'Count the total letters in your guess and cross off each letter from the jumbled letters one by one.',
      'Confirm zero letters are left over and zero extra letters were invented.',
    ],
    commonTrap: 'Guessing a word that fits the clue but has one mismatched letter (e.g., an extra E or missing R).',
    examPaceTip: 'Crossing off matching letters prevents 100% of near-miss mistakes.',
  },
  VR_WORD_MORPH: {
    whatItTests: 'Stepping from Start Word to End Word by changing exactly ONE letter at each step.',
    steps: [
      'Compare Start and End words to see which letter positions already match—protect those!',
      'Change one letter at a time so every middle word is a real English word.',
      'Align the vowel early—getting the middle vowel right opens the final step fast.',
    ],
    commonTrap: 'Changing two letters in a single step or inventing a nonsense middle word.',
    examPaceTip: 'Work one step forward from Start AND one step backwards from End—they meet in the middle!',
  },
  VR_ALPHABET_POSITIONS: {
    whatItTests: 'Using mirror pairs (A↔Z, B↔Y, C↔X) or exact numbered positions in the alphabet.',
    steps: [
      'Remember the mirror rule: opposite letters add up to 27 (A=1 + Z=26 = 27, B=2 + Y=25 = 27).',
      'Count steps in from A on the left, then count the exact same number of steps back from Z on the right.',
      'Double-check with the A–Z strip right above the question.',
    ],
    commonTrap: 'Being off by 1 letter because you counted the starting letter as “1” instead of “0”.',
    examPaceTip: 'Keep anchors in your head: M is 13, N is 14 (the exact middle mirror pair!).',
  },
  VR_SHUFFLED_SENTENCE: {
    whatItTests: 'Unscrambling a mixed-up sentence to spot the ONE extra word that does not belong.',
    steps: [
      'Spot the main verb (doing word) and subject (who/what is doing it) first.',
      'Build a sensible, complete sentence using every word except one.',
      'Check the leftover word truly cannot fit anywhere cleanly—that extra word is your answer!',
    ],
    commonTrap: 'Dropping a small word like “very” or “quickly” that actually fits, while leaving a broken sentence.',
    examPaceTip: 'Cross off each word as you place it into your sentence.',
  },
  VR_CONCEPT_ORDER: {
    whatItTests: 'Putting 5 things in logical order (size, time, speed, or rank) and finding the middle one.',
    steps: [
      'Spot the ranking rule (smallest→biggest, earliest→latest, slowest→fastest).',
      'Put the extreme ends (#1 and #5) down first, then slot #2, #3, and #4 in between.',
      'Check what the question asks for—middle (#3), second biggest, or smallest!',
    ],
    commonTrap: 'Ordering the items correctly, then picking the biggest instead of the MIDDLE one!',
    examPaceTip: 'Write quick 1–5 initials in Rough Notes so you never lose track of #3.',
  },

  // === 9 2D NON-VERBAL REASONING SKILLS (Part of 25% NVR & Spatial) ===
  NVR_ODD_ONE_OUT: {
    whatItTests: 'Finding the single diagram that breaks a rule shared by the other four.',
    steps: [
      'Run the quick 6-check scan: Shape, Count, Size, Shading, Position, and Turn/Flip.',
      'Test ONE feature at a time across all 5 boxes—look for a clean 4-vs-1 split.',
      'Verify the 4 matching boxes all obey your rule with zero exceptions.',
    ],
    commonTrap: 'Spotting a superficial difference (like rotation) when all 5 are rotated and the real rule is COUNT or SHADING.',
    examPaceTip: 'Count sides and small dots first—Count and Shading solve half of all GL NVR questions in 15 seconds!',
  },
  NVR_SERIES: {
    whatItTests: 'Tracking how shapes step forward from Box 1 → Box 2 → Box 3 → Box 4 to predict the next box.',
    steps: [
      'Pick JUST ONE element (e.g., the black dot) and track how it moves or rotates each step.',
      'Immediately cross out every option A–E that fails your first element.',
      'Track a SECOND element (e.g., shading or arrow turn) to pick the single winner.',
    ],
    commonTrap: 'Trying to track 3 moving pieces all at once in your head—always isolate ONE piece at a time!',
    examPaceTip: 'Elimination is your superpower here: 2 quick checks usually narrow 5 options down to 1.',
  },
  NVR_ANALOGY: {
    whatItTests: 'Finding what transforms Shape A into Shape B, then applying that exact change to Shape C.',
    steps: [
      'List every change from A → B (e.g., “outer shape shrinks inside, shading swaps black↔white”).',
      'Apply the biggest change to Shape C first and cross out wrong options right away.',
      'Apply the remaining smaller changes to confirm the exact match.',
    ],
    commonTrap: 'Missing a subtle second change—like a 90° turn or shading swap—that separates two similar options.',
    examPaceTip: 'Check shading swap and outer↔inner swap first; they are GL favourites.',
  },
  NVR_MATRICES: {
    whatItTests: 'Spotting visual rules running across rows AND down columns in a 2×2 or 3×3 grid.',
    steps: [
      'Read across the top row left → right: what changes in shape, count, or shading?',
      'Verify by reading DOWN the first column top → bottom: does a clear rule hold there too?',
      'Combine both checks on the missing bottom-right square and eliminate wrong options.',
    ],
    commonTrap: 'Only checking the row rule and missing a column rule that distinguishes two close options.',
    examPaceTip: 'In 3×3 grids, check if every row contains one of each shape and one of each shading!',
  },
  NVR_CODE_BREAK: {
    whatItTests: 'Decoding two-letter shape codes by comparing which letters match across example diagrams.',
    steps: [
      'Look at the FIRST letter of each code: find two shapes that share the same first letter—what visual feature do they share?',
      'Now look at the SECOND letter: compare two shapes with the same second letter (often shading, count, or rotation).',
      'Build the 2-letter code for the target shape one letter at a time.',
    ],
    commonTrap: 'Mixing up which feature belongs to Letter 1 vs. Letter 2.',
    examPaceTip: 'Crack Letter 1 first—it usually eliminates 3 options instantly!',
  },
  NVR_LIKE_SHAPES: {
    whatItTests: 'Spotting the shared rule linking two example shapes and picking the one option that obeys it.',
    steps: [
      'Compare the two example shapes side by side: ask “What is TRUE about BOTH of these?”',
      'Check Shape family, Count of sides/dots, Shading, Symmetry, or Parallel lines.',
      'Test your rule on options A–E—only ONE option should match cleanly.',
    ],
    commonTrap: 'Picking an option that looks similar to just ONE of the two examples instead of matching BOTH.',
    examPaceTip: 'If two options fit your rule, look deeper—there is a sharper shared rule (like equal side counts).',
  },
  NVR_ROTATION_2D: {
    whatItTests: 'Recognising the exact same 2D shape after turning it clockwise or anticlockwise—without flipping it.',
    steps: [
      'Pick one distinctive pointer (an arrow tip, black corner, or flag) and trace its clockwise turn.',
      'Check what sits to the RIGHT of that pointer on the original—it MUST stay on the right after turning!',
      'Cross out any mirror-flipped impostors right away.',
    ],
    commonTrap: 'Falling for a MIRROR REFLECTION—turning a shape on paper NEVER turns a left-handed shape into a right-handed one!',
    examPaceTip: 'Use the “clockwise walk around the edge” trick to catch reflections in 5 seconds.',
  },
  NVR_REFLECTION_2D: {
    whatItTests: 'Visualising the exact mirror image of a shape across a vertical or horizontal mirror line.',
    steps: [
      'Rule 1: Parts CLOSE to the mirror line stay CLOSE to the mirror line on the other side.',
      'Rule 2: Arrows pointing TOWARDS the mirror reflect back pointing TOWARDS the mirror.',
      'Check top-to-bottom stays unchanged on a vertical mirror (only left↔right swaps!).',
    ],
    commonTrap: 'Picking a 180° rotation instead of a true mirror flip.',
    examPaceTip: 'Check the single detail closest to the mirror line first to eliminate 2–3 choices immediately.',
  },
  NVR_HIDDEN_SHAPE: {
    whatItTests: 'Finding an exact target outline hidden inside a busier geometric web—same size, same angle.',
    steps: [
      'Notice the target shape’s sharpest corner or longest straight edge—and its exact angle!',
      'Remember GL hidden shapes are NEVER rotated or resized unless the prompt explicitly says so.',
      'Trace the full closed outline inside each option to make sure no segment is missing.',
    ],
    commonTrap: 'Picking a shape that is slightly stretched, shrunk, or tilted differently from the target.',
    examPaceTip: 'Check the angle of one diagonal line first—if it isn’t there, skip that option fast.',
  },

  // === 6 3D SPATIAL REASONING SKILLS (Part of 25% NVR & Spatial) ===
  SPATIAL_CUBE_NET: {
    whatItTests: 'Visualising which 3D cube can be folded from a flat 2D net without tearing.',
    steps: [
      'Find OPPOSITE faces first: every alternate square in a straight line (1st & 3rd) ends up on opposite sides of the cube—they can NEVER touch!',
      'Cross out any cube option showing two opposite faces at the same time.',
      'Check the direction arrows or corners point where two neighbouring faces meet.',
    ],
    commonTrap: 'Forgetting opposite faces—ruling out impossible opposite pairs solves most cube net questions in 15 seconds!',
    examPaceTip: 'Mark opposite pairs as (1,1), (2,2), (3,3) using Rough Notes right on the net!',
  },
  SPATIAL_PAPER_FOLD: {
    whatItTests: 'Predicting the final pattern of holes after folding a square sheet and punching through it.',
    steps: [
      'Count the total layers folded—if folded twice (quarters), 1 punch creates 4 symmetric holes!',
      'Unfold ONE crease at a time backwards, mirroring each hole straight across that crease line.',
      'Check edge/corner punches carefully—a hole on a folded edge opens into a double-wide shape.',
    ],
    commonTrap: 'Miscounting the total holes—always count holes on the options first to knock out wrong counts fast.',
    examPaceTip: 'Keep your eye on the LAST fold first and unfold in exact reverse order.',
  },
  SPATIAL_BLOCK_COUNT: {
    whatItTests: 'Counting every unit cube in a 3D stack—including hidden cubes supporting higher layers.',
    steps: [
      'Count column by column (or layer by layer from bottom to top) rather than guessing.',
      'Remember gravity: if a block sits on Layer 3, there MUST be 2 hidden blocks directly underneath it!',
      'Write each column’s height in Rough Notes and add them cleanly.',
    ],
    commonTrap: 'Counting only the visible faces and forgetting the hidden supporting blocks at the back.',
    examPaceTip: 'Label each stack height (3, 2, 2, 1, 1) with the pencil tool—zero recounting needed.',
  },
  SPATIAL_3D_ROTATION: {
    whatItTests: 'Matching a 3D block sculpture after rotating it in space (without mirroring it).',
    steps: [
      'Find the longest arm or base bar of the 3D sculpture and track where it rotates.',
      'Check which direction the elbow bends from that arm (like checking left hand vs. right hand).',
      'Cross out any option with a different total block count or a mirror-image bend.',
    ],
    commonTrap: 'Choosing the sneaky mirror reflection of the 3D shape—count cubes AND check the bend direction!',
    examPaceTip: 'Count total cubes first; one or two options often have the wrong cube count.',
  },
  SPATIAL_TOP_VIEW: {
    whatItTests: 'Working out the flat 2D footprint seen when looking straight down from above a 3D stack.',
    steps: [
      'Imagine hovering like a bird straight above the sculpture—height disappears!',
      'Count how many squares wide (left–right) and deep (front–back) the footprint stretches.',
      'Match any protruding sticky-out blocks on the exact correct side.',
    ],
    commonTrap: 'Adding extra squares for taller columns—a tower of 3 stacked blocks still looks like 1 square from above!',
    examPaceTip: 'Trace the outer L-shape or T-shape silhouette on the ground floor.',
  },
  SPATIAL_COMPOSITE_FIT: {
    whatItTests: 'Combining two or more 2D puzzle pieces cleanly to form a target shape without overlap.',
    steps: [
      'Count total small unit squares in the pieces—the target shape must have the exact same area.',
      'Match the longest straight edge or the sharpest notch first.',
      'Check whether pieces fit together without flipping or leaving an awkward gap.',
    ],
    commonTrap: 'Matching the outer shape roughly while missing an extra or missing unit square.',
    examPaceTip: 'Area count + longest flat edge solves almost every jigsaw question cleanly.',
  },

  // === 4 ENGLISH COMPREHENSION & SPAG SKILLS (Part of 50% Verbal Score) ===
  ENG_COMPREHENSION_INFERENCE: {
    whatItTests: 'Retrieving exact facts and reading between the lines (inference) from a GL reading passage.',
    steps: [
      'Read the question carefully and spot the key word (a character name, place, or feeling).',
      'Go back to the passage and put your finger right on the exact sentence that proves the answer.',
      'Cross out choices that sound plausible in real life but are NOT supported by the passage.',
    ],
    commonTrap: 'Using outside knowledge or guessing from memory instead of checking the exact wording in the text.',
    examPaceTip: 'In GL comprehension, questions usually follow the order of the paragraphs from top to bottom!',
  },
  ENG_CLOZE_CONTEXT: {
    whatItTests: 'Choosing the most precise vocabulary word to fit a gap in a sentence or short passage.',
    steps: [
      'Read the full sentence before AND after the gap—cover the choices and guess your own word first.',
      'Check grammar fit: does the gap need a noun, verb, adjective, or adverb? Past or present tense?',
      'Read the finished sentence quietly in your head to verify the tone and meaning match.',
    ],
    commonTrap: 'Picking a fancy word whose meaning almost works but clashes with the sentence’s tone or grammar.',
    examPaceTip: 'Look for contrast clues like “although”, “however”, or “despite”—they flip the meaning!',
  },
  ENG_SPAG_PRECISION: {
    whatItTests: 'Spotting accurate UK English spelling, punctuation (apostrophes, speech marks, semicolons), and grammar.',
    steps: [
      'Check apostrophes by expanding contractions (it’s = it is; their = belongs to them).',
      'Check punctuation rules: a semicolon joins two full sentences; speech punctuation stays INSIDE the speech marks.',
      'Check subject–verb agreement (e.g., “The box of apples WAS heavy”, not “were”).',
    ],
    commonTrap: 'Confusing possessive “its” (no apostrophe) with “it’s” (it is), or using a comma splice between two full sentences.',
    examPaceTip: 'Scan each option for one concrete grammar error rather than relying on “what looks okay”.',
  },
  ENG_CLASSIC_LIT: {
    whatItTests: 'Understanding rich vocabulary, mood, and figurative language (similes, metaphors, personification) in classic stories.',
    steps: [
      'Don’t panic at an old-fashioned word—read the sentence before and after it to decode its mood (positive or negative).',
      'Spot figurative clues: ask “What picture is the writer painting here?”',
      'Eliminate literal traps when the author is clearly using a metaphor or exaggeration.',
    ],
    commonTrap: 'Taking a metaphor literally (e.g., thinking “a sea of faces” means they are actually at the beach).',
    examPaceTip: 'Tone words (gloomily, briskly, fiercely) are huge clues to how a character feels.',
  },

  // === 5 KEY STAGE 2 / 11+ MATHS SKILLS (25% Maths Score) ===
  MATH_FRACTIONS_PCT: {
    whatItTests: 'Converting smoothly between fractions, decimals, and percentages and finding parts of amounts.',
    steps: [
      'To find any percentage fast, find 10% (divide by 10) and 5% (half of 10%), then build up.',
      'To find a fraction of an amount: DIVIDE by the bottom (denominator), then MULTIPLY by the top (numerator).',
      'Know the rapid equivalents cold: 1/4 = 25%, 1/5 = 20%, 1/8 = 12.5%, 3/4 = 75%.',
    ],
    commonTrap: 'Forgetting to subtract a discount from the original price when a question asks for the SALE PRICE!',
    examPaceTip: 'Underline the final question words (“left over”, “new price”, “difference”) before calculating.',
  },
  MATH_RATIO_PROPORTION: {
    whatItTests: 'Sharing totals in a ratio and scaling recipes or maps accurately using unitary method.',
    steps: [
      'Add the ratio parts together (e.g., 2 : 3 → 5 total parts).',
      'Divide the total amount by total parts to find the value of ONE part.',
      'Multiply 1 part by whichever share the question asks for—check both shares add back to the total!',
    ],
    commonTrap: 'Dividing by one side of the ratio instead of the TOTAL number of parts—or giving the wrong person’s share!',
    examPaceTip: 'Draw quick bar boxes in Rough Notes—the “1-part value” jumps straight off the page.',
  },
  MATH_ALGEBRA_WORD: {
    whatItTests: 'Solving multi-step 11+ word problems and “I think of a number” inverse equations.',
    steps: [
      'Turn the story into a short step-by-step equation or function machine in Rough Notes.',
      'Undo each operation in exact REVERSE order (+ becomes −, × becomes ÷).',
      'Plug your final answer back into the story from start to finish to prove it works!',
    ],
    commonTrap: 'Undoing the steps in the wrong order, or stopping after Step 1 of a 2-step word problem.',
    examPaceTip: 'If stuck, remember it’s multiple-choice—plugging in the middle option (C) often reveals the answer fast!',
  },
  MATH_GEOMETRY_MEASURE: {
    whatItTests: 'Angles, perimeter, area, coordinates, metric unit conversions, and 24-hour time jumps.',
    steps: [
      'Lock the key angle facts: straight line = 180°, triangle = 180°, full turn / quadrilateral = 360°.',
      'Convert all lengths to the SAME unit (e.g., metres → centimetres) BEFORE adding or multiplying.',
      'For time problems, hop cleanly to the next whole hour first, then add the leftover minutes.',
    ],
    commonTrap: 'Mixing up PERIMETER (walk around the outside) with AREA (squares inside), or forgetting to divide by 2 for a triangle’s area!',
    examPaceTip: 'Always sketch a tiny labelled rectangle or number-line time hop in Rough Notes.',
  },
  MATH_NUMBER_DATA: {
    whatItTests: 'Primes, factors, multiples, squares/cubes, averages (mean, median, range), and reading charts.',
    steps: [
      'For MEAN problems: remember Total = Mean × How Many Numbers! Find the total first.',
      'Check prime numbers carefully: 2 is the only even prime, and 1 is NOT prime!',
      'On bar charts and tables, read the scale markings on the axis before reading any bar height.',
    ],
    commonTrap: 'Thinking 1 or 9 or 51 (3×17) is prime, or forgetting to sort numbers before finding the MEDIAN.',
    examPaceTip: 'Circle the scale step on every chart (e.g., “each tiny tick = 2”) before answering.',
  },
};

export function getTutorLessonGuide(skillCode: string): TutorLessonGuide {
  const exact = TUTOR_LESSON_GUIDES[skillCode];
  if (exact) return { skillCode, ...exact };
  const meta = ALL_48_SKILLS.find((s) => s.code === skillCode);
  return {
    skillCode,
    whatItTests: meta
      ? `Practising ${meta.name} for the Warwickshire GL 11+ exam.`
      : 'Building core Warwickshire GL 11+ exam skills.',
    steps: [
      'Read the prompt and instructions calmly before looking at the answer choices.',
      meta?.shortcut ?? 'Spot the core rule step by step in Rough Notes.',
      'Cross out clearly wrong options first, then double-check your chosen answer.',
    ],
    commonTrap: 'Rushing past a key word like NOT, OPPOSITE, or LEFT OVER in the question.',
    examPaceTip: `Aim to complete this style cleanly in around ${meta?.targetSeconds ?? 40} seconds.`,
  };
}

/**
 * Picks the highest-priority Warwickshire GL skill for Today's Tutor Lesson,
 * respecting the official 50% Verbal (English 28% + VR 22%) / 25% Maths / 25% NVR-Spatial weighting
 * and prioritising skills with lowest mastery or zero unlocked practice yet.
 */
export function recommendNextTutorSkill(
  skillMastery: SkillMasteryDTO[],
): { skill: CodexNodeMeta; reason: string; masteryPct: number } {
  const masteryByCode = new Map(skillMastery.map((m) => [m.skillCode, m]));

  // Official Warwickshire GL pillar priorities
  const domainWeight: Record<DomainCode, number> = {
    ENGLISH: 1.25, // Part of 50% Verbal
    VR: 1.15,      // Part of 50% Verbal
    MATHS: 1.05,   // 25% Maths
    NVR_SPATIAL: 1.05, // 25% NVR & Spatial
  };

  // Starter-friendly high-yield order when all skills are at Day-1 baseline (0 attempts)
  const starterPriorityOrder = [
    'ENG_COMPREHENSION_INFERENCE',
    'VR_LETTER_CODES',
    'MATH_FRACTIONS_PCT',
    'SPATIAL_CUBE_NET',
    'VR_HIDDEN_4LETTER',
    'NVR_SERIES',
    'MATH_RATIO_PROPORTION',
    'ENG_CLOZE_CONTEXT',
  ];

  let bestSkill: CodexNodeMeta = ALL_48_SKILLS[0];
  let bestScore = -Infinity;
  let bestMasteryPct = 35;
  let bestReason = 'High-value Warwickshire GL skill to master next.';

  for (const skill of ALL_48_SKILLS) {
    const m = masteryByCode.get(skill.code);
    const pLearned = m?.pLearned ?? 0.35;
    const attempts = m?.attemptsCount ?? 0;
    const unlocked = Boolean(m?.codexUnlocked);

    // Priority formula: lower mastery + unlearned + Warwickshire domain weight
    let score = (1 - pLearned) * 100 * domainWeight[skill.domain];
    if (!unlocked) score += 12;
    if (attempts > 0 && pLearned < 0.65) {
      // Struggled skills get top tutor attention!
      score += 26;
    }
    const starterIdx = starterPriorityOrder.indexOf(skill.code);
    if (attempts === 0 && starterIdx >= 0) {
      score += (starterPriorityOrder.length - starterIdx) * 3;
    }

    if (score > bestScore) {
      bestScore = score;
      bestSkill = skill;
      bestMasteryPct = Math.round(pLearned * 100);
      if (attempts > 0 && pLearned < 0.65) {
        bestReason = `Boost this tricky topic (${bestMasteryPct}% mastery so far) before it shows up in timed sets.`;
      } else if (attempts === 0) {
        bestReason = 'Core Warwickshire GL topic not yet unlocked — learn the method first!';
      } else {
        bestReason = `Sharpen your speed & accuracy (${bestMasteryPct}% mastery) for the 2027 sitting.`;
      }
    }
  }

  return {
    skill: bestSkill,
    reason: bestReason,
    masteryPct: bestMasteryPct,
  };
}

/**
 * Computes official Warwickshire / West Midlands GL 50/25/25 weighted readiness across all 48 skills.
 */
export function computeWarwickshirePillarProgress(skillMastery: SkillMasteryDTO[]) {
  const avgDomain = (domain: DomainCode) => {
    const list = skillMastery.filter((m) => m.domain === domain);
    if (list.length === 0) return { avg: 0.35, unlockedCount: 0, totalCount: 0, attempts: 0 };
    const avg = list.reduce((acc, m) => acc + m.pLearned, 0) / list.length;
    const unlockedCount = list.filter((m) => m.codexUnlocked).length;
    const attempts = list.reduce((acc, m) => acc + m.attemptsCount, 0);
    return { avg, unlockedCount, totalCount: list.length, attempts };
  };

  const eng = avgDomain('ENGLISH');
  const vr = avgDomain('VR');
  const mathsRaw = avgDomain('MATHS');
  const nvrRaw = avgDomain('NVR_SPATIAL');

  // Official Warwickshire weighting: English (28%) + VR (22%) = 50% Verbal (56/44 split within Verbal)
  const verbalAvg = eng.avg * 0.56 + vr.avg * 0.44;
  const verbal = {
    masteryPct: Math.round(verbalAvg * 100),
    unlockedCount: eng.unlockedCount + vr.unlockedCount,
    totalCount: eng.totalCount + vr.totalCount,
    attempts: eng.attempts + vr.attempts,
  };
  const maths = {
    masteryPct: Math.round(mathsRaw.avg * 100),
    unlockedCount: mathsRaw.unlockedCount,
    totalCount: mathsRaw.totalCount,
    attempts: mathsRaw.attempts,
  };
  const nvrSpatial = {
    masteryPct: Math.round(nvrRaw.avg * 100),
    unlockedCount: nvrRaw.unlockedCount,
    totalCount: nvrRaw.totalCount,
    attempts: nvrRaw.attempts,
  };

  const weightedPct = Math.round(
    (verbalAvg * 0.5 + mathsRaw.avg * 0.25 + nvrRaw.avg * 0.25) * 100,
  );

  return {
    verbal,
    maths,
    nvrSpatial,
    weightedPct,
  };
}
