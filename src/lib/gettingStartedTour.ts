import { driver, type DriveStep, type Driver } from 'driver.js';
import 'driver.js/dist/driver.css';
import { playDoodleSound } from './doodleSoundFx.ts';

const TOUR_STORAGE_PREFIX = 'vanguard11_getting_started_v1_';

let activeDriver: Driver | null = null;

export function hasCompletedGettingStartedTour(uid: string): boolean {
  if (typeof window === 'undefined') return true;
  try {
    return window.localStorage.getItem(`${TOUR_STORAGE_PREFIX}${uid}`) === 'done';
  } catch {
    return true;
  }
}

export function markGettingStartedTourCompleted(uid: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(`${TOUR_STORAGE_PREFIX}${uid}`, 'done');
  } catch {
    // Ignore storage quota / private mode errors
  }
}

export function destroyActiveTour(): void {
  if (activeDriver) {
    try {
      activeDriver.destroy();
    } catch {
      // Ignore cleanup edge errors
    }
    activeDriver = null;
  }
}

function findVisibleElement(selector: string): Element | undefined {
  if (typeof document === 'undefined') return undefined;
  const el = document.querySelector(selector);
  if (!el) return undefined;
  const rect = el.getBoundingClientRect();
  if (rect.width === 0 || rect.height === 0) return undefined;
  return el;
}

export interface GettingStartedTourOptions {
  uid: string;
  arcadeEnabled: boolean;
  soundMuted: boolean;
  onFinish?: () => void;
}

export function launchGettingStartedTour({
  uid,
  arcadeEnabled,
  soundMuted,
  onFinish,
}: GettingStartedTourOptions): Driver | null {
  if (typeof window === 'undefined') return null;

  destroyActiveTour();

  const prefersReducedMotion =
    window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const stepWithOptionalTarget = (
    selector: string,
    title: string,
    description: string,
    side: 'top' | 'bottom' | 'left' | 'right' = 'bottom',
  ): DriveStep => {
    const el = findVisibleElement(selector);
    return el
      ? {
          element: el,
          popover: {
            title,
            description,
            side,
            align: 'center',
          },
        }
      : {
          popover: {
            title,
            description,
          },
        };
  };

  const steps: DriveStep[] = [
    {
      popover: {
        title: 'Welcome to Vanguard 11+!',
        description:
          'Your personal Warwickshire GL 11+ tutor. Let’s take a quick 30-second tour so you know where to learn, practise, and earn doodle rewards.',
      },
    },
    stepWithOptionalTarget(
      '[data-tour="hero-actions"]',
      'Start Here Every Day',
      'Tap Start Today’s Practice for a calm daily mix, or choose Timed Exam Mode to practise with the exam wall clock and British voice announcements.',
      'bottom',
    ),
    stepWithOptionalTarget(
      '[data-tour="study-plan"]',
      'Today’s 3-Step Tutor Plan',
      'Step 1 teaches a 2-minute GL method with a worked example, Step 2 practises the mix (or Fix-It retries), and Step 3 checks exam stamina with a 4-Section Mini-Paper.',
      'top',
    ),
    stepWithOptionalTarget(
      '[data-tour="readiness-bars"]',
      'Official 50 / 25 / 25 Readiness',
      'Tracks the real Warwickshire GL exam weighting: 50% English & Verbal Reasoning, 25% Maths, and 25% Shapes & 3D Spatial across all 48 skills.',
      'top',
    ),
    stepWithOptionalTarget(
      '[data-tour="study-tools"]',
      arcadeEnabled ? 'Fix-It List, Skill Guide & Goofy Arcade' : 'Fix-It List & Skill Guide',
      arcadeEnabled
        ? 'Tricky questions land in your Fix-It List for double points, shortcuts live in the Skill Guide, and finishing practice wins tokens for Goofy Arcade mini-games!'
        : 'Tricky questions land in your Fix-It List for double points, and quick one-line shortcuts live in the Skill Guide.',
      'top',
    ),
    stepWithOptionalTarget(
      '[data-tour="subject-cards"]',
      'Pick Any Subject',
      'Want to focus on just one area? Jump straight into English, Verbal Reasoning, Maths, or Shapes & 3D Spatial anytime.',
      'top',
    ),
    stepWithOptionalTarget(
      '[data-tour="sound-toggle"]',
      'Gentle Sounds & Parent View',
      'Toggle gentle study sounds on or off here (active timed exam sections stay quiet automatically). Parents can open Parent View in the sidebar for progress heatmaps and printable A4 sheets.',
      'bottom',
    ),
  ];

  let stepIndex = 0;

  const tour = driver({
    showProgress: true,
    animate: !prefersReducedMotion,
    smoothScroll: true,
    allowClose: true,
    allowKeyboardControl: true,
    stagePadding: 10,
    stageRadius: 16,
    overlayColor: '#0F172A',
    overlayOpacity: 0.54,
    popoverClass: 'vanguard-tour-popover',
    popoverOffset: 14,
    nextBtnText: 'Next →',
    prevBtnText: '← Back',
    doneBtnText: 'Let’s Go!',
    progressText: '{{current}} of {{total}}',
    steps,
    onHighlightStarted: () => {
      if (stepIndex > 0) {
        playDoodleSound('pencilTap', soundMuted);
      }
      stepIndex += 1;
    },
    onDestroyed: () => {
      markGettingStartedTourCompleted(uid);
      if (activeDriver === tour) {
        activeDriver = null;
      }
      onFinish?.();
    },
  });

  activeDriver = tour;
  tour.drive();
  return tour;
}
