import { useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { ArrowLeft, RefreshCw, Volume2, VolumeX } from 'lucide-react';
import { auth, authFetch, logOut, signInWithGoogle } from './lib/firebase.ts';
import {
  clearCachedSession,
  flushOfflineAttempts,
  readCachedSession,
  type CachedSession,
} from './lib/offlineCache.ts';
import {
  awardDailyGoalBonusToken,
  awardSessionToken,
  loadArcadeState,
  recordArcadeScore,
  spendArcadeToken,
  updateArcadePreferences,
  type ArcadeState,
} from './lib/arcadeStore.ts';
import { playDoodleSound, unlockAudioContext } from './lib/doodleSoundFx.ts';
import { applyRouteSeo, DEFAULT_SEO_META, type RouteSeoMeta } from './lib/seo.ts';
import {
  destroyActiveTour,
  hasCompletedGettingStartedTour,
  launchGettingStartedTour,
} from './lib/gettingStartedTour.ts';
import {
  WorkspaceShell,
  type ParentTab,
  type WorkspaceView,
} from './components/WorkspaceShell.tsx';
import { ExpeditionHub } from './components/ExpeditionHub.tsx';
import { DecoderCodex } from './components/DecoderCodex.tsx';
import { GlitchForge } from './components/GlitchForge.tsx';
import { FocusArena } from './components/FocusArena.tsx';
import { GoofyArcade } from './components/GoofyArcade.tsx';
import { TutorLessonView } from './components/TutorLessonView.tsx';
import { WarwickshirePaperSimulator } from './components/WarwickshirePaperSimulator.tsx';
import { WordVaultView } from './components/WordVaultView.tsx';
import { GoofyFishIcon } from './components/DoodleBuddy.tsx';
import { LandingPage } from './components/LandingPage.tsx';
import type { ArcadeGameId } from './components/SubjectDoodles.tsx';
import { ParentPinModal } from './components/ParentPinModal.tsx';
import { ParentCopilotDashboard } from './components/ParentCopilotDashboard.tsx';
import type { CodexNodeMeta } from './data/codexCatalog.ts';
import type { TutorLessonGuide } from './data/tutorLessons.ts';
import type {
  CandidateProfileDTO,
  DomainCode,
  GlitchShardDTO,
  QuestionDTO,
  SkillMasteryDTO,
  SourceMode,
  VocabVaultCardDTO,
  WarwickshirePaperDTO,
} from './types/vanguard.ts';

interface HubPayload {
  profile: CandidateProfileDTO;
  vocabSummary?: { savedCount: number; dueCount: number; masteredCount: number };
  vocabCards?: VocabVaultCardDTO[];
  skillMastery: SkillMasteryDTO[];
  glitchShards: GlitchShardDTO[];
}

interface ActiveArenaSession {
  sessionId: string;
  mode: SourceMode;
  questions: QuestionDTO[];
  initialSnapshot?: CachedSession | null;
}

interface ActiveTutorLesson {
  skill: CodexNodeMeta;
  guide: TutorLessonGuide;
  exampleQuestion: QuestionDTO | null;
  returnTo: WorkspaceView;
}

const PARENT_TAB_TITLES: Record<ParentTab, string> = {
  OVERVIEW: 'Summary',
  HEATMAP: 'Topic Progress',
  PAPER_BRIDGE: 'Print & Scan',
  MILESTONES: '2027 Dates',
};

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [view, setView] = useState<WorkspaceView>('HUB');
  const [parentTab, setParentTab] = useState<ParentTab>('OVERVIEW');
  const [parentRefreshKey, setParentRefreshKey] = useState(0);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  const [hubData, setHubData] = useState<HubPayload | null>(null);
  const [loadingHub, setLoadingHub] = useState(false);
  const [hubError, setHubError] = useState<string | null>(null);
  const [launchingQuest, setLaunchingQuest] = useState(false);

  const [arenaSession, setArenaSession] = useState<ActiveArenaSession | null>(null);
  const [activeLesson, setActiveLesson] = useState<ActiveTutorLesson | null>(null);
  const [activePaper, setActivePaper] = useState<WarwickshirePaperDTO | null>(null);
  const [resumableSession, setResumableSession] = useState<CachedSession | null>(null);
  const [vocabCards, setVocabCards] = useState<VocabVaultCardDTO[]>([]);
  const [loadingVocab, setLoadingVocab] = useState(false);
  const [pinModalOpen, setPinModalOpen] = useState(false);
  const [parentToken, setParentToken] = useState<string | null>(null);
  const [arcadeState, setArcadeState] = useState<ArcadeState>(() => loadArcadeState('default'));
  const pendingTourRef = useRef(false);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser) {
        setArcadeState(loadArcadeState(nextUser.uid));
      } else {
        setHubData(null);
        setVocabCards([]);
        setParentToken(null);
        setArenaSession(null);
        setActiveLesson(null);
        setActivePaper(null);
        setResumableSession(null);
        setView('HUB');
        setSidebarCollapsed(false);
      }
    });
    return () => unsub();
  }, []);

  const loadHub = async () => {
    setLoadingHub(true);
    setHubError(null);
    try {
      await flushOfflineAttempts(async (payload) => {
        try {
          const r = await authFetch('/api/attempts', {
            method: 'POST',
            body: JSON.stringify(payload),
          });
          return r.ok;
        } catch {
          return false;
        }
      });

      const res = await authFetch('/api/hub');
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(
          typeof json?.error === 'string' && json.error
            ? json.error
            : 'Could not load your home page right now.',
        );
      }
      const nextHub = json as HubPayload;
      setHubData(nextHub);

      if (Array.isArray(nextHub.vocabCards)) {
        setVocabCards(nextHub.vocabCards);
      } else {
        const vocabRes = await authFetch('/api/vocab').catch(() => null);
        if (vocabRes && vocabRes.ok) {
          const vJson = await vocabRes.json().catch(() => ({ cards: [] }));
          if (Array.isArray(vJson.cards)) {
            setVocabCards(vJson.cards as VocabVaultCardDTO[]);
          }
        }
      }

      // Award a daily goal bonus token once per day when today's goal is reached
      if (user && nextHub.profile.dailyActiveSeconds >= nextHub.profile.dailyCapSeconds) {
        setArcadeState((prev) => {
          const result = awardDailyGoalBonusToken(user.uid, prev);
          if (result.awarded) {
            playDoodleSound('tokenChime', prev.soundMuted);
          }
          return result.next;
        });
      }

      const cached = await readCachedSession();
      const maxAgeMs = 48 * 60 * 60 * 1000;
      if (cached && cached.questions.length > 0 && Date.now() - cached.savedAt < maxAgeMs) {
        setResumableSession(cached);
      } else {
        setResumableSession(null);
      }
    } catch (err: unknown) {
      setHubError(
        err instanceof Error ? err.message : 'Unable to connect right now. Please try again.',
      );
    } finally {
      setLoadingHub(false);
    }
  };

  const refreshVocabVault = async () => {
    setLoadingVocab(true);
    try {
      const res = await authFetch('/api/vocab');
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.cards)) {
          setVocabCards(data.cards as VocabVaultCardDTO[]);
        }
      }
    } finally {
      setLoadingVocab(false);
    }
  };

  const handleSaveVocabWord = async (wordKey: string, sourcePassageTitle?: string) => {
    try {
      const res = await authFetch('/api/vocab/save', {
        method: 'POST',
        body: JSON.stringify({ wordKey, sourcePassageTitle }),
      });
      if (!res.ok) return;
      const data = await res.json();
      const savedCard = data.card as VocabVaultCardDTO | undefined;
      if (savedCard) {
        setVocabCards((prev) => {
          const exists = prev.some((c) => c.wordKey === savedCard.wordKey);
          return exists
            ? prev.map((c) => (c.wordKey === savedCard.wordKey ? savedCard : c))
            : [savedCard, ...prev];
        });
      }
    } catch {
      // ignore transient offline save errors cleanly
    }
  };

  const handleSeedStarterWords = async () => {
    try {
      const res = await authFetch('/api/vocab/seed-starters', {
        method: 'POST',
        body: JSON.stringify({}),
      });
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data.cards)) {
        setVocabCards(data.cards as VocabVaultCardDTO[]);
      }
    } catch {
      // ignore
    }
  };

  const handleReviewVocabWord = async (wordKey: string, isCorrect: boolean) => {
    try {
      const res = await authFetch('/api/vocab/review', {
        method: 'POST',
        body: JSON.stringify({ wordKey, isCorrect }),
      });
      if (!res.ok) return;
      const data = await res.json();
      const updated = data.card as VocabVaultCardDTO | undefined;
      if (updated) {
        setVocabCards((prev) =>
          prev.map((c) => (c.wordKey === updated.wordKey ? updated : c)),
        );
      }
    } catch {
      // ignore
    }
  };

  const launchLinkedPassage = async (groupId?: string) => {
    setLaunchingQuest(true);
    setHubError(null);
    try {
      const res = await authFetch('/api/passages/generate', {
        method: 'POST',
        body: JSON.stringify({ groupId: groupId ?? null }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not open this reading passage right now.');
      }
      if (!data.questions || data.questions.length === 0) {
        throw new Error('No reading passage questions found right now.');
      }
      setResumableSession(null);
      setArenaSession({
        sessionId: data.sessionId,
        mode: 'DIGITAL_DAILY',
        questions: data.questions,
      });
      navigateView('ARENA');
    } catch (err: unknown) {
      setHubError(err instanceof Error ? err.message : 'Could not open reading passage.');
    } finally {
      setLaunchingQuest(false);
    }
  };

  useEffect(() => {
    if (user) {
      loadHub();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  // Auto-launch the Driver.js Getting Started Guide once for first-time learners on Home,
  // or immediately when triggered from another screen via the sidebar.
  useEffect(() => {
    if (!user || view !== 'HUB') {
      destroyActiveTour();
      return;
    }
    if (!hubData) return;

    if (pendingTourRef.current) {
      pendingTourRef.current = false;
      const timerId = window.setTimeout(() => {
        launchGettingStartedTour({
          uid: user.uid,
          arcadeEnabled: arcadeState.arcadeEnabled,
          soundMuted: arcadeState.soundMuted,
        });
      }, 180);
      return () => window.clearTimeout(timerId);
    }

    if (!hasCompletedGettingStartedTour(user.uid)) {
      const timerId = window.setTimeout(() => {
        launchGettingStartedTour({
          uid: user.uid,
          arcadeEnabled: arcadeState.arcadeEnabled,
          soundMuted: arcadeState.soundMuted,
        });
      }, 550);
      return () => window.clearTimeout(timerId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, view, hubData]);

  useEffect(() => {
    return () => {
      destroyActiveTour();
    };
  }, []);

  useEffect(() => {
    let meta: RouteSeoMeta = DEFAULT_SEO_META;
    if (user) {
      switch (view) {
        case 'HUB':
          meta = {
            title: 'Home – Vanguard 11+ Warwickshire Exam Prep',
            description:
              'Track daily Warwickshire 11+ goals, start adaptive practice sets, and build readiness across English, Verbal Reasoning, Maths, and Shapes.',
          };
          break;
        case 'ARENA':
          meta = {
            title: 'Practice Arena – Vanguard 11+ GL Answer Sheet',
            description:
              'Solve timed Warwickshire GL Assessment 11+ questions with realistic horizontal-strike OMR ergonomics and guided Socratic hints.',
          };
          break;
        case 'PAPER':
          meta = {
            title: '4-Section Timed Mock Paper – Vanguard 11+',
            description:
              'Sit a realistic 4-section Warwickshire GL Assessment mini-paper covering English, Verbal Reasoning, Maths, and Non-Verbal Reasoning.',
          };
          break;
        case 'CODEX':
          meta = {
            title: '48-Skill Guide – Vanguard 11+ Warwickshire Prep',
            description:
              'Explore all 48 Warwickshire GL 11+ skills with step-by-step tutor lessons, worked examples, and targeted topic drills.',
          };
          break;
        case 'LESSON':
          meta = {
            title: `${activeLesson?.skill.name ?? 'Tutor Lesson'} – Vanguard 11+`,
            description:
              'Step-by-step Warwickshire 11+ tutor guide with clear exam tricks, worked examples, and practice questions.',
          };
          break;
        case 'FORGE':
          meta = {
            title: 'Fix-It List – Spaced Repetition | Vanguard 11+',
            description:
              'Turn tricky 11+ mistakes into lasting mastery with spaced-repetition sibling retries tailored to Warwickshire GL Assessment.',
          };
          break;
        case 'VAULT':
          meta = {
            title: '11+ Word Vault – Vocabulary Flash Drills | Vanguard 11+',
            description:
              'Master high-frequency GL Assessment 11+ vocabulary words, synonyms, and antonyms with 1-minute spaced recall flash drills.',
          };
          break;
        case 'ARCADE':
          meta = {
            title: 'Goofy Arcade – 11+ Study-Break Games | Vanguard 11+',
            description:
              'Spend earned daily practice tokens on 6 sketchbook mini-games featuring quick 11+ mental maths, vocabulary, and puzzle boosts.',
          };
          break;
        case 'PARENT':
          meta = {
            title: `Parent View (${PARENT_TAB_TITLES[parentTab]}) – Vanguard 11+`,
            description:
              'Monitor Warwickshire 11+ mastery heatmaps, print authentic A4 GL mock booklets and OMR sheets, scan answers, and track 2027 dates.',
          };
          break;
      }
    }
    applyRouteSeo(meta);
  }, [user, view, parentTab, activeLesson]);

  const handleStartGettingStartedTour = () => {
    if (!user || !hubData) return;
    if (view !== 'HUB') {
      pendingTourRef.current = true;
      navigateView('HUB');
      return;
    }
    window.requestAnimationFrame(() => {
      launchGettingStartedTour({
        uid: user.uid,
        arcadeEnabled: arcadeState.arcadeEnabled,
        soundMuted: arcadeState.soundMuted,
      });
    });
  };

  const handleGoogleSignIn = async () => {
    setAuthError(null);
    try {
      await signInWithGoogle();
    } catch (err: unknown) {
      setAuthError(
        err instanceof Error ? err.message : 'Sign-in was cancelled. Please try again.',
      );
    }
  };

  const navigateView = (next: WorkspaceView) => {
    setView(next);
    // Auto-slim sidebar into icon rail during Practice or 4-Section Exam Paper for maximum reading space
    setSidebarCollapsed(next === 'ARENA' || next === 'PAPER');
  };

  const launchQuest = async (params: {
    mode: SourceMode;
    count: number;
    domainFilter?: DomainCode | null;
    archetypeFilter?: string | null;
    specificQuestionIds?: string[];
    excludeQuestionIds?: string[];
  }) => {
    setLaunchingQuest(true);
    setHubError(null);
    try {
      const res = await authFetch('/api/quests/generate', {
        method: 'POST',
        body: JSON.stringify(params),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not start practice right now.');
      }
      if (!data.questions || data.questions.length === 0) {
        throw new Error('No questions found for this topic yet.');
      }
      setResumableSession(null);
      setArenaSession({
        sessionId: data.sessionId,
        mode: data.mode,
        questions: data.questions,
      });
      navigateView('ARENA');
    } catch (err: unknown) {
      setHubError(err instanceof Error ? err.message : 'Could not open practice.');
    } finally {
      setLaunchingQuest(false);
    }
  };

  const handleStartOrResumePractice = () => {
    if (arenaSession) {
      navigateView('ARENA');
      return;
    }
    if (resumableSession) {
      setArenaSession({
        sessionId: resumableSession.sessionId,
        mode: resumableSession.mode,
        questions: resumableSession.questions,
        initialSnapshot: resumableSession,
      });
      setResumableSession(null);
      navigateView('ARENA');
      return;
    }
    const dailyCount = hubData?.profile.activeSeason === 4 ? 5 : 8;
    launchQuest({ mode: 'DIGITAL_DAILY', count: dailyCount });
  };

  const handleOpenParent = () => {
    if (parentToken) {
      navigateView('PARENT');
    } else {
      setPinModalOpen(true);
    }
  };

  const handleLockParent = () => {
    setParentToken(null);
    navigateView('HUB');
    loadHub();
  };

  const openTutorLesson = async (skillCode: string, returnTo: WorkspaceView = 'HUB') => {
    setLaunchingQuest(true);
    setHubError(null);
    try {
      const res = await authFetch('/api/tutor/lesson', {
        method: 'POST',
        body: JSON.stringify({ skillCode }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not open this tutor lesson right now.');
      }
      setActiveLesson({
        skill: data.skill,
        guide: data.guide,
        exampleQuestion: data.exampleQuestion ?? null,
        returnTo,
      });
      navigateView('LESSON');
    } catch (err: unknown) {
      setHubError(err instanceof Error ? err.message : 'Could not open tutor lesson.');
    } finally {
      setLaunchingQuest(false);
    }
  };

  const launchWarwickshirePaper = async () => {
    setLaunchingQuest(true);
    setHubError(null);
    try {
      const res = await authFetch('/api/paper/generate', {
        method: 'POST',
        body: JSON.stringify({}),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not start the Warwickshire mini-paper right now.');
      }
      setActivePaper(data as WarwickshirePaperDTO);
      navigateView('PAPER');
    } catch (err: unknown) {
      setHubError(err instanceof Error ? err.message : 'Could not prepare the practice paper.');
    } finally {
      setLaunchingQuest(false);
    }
  };

  const handleSessionCompleted = (completedSessionId: string): boolean => {
    if (!user) return false;
    const { next, awarded } = awardSessionToken(user.uid, arcadeState, completedSessionId, 1);
    if (awarded) {
      setArcadeState(next);
    }
    return awarded;
  };

  const handlePaperCompleted = (paperId: string): boolean => {
    if (!user) return false;
    const { next, awarded } = awardSessionToken(user.uid, arcadeState, `paper:${paperId}`, 2);
    if (awarded) {
      setArcadeState(next);
    }
    return awarded;
  };

  const handleSpendToken = (): boolean => {
    if (!user) return false;
    const { next, ok } = spendArcadeToken(user.uid, arcadeState);
    if (ok) {
      setArcadeState(next);
    }
    return ok;
  };

  const handleRecordArcadeScore = (gameId: ArcadeGameId, score: number): boolean => {
    if (!user) return false;
    const { next, isNewBest } = recordArcadeScore(user.uid, arcadeState, gameId, score);
    if (isNewBest) {
      setArcadeState(next);
    }
    return isNewBest;
  };

  const handleToggleArcadeMute = () => {
    if (!user) return;
    const nextMuted = !arcadeState.soundMuted;
    if (!nextMuted) {
      unlockAudioContext();
      playDoodleSound('pencilTap', false);
    }
    setArcadeState((prev) =>
      updateArcadePreferences(user.uid, prev, { soundMuted: nextMuted }),
    );
  };

  const handleToggleArcadeEnabled = (enabled: boolean) => {
    if (!user) return;
    setArcadeState((prev) => updateArcadePreferences(user.uid, prev, { arcadeEnabled: enabled }));
  };

  if (!authReady) {
    return (
      <div className="min-h-screen student-sketchbook-bg text-slate-700 flex items-center justify-center">
        <div className="sketch-card rounded-2xl px-6 py-4 text-sm font-semibold">
          Opening Vanguard 11+...
        </div>
      </div>
    );
  }

  // Redesigned Sketchbook + Parent Editorial Landing Page
  if (!user) {
    return <LandingPage onSignIn={handleGoogleSignIn} authError={authError} />;
  }

  const readyFixCount = hubData?.glitchShards.filter((s) => s.isUnlocked).length ?? 0;
  const savedWordKeys = new Set(vocabCards.map((c) => c.wordKey));
  const vocabSummaryLive = {
    savedCount: vocabCards.length || hubData?.vocabSummary?.savedCount || 0,
    dueCount:
      vocabCards.length > 0
        ? vocabCards.filter((c) => c.isDue).length
        : (hubData?.vocabSummary?.dueCount ?? 0),
    masteredCount:
      vocabCards.length > 0
        ? vocabCards.filter((c) => c.mastered).length
        : (hubData?.vocabSummary?.masteredCount ?? 0),
  };

  const breadcrumb =
    view === 'HUB'
      ? 'Home'
      : view === 'CODEX'
        ? 'Skill Guide'
        : view === 'LESSON'
          ? `Tutor Lesson / ${activeLesson?.skill.name ?? 'Skill'}`
          : view === 'PAPER'
            ? 'Warwickshire GL 4-Section Mini-Paper'
            : view === 'FORGE'
              ? 'Fix-It List'
              : view === 'VAULT'
                ? 'Word Vault'
                : view === 'ARCADE'
                  ? 'Goofy Arcade'
                  : view === 'ARENA'
                    ? arenaSession?.mode === 'AIRLOCK_RAID'
                      ? 'Practice / Timed Exam'
                      : arenaSession?.mode === 'GLITCH_FORGE'
                        ? 'Practice / Fix-It Retry'
                        : 'Practice / Daily Set'
                    : `Parent / ${PARENT_TAB_TITLES[parentTab]}`;

  const studentSoundToggle = (
    <button
      type="button"
      data-tour="sound-toggle"
      onClick={handleToggleArcadeMute}
      aria-pressed={!arcadeState.soundMuted}
      aria-label={arcadeState.soundMuted ? 'Unmute study and game sounds' : 'Mute study and game sounds'}
      title={arcadeState.soundMuted ? 'Sound muted — tap to turn on' : 'Gentle study sounds on — tap to mute'}
      className="sketch-btn-secondary inline-flex items-center justify-center gap-1.5 rounded-xl px-3 min-h-[40px] text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
    >
      {arcadeState.soundMuted ? (
        <VolumeX className="w-4 h-4 text-slate-500 shrink-0" />
      ) : (
        <Volume2 className="w-4 h-4 text-[#0284C7] shrink-0" />
      )}
      <span className="hidden sm:inline">{arcadeState.soundMuted ? 'Muted' : 'Sound On'}</span>
    </button>
  );

  const topBarRight =
    view === 'PARENT' ? (
      <button
        type="button"
        onClick={() => setParentRefreshKey((k) => k + 1)}
        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
      >
        <RefreshCw className="w-3.5 h-3.5" />
        <span>Refresh</span>
      </button>
    ) : view === 'ARENA' ? (
      <div className="flex items-center gap-2">
        {studentSoundToggle}
        <button
          type="button"
          onClick={async () => {
            await clearCachedSession();
            setArenaSession(null);
            navigateView('HUB');
            loadHub();
          }}
          className="sketch-btn-secondary inline-flex items-center gap-1.5 rounded-xl px-3.5 min-h-[40px] text-xs font-semibold cursor-pointer whitespace-nowrap"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>End Session</span>
        </button>
      </div>
    ) : view === 'PAPER' ? (
      <div className="flex items-center gap-2">
        {studentSoundToggle}
        <button
          type="button"
          onClick={() => {
            setActivePaper(null);
            navigateView('HUB');
            loadHub();
          }}
          className="sketch-btn-secondary inline-flex items-center gap-1.5 rounded-xl px-3.5 min-h-[40px] text-xs font-semibold cursor-pointer whitespace-nowrap"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Leave Paper</span>
        </button>
      </div>
    ) : (
      <div className="flex items-center gap-2.5 sm:gap-3 whitespace-nowrap">
        {hubData && (
          <div className="flex items-center gap-2.5 sm:gap-3 text-xs font-mono tabular-nums text-slate-700">
            <span className="hidden md:inline">{hubData.profile.streakDays}-day streak</span>
            {arcadeState.arcadeEnabled && (
              <>
                <span aria-hidden="true" className="hidden md:inline text-slate-300">·</span>
                <button
                  type="button"
                  onClick={() => navigateView('ARCADE')}
                  className="inline-flex items-center gap-1.5 font-semibold text-amber-900 hover:text-[#0284C7] cursor-pointer min-h-[40px]"
                  title="Open Goofy Arcade"
                >
                  <GoofyFishIcon size={18} />
                  <span>
                    {arcadeState.tokens} token{arcadeState.tokens === 1 ? '' : 's'}
                  </span>
                </button>
              </>
            )}
          </div>
        )}
        {studentSoundToggle}
      </div>
    );

  return (
    <>
      <WorkspaceShell
        view={view}
        parentTab={parentTab}
        parentUnlocked={Boolean(parentToken)}
        hasActivePractice={Boolean(arenaSession)}
        profile={hubData?.profile ?? null}
        readyFixCount={readyFixCount}
        vocabDueCount={vocabSummaryLive.dueCount}
        arcadeEnabled={arcadeState.arcadeEnabled}
        arcadeTokens={arcadeState.tokens}
        launchingQuest={launchingQuest}
        collapsed={sidebarCollapsed}
        onToggleCollapsed={() => setSidebarCollapsed((c) => !c)}
        onNavigateView={(next) => {
          navigateView(next);
          if (next === 'HUB') loadHub();
          if (next === 'VAULT') refreshVocabVault();
        }}
        onSelectParentTab={(tab) => {
          setParentTab(tab);
          navigateView('PARENT');
        }}
        onOpenParentGate={handleOpenParent}
        onLockParent={handleLockParent}
        onStartPractice={handleStartOrResumePractice}
        onStartTour={hubData ? handleStartGettingStartedTour : undefined}
        onSignOut={() => logOut()}
        breadcrumb={breadcrumb}
        topBarRight={topBarRight}
      >
        {hubError && (
          <div className="no-print mx-auto max-w-[1120px] px-6 pt-6">
            <div className="rounded-xl border-2 border-red-300 bg-red-50 px-4 py-3 text-xs text-red-700 flex items-center justify-between gap-4">
              <span>{hubError}</span>
              <div className="flex items-center gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() => setHubError(null)}
                  className="font-medium text-red-800 hover:underline cursor-pointer"
                >
                  Dismiss
                </button>
                {view !== 'PARENT' && (
                  <button
                    type="button"
                    onClick={loadHub}
                    className="font-semibold text-red-900 hover:underline cursor-pointer"
                  >
                    Try again
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {view === 'ARENA' && arenaSession ? (
          <FocusArena
            key={arenaSession.sessionId}
            sessionId={arenaSession.sessionId}
            mode={arenaSession.mode}
            activeSeason={hubData?.profile.activeSeason ?? 1}
            questions={arenaSession.questions}
            initialSnapshot={arenaSession.initialSnapshot}
            arcadeEnabled={arcadeState.arcadeEnabled}
            soundMuted={arcadeState.soundMuted}
            savedWordKeys={savedWordKeys}
            onSaveVocabWord={handleSaveVocabWord}
            onSessionCompleted={handleSessionCompleted}
            onOpenArcade={() => {
              setArenaSession(null);
              navigateView('ARCADE');
              loadHub();
            }}
            onFinishSession={() => {
              setArenaSession(null);
              navigateView('HUB');
              loadHub();
            }}
          />
        ) : view === 'LESSON' && activeLesson ? (
          <TutorLessonView
            key={activeLesson.skill.code}
            skill={activeLesson.skill}
            guide={activeLesson.guide}
            exampleQuestion={activeLesson.exampleQuestion}
            mastery={hubData?.skillMastery.find((m) => m.skillCode === activeLesson.skill.code)}
            busy={launchingQuest}
            soundMuted={arcadeState.soundMuted}
            savedWordKeys={savedWordKeys}
            onSaveVocabWord={handleSaveVocabWord}
            onStartSkillDrill={(skillCode) => {
              const exId = activeLesson.exampleQuestion?.id;
              setActiveLesson(null);
              launchQuest({
                mode: 'DIGITAL_DAILY',
                count: 5,
                archetypeFilter: skillCode,
                excludeQuestionIds: exId ? [exId] : undefined,
              });
            }}
            onBack={() => {
              const target = activeLesson.returnTo;
              setActiveLesson(null);
              navigateView(target);
            }}
          />
        ) : view === 'PAPER' && activePaper ? (
          <WarwickshirePaperSimulator
            key={activePaper.paperId}
            paper={activePaper}
            activeSeason={hubData?.profile.activeSeason ?? 1}
            arcadeEnabled={arcadeState.arcadeEnabled}
            soundMuted={arcadeState.soundMuted}
            onPaperCompleted={handlePaperCompleted}
            onOpenTutorLesson={(skillCode) => {
              setActivePaper(null);
              loadHub();
              openTutorLesson(skillCode, 'HUB');
            }}
            onOpenArcade={() => {
              setActivePaper(null);
              navigateView('ARCADE');
              loadHub();
            }}
            onExit={() => {
              setActivePaper(null);
              navigateView('HUB');
              loadHub();
            }}
          />
        ) : view === 'VAULT' ? (
          <WordVaultView
            cards={vocabCards}
            loading={loadingVocab}
            soundMuted={arcadeState.soundMuted}
            arcadeEnabled={arcadeState.arcadeEnabled}
            onSaveWord={handleSaveVocabWord}
            onSeedStarters={handleSeedStarterWords}
            onReviewWord={handleReviewVocabWord}
            onDrillCompleted={handleSessionCompleted}
            onOpenArcade={() => navigateView('ARCADE')}
            onStartLinkedPassage={() => launchLinkedPassage()}
          />
        ) : view === 'ARCADE' && arcadeState.arcadeEnabled ? (
          <GoofyArcade
            arcadeState={arcadeState}
            onSpendToken={handleSpendToken}
            onRecordScore={handleRecordArcadeScore}
            onToggleMute={handleToggleArcadeMute}
            onBackToStudy={() => {
              navigateView('HUB');
              loadHub();
            }}
          />
        ) : view === 'PARENT' && parentToken ? (
          <ParentCopilotDashboard
            parentToken={parentToken}
            activeTab={parentTab}
            onChangeTab={setParentTab}
            refreshKey={parentRefreshKey}
            arcadeEnabled={arcadeState.arcadeEnabled}
            arcadeRunsPlayed={arcadeState.totalRunsPlayed}
            onToggleArcadeEnabled={handleToggleArcadeEnabled}
            onExitParent={() => {
              navigateView('HUB');
              loadHub();
            }}
            onConfigUpdated={loadHub}
            onParentTokenUpdated={(nextToken) => setParentToken(nextToken)}
            onParentSessionExpired={() => {
              setParentToken(null);
              setPinModalOpen(true);
            }}
            onDrillArchetype={(archetypeCode) =>
              launchQuest({ mode: 'DIGITAL_DAILY', count: 4, archetypeFilter: archetypeCode })
            }
            onOpenTutorLesson={(archetypeCode) => openTutorLesson(archetypeCode, 'PARENT')}
          />
        ) : loadingHub && !hubData ? (
          <div className="mx-auto max-w-[1120px] px-6 py-8 space-y-8">
            <div className="h-64 rounded-2xl bg-white border-2 border-slate-300 animate-pulse" />
            <div className="grid grid-cols-1 md:grid-cols-4 gap-5">
              {[1, 2, 3, 4].map((i) => (
                <div
                  key={i}
                  className="h-64 rounded-2xl bg-white border-2 border-slate-300 animate-pulse"
                />
              ))}
            </div>
          </div>
        ) : hubData ? (
          <>
            {view === 'HUB' && (
              <ExpeditionHub
                profile={hubData.profile}
                skillMastery={hubData.skillMastery}
                glitchShards={hubData.glitchShards}
                vocabSummary={vocabSummaryLive}
                busy={launchingQuest}
                resumableSession={resumableSession}
                arcadeEnabled={arcadeState.arcadeEnabled}
                arcadeTokens={arcadeState.tokens}
                onResumeSession={() => {
                  if (!resumableSession) return;
                  setArenaSession({
                    sessionId: resumableSession.sessionId,
                    mode: resumableSession.mode,
                    questions: resumableSession.questions,
                    initialSnapshot: resumableSession,
                  });
                  setResumableSession(null);
                  navigateView('ARENA');
                }}
                onDismissResumable={async () => {
                  await clearCachedSession();
                  setResumableSession(null);
                }}
                onStartDailyQuest={() =>
                  launchQuest({
                    mode: 'DIGITAL_DAILY',
                    count: hubData.profile.activeSeason === 4 ? 5 : 8,
                  })
                }
                onStartLinkedPassage={() => launchLinkedPassage()}
                onStartAirlockRaid={(count: 8 | 16) =>
                  launchQuest({ mode: 'AIRLOCK_RAID', count })
                }
                onStartWarwickshirePaper={launchWarwickshirePaper}
                onOpenTutorLesson={(skillCode) => openTutorLesson(skillCode, 'HUB')}
                onStartGuildQuest={(domain) =>
                  launchQuest({ mode: 'DIGITAL_DAILY', count: 6, domainFilter: domain })
                }
                onOpenCodex={() => navigateView('CODEX')}
                onOpenForge={() => navigateView('FORGE')}
                onOpenWordVault={() => {
                  navigateView('VAULT');
                  refreshVocabVault();
                }}
                onOpenArcade={() => navigateView('ARCADE')}
                onStartTour={handleStartGettingStartedTour}
              />
            )}

            {view === 'CODEX' && (
              <DecoderCodex
                skillMastery={hubData.skillMastery}
                onOpenTutorLesson={(skillCode) => openTutorLesson(skillCode, 'CODEX')}
                onDrillArchetype={(archetypeCode) =>
                  launchQuest({ mode: 'DIGITAL_DAILY', count: 4, archetypeFilter: archetypeCode })
                }
              />
            )}

            {view === 'FORGE' && (
              <GlitchForge
                shards={hubData.glitchShards}
                busy={launchingQuest}
                onLaunchForgeRun={(questionIds) =>
                  launchQuest({
                    mode: 'GLITCH_FORGE',
                    count: questionIds?.length || 5,
                    specificQuestionIds: questionIds,
                  })
                }
              />
            )}
          </>
        ) : null}
      </WorkspaceShell>

      {pinModalOpen && (
        <ParentPinModal
          onUnlocked={(token) => {
            setParentToken(token);
            setPinModalOpen(false);
            setParentTab('OVERVIEW');
            navigateView('PARENT');
          }}
          onClose={() => setPinModalOpen(false)}
        />
      )}
    </>
  );
}
