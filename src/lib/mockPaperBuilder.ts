import type { DomainCode, QuestionDTO } from '../types/vanguard.ts';

export type PrintPackType =
  | 'STANDARD_24'
  | 'FULL_40'
  | 'WEAK_SPOT_16'
  | 'TACTILE_3D_NETS';

export interface MasteryNodeBrief {
  skillCode: string;
  domain: DomainCode;
  studentElo: number;
  pLearned: number;
}

export interface PrintableMockQuestion {
  qNum: number;
  question: QuestionDTO;
  usesSharedPassage: boolean;
  isFixItSource?: boolean;
}

export interface PrintableSharedPassage {
  groupId: string;
  title: string;
  author?: string;
  paragraphs: string[];
  questionRangeLabel: string;
}

export interface PrintableMockSection {
  sectionNumber: number;
  domain: DomainCode;
  title: string;
  subtitle: string;
  durationMinutes: number;
  startQuestionNumber: number;
  endQuestionNumber: number;
  instructions: string;
  sharedPassage?: PrintableSharedPassage;
  questions: PrintableMockQuestion[];
}

export interface PrintableMockPaper {
  packType: Exclude<PrintPackType, 'TACTILE_3D_NETS'>;
  mockCode: string;
  title: string;
  subtitle: string;
  setLabel: string;
  totalMinutes: number;
  totalQuestions: number;
  sections: PrintableMockSection[];
  orderedQuestions: QuestionDTO[];
  weakSpotSummary?: {
    fixItCount: number;
    weakSkillCount: number;
    targetedSkillNames: string[];
  };
}

const DOMAIN_SECTION_META: Record<
  DomainCode,
  { title: string; subtitle: string; instructions: string }
> = {
  ENGLISH: {
    title: 'English Comprehension & Grammar',
    subtitle: 'Reading comprehension, vocabulary in context, and spelling/punctuation',
    instructions:
      'Read the passage carefully before answering. For each question, draw one clear flat pencil line inside the matching box on your Answer Sheet.',
  },
  VR: {
    title: 'Verbal Reasoning',
    subtitle: 'Word codes, synonyms, hidden words, and logical deduction',
    instructions:
      'Read the instructions for each question carefully. Some questions ask you to mark two boxes (one in A–C and one in X–Z).',
  },
  MATHS: {
    title: 'Mathematics',
    subtitle: 'Number fluency, fractions, ratio, geometry, and worded problems',
    instructions:
      'Do all rough working in the margins of this booklet. Keep your separate Answer Sheet clean and mark only one box per question.',
  },
  NVR_SPATIAL: {
    title: 'Non-Verbal & Spatial Reasoning',
    subtitle: 'Pattern sequences, matrices, analogies, nets, and folded shapes',
    instructions:
      'Look closely at shape, number, size, shading, position, and rotation. Mark the single letter matching your chosen figure on the Answer Sheet.',
  },
};

function pickDistinctArchetypes(
  pool: QuestionDTO[],
  count: number,
  setIndex: number,
  excludeIds: Set<string>,
): QuestionDTO[] {
  const available = pool.filter((q) => !excludeIds.has(q.id));
  if (available.length === 0 || count <= 0) return [];

  // Group by archetype so each printed section covers diverse Warwickshire skills
  const byArchetype = new Map<string, QuestionDTO[]>();
  for (const q of available) {
    const list = byArchetype.get(q.archetypeCode) ?? [];
    list.push(q);
    byArchetype.set(q.archetypeCode, list);
  }

  const archetypeKeys = Array.from(byArchetype.keys()).sort();
  const picked: QuestionDTO[] = [];
  const usedIds = new Set<string>();

  // Pass 1: rotate starting archetype by setIndex and pick 1 per archetype
  const keyOffset = (setIndex * Math.max(2, Math.floor(count / 2))) % archetypeKeys.length;
  for (let i = 0; i < archetypeKeys.length && picked.length < count; i++) {
    const key = archetypeKeys[(keyOffset + i) % archetypeKeys.length];
    const items = byArchetype.get(key) ?? [];
    if (items.length === 0) continue;
    const item = items[setIndex % items.length];
    if (!usedIds.has(item.id)) {
      usedIds.add(item.id);
      picked.push(item);
    }
  }

  // Pass 2: if more items needed, cycle through remaining unseen items
  if (picked.length < count) {
    const remaining = available.filter((q) => !usedIds.has(q.id));
    const start = remaining.length > 0 ? (setIndex * count) % remaining.length : 0;
    for (let i = 0; i < remaining.length && picked.length < count; i++) {
      const item = remaining[(start + i) % remaining.length];
      if (!usedIds.has(item.id)) {
        usedIds.add(item.id);
        picked.push(item);
      }
    }
  }

  for (const q of picked) excludeIds.add(q.id);
  return picked;
}

function getLinkedPassageGroups(englishQuestions: QuestionDTO[]): Array<{
  groupId: string;
  questions: QuestionDTO[];
}> {
  const groups = new Map<string, QuestionDTO[]>();
  for (const q of englishQuestions) {
    const gid = q.stemPayload.passageGroupId;
    if (!gid) continue;
    const list = groups.get(gid) ?? [];
    list.push(q);
    groups.set(gid, list);
  }

  return Array.from(groups.entries())
    .map(([groupId, qs]) => ({
      groupId,
      questions: [...qs].sort((a, b) => a.id.localeCompare(b.id)),
    }))
    .filter((g) => g.questions.length >= 4)
    .sort((a, b) => a.groupId.localeCompare(b.groupId));
}

function buildSectionFromQuestions(params: {
  sectionNumber: number;
  domain: DomainCode;
  durationMinutes: number;
  startQNum: number;
  items: Array<{ question: QuestionDTO; isFixItSource?: boolean }>;
  customSubtitle?: string;
}): PrintableMockSection {
  const meta = DOMAIN_SECTION_META[params.domain];
  const count = params.items.length;

  // Detect whether a shared reading passage anchors the start of this section
  let sharedPassage: PrintableSharedPassage | undefined;
  const firstWithGroup = params.items.find(
    (it) =>
      it.question.stemPayload.passageGroupId &&
      it.question.stemPayload.passageParagraphs &&
      it.question.stemPayload.passageParagraphs.length > 0,
  );

  if (firstWithGroup?.question.stemPayload.passageGroupId) {
    const groupId = firstWithGroup.question.stemPayload.passageGroupId;
    const matchingIndices: number[] = [];
    params.items.forEach((it, idx) => {
      if (it.question.stemPayload.passageGroupId === groupId) {
        matchingIndices.push(params.startQNum + idx);
      }
    });

    if (matchingIndices.length >= 2) {
      const firstNum = matchingIndices[0];
      const lastNum = matchingIndices[matchingIndices.length - 1];
      sharedPassage = {
        groupId,
        title: firstWithGroup.question.stemPayload.passageTitle ?? 'Reading Passage',
        author: firstWithGroup.question.stemPayload.passageAuthor,
        paragraphs: firstWithGroup.question.stemPayload.passageParagraphs ?? [],
        questionRangeLabel:
          firstNum === lastNum
            ? `Question ${firstNum}`
            : `Questions ${firstNum}–${lastNum}`,
      };
    }
  }

  const questions: PrintableMockQuestion[] = params.items.map((it, idx) => ({
    qNum: params.startQNum + idx,
    question: it.question,
    usesSharedPassage: Boolean(
      sharedPassage && it.question.stemPayload.passageGroupId === sharedPassage.groupId,
    ),
    isFixItSource: it.isFixItSource,
  }));

  return {
    sectionNumber: params.sectionNumber,
    domain: params.domain,
    title: meta.title,
    subtitle: params.customSubtitle ?? meta.subtitle,
    durationMinutes: params.durationMinutes,
    startQuestionNumber: params.startQNum,
    endQuestionNumber: params.startQNum + Math.max(0, count - 1),
    instructions: meta.instructions,
    sharedPassage,
    questions,
  };
}

export function buildPrintableMockPaper(params: {
  packType: Exclude<PrintPackType, 'TACTILE_3D_NETS'>;
  allQuestions: QuestionDTO[];
  setIndex: number;
  masteryNodes?: MasteryNodeBrief[];
  activeForgeQuestionIds?: string[];
}): PrintableMockPaper {
  const { packType, allQuestions, setIndex, masteryNodes = [], activeForgeQuestionIds = [] } = params;
  const setNumber = setIndex + 1;
  const setLabel = `Set ${setNumber}`;

  const englishPool = allQuestions.filter((q) => q.domain === 'ENGLISH');
  const vrPool = allQuestions.filter((q) => q.domain === 'VR');
  const mathsPool = allQuestions.filter((q) => q.domain === 'MATHS');
  const nvrPool = allQuestions.filter((q) => q.domain === 'NVR_SPATIAL');

  const usedIds = new Set<string>();

  if (packType === 'WEAK_SPOT_16') {
    const qById = new Map(allQuestions.map((q) => [q.id, q]));
    const selectedEntries: Array<{ question: QuestionDTO; isFixItSource: boolean }> = [];
    let fixItCount = 0;
    let weakSkillCount = 0;

    // 1) Pull from active Fix-It cards first — preferring fresh unseen sibling variants of the same skill
    const activeFixItQuestions = activeForgeQuestionIds
      .map((id) => qById.get(id))
      .filter((q): q is QuestionDTO => Boolean(q));

    for (const missed of activeFixItQuestions) {
      if (selectedEntries.length >= 10) break; // keep room for broader weak skills if many Fix-Its exist
      const siblings = allQuestions.filter(
        (cand) =>
          cand.archetypeCode === missed.archetypeCode &&
          cand.id !== missed.id &&
          !usedIds.has(cand.id),
      );
      const chosen =
        siblings.length > 0
          ? siblings[setIndex % siblings.length]
          : !usedIds.has(missed.id)
            ? missed
            : null;
      if (chosen) {
        usedIds.add(chosen.id);
        selectedEntries.push({ question: chosen, isFixItSource: true });
        fixItCount++;
      }
    }

    // 2) Fill remaining slots up to 16 from lowest-mastery skills across all 4 subjects.
    // Rotate within equal-mastery bands by setIndex so "New Question Set" always stays fresh!
    const sortedWeakNodes = [...masteryNodes].sort((a, b) => {
      if (Math.abs(a.pLearned - b.pLearned) > 0.03) return a.pLearned - b.pLearned;
      if (Math.abs(a.studentElo - b.studentElo) > 15) return a.studentElo - b.studentElo;
      return a.skillCode.localeCompare(b.skillCode);
    });

    const lowestBandCutoff = sortedWeakNodes[0] ? sortedWeakNodes[0].pLearned + 0.05 : 1;
    const lowestBand = sortedWeakNodes.filter((n) => n.pLearned <= lowestBandCutoff);
    const higherBand = sortedWeakNodes.filter((n) => n.pLearned > lowestBandCutoff);
    const rotatedLowest =
      lowestBand.length > 0
        ? [
            ...lowestBand.slice((setIndex * 5) % lowestBand.length),
            ...lowestBand.slice(0, (setIndex * 5) % lowestBand.length),
          ]
        : [];
    const orderedWeakNodes = [...rotatedLowest, ...higherBand];

    for (const node of orderedWeakNodes) {
      if (selectedEntries.length >= 16) break;
      const candidates = allQuestions.filter(
        (q) => q.archetypeCode === node.skillCode && !usedIds.has(q.id),
      );
      if (candidates.length === 0) continue;
      const chosen = candidates[setIndex % candidates.length];
      usedIds.add(chosen.id);
      selectedEntries.push({ question: chosen, isFixItSource: false });
      weakSkillCount++;
    }

    // 3) Safety fallback if brand-new account has fewer mastery nodes populated
    if (selectedEntries.length < 16) {
      const domainPools = [englishPool, vrPool, mathsPool, nvrPool];
      let cursor = 0;
      while (selectedEntries.length < 16 && cursor < 80) {
        const pool = domainPools[cursor % domainPools.length];
        const pick = pickDistinctArchetypes(pool, 1, setIndex + cursor, usedIds);
        if (pick.length > 0) {
          selectedEntries.push({ question: pick[0], isFixItSource: false });
          weakSkillCount++;
        }
        cursor++;
      }
    }

    // Group cleanly into Warwickshire section order (English -> VR -> Maths -> NVR)
    const domainOrder: DomainCode[] = ['ENGLISH', 'VR', 'MATHS', 'NVR_SPATIAL'];
    const sections: PrintableMockSection[] = [];
    let qCursor = 1;
    let secNum = 1;

    for (const domain of domainOrder) {
      const domainItems = selectedEntries.filter((e) => e.question.domain === domain);
      if (domainItems.length === 0) continue;
      // Sort linked-passage questions together inside English
      if (domain === 'ENGLISH') {
        domainItems.sort((a, b) =>
          (a.question.stemPayload.passageGroupId ?? 'zzz').localeCompare(
            b.question.stemPayload.passageGroupId ?? 'zzz',
          ),
        );
      }
      const minutes = Math.max(3, Math.ceil(domainItems.length * 1.15));
      sections.push(
        buildSectionFromQuestions({
          sectionNumber: secNum++,
          domain,
          durationMinutes: minutes,
          startQNum: qCursor,
          items: domainItems,
          customSubtitle: 'Targeted skills from his Fix-It List and lowest-confidence topics',
        }),
      );
      qCursor += domainItems.length;
    }

    const orderedQuestions = sections.flatMap((s) => s.questions.map((q) => q.question));
    const totalMinutes = sections.reduce((sum, s) => sum + s.durationMinutes, 0);
    const targetedSkillNames = Array.from(
      new Set(orderedQuestions.map((q) => q.archetypeName)),
    ).slice(0, 6);

    return {
      packType: 'WEAK_SPOT_16',
      mockCode: `WARKS-WEAK16-S${setNumber}`,
      title: `Weak-Spot & Fix-It Custom Mock (${setLabel})`,
      subtitle: 'Personalised Warwickshire 11+ Paper · Fresh Sibling Variants & Priority Topics',
      setLabel,
      totalMinutes,
      totalQuestions: orderedQuestions.length,
      sections,
      orderedQuestions,
      weakSpotSummary: {
        fixItCount,
        weakSkillCount,
        targetedSkillNames,
      },
    };
  }

  // STANDARD_24 (6+6+6+6 = 24 Qs, 25 min) or FULL_40 (10+10+10+10 = 40 Qs, 40 min)
  const isFull40 = packType === 'FULL_40';
  const perSectionCount = isFull40 ? 10 : 6;

  // Section 1: Anchor with 1 complete 6-question linked reading passage (rotated by setIndex)
  const linkedGroups = getLinkedPassageGroups(englishPool);
  const section1Questions: QuestionDTO[] = [];

  if (linkedGroups.length > 0) {
    const chosenGroup = linkedGroups[setIndex % linkedGroups.length];
    const passageTake = chosenGroup.questions.slice(0, Math.min(6, perSectionCount));
    for (const q of passageTake) {
      usedIds.add(q.id);
      section1Questions.push(q);
    }
  }

  if (section1Questions.length < perSectionCount) {
    // Prefer non-linked Cloze/SPaG items so we don't mix a second long passage into Section 1
    const nonLinkedEnglish = englishPool.filter((q) => !q.stemPayload.passageGroupId);
    const extras = pickDistinctArchetypes(
      nonLinkedEnglish.length > 0 ? nonLinkedEnglish : englishPool,
      perSectionCount - section1Questions.length,
      setIndex,
      usedIds,
    );
    section1Questions.push(...extras);
  }

  const section2Questions = pickDistinctArchetypes(vrPool, perSectionCount, setIndex, usedIds);
  const section3Questions = pickDistinctArchetypes(mathsPool, perSectionCount, setIndex, usedIds);
  const section4Questions = pickDistinctArchetypes(nvrPool, perSectionCount, setIndex, usedIds);

  const sectionSpecs: Array<{
    domain: DomainCode;
    durationMinutes: number;
    questions: QuestionDTO[];
  }> = [
    { domain: 'ENGLISH', durationMinutes: isFull40 ? 12 : 8, questions: section1Questions },
    { domain: 'VR', durationMinutes: isFull40 ? 10 : 6, questions: section2Questions },
    { domain: 'MATHS', durationMinutes: isFull40 ? 10 : 6, questions: section3Questions },
    { domain: 'NVR_SPATIAL', durationMinutes: isFull40 ? 8 : 5, questions: section4Questions },
  ];

  const sections: PrintableMockSection[] = [];
  let qCursor = 1;
  sectionSpecs.forEach((spec, idx) => {
    if (spec.questions.length === 0) return;
    sections.push(
      buildSectionFromQuestions({
        sectionNumber: idx + 1,
        domain: spec.domain,
        durationMinutes: spec.durationMinutes,
        startQNum: qCursor,
        items: spec.questions.map((q) => ({ question: q })),
      }),
    );
    qCursor += spec.questions.length;
  });

  const orderedQuestions = sections.flatMap((s) => s.questions.map((q) => q.question));
  const totalMinutes = sections.reduce((sum, s) => sum + s.durationMinutes, 0);

  return {
    packType,
    mockCode: isFull40 ? `WARKS-GL40-S${setNumber}` : `WARKS-GL24-S${setNumber}`,
    title: isFull40
      ? `Warwickshire 11+ Full Practice Paper (${setLabel})`
      : `Warwickshire 11+ 4-Section Mock (${setLabel})`,
    subtitle: isFull40
      ? 'GL Assessment Style · 4 Timed Sections · Comprehension, VR, Maths & Non-Verbal'
      : 'GL Assessment Style · 4 Timed Sections · Realistic Desk Practice',
    setLabel,
    totalMinutes,
    totalQuestions: orderedQuestions.length,
    sections,
    orderedQuestions,
  };
}
