import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  Eraser,
  Eye,
  Flag,
  Gamepad2,
  HelpCircle,
  Lightbulb,
  Lock,
  PenTool,
  Pointer,
  RotateCcw,
  Trash2,
  Undo2,
  Volume2,
  X,
  XCircle,
} from 'lucide-react';
import { authFetch } from '../lib/firebase.ts';
import {
  cacheActiveSession,
  clearCachedSession,
  enqueueOfflineAttempt,
  type CachedSession,
  type QuestionLocalStateSnapshot,
} from '../lib/offlineCache.ts';
import { SEASONS } from '../data/codexCatalog.ts';
import { playDoodleSound } from '../lib/doodleSoundFx.ts';
import { AnalogueWallClock } from './AnalogueWallClock.tsx';
import { DoodleBuddy, GoofyFishIcon } from './DoodleBuddy.tsx';
import { InteractivePassage } from './InteractivePassage.tsx';
import { MarginScratchpad, type InkStroke } from './MarginScratchpad.tsx';
import { NvrSvgRenderer } from './NvrSvgRenderer.tsx';
import { SocraticSidekickDrawer } from './SocraticSidekickDrawer.tsx';
import type { NvrFeature, QuestionDTO, SourceMode } from '../types/vanguard.ts';

export interface SectionSubmitSummary {
  correctCount: number;
  totalCount: number;
  elapsedSeconds: number;
  questionResults: Array<{
    archetypeCode: string;
    archetypeName: string;
    isCorrect: boolean;
  }>;
}

interface FocusArenaProps {
  sessionId: string;
  mode: SourceMode;
  activeSeason: number;
  questions: QuestionDTO[];
  initialSnapshot?: CachedSession | null;
  arcadeEnabled?: boolean;
  soundMuted?: boolean;
  savedWordKeys?: Set<string>;
  onSaveVocabWord?: (wordKey: string, passageTitle?: string) => Promise<void> | void;
  overrideDurationSeconds?: number;
  skipClockCalibration?: boolean;
  embeddedSectionLabel?: string;
  embeddedNextButtonLabel?: string;
  onSectionSubmitted?: (summary: SectionSubmitSummary) => void;
  onSessionCompleted?: (sessionId: string) => boolean;
  onOpenArcade?: () => void;
  onFinishSession: () => void;
}

type QuestionLocalState = QuestionLocalStateSnapshot;

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
const SHAPE_CLUE_FEATURES: Array<{ key: NvrFeature; label: string }> = [
  { key: 'SHAPE', label: 'Shape' },
  { key: 'NUMBER', label: 'Count' },
  { key: 'SIZE', label: 'Size' },
  { key: 'SHADING', label: 'Shading' },
  { key: 'POSITION', label: 'Place' },
  { key: 'ROTATION', label: 'Turn' },
  { key: 'REFLECTION', label: 'Flip' },
];

export const FocusArena: React.FC<FocusArenaProps> = ({
  sessionId,
  mode,
  activeSeason,
  questions,
  initialSnapshot,
  arcadeEnabled = true,
  soundMuted = false,
  savedWordKeys,
  onSaveVocabWord,
  overrideDurationSeconds,
  skipClockCalibration = false,
  embeddedSectionLabel,
  embeddedNextButtonLabel,
  onSectionSubmitted,
  onSessionCompleted,
  onOpenArcade,
  onFinishSession,
}) => {
  const validSnapshot =
    initialSnapshot && initialSnapshot.sessionId === sessionId ? initialSnapshot : null;

  const isLinkedPassageSet = useMemo(() => {
    const firstGroup = questions[0]?.stemPayload.passageGroupId;
    return Boolean(
      firstGroup &&
        questions.length > 1 &&
        questions.every((q) => q.stemPayload.passageGroupId === firstGroup),
    );
  }, [questions]);

  const seasonConfig = useMemo(
    () => SEASONS.find((s) => s.season === activeSeason) ?? SEASONS[1],
    [activeSeason],
  );
  const isExamMode = mode === 'AIRLOCK_RAID';
  // Keep active timed exams silent for study clicks/chimes so real Warwickshire exam-hall focus is preserved
  const studySfxMuted = soundMuted || isExamMode;
  const isTimedMode = isExamMode || (mode !== 'GLITCH_FORGE' && seasonConfig.timedDefault);
  const hideTopicHeaders = seasonConfig.hideTopicHeaders && mode !== 'GLITCH_FORGE';
  const placeholderRuleActive = isTimedMode && seasonConfig.placeholderRuleActive;

  const sectionDurationSeconds = useMemo(() => {
    if (overrideDurationSeconds && overrideDurationSeconds >= 60) {
      return overrideDurationSeconds;
    }
    const sum = questions.reduce((acc, q) => acc + q.targetSeconds, 0);
    return Math.max(180, Math.ceil(sum / 60) * 60);
  }, [questions, overrideDurationSeconds]);

  const [clockCalibrated, setClockCalibrated] = useState(
    skipClockCalibration ? true : (validSnapshot?.clockCalibrated ?? !isTimedMode),
  );
  const [sectionElapsed, setSectionElapsed] = useState(() =>
    Math.min(sectionDurationSeconds, Math.max(0, validSnapshot?.sectionElapsed ?? 0)),
  );
  const [sectionLocked, setSectionLocked] = useState(false);
  const [submittingSection, setSubmittingSection] = useState(false);
  const submittingSectionRef = useRef(false);
  const [currentIdx, setCurrentIdx] = useState(() => {
    const idx = validSnapshot?.currentIdx ?? 0;
    return idx >= 0 && idx < questions.length ? idx : 0;
  });
  const [questionElapsedSec, setQuestionElapsedSec] = useState(0);
  const questionElapsedMsRef = useRef<Record<string, number>>({
    ...(validSnapshot?.questionElapsedMs ?? {}),
  });
  const activeQuestionIdRef = useRef<string | null>(questions[currentIdx]?.id ?? questions[0]?.id ?? null);
  const activeQuestionStartedAtRef = useRef<number | null>(null);

  const [marginTool, setMarginTool] = useState<'POINTER' | 'PEN' | 'ERASER'>('POINTER');
  const [omrEraserActive, setOmrEraserActive] = useState(false);
  const [inkByQuestion, setInkByQuestion] = useState<Record<string, InkStroke[]>>(
    () => (validSnapshot?.inkByQuestion as Record<string, InkStroke[]> | undefined) ?? {},
  );
  const [fullSheetOpen, setFullSheetOpen] = useState(false);
  const [clockZoomOpen, setClockZoomOpen] = useState(false);

  const [pendingSwitch, setPendingSwitch] = useState<{
    code: string;
    group?: 'LEFT' | 'RIGHT';
  } | null>(null);
  const [scannerFoulToast, setScannerFoulToast] = useState(false);
  const [bypassNotice, setBypassNotice] = useState<string | null>(null);
  const [tiltPauseSeconds, setTiltPauseSeconds] = useState(0);

  const [reviewMode, setReviewMode] = useState(false);
  const [activeXray, setActiveXray] = useState<NvrFeature | null>(null);
  const [coachOpen, setCoachOpen] = useState(false);

  const [audioStatus, setAudioStatus] = useState<string | null>(null);
  const fiveMinWarnedRef = useRef(false);
  const timeUpAnnouncedRef = useRef(false);

  const [states, setStates] = useState<Record<string, QuestionLocalState>>(() => {
    const init: Record<string, QuestionLocalState> = {};
    for (const q of questions) {
      const saved = validSnapshot?.states?.[q.id];
      init[q.id] = saved
        ? {
            selectedOption: saved.selectedOption ?? null,
            dualLeft: saved.dualLeft ?? null,
            dualRight: saved.dualRight ?? null,
            eliminatedOptions: Array.isArray(saved.eliminatedOptions) ? saved.eliminatedOptions : [],
            flagged: Boolean(saved.flagged),
            placeholderUsed: Boolean(saved.placeholderUsed),
            cleanErasesCount: saved.cleanErasesCount ?? 0,
            scannerFoulsCount: saved.scannerFoulsCount ?? 0,
            submitted: Boolean(saved.submitted),
            isCorrect: saved.isCorrect ?? null,
            xpAwarded: saved.xpAwarded ?? 0,
            shardEvent: saved.shardEvent ?? null,
            codexNewlyUnlocked: Boolean(saved.codexNewlyUnlocked),
            diagnosticBucket: saved.diagnosticBucket,
            firstTryWrongOption: saved.firstTryWrongOption ?? null,
            hintUsed: Boolean(saved.hintUsed),
          }
        : {
            selectedOption: null,
            dualLeft: null,
            dualRight: null,
            eliminatedOptions: [],
            flagged: false,
            placeholderUsed: false,
            cleanErasesCount: 0,
            scannerFoulsCount: 0,
            submitted: false,
            isCorrect: null,
            xpAwarded: 0,
            shardEvent: null,
            codexNewlyUnlocked: false,
            firstTryWrongOption: null,
            hintUsed: false,
          };
    }
    return init;
  });

  const currentQuestion = questions[currentIdx];
  const currentState = currentQuestion ? states[currentQuestion.id] : undefined;
  const allSubmitted = questions.every((q) => states[q.id]?.submitted);
  const [tokenAwardedNow, setTokenAwardedNow] = useState(false);
  const celebrationPlayedRef = useRef(false);

  // Award 1 Goofy Arcade Game Token once all questions in the set are marked (standalone sessions only)
  useEffect(() => {
    if (!allSubmitted || embeddedSectionLabel) return;
    if (onSessionCompleted) {
      const awarded = onSessionCompleted(sessionId);
      if (awarded) setTokenAwardedNow(true);
    }
    if (!celebrationPlayedRef.current) {
      celebrationPlayedRef.current = true;
      const delayMs = isExamMode ? 80 : 240;
      const timerId = window.setTimeout(() => {
        playDoodleSound('tokenChime', soundMuted);
      }, delayMs);
      return () => window.clearTimeout(timerId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allSubmitted, sessionId, embeddedSectionLabel]);

  // Persist full mid-session snapshot whenever answers, notes, index, or calibration change,
  // and clear cache once all questions are completed.
  const sectionElapsedRef = useRef(sectionElapsed);
  sectionElapsedRef.current = sectionElapsed;

  useEffect(() => {
    if (embeddedSectionLabel) return;
    if (allSubmitted || sectionLocked) {
      clearCachedSession();
      return;
    }
    cacheActiveSession({
      sessionId,
      mode,
      questions,
      currentIdx,
      sectionElapsed: sectionElapsedRef.current,
      clockCalibrated,
      states,
      inkByQuestion,
      questionElapsedMs: questionElapsedMsRef.current,
    });
  }, [sessionId, mode, questions, currentIdx, clockCalibrated, states, inkByQuestion, allSubmitted, sectionLocked, embeddedSectionLabel]);

  // Also refresh persisted timer every 5 seconds while actively running
  useEffect(() => {
    if (embeddedSectionLabel || allSubmitted || sectionLocked || sectionElapsed === 0 || sectionElapsed % 5 !== 0) return;
    cacheActiveSession({
      sessionId,
      mode,
      questions,
      currentIdx,
      sectionElapsed,
      clockCalibrated,
      states,
      inkByQuestion,
      questionElapsedMs: questionElapsedMsRef.current,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sectionElapsed]);

  useEffect(() => {
    if (!fullSheetOpen && !clockZoomOpen && clockCalibrated) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (clockZoomOpen) {
        setClockZoomOpen(false);
      } else if (fullSheetOpen) {
        setFullSheetOpen(false);
      } else if (!clockCalibrated) {
        onFinishSession();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [fullSheetOpen, clockZoomOpen, clockCalibrated, onFinishSession]);

  const playInvigilatorVoice = async (clipKey: string, scriptText: string) => {
    if (soundMuted) return;
    setAudioStatus(scriptText);
    try {
      const res = await authFetch('/api/airlock/tts', {
        method: 'POST',
        body: JSON.stringify({ clipKey, scriptText }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.audioBase64) {
          const audio = new Audio(`data:audio/wav;base64,${data.audioBase64}`);
          await audio.play().catch(() => {});
          return;
        }
      }
    } catch {
      // Fallback to browser en-GB voice if offline
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(scriptText);
        utter.lang = 'en-GB';
        utter.rate = 0.96;
        window.speechSynthesis.speak(utter);
      } catch {
        // ignore
      }
    }
  };

  useEffect(() => {
    if (isExamMode && clockCalibrated && sectionElapsed === 0) {
      const mins = Math.round(sectionDurationSeconds / 60);
      playInvigilatorVoice(
        `airlock_start_${mins}`,
        `Good morning. Put your pencil ready on question one. You have ${mins} minutes for this section. Mark each answer with one clear flat line. You may begin now.`,
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isExamMode, clockCalibrated]);

  useEffect(() => {
    if (!clockCalibrated || sectionLocked || reviewMode || allSubmitted || tiltPauseSeconds > 0) return;
    const id = window.setInterval(() => {
      setSectionElapsed((prev) => {
        const next = prev + 1;
        const remaining = sectionDurationSeconds - next;

        if (isExamMode && remaining === 300 && !fiveMinWarnedRef.current) {
          fiveMinWarnedRef.current = true;
          playInvigilatorVoice(
            'airlock_5min',
            'You have five minutes left. Check any flagged questions now.',
          );
        }

        if (isTimedMode && next >= sectionDurationSeconds) {
          setSectionLocked(true);
          if (isExamMode && !timeUpAnnouncedRef.current) {
            timeUpAnnouncedRef.current = true;
            playInvigilatorVoice(
              'airlock_stop',
              'Time is up. Please put your pencil down now. Let us check your answers.',
            );
          }
          return sectionDurationSeconds;
        }
        return next;
      });
      setQuestionElapsedSec((p) => p + 1);
    }, 1000);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    clockCalibrated,
    sectionLocked,
    reviewMode,
    allSubmitted,
    tiltPauseSeconds,
    isTimedMode,
    isExamMode,
    sectionDurationSeconds,
  ]);

  useEffect(() => {
    if (tiltPauseSeconds <= 0) return;
    const id = window.setInterval(() => {
      setTiltPauseSeconds((s) => Math.max(0, s - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [tiltPauseSeconds]);

  const flushActiveQuestionTime = () => {
    const qid = activeQuestionIdRef.current;
    const startedAt = activeQuestionStartedAtRef.current;
    if (qid && startedAt !== null) {
      const delta = Math.max(0, Date.now() - startedAt);
      questionElapsedMsRef.current[qid] = (questionElapsedMsRef.current[qid] ?? 0) + delta;
      activeQuestionStartedAtRef.current = null;
    }
  };

  useEffect(() => {
    const qid = currentQuestion?.id ?? null;
    const canTrack =
      Boolean(qid) &&
      clockCalibrated &&
      !sectionLocked &&
      !reviewMode &&
      tiltPauseSeconds === 0 &&
      !currentState?.submitted;

    if (canTrack && qid) {
      activeQuestionIdRef.current = qid;
      activeQuestionStartedAtRef.current = Date.now();
    } else {
      flushActiveQuestionTime();
    }

    return () => {
      flushActiveQuestionTime();
    };
  }, [
    currentQuestion?.id,
    clockCalibrated,
    sectionLocked,
    reviewMode,
    tiltPauseSeconds,
    currentState?.submitted,
  ]);

  useEffect(() => {
    const qid = questions[currentIdx]?.id;
    const priorSec = qid ? Math.floor((questionElapsedMsRef.current[qid] ?? 0) / 1000) : 0;
    setQuestionElapsedSec(priorSec);
    setActiveXray(null);
    setCoachOpen(false);
    setBypassNotice(null);
    setPendingSwitch(null);
    setOmrEraserActive(false);
    setMarginTool('POINTER');
  }, [currentIdx, questions]);

  const updateCurrentState = (patch: Partial<QuestionLocalState>) => {
    if (!currentQuestion) return;
    setStates((prev) => ({
      ...prev,
      [currentQuestion.id]: { ...prev[currentQuestion.id], ...patch },
    }));
  };

  const triggerScannerFoul = () => {
    if (!currentState) return;
    setScannerFoulToast(true);
    updateCurrentState({ scannerFoulsCount: currentState.scannerFoulsCount + 1 });
    window.setTimeout(() => setScannerFoulToast(false), 3200);
  };

  const toggleEliminateOption = (code: string, e?: React.MouseEvent) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    if (!currentState || currentState.submitted || sectionLocked) return;
    const exists = currentState.eliminatedOptions.includes(code);
    const next = exists
      ? currentState.eliminatedOptions.filter((c) => c !== code)
      : [...currentState.eliminatedOptions, code];
    updateCurrentState({ eliminatedOptions: next });
    playDoodleSound('rubOut', studySfxMuted);
  };

  /**
   * Unified answer selection handler used by BOTH direct-tap option cards AND the synced answer sheet strip.
   * - Clicking an unselected option marks it and draws the horizontal line [ — ] immediately.
   * - Clicking an already-marked option cleanly rubs it out.
   * - Clicking a different option while one is marked triggers a gentle clean-erase reminder with a 1-tap Rub Out & Switch button.
   */
  const handleSelectOption = (
    code: string,
    group?: 'LEFT' | 'RIGHT',
    source: 'CARD' | 'SHEET' = 'CARD',
  ) => {
    if (!currentQuestion || !currentState || currentState.submitted || sectionLocked) return;

    if (source === 'SHEET' && marginTool !== 'POINTER') {
      setMarginTool('POINTER');
    }

    if (currentQuestion.omrFormat === 'DUAL_ABC_XYZ') {
      const currentVal = group === 'RIGHT' ? currentState.dualRight : currentState.dualLeft;

      // Rub out existing mark (either via Rub Out toggle or tapping the already-marked box)
      if (currentVal === code) {
        const nextLeft = group === 'LEFT' ? null : currentState.dualLeft;
        const nextRight = group === 'RIGHT' ? null : currentState.dualRight;
        updateCurrentState({
          dualLeft: nextLeft,
          dualRight: nextRight,
          selectedOption: nextLeft && nextRight ? `${nextLeft}+${nextRight}` : null,
          cleanErasesCount: currentState.cleanErasesCount + 1,
        });
        playDoodleSound('rubOut', studySfxMuted);
        setOmrEraserActive(false);
        setPendingSwitch(null);
        return;
      }

      if (omrEraserActive) {
        return;
      }

      if (currentVal && currentVal !== code) {
        setPendingSwitch({ code, group });
        return;
      }

      const nextLeft = group === 'LEFT' ? code : currentState.dualLeft;
      const nextRight = group === 'RIGHT' ? code : currentState.dualRight;
      updateCurrentState({
        dualLeft: nextLeft,
        dualRight: nextRight,
        selectedOption: nextLeft && nextRight ? `${nextLeft}+${nextRight}` : null,
        eliminatedOptions: currentState.eliminatedOptions.filter((c) => c !== code),
      });
      playDoodleSound('pencilTap', studySfxMuted);
      setPendingSwitch(null);
      return;
    }

    // Single A-E question
    if (currentState.selectedOption === code) {
      updateCurrentState({
        selectedOption: null,
        cleanErasesCount: currentState.cleanErasesCount + 1,
      });
      playDoodleSound('rubOut', studySfxMuted);
      setOmrEraserActive(false);
      setPendingSwitch(null);
      return;
    }

    if (omrEraserActive) {
      return;
    }

    if (currentState.selectedOption && currentState.selectedOption !== code) {
      setPendingSwitch({ code });
      return;
    }

    updateCurrentState({
      selectedOption: code,
      eliminatedOptions: currentState.eliminatedOptions.filter((c) => c !== code),
    });
    playDoodleSound('pencilTap', studySfxMuted);
    setPendingSwitch(null);
  };

  const handleConfirmCleanSwitch = () => {
    if (!currentQuestion || !currentState || !pendingSwitch) return;
    const { code, group } = pendingSwitch;

    if (currentQuestion.omrFormat === 'DUAL_ABC_XYZ') {
      const nextLeft = group === 'LEFT' ? code : currentState.dualLeft;
      const nextRight = group === 'RIGHT' ? code : currentState.dualRight;
      updateCurrentState({
        dualLeft: nextLeft,
        dualRight: nextRight,
        selectedOption: nextLeft && nextRight ? `${nextLeft}+${nextRight}` : null,
        cleanErasesCount: currentState.cleanErasesCount + 1,
        eliminatedOptions: currentState.eliminatedOptions.filter((c) => c !== code),
      });
    } else {
      updateCurrentState({
        selectedOption: code,
        cleanErasesCount: currentState.cleanErasesCount + 1,
        eliminatedOptions: currentState.eliminatedOptions.filter((c) => c !== code),
      });
    }
    playDoodleSound('pencilTap', studySfxMuted);
    setPendingSwitch(null);
    setOmrEraserActive(false);
  };

  const handleClearCurrentMark = () => {
    if (!currentQuestion || !currentState || currentState.submitted || sectionLocked) return;
    if (!currentState.selectedOption && !currentState.dualLeft && !currentState.dualRight) {
      setOmrEraserActive((v) => !v);
      return;
    }
    updateCurrentState({
      selectedOption: null,
      dualLeft: null,
      dualRight: null,
      cleanErasesCount: currentState.cleanErasesCount + 1,
    });
    playDoodleSound('rubOut', studySfxMuted);
    setPendingSwitch(null);
    setOmrEraserActive(false);
  };

  const handleTacticalBypass = () => {
    if (!currentState) return;
    if (!currentState.selectedOption) {
      setBypassNotice('Pick any answer first so you do not lose your row, then skip and flag it.');
      return;
    }
    updateCurrentState({ flagged: true, placeholderUsed: true });
    setBypassNotice(null);
    if (currentIdx < questions.length - 1) {
      setCurrentIdx((i) => i + 1);
    }
  };

  /**
   * Before-Answer Socratic Retry (Untimed practice only):
   * - On a 1st miss, gives 1 distractor-specific clue without spoiling the answer letter
   *   and lets the student pick a fresh 2nd try.
   * - On a correct pick OR on the 2nd try, submits the attempt cleanly to PostgreSQL.
   */
  const handleUntimedCheckAnswer = () => {
    if (!currentQuestion || !currentState || !currentState.selectedOption) return;
    const isMatch =
      currentState.selectedOption.trim().toUpperCase() ===
      currentQuestion.correctOption.trim().toUpperCase();

    if (!isMatch && !currentState.hintUsed) {
      playDoodleSound('gentleNudge', studySfxMuted);
      const wrongCode = currentState.selectedOption;
      const nextEliminated =
        currentQuestion.omrFormat === 'SINGLE_A_E' &&
        !currentState.eliminatedOptions.includes(wrongCode)
          ? [...currentState.eliminatedOptions, wrongCode]
          : currentState.eliminatedOptions;

      updateCurrentState({
        firstTryWrongOption: wrongCode,
        hintUsed: true,
        selectedOption: null,
        dualLeft: null,
        dualRight: null,
        eliminatedOptions: nextEliminated,
      });
      setPendingSwitch(null);
      setOmrEraserActive(false);
      return;
    }

    submitSingleQuestion(currentQuestion, currentState);
  };

  const submitSingleQuestion = async (q: QuestionDTO, st: QuestionLocalState) => {
    if (activeQuestionIdRef.current === q.id) {
      flushActiveQuestionTime();
    }
    const recordedMs = questionElapsedMsRef.current[q.id] ?? 0;
    const elapsedMs = Math.max(1200, Math.round(recordedMs > 0 ? recordedMs : 1500));
    const payload = {
      sessionId,
      questionId: q.id,
      sourceMode: mode,
      selectedOption: st.selectedOption,
      eliminatedOptions: st.eliminatedOptions,
      placeholderUsed: st.placeholderUsed,
      cleanErasesCount: st.cleanErasesCount,
      scannerFoulsCount: st.scannerFoulsCount,
      responseTimeMs: elapsedMs,
      hintUsed: Boolean(st.hintUsed),
      linkedForgeQuestionId: q.linkedForgeQuestionId ?? null,
    };

    try {
      const res = await authFetch('/api/attempts', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error('Network error');
      const data = await res.json();

      setStates((prev) => ({
        ...prev,
        [q.id]: {
          ...prev[q.id],
          submitted: true,
          isCorrect: data.isCorrect,
          xpAwarded: data.xpAwarded,
          shardEvent: data.shardEvent,
          codexNewlyUnlocked: data.codexNewlyUnlocked,
          diagnosticBucket: data.diagnosticBucket,
        },
      }));

      if (!isExamMode) {
        if (data.codexNewlyUnlocked || data.shardEvent === 'RETIRED') {
          playDoodleSound('skillUnlock', soundMuted);
        } else if (data.isCorrect) {
          playDoodleSound('correctChime', soundMuted);
        } else {
          playDoodleSound('gentleNudge', soundMuted);
        }
      }

      if (data.tiltTriggered) {
        setTiltPauseSeconds(10);
      }
    } catch {
      await enqueueOfflineAttempt(payload);
      const localCorrect =
        Boolean(st.selectedOption) &&
        st.selectedOption!.toUpperCase() === q.correctOption.toUpperCase();
      setStates((prev) => ({
        ...prev,
        [q.id]: {
          ...prev[q.id],
          submitted: true,
          isCorrect: localCorrect,
          xpAwarded: localCorrect ? 30 : 8,
          shardEvent: localCorrect ? null : 'MINTED',
          codexNewlyUnlocked: false,
        },
      }));
      if (!isExamMode) {
        playDoodleSound(localCorrect ? 'correctChime' : 'gentleNudge', soundMuted);
      }
    }
  };

  const handleSubmitExamSection = async () => {
    if (submittingSectionRef.current) return;
    submittingSectionRef.current = true;
    setSubmittingSection(true);
    flushActiveQuestionTime();
    setSectionLocked(true);
    setReviewMode(true);
    try {
      for (const q of questions) {
        const st = states[q.id];
        if (!st.submitted) {
          await submitSingleQuestion(q, st);
        }
      }
      if (!embeddedSectionLabel) {
        await clearCachedSession();
      }
    } finally {
      setSubmittingSection(false);
      submittingSectionRef.current = false;
    }
  };

  useEffect(() => {
    if (sectionLocked && !reviewMode) {
      handleSubmitExamSection();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sectionLocked]);

  const remainingSeconds = Math.max(0, sectionDurationSeconds - sectionElapsed);
  const isFinalSweepActive =
    isTimedMode && !reviewMode && remainingSeconds > 0 && remainingSeconds <= 90;
  const correctTotal = questions.filter((q) => states[q.id]?.isCorrect).length;
  const totalPointsSession = questions.reduce((sum, q) => sum + (states[q.id]?.xpAwarded ?? 0), 0);
  const markedCount = questions.filter((q) => states[q.id]?.selectedOption).length;

  const formatClockTime = (secs: number) => {
    const safe = Math.max(0, Math.floor(secs));
    const m = Math.floor(safe / 60);
    const s = safe % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };
  const totalDurationMinutes = Math.max(1, Math.round(sectionDurationSeconds / 60));
  const endHour = ((9 + Math.floor(totalDurationMinutes / 60) - 1) % 12) + 1;
  const endMinuteLabel = `${endHour}:${String(totalDurationMinutes % 60).padStart(2, '0')}`;

  if (!currentQuestion || !currentState) {
    return (
      <div className="mx-auto max-w-2xl px-6 py-16 text-center space-y-4">
        <p className="text-sm text-slate-600">No questions loaded right now.</p>
        <button
          type="button"
          onClick={onFinishSession}
          className="rounded-xl bg-[#0284C7] px-5 py-2.5 text-xs font-semibold text-white cursor-pointer"
        >
          Back to Home
        </button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[960px] px-4 sm:px-6 py-6 sm:py-8 space-y-5">
      {/* Pre-Start Wall Clock Check */}
      {!clockCalibrated && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-xs flex items-center justify-center p-6"
          onClick={(e) => {
            if (e.target === e.currentTarget) onFinishSession();
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            className="sketch-card w-full max-w-md rounded-2xl bg-white p-7 text-center space-y-5"
          >
            <div className="flex justify-center">
              <DoodleBuddy mood="run" size={64} />
            </div>
            <div className="space-y-1.5">
              <div className="text-xs font-bold text-[#0284C7]">
                {isExamMode ? 'Timed Exam Mode' : 'Check the Wall Clock'}
              </div>
              <h2 className="font-display text-2xl font-bold text-slate-900">
                When will time be up?
              </h2>
              <p className="text-sm text-slate-600">
                Real exam halls use a wall clock instead of a digital timer.
              </p>
            </div>

            <div className="flex justify-center">
              <AnalogueWallClock
                durationSeconds={sectionDurationSeconds}
                elapsedSeconds={0}
                startHour={9}
                startMinute={0}
                calibrationMode
                onCalibrationConfirmed={() => setClockCalibrated(true)}
                size={200}
              />
            </div>

            <div className="flex items-center justify-between pt-4 border-t border-slate-200 text-xs">
              <button
                type="button"
                onClick={onFinishSession}
                className="sketch-btn-secondary rounded-xl px-4 py-2 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => setClockCalibrated(true)}
                className="sketch-btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold cursor-pointer"
              >
                <span>Start Now</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Quick Breath Pause */}
      {tiltPauseSeconds > 0 && (
        <div className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-xs flex items-center justify-center p-6">
          <div
            role="dialog"
            aria-modal="true"
            className="sketch-card w-full max-w-sm rounded-2xl bg-[#E0F2FE] p-7 text-center space-y-4"
          >
            <div className="flex justify-center">
              <DoodleBuddy mood="breathe" size={76} />
            </div>
            <h2 className="font-display text-xl font-bold text-slate-900">
              Take a quick breath
            </h2>
            <p className="text-sm text-slate-700 leading-relaxed">
              Slow down just a little—read the next question carefully and cross out wrong answers first.
            </p>
            <div className="font-mono text-2xl font-bold text-[#0284C7] tabular-nums">
              {tiltPauseSeconds}s
            </div>
          </div>
        </div>
      )}

      {/* Keep Working Off the Answer Sheet Toast */}
      {scannerFoulToast && (
        <div
          role="alert"
          className="fixed top-16 right-6 z-50 flex items-center gap-2.5 rounded-xl border-2 border-[#1E293B] bg-red-50 px-4 py-3 text-xs font-semibold text-red-800 shadow-[3px_3px_0_#1E293B]"
        >
          <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
          <span>Keep rough pencil notes on the question page—keep the answer sheet clean.</span>
        </div>
      )}

      {/* Spoken Exam Voice Caption */}
      {isExamMode && audioStatus && (
        <div className="rounded-xl bg-sky-50 border-2 border-[#1E293B] px-4 py-2.5 flex items-center justify-between gap-4 text-xs text-sky-950">
          <span className="inline-flex items-center gap-2">
            <Volume2 className="w-3.5 h-3.5 text-[#0284C7] shrink-0" />
            <span>“{audioStatus}”</span>
          </span>
          <span className="font-semibold text-sky-800 shrink-0">Timed Exam</span>
        </div>
      )}

      {/* Unified Practice Control Strip: Progress + Wall Clock + Tools + Full Sheet */}
      <div className="sketch-card rounded-2xl bg-white px-5 py-4 flex flex-col md:flex-row md:items-center md:justify-between gap-3.5">
        {/* Question Jump Bar */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="text-xs text-slate-500 font-medium whitespace-nowrap">
            Question{' '}
            <span className="font-mono font-semibold text-slate-900 tabular-nums">
              {currentIdx + 1}
            </span>{' '}
            of <span className="font-mono tabular-nums">{questions.length}</span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {questions.map((q, idx) => {
              const st = states[q.id];
              const active = idx === currentIdx;
              const pulseAmber = isFinalSweepActive && st.flagged;
              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => setCurrentIdx(idx)}
                  className={`w-8 h-8 rounded-lg font-mono text-xs font-semibold border transition-colors cursor-pointer ${
                    pulseAmber ? 'animate-signal-sweep border-amber-500 bg-amber-100 text-amber-950' : ''
                  } ${
                    active
                      ? 'border-[#0284C7] bg-[#0284C7] text-white'
                      : st.submitted
                        ? st.isCorrect
                          ? 'border-emerald-400 bg-emerald-50 text-emerald-900'
                          : 'border-amber-400 bg-amber-50 text-amber-900'
                        : st.flagged
                          ? 'border-amber-400 bg-amber-50 text-amber-900'
                          : st.selectedOption
                            ? 'border-slate-700 bg-slate-100 text-slate-900'
                            : 'border-slate-200 bg-white text-slate-600 hover:border-slate-400'
                  }`}
                >
                  {idx + 1}
                </button>
              );
            })}
          </div>
        </div>

        {/* Wall Clock + Pencil Tools + Full Sheet Toggle */}
        <div className="flex flex-wrap items-center gap-2.5 pt-3 md:pt-0 border-t md:border-t-0 border-slate-100">
          {/* Live Wall Clock + Legible Time Readout (Tap to Enlarge) */}
          <button
            type="button"
            onClick={() => setClockZoomOpen(true)}
            title="Tap to view larger exam wall clock"
            className="flex items-center gap-3 pr-3.5 py-1 rounded-xl hover:bg-slate-50 transition-colors sm:border-r sm:border-slate-200 cursor-pointer text-left"
          >
            <AnalogueWallClock
              durationSeconds={sectionDurationSeconds}
              elapsedSeconds={sectionElapsed}
              showTarget={isTimedMode}
              size={56}
            />
            <div className="min-w-[84px]">
              <div
                className={`font-mono text-sm font-semibold tabular-nums whitespace-nowrap ${
                  isFinalSweepActive ? 'text-amber-700' : 'text-slate-900'
                }`}
              >
                {isTimedMode
                  ? `${formatClockTime(remainingSeconds)} left`
                  : formatClockTime(sectionElapsed)}
              </div>
              <div className="text-[11px] text-slate-500 whitespace-nowrap">
                {isFinalSweepActive
                  ? 'Check flagged rows'
                  : isTimedMode
                    ? `Ends ${endMinuteLabel} · Enlarge`
                    : 'No timer · Enlarge'}
              </div>
            </div>
          </button>

          {/* Mode Switch: Pick Answer vs Rough Notes */}
          <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100">
            <button
              type="button"
              onClick={() => setMarginTool('POINTER')}
              title="Tap answers directly"
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg cursor-pointer transition-colors whitespace-nowrap ${
                marginTool === 'POINTER'
                  ? 'bg-white text-slate-900 shadow-xs font-semibold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Pointer className="w-3.5 h-3.5" />
              <span>Pick Answer</span>
            </button>
            <button
              type="button"
              onClick={() => setMarginTool(marginTool === 'POINTER' ? 'PEN' : marginTool)}
              title="Write rough working or underline clues on the question page"
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg cursor-pointer transition-colors whitespace-nowrap ${
                marginTool !== 'POINTER'
                  ? 'bg-[#0284C7] text-white shadow-xs font-semibold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <PenTool className="w-3.5 h-3.5" />
              <span>Rough Notes</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => setFullSheetOpen(true)}
            className="sketch-btn-secondary inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold cursor-pointer whitespace-nowrap"
          >
            <ClipboardList className="w-3.5 h-3.5 text-[#0284C7]" />
            <span>
              Full Sheet ({markedCount}/{questions.length})
            </span>
          </button>
        </div>
      </div>

      {/* UNIFIED WARM-PAPER QUESTION SHEET (Calm Readable Paper + Crisp Sketchbook Frame) */}
      <div className="sketch-card-paper rounded-2xl overflow-hidden">
        {/* Contextual Rough Notes Bar (only shown when writing/erasing rough working) */}
        {marginTool !== 'POINTER' && (
          <div className="border-b border-sky-200 bg-sky-50/95 px-5 sm:px-8 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs text-sky-950">
              {marginTool === 'PEN' ? (
                <PenTool className="w-4 h-4 text-[#0284C7] shrink-0" />
              ) : (
                <Eraser className="w-4 h-4 text-[#0284C7] shrink-0" />
              )}
              <span>
                {marginTool === 'PEN' ? (
                  <>
                    <strong>Rough Notes active</strong> — write maths working, circle words, or mark shapes anywhere on this question.
                  </>
                ) : (
                  <>
                    <strong>Erase Notes active</strong> — drag over your pencil scribbles to rub them out.
                  </>
                )}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 p-0.5 rounded-lg bg-white border border-sky-200">
                <button
                  type="button"
                  onClick={() => setMarginTool('PEN')}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md cursor-pointer transition-colors ${
                    marginTool === 'PEN'
                      ? 'bg-sky-100 text-[#0284C7] font-semibold'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <PenTool className="w-3 h-3" />
                  <span>Draw</span>
                </button>
                <button
                  type="button"
                  onClick={() => setMarginTool('ERASER')}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md cursor-pointer transition-colors ${
                    marginTool === 'ERASER'
                      ? 'bg-sky-100 text-[#0284C7] font-semibold'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Eraser className="w-3 h-3" />
                  <span>Erase</span>
                </button>
              </div>

              {(inkByQuestion[currentQuestion.id]?.length ?? 0) > 0 && (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      setInkByQuestion((prev) => ({
                        ...prev,
                        [currentQuestion.id]: (prev[currentQuestion.id] ?? []).slice(0, -1),
                      }))
                    }
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    <Undo2 className="w-3.5 h-3.5" />
                    <span>Undo</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setInkByQuestion((prev) => ({ ...prev, [currentQuestion.id]: [] }))
                    }
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Clear</span>
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={() => setMarginTool('POINTER')}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#0284C7] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#0369A1] cursor-pointer whitespace-nowrap"
              >
                <Pointer className="w-3.5 h-3.5" />
                <span>Done · Pick Answer</span>
              </button>
            </div>
          </div>
        )}

        {/* Question + Direct-Tap Choices (with Margin Pencil Working Overlay) */}
        <div
          className={`relative p-6 sm:p-10 transition-shadow ${
            marginTool !== 'POINTER' ? 'ring-2 ring-inset ring-[#0284C7]/25' : ''
          }`}
        >
          <MarginScratchpad
            activeTool={marginTool}
            strokes={inkByQuestion[currentQuestion.id] ?? []}
            onChangeStrokes={(next) =>
              setInkByQuestion((prev) => ({ ...prev, [currentQuestion.id]: next }))
            }
            onSheetBoundaryCrossed={triggerScannerFoul}
          />

          <div className="relative z-10 space-y-7">
            {/* Quiet Context Row */}
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono font-semibold text-slate-700 tabular-nums">
                  Question {currentIdx + 1}
                </span>
                {!hideTopicHeaders && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{currentQuestion.archetypeName}</span>
                  </>
                )}
                {currentQuestion.stretchTier === 2 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-medium text-slate-700">Challenge</span>
                  </>
                )}
                {mode === 'GLITCH_FORGE' && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-semibold text-amber-700">Fix-It Retry (2× pts)</span>
                  </>
                )}
                {currentQuestion.isSiblingRetry && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-semibold text-[#0284C7]">Fresh Twist · Same Skill</span>
                  </>
                )}
              </div>

              <div className="flex items-center gap-3">
                {marginTool === 'POINTER' && (inkByQuestion[currentQuestion.id]?.length ?? 0) > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      setInkByQuestion((prev) => ({ ...prev, [currentQuestion.id]: [] }))
                    }
                    className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-900 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Clear rough notes</span>
                  </button>
                )}

                {currentState.flagged && (
                  <span className="inline-flex items-center gap-1.5 font-semibold text-amber-700">
                    <Flag className="w-3.5 h-3.5 fill-amber-500 text-amber-600" />
                    Flagged to check later
                  </span>
                )}
              </div>
            </div>

            {/* A-Z Strip on Letter Code Items */}
            {currentQuestion.stemPayload.showAlphabetStrip && (
              <div className="rounded-xl border border-[#E5E1D6] bg-[#F5F3EC] px-4 py-3">
                <div className="text-[11px] text-slate-500 mb-2">
                  A–Z Strip (tap Rough Notes above to count jumps with the pencil)
                </div>
                <div className="grid grid-cols-9 sm:grid-cols-13 lg:grid-cols-26 gap-1 text-center font-mono text-xs font-semibold text-slate-900">
                  {ALPHABET.map((letter) => (
                    <span
                      key={letter}
                      className="py-1 rounded bg-white border border-[#E5E1D6]"
                    >
                      {letter}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Reading Passage (with clickable 11+ Tier-2 vocabulary in untimed practice only!) */}
            {currentQuestion.stemPayload.passageParagraphs && (
              <InteractivePassage
                title={currentQuestion.stemPayload.passageTitle}
                author={currentQuestion.stemPayload.passageAuthor}
                paragraphs={currentQuestion.stemPayload.passageParagraphs}
                interactiveVocabEnabled={!isExamMode}
                savedWordKeys={savedWordKeys}
                soundMuted={studySfxMuted}
                linkedLabel={
                  isLinkedPassageSet
                    ? `Linked Reading Passage · Question ${currentIdx + 1} of ${questions.length}`
                    : undefined
                }
                onSaveWord={onSaveVocabWord}
              />
            )}

            {/* Question Prompt */}
            <div className="space-y-3">
              <h1 className="font-display text-xl sm:text-2xl font-semibold text-slate-900 leading-snug">
                {currentQuestion.stemPayload.prompt}
              </h1>

              {currentQuestion.stemPayload.instruction && (
                <p className="text-sm text-slate-600">{currentQuestion.stemPayload.instruction}</p>
              )}

              {currentQuestion.stemPayload.highlightedExcerpt && (
                <div className="rounded-xl border border-[#E5E1D6] bg-white px-5 py-4 font-mono text-sm sm:text-[15px] text-slate-900 whitespace-pre-line leading-relaxed">
                  {currentQuestion.stemPayload.highlightedExcerpt}
                </div>
              )}
            </div>

            {/* Shape / 3D Visual Panels */}
            {currentQuestion.stemPayload.nvrPanels &&
              currentQuestion.stemPayload.nvrPanels.length > 0 && (
                <div
                  className={
                    currentQuestion.stemPayload.nvrLayout === 'matrix_2x2'
                      ? 'grid grid-cols-2 gap-4 w-fit'
                      : 'flex flex-wrap items-center gap-4'
                  }
                >
                  {currentQuestion.stemPayload.nvrPanels.map((panel, idx) => (
                    <NvrSvgRenderer
                      key={idx}
                      panel={panel}
                      size={currentQuestion.stemPayload.nvrLayout === 'net_fold' ? 148 : 116}
                      activeXray={currentState.submitted ? activeXray : null}
                    />
                  ))}
                </div>
              )}

            {/* Post-Answer Shape Clues Inspector */}
            {currentState.submitted && currentQuestion.domain === 'NVR_SPATIAL' && (
              <div className="rounded-2xl border border-sky-200 bg-sky-50/70 p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-900">
                    <Eye className="w-4 h-4 text-[#0284C7]" />
                    Shape Clues
                  </span>
                  <span className="text-xs text-sky-700">
                    Tap a clue to highlight what changes
                  </span>
                </div>

                <div className="flex flex-wrap gap-2">
                  {SHAPE_CLUE_FEATURES.map((feat) => {
                    const isActiveRule = currentQuestion.stemPayload.activeXrayFeatures?.includes(
                      feat.key,
                    );
                    const selected = activeXray === feat.key;
                    return (
                      <button
                        key={feat.key}
                        type="button"
                        onClick={() => setActiveXray(selected ? null : feat.key)}
                        className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                          selected
                            ? 'bg-[#0284C7] text-white border-[#0284C7]'
                            : isActiveRule
                              ? 'bg-white text-sky-900 border-sky-300 hover:bg-sky-100'
                              : 'bg-white/70 text-slate-600 border-slate-200 hover:text-slate-900'
                        }`}
                      >
                        {feat.label}
                        {isActiveRule ? ' ★' : ''}
                      </button>
                    );
                  })}
                </div>

                {activeXray && (
                  <p className="text-xs text-sky-950 bg-white rounded-xl border border-sky-200 px-3.5 py-2.5 leading-relaxed">
                    {currentQuestion.stemPayload.xrayNotes?.[activeXray] ??
                      'This stays the same across the boxes—tap a starred clue to see what changes.'}
                  </p>
                )}
              </div>
            )}

            {/* DIRECT-TAP ANSWER CHOICES (Auto-syncs horizontal line to Answer Sheet below) */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                <span className="font-medium text-slate-700">
                  {currentQuestion.omrFormat === 'DUAL_ABC_XYZ'
                    ? 'Tap one answer in each group'
                    : 'Tap your answer below'}
                </span>
                <span>Tap Cross out to rule out wrong choices</span>
              </div>

              {currentQuestion.omrFormat === 'DUAL_ABC_XYZ' ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {(['LEFT', 'RIGHT'] as const).map((grp) => {
                    const activeVal =
                      grp === 'LEFT' ? currentState.dualLeft : currentState.dualRight;
                    const expectedParts = currentQuestion.correctOption.toUpperCase().split('+');
                    const expectedCode = grp === 'LEFT' ? expectedParts[0] : expectedParts[1];

                    return (
                      <div
                        key={grp}
                        className="space-y-2 rounded-2xl border border-[#E5E1D6] bg-white p-4"
                      >
                        <div className="text-xs font-semibold text-slate-600 pb-1">
                          {grp === 'LEFT'
                            ? currentQuestion.stemPayload.dualGridLeftTitle ?? 'Part 1 (A–C)'
                            : currentQuestion.stemPayload.dualGridRightTitle ?? 'Part 2 (X–Z)'}
                        </div>
                        {currentQuestion.optionsPayload
                          .filter((o) => o.group === grp)
                          .map((opt) => {
                            const eliminated = currentState.eliminatedOptions.includes(opt.code);
                            const marked = activeVal === opt.code;
                            const isAnswer =
                              currentState.submitted && opt.code.toUpperCase() === expectedCode;
                            const isWrongPick = currentState.submitted && marked && !isAnswer;

                            return (
                              <div
                                key={opt.code}
                                role="button"
                                tabIndex={currentState.submitted || sectionLocked ? -1 : 0}
                                onClick={() => handleSelectOption(opt.code, grp, 'CARD')}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter' || e.key === ' ') {
                                    e.preventDefault();
                                    handleSelectOption(opt.code, grp, 'CARD');
                                  }
                                }}
                                onContextMenu={(e) => toggleEliminateOption(opt.code, e)}
                                className={`flex items-center justify-between gap-3 rounded-xl border-2 px-3.5 py-2.5 transition-colors ${
                                  currentState.submitted || sectionLocked
                                    ? ''
                                    : 'cursor-pointer'
                                } ${
                                  isAnswer
                                    ? 'border-emerald-500 bg-emerald-50'
                                    : isWrongPick
                                      ? 'border-red-300 bg-red-50'
                                      : marked
                                        ? 'border-[#0284C7] bg-sky-50/70'
                                        : eliminated
                                          ? 'border-[#EFECE3] bg-[#F5F3EC] opacity-60'
                                          : 'border-[#E5E1D6] bg-[#FAF9F5] hover:border-slate-400'
                                }`}
                              >
                                <div className="flex items-center gap-3 min-w-0">
                                  <span
                                    className={`relative w-8 h-7 rounded-md border font-mono text-xs font-semibold inline-flex items-center justify-center shrink-0 ${
                                      marked
                                        ? 'border-slate-900 bg-white text-slate-900'
                                        : 'border-slate-300 bg-white text-slate-700'
                                    }`}
                                  >
                                    <span className={marked ? 'opacity-25' : ''}>{opt.code}</span>
                                    {marked && (
                                      <span className="absolute inset-x-1.5 h-[3px] rounded-full bg-slate-900" />
                                    )}
                                  </span>
                                  <span
                                    className={`text-sm ${
                                      eliminated ? 'line-through text-slate-400' : 'text-slate-900'
                                    }`}
                                  >
                                    {opt.label}
                                  </span>
                                </div>
                                {!currentState.submitted && !sectionLocked && (
                                  <button
                                    type="button"
                                    onClick={(e) => toggleEliminateOption(opt.code, e)}
                                    className="text-xs font-medium text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg cursor-pointer shrink-0 px-2.5 py-1.5 min-h-[34px]"
                                  >
                                    {eliminated ? 'Undo' : 'Cross out'}
                                  </button>
                                )}
                              </div>
                            );
                          })}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div
                  className={
                    currentQuestion.optionsPayload[0]?.nvrPanel
                      ? 'grid grid-cols-2 sm:grid-cols-5 gap-3'
                      : 'space-y-2.5'
                  }
                >
                  {currentQuestion.optionsPayload.map((opt) => {
                    const eliminated = currentState.eliminatedOptions.includes(opt.code);
                    const marked = currentState.selectedOption === opt.code;
                    const isAnswer =
                      currentState.submitted &&
                      opt.code.toUpperCase() === currentQuestion.correctOption.toUpperCase();
                    const isWrongPick = currentState.submitted && marked && !isAnswer;

                    return (
                      <div
                        key={opt.code}
                        role="button"
                        tabIndex={currentState.submitted || sectionLocked ? -1 : 0}
                        onClick={() => handleSelectOption(opt.code, undefined, 'CARD')}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            handleSelectOption(opt.code, undefined, 'CARD');
                          }
                        }}
                        onContextMenu={(e) => toggleEliminateOption(opt.code, e)}
                        className={`rounded-xl border-2 px-4 py-3 transition-colors ${
                          currentState.submitted || sectionLocked ? '' : 'cursor-pointer'
                        } ${
                          isAnswer
                            ? 'border-emerald-500 bg-emerald-50'
                            : isWrongPick
                              ? 'border-red-300 bg-red-50'
                              : marked
                                ? 'border-[#0284C7] bg-sky-50/70'
                                : eliminated
                                  ? 'border-[#EFECE3] bg-[#F5F3EC] opacity-60'
                                  : 'border-[#E5E1D6] bg-white hover:border-slate-400'
                        }`}
                      >
                        {opt.nvrPanel ? (
                          <div className="flex flex-col items-center space-y-2.5">
                            <div className="relative">
                              <NvrSvgRenderer
                                panel={opt.nvrPanel}
                                size={100}
                                activeXray={currentState.submitted ? activeXray : null}
                              />
                              {eliminated && (
                                <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                                  <div className="w-full h-0.5 bg-red-600/80 rotate-45" />
                                </div>
                              )}
                            </div>
                            <div className="flex items-center justify-between w-full text-xs">
                              <span
                                className={`relative w-8 h-6 rounded border font-mono text-xs font-semibold inline-flex items-center justify-center ${
                                  marked
                                    ? 'border-slate-900 bg-[#FAF9F5] text-slate-900'
                                    : 'border-slate-300 bg-white text-slate-700'
                                }`}
                              >
                                <span className={marked ? 'opacity-25' : ''}>{opt.code}</span>
                                {marked && (
                                  <span className="absolute inset-x-1.5 h-[3px] rounded-full bg-slate-900" />
                                )}
                              </span>
                              {!currentState.submitted && !sectionLocked && (
                                <button
                                  type="button"
                                  onClick={(e) => toggleEliminateOption(opt.code, e)}
                                  className="text-xs font-medium text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg px-2 py-1 cursor-pointer"
                                >
                                  {eliminated ? 'Undo' : 'Cross out'}
                                </button>
                              )}
                            </div>
                          </div>
                        ) : (
                          <div className="flex items-center justify-between gap-3">
                            <div className="flex items-center gap-3 min-w-0">
                              <span
                                className={`relative w-9 h-7 rounded-md border font-mono text-xs font-semibold inline-flex items-center justify-center shrink-0 ${
                                  marked
                                    ? 'border-slate-900 bg-white text-slate-900'
                                    : 'border-slate-300 bg-[#FAF9F5] text-slate-700'
                                }`}
                              >
                                <span className={marked ? 'opacity-25' : ''}>{opt.code}</span>
                                {marked && (
                                  <span
                                    aria-label={`Marked ${opt.code}`}
                                    className="absolute inset-x-1.5 h-[3.5px] rounded-full bg-slate-900"
                                  />
                                )}
                              </span>
                              <span
                                className={`text-[15px] leading-snug ${
                                  eliminated ? 'line-through text-slate-400' : 'text-slate-900'
                                }`}
                              >
                                {opt.label}
                              </span>
                            </div>
                            {!currentState.submitted && !sectionLocked && (
                              <button
                                type="button"
                                onClick={(e) => toggleEliminateOption(opt.code, e)}
                                className="text-xs font-medium text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg shrink-0 cursor-pointer px-2.5 py-1.5 min-h-[34px]"
                              >
                                {eliminated ? 'Undo' : 'Cross out'}
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* SYNCED WARWICKSHIRE ANSWER SHEET ROW + INLINE ACTION BAR */}
        <div className="border-t border-[#E5E1D6] bg-[#F5F3EC] px-4 sm:px-10 py-5 space-y-4">
          {/* Gentle Clean-Erase Reminder with 1-Tap Rub Out & Switch */}
          {pendingSwitch && !currentState.submitted && (
            <div className="animate-clean-erase rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-950">
              <span>
                Rub out your old pencil line first before switching to{' '}
                <strong>{pendingSwitch.code}</strong>—just like the real Warwickshire sheet.
              </span>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleConfirmCleanSwitch}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#0284C7] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0369A1] cursor-pointer whitespace-nowrap"
                >
                  <Eraser className="w-3.5 h-3.5" />
                  <span>Rub Out & Switch to {pendingSwitch.code}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPendingSwitch(null)}
                  className="rounded-xl border border-amber-300 bg-white px-3 py-2 text-xs font-medium text-amber-900 hover:bg-amber-100 cursor-pointer"
                >
                  Keep Old
                </button>
              </div>
            </div>
          )}

          {/* 1-Hint Before-Answer Socratic Retry Banner (Untimed Practice Only) */}
          {!isExamMode &&
            !currentState.submitted &&
            currentState.hintUsed &&
            currentState.firstTryWrongOption && (
              <div
                role="status"
                className="rounded-xl border-2 border-[#1E293B] bg-[#FEFCE8] px-4 py-3.5 flex items-start gap-3 shadow-[3px_3px_0_#1E293B]"
              >
                <Lightbulb className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                <div className="space-y-1 text-xs sm:text-sm text-slate-800">
                  <div className="font-bold text-slate-900">
                    Almost! Not {currentState.firstTryWrongOption} — here’s a clue for your 2nd try:
                  </div>
                  <p className="leading-relaxed">
                    {currentQuestion.distractorMap[currentState.firstTryWrongOption]?.socraticCue ??
                      currentQuestion.verifiedSolution.anchorRule}
                  </p>
                </div>
              </div>
            )}

          {bypassNotice && (
            <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-xl px-4 py-2.5">
              {bypassNotice}
            </p>
          )}

          {/* Compact Live Horizontal-Line Sheet Strip + Submit Actions */}
          <div className="flex flex-wrap items-center justify-between gap-4">
            {/* Live Warwickshire Row */}
            <div className="flex flex-wrap items-center gap-3">
              <div className="text-xs">
                <div className="font-semibold text-slate-900">
                  Answer Sheet · Row {currentIdx + 1}
                </div>
                <div className="text-[11px] text-slate-500">
                  {currentState.selectedOption
                    ? `Marked ${currentState.selectedOption} [ — ]`
                    : 'Auto-marks when you tap above'}
                </div>
              </div>

              {currentQuestion.omrFormat === 'DUAL_ABC_XYZ' ? (
                <div className="flex items-center gap-2">
                  <div className="flex items-center gap-1">
                    {['A', 'B', 'C'].map((code) => {
                      const marked = currentState.dualLeft === code;
                      return (
                        <button
                          key={code}
                          type="button"
                          disabled={currentState.submitted || sectionLocked}
                          onClick={() => handleSelectOption(code, 'LEFT', 'SHEET')}
                          className={`relative w-9 h-9 rounded-lg border-2 font-mono text-xs font-semibold flex items-center justify-center transition-colors cursor-pointer ${
                            marked
                              ? 'border-slate-900 bg-white'
                              : 'border-slate-300 bg-white hover:border-slate-700'
                          }`}
                        >
                          <span className={marked ? 'opacity-25' : 'text-slate-700'}>{code}</span>
                          {marked && (
                            <span className="absolute inset-x-1.5 h-[3.5px] rounded-full bg-slate-900" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                  <span className="text-xs text-slate-400 font-mono">+</span>
                  <div className="flex items-center gap-1">
                    {['X', 'Y', 'Z'].map((code) => {
                      const marked = currentState.dualRight === code;
                      return (
                        <button
                          key={code}
                          type="button"
                          disabled={currentState.submitted || sectionLocked}
                          onClick={() => handleSelectOption(code, 'RIGHT', 'SHEET')}
                          className={`relative w-9 h-9 rounded-lg border-2 font-mono text-xs font-semibold flex items-center justify-center transition-colors cursor-pointer ${
                            marked
                              ? 'border-slate-900 bg-white'
                              : 'border-slate-300 bg-white hover:border-slate-700'
                          }`}
                        >
                          <span className={marked ? 'opacity-25' : 'text-slate-700'}>{code}</span>
                          {marked && (
                            <span className="absolute inset-x-1.5 h-[3.5px] rounded-full bg-slate-900" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-1.5">
                  {['A', 'B', 'C', 'D', 'E'].map((code) => {
                    const marked = currentState.selectedOption === code;
                    return (
                      <button
                        key={code}
                        type="button"
                        disabled={currentState.submitted || sectionLocked}
                        onClick={() => handleSelectOption(code, undefined, 'SHEET')}
                        className={`relative w-10 h-9 rounded-lg border-2 font-mono text-xs font-semibold flex items-center justify-center transition-colors cursor-pointer ${
                          marked
                            ? 'border-slate-900 bg-white'
                            : 'border-slate-300 bg-white hover:border-slate-700'
                        }`}
                      >
                        <span className={marked ? 'opacity-25' : 'text-slate-700'}>{code}</span>
                        {marked && (
                          <span
                            aria-label={`Pencil line on ${code}`}
                            className="absolute inset-x-1.5 h-[3.5px] rounded-full bg-slate-900"
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              )}

              {!currentState.submitted && !sectionLocked && (
                <button
                  type="button"
                  onClick={handleClearCurrentMark}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 min-h-[38px] text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    omrEraserActive
                      ? 'border-amber-500 bg-amber-100 text-amber-950'
                      : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <Eraser className="w-3.5 h-3.5" />
                  <span>Rub Out Mark</span>
                </button>
              )}
            </div>

            {/* Primary Submit / Next / Skip Actions */}
            {!currentState.submitted && !sectionLocked && (
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleTacticalBypass}
                  disabled={
                    placeholderRuleActive && questionElapsedSec < 20 && !currentState.selectedOption
                  }
                  title="Pick a placeholder answer first, then skip and come back later"
                  className="sketch-btn-amber inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2.5 text-xs font-semibold disabled:opacity-45 cursor-pointer whitespace-nowrap"
                >
                  <Flag className="w-3.5 h-3.5" />
                  <span>
                    {placeholderRuleActive &&
                    questionElapsedSec < 20 &&
                    !currentState.selectedOption
                      ? `Skip (${20 - questionElapsedSec}s)`
                      : 'Skip & Flag'}
                  </span>
                </button>

                {!isExamMode ? (
                  <button
                    type="button"
                    disabled={!currentState.selectedOption}
                    onClick={handleUntimedCheckAnswer}
                    className="sketch-btn-primary inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs font-semibold disabled:opacity-40 cursor-pointer whitespace-nowrap"
                  >
                    <span>{currentState.hintUsed ? 'Check 2nd Try' : 'Check Answer'}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                ) : (
                  <>
                    {currentIdx < questions.length - 1 ? (
                      <button
                        type="button"
                        onClick={() => {
                          if (!currentState.selectedOption && placeholderRuleActive) {
                            setBypassNotice(
                              'Pick an answer first so you do not lose your row on the sheet.',
                            );
                            return;
                          }
                          setBypassNotice(null);
                          setCurrentIdx((i) => i + 1);
                        }}
                        className="sketch-btn-primary inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs font-semibold cursor-pointer whitespace-nowrap"
                      >
                        <span>Next Question</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    ) : null}

                    <button
                      type="button"
                      disabled={submittingSection}
                      onClick={handleSubmitExamSection}
                      className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-semibold cursor-pointer whitespace-nowrap disabled:opacity-50 ${
                        currentIdx === questions.length - 1
                          ? 'sketch-btn-primary'
                          : 'sketch-btn-secondary'
                      }`}
                    >
                      <Lock className="w-3.5 h-3.5" />
                      <span>
                        {submittingSection
                          ? 'Marking...'
                          : embeddedSectionLabel
                            ? 'Lock & Finish Section'
                            : 'Finish & Mark Paper'}
                      </span>
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* POST-ANSWER FEEDBACK + WALK ME THROUGH IT */}
      {currentState.submitted && (
        <div className="space-y-4">
          <div
            className={`sketch-card rounded-2xl p-6 space-y-4 ${
              currentState.isCorrect ? 'bg-[#ECFDF5]' : 'bg-[#FEFCE8]'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3.5">
                <DoodleBuddy mood={currentState.isCorrect ? 'cheer' : 'think'} size={58} />
                <div className="space-y-0.5">
                  <div className="inline-flex items-center gap-2 font-display text-lg font-bold">
                    {currentState.isCorrect ? (
                      <>
                        <CheckCircle2 className="w-5 h-5 text-emerald-700" />
                        <span className="text-emerald-950">
                          {currentState.hintUsed
                            ? `Got it on your 2nd try! Answer ${currentQuestion.correctOption}`
                            : `Nice work! Answer ${currentQuestion.correctOption}`}
                        </span>
                      </>
                    ) : (
                      <>
                        <XCircle className="w-5 h-5 text-amber-700" />
                        <span className="text-amber-950">
                          Not quite — Answer {currentQuestion.correctOption}
                        </span>
                      </>
                    )}
                  </div>
                  <div className="text-xs font-mono tabular-nums text-slate-700">
                    +{currentState.xpAwarded} pts
                    {currentState.codexNewlyUnlocked && ' · New tip unlocked!'}
                    {currentState.shardEvent === 'RETIRED' && ' · Cleared from Fix-It List!'}
                    {!currentState.isCorrect && ' · Saved to Fix-It List'}
                  </div>
                </div>
              </div>
            </div>

            <p className="text-sm text-slate-800 leading-relaxed">
              {currentQuestion.verifiedSolution.ruleSummary}
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              {!coachOpen && (
                <button
                  type="button"
                  onClick={() => setCoachOpen(true)}
                  className="sketch-btn-secondary inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-semibold text-[#0284C7] cursor-pointer"
                >
                  <HelpCircle className="w-3.5 h-3.5 text-[#0284C7]" />
                  <span>Walk Me Through It</span>
                </button>
              )}

              {currentIdx > 0 && (
                <button
                  type="button"
                  onClick={() => setCurrentIdx((i) => i - 1)}
                  className="sketch-btn-secondary inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-semibold cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Previous</span>
                </button>
              )}

              {currentIdx < questions.length - 1 ? (
                <button
                  type="button"
                  onClick={() => setCurrentIdx((i) => i + 1)}
                  className="sketch-btn-primary inline-flex items-center gap-1.5 rounded-xl px-5 py-2.5 text-xs font-semibold cursor-pointer"
                >
                  <span>Next Question</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              ) : !allSubmitted ? (
                <button
                  type="button"
                  onClick={() => {
                    const nextOpen = questions.findIndex((q) => !states[q.id]?.submitted);
                    if (nextOpen >= 0) setCurrentIdx(nextOpen);
                  }}
                  className="sketch-btn-primary inline-flex items-center gap-1.5 rounded-xl px-5 py-2.5 text-xs font-semibold cursor-pointer"
                >
                  <span>Next Unanswered</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              ) : null}
            </div>
          </div>

          {coachOpen && (
            <SocraticSidekickDrawer
              question={currentQuestion}
              selectedOption={currentState.selectedOption}
              onClose={() => setCoachOpen(false)}
            />
          )}
        </div>
      )}

      {/* ALL DONE CELEBRATION BANNER (STANDALONE OR EMBEDDED WARWICKSHIRE PAPER SECTION) */}
      {allSubmitted && embeddedSectionLabel && onSectionSubmitted ? (
        <div className="sketch-card rounded-2xl bg-[#E0F2FE] p-6 flex flex-wrap items-center justify-between gap-5">
          <div className="flex items-center gap-4">
            <DoodleBuddy mood="cheer" size={64} />
            <div className="space-y-1">
              <div className="font-display text-xl font-bold text-slate-900">
                {embeddedSectionLabel} Locked!
              </div>
              <p className="text-xs text-slate-800 font-mono tabular-nums font-semibold">
                {correctTotal} of {questions.length} right · Review any question above, then move on.
              </p>
              <p className="text-xs text-slate-600">
                Just like the real Warwickshire GL exam, once you move on you cannot return to this section.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() =>
              onSectionSubmitted({
                correctCount: correctTotal,
                totalCount: questions.length,
                elapsedSeconds: sectionElapsed,
                questionResults: questions.map((q) => ({
                  archetypeCode: q.archetypeCode,
                  archetypeName: q.archetypeName,
                  isCorrect: Boolean(states[q.id]?.isCorrect),
                })),
              })
            }
            className="sketch-btn-primary inline-flex items-center gap-2 rounded-xl px-6 py-3 text-sm font-semibold cursor-pointer whitespace-nowrap"
          >
            <span>{embeddedNextButtonLabel || 'Continue to Next Section'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      ) : allSubmitted ? (
        <div className="sketch-card rounded-2xl bg-[#FEF9C3] p-6 flex flex-wrap items-center justify-between gap-5">
          <div className="flex items-center gap-4">
            <DoodleBuddy mood="cheer" size={68} />
            <div className="space-y-1">
              <div className="font-display text-xl font-bold text-slate-900">All Done!</div>
              <p className="text-xs text-slate-800 font-mono tabular-nums font-semibold">
                {correctTotal} of {questions.length} right · +{totalPointsSession} pts earned
              </p>
              {arcadeEnabled && (
                <p className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-900">
                  <GoofyFishIcon size={20} />
                  <span>
                    {tokenAwardedNow
                      ? '+1 Game Token earned for the Goofy Arcade!'
                      : 'Ready for a quick break in the Goofy Arcade!'}
                  </span>
                </p>
              )}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {arcadeEnabled && onOpenArcade && (
              <button
                type="button"
                onClick={async () => {
                  await clearCachedSession();
                  onOpenArcade();
                }}
                className="sketch-btn-primary inline-flex items-center gap-1.5 rounded-xl px-5 py-2.5 text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                <Gamepad2 className="w-4 h-4" />
                <span>Play a Goofy Game</span>
              </button>
            )}
            <button
              type="button"
              onClick={async () => {
                await clearCachedSession();
                onFinishSession();
              }}
              className="sketch-btn-secondary inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-semibold cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Finish & Go Home</span>
            </button>
          </div>
        </div>
      ) : null}

      {/* OPTIONAL SLIDE-OVER FULL ANSWER SHEET DRAWER */}
      {fullSheetOpen && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div
            className="fixed inset-0 bg-slate-900/35 backdrop-blur-xs"
            onClick={() => setFullSheetOpen(false)}
          />
          <aside
            role="dialog"
            aria-modal="true"
            className="relative z-10 w-full max-w-sm bg-white border-l border-slate-200 h-full flex flex-col shadow-xl"
          >
            <div className="px-5 py-4 border-b border-slate-200 bg-[#F7F8FA] flex items-center justify-between">
              <div>
                <h2 className="font-display text-base font-semibold text-slate-900">
                  Full Answer Sheet
                </h2>
                <p className="text-xs text-slate-500">
                  {markedCount} of {questions.length} rows marked · Tap a row to jump
                </p>
              </div>
              <button
                type="button"
                onClick={() => setFullSheetOpen(false)}
                className="p-2 rounded-xl text-slate-500 hover:bg-white hover:text-slate-900 cursor-pointer"
                aria-label="Close full answer sheet"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-2.5">
              {questions.map((q, idx) => {
                const st = states[q.id];
                const isCurrent = idx === currentIdx;
                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => {
                      setCurrentIdx(idx);
                      setFullSheetOpen(false);
                    }}
                    className={`w-full rounded-xl border px-3.5 py-2.5 flex items-center justify-between gap-2 text-left transition-colors cursor-pointer ${
                      isCurrent
                        ? 'border-[#0284C7] bg-sky-50/70'
                        : 'border-slate-200 bg-white hover:border-slate-400'
                    }`}
                  >
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono text-xs font-semibold text-slate-900 w-6 tabular-nums">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      {st.flagged && <Flag className="w-3 h-3 fill-amber-500 text-amber-600" />}
                    </div>

                    {q.omrFormat === 'DUAL_ABC_XYZ' ? (
                      <div className="flex items-center gap-1.5">
                        {['A', 'B', 'C'].map((c) => {
                          const m = st.dualLeft === c;
                          return (
                            <span
                              key={c}
                              className={`relative w-6 h-5 rounded border font-mono text-[10px] inline-flex items-center justify-center ${
                                m ? 'border-slate-900 bg-[#FAF9F5]' : 'border-slate-300 bg-white'
                              }`}
                            >
                              <span className={m ? 'opacity-25' : 'text-slate-500'}>{c}</span>
                              {m && <span className="absolute inset-x-1 h-[2.5px] bg-slate-900" />}
                            </span>
                          );
                        })}
                        <span className="text-[10px] text-slate-400">+</span>
                        {['X', 'Y', 'Z'].map((c) => {
                          const m = st.dualRight === c;
                          return (
                            <span
                              key={c}
                              className={`relative w-6 h-5 rounded border font-mono text-[10px] inline-flex items-center justify-center ${
                                m ? 'border-slate-900 bg-[#FAF9F5]' : 'border-slate-300 bg-white'
                              }`}
                            >
                              <span className={m ? 'opacity-25' : 'text-slate-500'}>{c}</span>
                              {m && <span className="absolute inset-x-1 h-[2.5px] bg-slate-900" />}
                            </span>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="flex items-center gap-1">
                        {['A', 'B', 'C', 'D', 'E'].map((c) => {
                          const m = st.selectedOption === c;
                          return (
                            <span
                              key={c}
                              className={`relative w-7 h-5 rounded border font-mono text-[10px] inline-flex items-center justify-center ${
                                m ? 'border-slate-900 bg-[#FAF9F5]' : 'border-slate-300 bg-white'
                              }`}
                            >
                              <span className={m ? 'opacity-25' : 'text-slate-500'}>{c}</span>
                              {m && <span className="absolute inset-x-1 h-[2.5px] bg-slate-900" />}
                            </span>
                          );
                        })}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </aside>
        </div>
      )}
      {/* ENLARGED LIVE WALL CLOCK MODAL */}
      {clockZoomOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-xs flex items-center justify-center p-6"
          onClick={(e) => {
            if (e.target === e.currentTarget) setClockZoomOpen(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-7 shadow-xl text-center space-y-5"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#0284C7]">
                {isTimedMode ? 'Exam Wall Clock' : 'Practice Clock'}
              </span>
              <button
                type="button"
                onClick={() => setClockZoomOpen(false)}
                className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                aria-label="Close clock view"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex justify-center">
              <AnalogueWallClock
                durationSeconds={sectionDurationSeconds}
                elapsedSeconds={sectionElapsed}
                showTarget={isTimedMode}
                size={220}
              />
            </div>

            <div className="space-y-1">
              <div
                className={`font-mono text-2xl font-semibold tabular-nums ${
                  isFinalSweepActive ? 'text-amber-700' : 'text-slate-900'
                }`}
              >
                {isTimedMode
                  ? `${formatClockTime(remainingSeconds)} left`
                  : `${formatClockTime(sectionElapsed)} elapsed`}
              </div>
              <p className="text-xs text-slate-500">
                {isTimedMode
                  ? `Started at 9:00 · Red dot marks finish at ${endMinuteLabel}`
                  : 'No countdown limit on this set—take your time.'}
              </p>
            </div>

            <button
              type="button"
              onClick={() => setClockZoomOpen(false)}
              className="w-full rounded-xl bg-[#0284C7] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#0369A1] cursor-pointer"
            >
              Back to Question
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
