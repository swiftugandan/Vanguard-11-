import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Heart,
  Play,
  RotateCcw,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { ArcadeState } from '../lib/arcadeStore.ts';
import { playDoodleSound } from '../lib/doodleSoundFx.ts';
import { DoodleBuddy, GoofyFishIcon } from './DoodleBuddy.tsx';
import {
  CrabSplatCanvas,
  EraserBounceCanvas,
  FlappyFishCanvas,
  type ArcadeHudState,
  type CanvasGameProps,
} from './GoofyBrainGames.tsx';
import { ArcadeGameDoodle, type ArcadeGameId } from './SubjectDoodles.tsx';

interface GoofyArcadeProps {
  arcadeState: ArcadeState;
  onSpendToken: () => boolean;
  onRecordScore: (gameId: ArcadeGameId, score: number) => boolean;
  onToggleMute: () => void;
  onBackToStudy: () => void;
}

type GamePhase = 'TITLE_MENU' | 'PLAYING' | 'ROUND_SUMMARY';
type ArcadeCategory = 'CLASSIC' | 'BRAIN_BOOST';
type LobbyFilter = 'ALL' | ArcadeCategory;

interface GameCatalogItem {
  id: ArcadeGameId;
  title: string;
  category: ArcadeCategory;
  brainNote?: string;
  controlLabel: string;
  tagline: string;
  howToPlay: string;
  durationLabel: string;
}

const ARCADE_GAMES: GameCatalogItem[] = [
  {
    id: 'eraserBounce',
    title: 'Eraser Bounce Climb',
    category: 'BRAIN_BOOST',
    brainNote: '11+ Mental Maths',
    controlLabel: 'Slide / Arrow Keys',
    tagline: 'Boing up a sketchbook tower and land on golden 11+ Maths boost pads to skyrocket!',
    howToPlay:
      'Steer with mouse, finger, or Left/Right arrows. Bounce on the right yellow Maths answer pad for a giant rocket boost!',
    durationLabel: '45 sec climb',
  },
  {
    id: 'crabSplat',
    title: 'Ink Splat Whack-a-Crab',
    category: 'BRAIN_BOOST',
    brainNote: '11+ Vocab & Numbers',
    controlLabel: 'Tap / Click / Keys 1–9',
    tagline: 'Splat cheeky inkpot crabs holding matching 11+ synonyms, antonyms, or multiples!',
    howToPlay:
      'Watch the target rule above the inkpots and tap matching crabs (or press keys 1–9). Golden crowned crabs are always a free bonus!',
    durationLabel: '45 sec splash',
  },
  {
    id: 'flappyFish',
    title: 'Flappy Goofy Fish',
    category: 'BRAIN_BOOST',
    brainNote: '11+ Sequences & VR',
    controlLabel: 'Tap / Click / Space',
    tagline: 'Flap our goofy fish through giant pencils and dive through the right 11+ answer gate!',
    howToPlay:
      'Tap anywhere or press Space to flap. Read the puzzle above and swim through the matching top or bottom answer bubble!',
    durationLabel: '45 sec swim',
  },
  {
    id: 'bubblePop',
    title: 'Doodle Bubble Pop',
    category: 'CLASSIC',
    controlLabel: 'Tap / Click / Swipe',
    tagline: 'Pop floating doodle bubbles, chain rainbow shockwaves, and dodge grumpy ink blobs!',
    howToPlay:
      'Tap, click, or swipe across floating bubbles to pop them! Pop gold Star Bubbles to burst every bubble nearby, and avoid spiky purple ink blobs.',
    durationLabel: '45 sec pop',
  },
  {
    id: 'fishFlop',
    title: 'Fish Flop Catch',
    category: 'CLASSIC',
    controlLabel: 'Slide / Tap / Arrows',
    tagline: 'Zoom your stick figure net to catch flying goofy fish and dodge soggy boots!',
    howToPlay: 'Move your mouse, drag your finger, or use Left/Right arrows to catch fish.',
    durationLabel: '45 sec splash',
  },
  {
    id: 'paperPlane',
    title: 'Paper Plane Fling',
    category: 'CLASSIC',
    controlLabel: 'Drag & Release',
    tagline: 'Pull back like a slingshot and swoop through floating star rings!',
    howToPlay: 'Drag backwards from the stick figure to aim, then let go! You get 5 throws.',
    durationLabel: '5 throws',
  },
];

// ============================================================================
// SHARED SKETCHBOOK CANVAS HELPERS
// ============================================================================
function drawNotebookPaper(ctx: CanvasRenderingContext2D, w: number, h: number) {
  ctx.fillStyle = '#FDFBF4';
  ctx.fillRect(0, 0, w, h);

  // Subtle horizontal notebook lines
  ctx.strokeStyle = 'rgba(147, 197, 253, 0.35)';
  ctx.lineWidth = 1;
  for (let y = 34; y < h; y += 26) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  // Red notebook margin line
  ctx.strokeStyle = 'rgba(251, 113, 133, 0.45)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(46, 0);
  ctx.lineTo(46, h);
  ctx.stroke();
}

function drawStickFigure(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  opts: {
    runPhase?: number;
    airborne?: boolean;
    tumbleAngle?: number;
    armsUp?: boolean;
    facingLeft?: boolean;
  } = {},
) {
  ctx.save();
  ctx.translate(x, y);
  if (opts.tumbleAngle) {
    ctx.rotate(opts.tumbleAngle);
  }
  if (opts.facingLeft) {
    ctx.scale(-1, 1);
  }

  ctx.strokeStyle = '#1E293B';
  ctx.fillStyle = '#FFFFFF';
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const stride = opts.airborne ? 0.85 : Math.sin(opts.runPhase ?? 0);

  // Head
  ctx.beginPath();
  ctx.arc(0, -40, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Goofy eyes + smile
  ctx.fillStyle = '#1E293B';
  ctx.beginPath();
  ctx.arc(3.5, -41.5, 1.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(-1.5, -41.5, 1.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.arc(1.5, -37.5, 3.8, 0.1 * Math.PI, 0.85 * Math.PI);
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.lineWidth = 3.2;

  // Torso
  ctx.beginPath();
  ctx.moveTo(0, -30);
  ctx.lineTo(0, -12);
  ctx.stroke();

  // Arms
  ctx.beginPath();
  if (opts.armsUp) {
    ctx.moveTo(0, -24);
    ctx.lineTo(-14, -36);
    ctx.moveTo(0, -24);
    ctx.lineTo(14, -36);
  } else {
    ctx.moveTo(0, -24);
    ctx.lineTo(12 * stride, -17);
    ctx.moveTo(0, -24);
    ctx.lineTo(-12 * stride, -17);
  }
  ctx.stroke();

  // Legs
  ctx.beginPath();
  ctx.moveTo(0, -12);
  ctx.lineTo(12 * stride, 0);
  ctx.moveTo(0, -12);
  ctx.lineTo(-12 * stride, 0);
  ctx.stroke();

  ctx.restore();
}

function drawGoofyFish(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  fill: string,
  angle = 0,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 2.4;
  ctx.lineJoin = 'round';

  // Tail
  ctx.fillStyle = '#38BDF8';
  ctx.beginPath();
  ctx.moveTo(-r * 0.85, 0);
  ctx.lineTo(-r * 1.55, -r * 0.55);
  ctx.lineTo(-r * 1.35, 0);
  ctx.lineTo(-r * 1.55, r * 0.55);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Body
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.ellipse(0, 0, r, r * 0.68, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Big goofy eye
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(r * 0.42, -r * 0.14, r * 0.28, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#1E293B';
  ctx.beginPath();
  ctx.arc(r * 0.48, -r * 0.14, r * 0.11, 0, Math.PI * 2);
  ctx.fill();

  // Smile
  ctx.beginPath();
  ctx.arc(r * 0.35, r * 0.16, r * 0.26, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.lineWidth = 1.9;
  ctx.stroke();

  ctx.restore();
}

// ============================================================================
// GAME 1: DOODLE BUBBLE POP (Tap / Swipe Floating Bubbles & Rainbow Chain Pops)
// ============================================================================

const BubblePopCanvas: React.FC<CanvasGameProps> = ({ muted, onHudUpdate, onGameOver }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const mutedRef = useRef(muted);
  mutedRef.current = muted;
  const onHudRef = useRef(onHudUpdate);
  onHudRef.current = onHudUpdate;
  const onOverRef = useRef(onGameOver);
  onOverRef.current = onGameOver;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 760;
    const H = 380;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    interface Bubble {
      id: number;
      x: number;
      y: number;
      r: number;
      vy: number;
      wobblePhase: number;
      wobbleAmp: number;
      kind: 'fish' | 'star' | 'rainbow' | 'spiky';
    }

    interface RingBurst {
      x: number;
      y: number;
      r: number;
      maxR: number;
      color: string;
      life: number;
    }

    interface PopText {
      x: number;
      y: number;
      text: string;
      color: string;
      life: number;
    }

    const bubbles: Bubble[] = [];
    const bursts: RingBurst[] = [];
    const pops: PopText[] = [];

    let nextId = 1;
    let score = 0;
    let poppedCount = 0;
    let combo = 0;
    let comboTimer = 0;
    let hearts = 3;
    let timeLeft = 45;
    let spawnTimer = 0.25;
    let pointerHeld = false;
    let buddyCheerTimer = 0;
    let ended = false;

    const spawnBubble = () => {
      if (bubbles.length >= 13) return;
      const roll = Math.random();
      const kind: Bubble['kind'] =
        roll < 0.14 ? 'rainbow' : roll < 0.30 ? 'spiky' : roll < 0.62 ? 'star' : 'fish';
      const r = kind === 'rainbow' ? 34 : kind === 'spiky' ? 27 : 29 + Math.random() * 7;
      bubbles.push({
        id: nextId++,
        x: 78 + Math.random() * (W - 156),
        y: H + r + 10,
        r,
        vy:
          kind === 'rainbow'
            ? 84 + Math.random() * 28
            : kind === 'spiky'
              ? 64 + Math.random() * 26
              : 62 + Math.random() * 34,
        wobblePhase: Math.random() * Math.PI * 2,
        wobbleAmp: 16 + Math.random() * 18,
        kind,
      });
    };

    // Start with a few cheerful bubbles already rising so play begins immediately
    for (let i = 0; i < 4; i++) {
      spawnBubble();
      if (bubbles[i]) {
        bubbles[i].y = H - 55 - i * 52;
        if (bubbles[i].kind === 'spiky') bubbles[i].kind = 'fish';
      }
    }

    const pushHud = () => {
      onHudRef.current({
        score,
        primaryStat: `${Math.ceil(timeLeft)}s left`,
        hearts,
      });
    };

    const finish = (headline: string) => {
      if (ended) return;
      ended = true;
      playDoodleSound('fanfare', mutedRef.current);
      onOverRef.current(
        score,
        headline,
        `${poppedCount} doodle bubble${poppedCount === 1 ? '' : 's'} popped!`,
      );
    };

    const popBubbleAtIndex = (idx: number, fromShockwave = false) => {
      const b = bubbles[idx];
      if (!b) return;
      bubbles.splice(idx, 1);

      if (b.kind === 'spiky') {
        if (fromShockwave) return;
        hearts -= 1;
        combo = 0;
        comboTimer = 0;
        bursts.push({ x: b.x, y: b.y, r: 10, maxR: 54, color: '#DC2626', life: 0.45 });
        pops.push({ x: b.x - 32, y: b.y - 10, text: 'OUCH! SPIKY!', color: '#DC2626', life: 0.9 });
        playDoodleSound('bonk', mutedRef.current);
        pushHud();
        if (hearts <= 0) {
          finish('Popped too many spiky blobs — super quick tapping!');
        }
        return;
      }

      poppedCount += 1;
      combo = comboTimer > 0 ? combo + 1 : 1;
      comboTimer = 1.45;
      buddyCheerTimer = 0.35;

      const basePts = b.kind === 'rainbow' ? 30 : b.kind === 'star' ? 15 : 10;
      const pts = basePts + Math.min(25, (combo - 1) * 5);
      score += pts;

      const burstColor =
        b.kind === 'rainbow' ? '#F59E0B' : b.kind === 'star' ? '#10B981' : '#0284C7';
      bursts.push({
        x: b.x,
        y: b.y,
        r: b.r * 0.5,
        maxR: b.kind === 'rainbow' ? 170 : b.r * 1.9,
        color: burstColor,
        life: b.kind === 'rainbow' ? 0.55 : 0.35,
      });

      pops.push({
        x: b.x - 24,
        y: b.y - 8,
        text:
          b.kind === 'rainbow'
            ? `CHAIN +${pts}!`
            : combo >= 3
              ? `POP +${pts} (${combo}x)`
              : `+${pts}`,
        color: burstColor,
        life: 0.85,
      });

      if (b.kind === 'rainbow') {
        playDoodleSound('ding', mutedRef.current);
        playDoodleSound('splat', mutedRef.current);
        // Chain-pop all nearby friendly bubbles within 175px!
        for (let j = bubbles.length - 1; j >= 0; j--) {
          const other = bubbles[j];
          if (other.kind !== 'spiky' && Math.hypot(other.x - b.x, other.y - b.y) <= 175) {
            popBubbleAtIndex(j, true);
          }
        }
      } else if (!fromShockwave) {
        playDoodleSound('splat', mutedRef.current);
      }
      pushHud();
    };

    const tryPopAt = (clientX: number, clientY: number, isSwipe: boolean) => {
      if (ended) return;
      const rect = canvas.getBoundingClientRect();
      const px = ((clientX - rect.left) / rect.width) * W;
      const py = ((clientY - rect.top) / rect.height) * H;

      // Check top-most (last drawn) bubble first with generous +10px touch padding
      for (let i = bubbles.length - 1; i >= 0; i--) {
        const b = bubbles[i];
        const hitRadius = b.kind === 'spiky' ? b.r - 2 : b.r + 12;
        if (Math.hypot(px - b.x, py - b.y) <= hitRadius) {
          // Don't unfairly penalise an accidental drag-swipe grazing a spiky blob
          if (isSwipe && b.kind === 'spiky') return;
          popBubbleAtIndex(i, false);
          return;
        }
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      e.preventDefault();
      pointerHeld = true;
      tryPopAt(e.clientX, e.clientY, false);
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!pointerHeld) return;
      tryPopAt(e.clientX, e.clientY, true);
    };
    const onPointerUp = () => {
      pointerHeld = false;
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);

    let lastTime = performance.now();
    let hudTick = 0;
    let rafId = 0;

    const drawStarShape = (cx: number, cy: number, outerR: number, fill: string) => {
      ctx.save();
      ctx.fillStyle = fill;
      ctx.strokeStyle = '#1E293B';
      ctx.lineWidth = 1.8;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const r = i % 2 === 0 ? outerR : outerR * 0.48;
        const a = (Math.PI * i) / 5 - Math.PI / 2;
        const sx = cx + Math.cos(a) * r;
        const sy = cy + Math.sin(a) * r;
        if (i === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    };

    const loop = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      if (!ended) {
        timeLeft = Math.max(0, timeLeft - dt);
        if (comboTimer > 0) {
          comboTimer = Math.max(0, comboTimer - dt);
          if (comboTimer === 0) combo = 0;
        }
        if (buddyCheerTimer > 0) buddyCheerTimer = Math.max(0, buddyCheerTimer - dt);

        spawnTimer -= dt;
        if (spawnTimer <= 0) {
          spawnBubble();
          spawnTimer = Math.max(0.36, 0.72 - (45 - timeLeft) * 0.007);
        }

        for (let i = bubbles.length - 1; i >= 0; i--) {
          const b = bubbles[i];
          b.y -= b.vy * dt;
          b.wobblePhase += dt * 2.6;
          b.x += Math.sin(b.wobblePhase) * b.wobbleAmp * dt;
          b.x = Math.max(b.r + 52, Math.min(W - b.r - 16, b.x));

          if (b.y + b.r < -18) {
            bubbles.splice(i, 1);
          }
        }

        for (let i = bursts.length - 1; i >= 0; i--) {
          const br = bursts[i];
          br.r += (br.maxR - br.r) * Math.min(1, dt * 11);
          br.life -= dt;
          if (br.life <= 0) bursts.splice(i, 1);
        }

        for (let i = pops.length - 1; i >= 0; i--) {
          pops[i].y -= 34 * dt;
          pops[i].life -= dt;
          if (pops[i].life <= 0) pops.splice(i, 1);
        }

        if (timeLeft <= 0 && !ended) {
          finish('Time up — bubble popping champion!');
        }

        hudTick += dt;
        if (hudTick >= 0.12) {
          hudTick = 0;
          pushHud();
        }
      }

      drawNotebookPaper(ctx, W, H);

      // Cheerful stick figure cheering at bottom-left margin
      drawStickFigure(ctx, 84, H - 18, { armsUp: buddyCheerTimer > 0 });

      // Expanding pop rings
      for (const br of bursts) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, br.life * 2);
        ctx.strokeStyle = br.color;
        ctx.lineWidth = 3;
        ctx.setLineDash([6, 5]);
        ctx.beginPath();
        ctx.arc(br.x, br.y, br.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Draw floating bubbles
      for (const b of bubbles) {
        ctx.save();
        if (b.kind === 'spiky') {
          // Grumpy purple spiky ink blob
          ctx.fillStyle = '#9333EA';
          ctx.strokeStyle = '#1E293B';
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          const spikes = 12;
          for (let k = 0; k < spikes * 2; k++) {
            const rad = k % 2 === 0 ? b.r + 5 : b.r - 4;
            const a = (Math.PI * k) / spikes + b.wobblePhase * 0.25;
            const sx = b.x + Math.cos(a) * rad;
            const sy = b.y + Math.sin(a) * rad;
            if (k === 0) ctx.moveTo(sx, sy);
            else ctx.lineTo(sx, sy);
          }
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          // Grumpy doodle eyes
          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.arc(b.x - 8, b.y - 3, 5, 0, Math.PI * 2);
          ctx.arc(b.x + 8, b.y - 3, 5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#1E293B';
          ctx.beginPath();
          ctx.arc(b.x - 7, b.y - 3, 2, 0, Math.PI * 2);
          ctx.arc(b.x + 7, b.y - 3, 2, 0, Math.PI * 2);
          ctx.fill();
          // Angry eyebrows + frown
          ctx.beginPath();
          ctx.moveTo(b.x - 13, b.y - 10);
          ctx.lineTo(b.x - 4, b.y - 7);
          ctx.moveTo(b.x + 13, b.y - 10);
          ctx.lineTo(b.x + 4, b.y - 7);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(b.x, b.y + 11, 6, 1.15 * Math.PI, 1.85 * Math.PI);
          ctx.stroke();
        } else {
          // Glossy translucent doodle soap bubble
          ctx.fillStyle =
            b.kind === 'rainbow'
              ? 'rgba(253, 224, 71, 0.85)'
              : b.kind === 'star'
                ? 'rgba(187, 247, 208, 0.85)'
                : 'rgba(224, 242, 254, 0.88)';
          ctx.strokeStyle = b.kind === 'rainbow' ? '#D97706' : '#1E293B';
          ctx.lineWidth = b.kind === 'rainbow' ? 3 : 2.4;
          ctx.beginPath();
          ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          // White glossy bubble shine
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 3.2;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.arc(b.x, b.y, b.r - 6, 1.12 * Math.PI, 1.48 * Math.PI);
          ctx.stroke();

          // Cute doodle icon inside bubble
          if (b.kind === 'fish') {
            drawGoofyFish(ctx, b.x + 2, b.y + 1, 11, '#FB923C', Math.sin(b.wobblePhase) * 0.14);
          } else if (b.kind === 'star') {
            drawStarShape(b.x, b.y, 12, '#FDE047');
          } else {
            drawStarShape(b.x, b.y, 15, '#FFFFFF');
          }
        }
        ctx.restore();
      }

      // Floating score pops
      for (const p of pops) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.fillStyle = p.color;
        ctx.font = '700 17px "Bricolage Grotesque", sans-serif';
        ctx.fillText(p.text, p.x, p.y);
        ctx.restore();
      }

      // Quiet bottom hint
      ctx.fillStyle = '#64748B';
      ctx.font = '600 12px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(
        'Tap or swipe bubbles to pop! Gold Star Bubbles chain-pop nearby bubbles — dodge spiky purple blobs.',
        126,
        H - 12,
      );

      if (!ended) {
        rafId = requestAnimationFrame(loop);
      }
    };

    pushHud();
    rafId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(rafId);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="w-full h-auto block rounded-xl border-2 border-[#1E293B] bg-[#FDFBF4] touch-none select-none cursor-pointer"
      style={{ aspectRatio: '760 / 380' }}
    />
  );
};

// ============================================================================
// GAME 2: FISH FLOP CATCH (Move/Slide Stick Figure Net to Catch Goofy Fish)
// ============================================================================
const FishFlopCanvas: React.FC<CanvasGameProps> = ({ muted, onHudUpdate, onGameOver }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const mutedRef = useRef(muted);
  mutedRef.current = muted;
  const onHudRef = useRef(onHudUpdate);
  onHudRef.current = onHudUpdate;
  const onOverRef = useRef(onGameOver);
  onOverRef.current = onGameOver;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 760;
    const H = 360;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const floorY = H - 46;
    let playerX = W / 2;
    let targetX = W / 2;
    let facingLeft = false;
    let runPhase = 0;
    let score = 0;
    let combo = 0;
    let hearts = 3;
    let timeLeft = 45;
    let spawnTimer = 0.65;
    let ended = false;
    const keys = { left: false, right: false };

    interface FallingItem {
      x: number;
      y: number;
      vx: number;
      vy: number;
      kind: 'yellowFish' | 'skyFish' | 'boot';
      rot: number;
    }

    interface PopText {
      x: number;
      y: number;
      text: string;
      color: string;
      life: number;
    }

    const items: FallingItem[] = [];
    const pops: PopText[] = [];

    const updateTargetFromPointer = (clientX: number) => {
      const rect = canvas.getBoundingClientRect();
      const relX = ((clientX - rect.left) / rect.width) * W;
      targetX = Math.max(58, Math.min(W - 58, relX));
    };

    const onPointerMove = (e: PointerEvent) => updateTargetFromPointer(e.clientX);
    const onPointerDown = (e: PointerEvent) => {
      e.preventDefault();
      updateTargetFromPointer(e.clientX);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') keys.left = true;
      if (e.code === 'ArrowRight' || e.code === 'KeyD') keys.right = true;
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') keys.left = false;
      if (e.code === 'ArrowRight' || e.code === 'KeyD') keys.right = false;
    };

    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    let lastTime = performance.now();
    let hudTick = 0;
    let rafId = 0;

    const finish = (headline: string) => {
      if (ended) return;
      ended = true;
      playDoodleSound('fanfare', mutedRef.current);
      onOverRef.current(score, headline);
    };

    const loop = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      if (!ended) {
        timeLeft = Math.max(0, timeLeft - dt);

        if (keys.left) targetX = Math.max(58, targetX - 460 * dt);
        if (keys.right) targetX = Math.min(W - 58, targetX + 460 * dt);

        const dx = targetX - playerX;
        if (Math.abs(dx) > 2) {
          facingLeft = dx < 0;
          playerX += dx * Math.min(1, dt * 13);
          runPhase += dt * Math.min(18, Math.abs(dx) * 0.25);
        }

        // Spawn flying fish & soggy boots
        spawnTimer -= dt;
        if (spawnTimer <= 0) {
          const roll = Math.random();
          const kind: FallingItem['kind'] =
            roll < 0.24 ? 'boot' : roll < 0.48 ? 'skyFish' : 'yellowFish';
          const fromLeft = Math.random() < 0.5;
          items.push({
            x: 80 + Math.random() * (W - 160),
            y: -24,
            vx: (fromLeft ? 1 : -1) * (25 + Math.random() * 55),
            vy: kind === 'skyFish' ? 140 : 105,
            kind,
            rot: 0,
          });
          spawnTimer = Math.max(0.45, 0.92 - (45 - timeLeft) * 0.009);
        }

        const netX = playerX + (facingLeft ? -24 : 24);
        const netY = floorY - 40;

        for (let i = items.length - 1; i >= 0; i--) {
          const it = items[i];
          it.vy += 260 * dt;
          it.x += it.vx * dt;
          it.y += it.vy * dt;
          it.rot += dt * 2.4;

          if (it.x < 40 || it.x > W - 40) it.vx *= -1;

          const dist = Math.hypot(it.x - netX, it.y - netY);
          const bodyDist = Math.hypot(it.x - playerX, it.y - (floorY - 24));

          if (dist < 36 || bodyDist < 28) {
            if (it.kind === 'boot') {
              hearts -= 1;
              combo = 0;
              pops.push({ x: it.x, y: it.y - 12, text: 'SOGGY BOOT!', color: '#DC2626', life: 0.9 });
              playDoodleSound('bonk', mutedRef.current);
              if (hearts <= 0) finish('Too many soggy boots — silly splash!');
            } else {
              combo += 1;
              const base = it.kind === 'skyFish' ? 20 : 10;
              const pts = base + Math.min(20, (combo - 1) * 5);
              score += pts;
              pops.push({
                x: it.x,
                y: it.y - 12,
                text: combo > 2 ? `+${pts} SPLASH!` : `+${pts}`,
                color: '#0284C7',
                life: 0.85,
              });
              playDoodleSound('splash', mutedRef.current);
            }
            items.splice(i, 1);
            continue;
          }

          if (it.y > H + 30) {
            items.splice(i, 1);
          }
        }

        for (let i = pops.length - 1; i >= 0; i--) {
          pops[i].y -= 38 * dt;
          pops[i].life -= dt;
          if (pops[i].life <= 0) pops.splice(i, 1);
        }

        if (timeLeft <= 0 && !ended) {
          finish('Brilliant net reflexes!');
        }

        hudTick += dt;
        if (hudTick >= 0.1) {
          hudTick = 0;
          onHudRef.current({
            score,
            primaryStat: `${Math.ceil(timeLeft)}s left`,
            hearts,
          });
        }
      }

      // Draw frame
      drawNotebookPaper(ctx, W, H);

      // Sketched water puddle along the bottom
      ctx.fillStyle = '#BAE6FD';
      ctx.strokeStyle = '#1E293B';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(W / 2, floorY + 12, W * 0.44, 18, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Draw items
      for (const it of items) {
        if (it.kind === 'boot') {
          ctx.save();
          ctx.translate(it.x, it.y);
          ctx.rotate(it.rot);
          ctx.fillStyle = '#94A3B8';
          ctx.strokeStyle = '#1E293B';
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.moveTo(-10, -14);
          ctx.lineTo(4, -14);
          ctx.lineTo(4, 4);
          ctx.lineTo(15, 6);
          ctx.lineTo(15, 14);
          ctx.lineTo(-10, 14);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        } else {
          drawGoofyFish(
            ctx,
            it.x,
            it.y,
            it.kind === 'skyFish' ? 14 : 16,
            it.kind === 'skyFish' ? '#4ADE80' : '#FDE047',
            Math.atan2(it.vy, it.vx) * 0.25,
          );
        }
      }

      // Draw Stick Figure + Butterfly Net
      drawStickFigure(ctx, playerX, floorY, { runPhase, facingLeft });
      const netX = playerX + (facingLeft ? -26 : 26);
      const netY = floorY - 40;
      ctx.save();
      ctx.strokeStyle = '#1E293B';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.moveTo(playerX, floorY - 24);
      ctx.lineTo(netX, netY);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.strokeStyle = '#0284C7';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(netX, netY, 22, 11, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      for (const p of pops) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.fillStyle = p.color;
        ctx.font = '700 16px "Bricolage Grotesque", sans-serif';
        ctx.fillText(p.text, p.x - 24, p.y);
        ctx.restore();
      }

      if (!ended) {
        rafId = requestAnimationFrame(loop);
      }
    };

    onHudRef.current({ score: 0, primaryStat: '45s left', hearts: 3 });
    rafId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(rafId);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="w-full h-auto block rounded-xl border-2 border-[#1E293B] bg-[#FDFBF4] touch-none select-none cursor-ew-resize"
      style={{ aspectRatio: '760 / 360' }}
    />
  );
};

// ============================================================================
// GAME 3: PAPER PLANE FLING (Drag Back & Release Through Star Rings to Desk)
// ============================================================================
const PaperPlaneCanvas: React.FC<CanvasGameProps> = ({ muted, onHudUpdate, onGameOver }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const mutedRef = useRef(muted);
  mutedRef.current = muted;
  const onHudRef = useRef(onHudUpdate);
  onHudRef.current = onHudUpdate;
  const onOverRef = useRef(onGameOver);
  onOverRef.current = onGameOver;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 760;
    const H = 360;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const floorY = H - 46;
    const launchX = 110;
    const launchY = floorY - 34;

    let throwsLeft = 5;
    let score = 0;
    let ended = false;

    let dragging = false;
    let dragX = launchX;
    let dragY = launchY;

    let flying = false;
    let planeX = launchX;
    let planeY = launchY;
    let planeVx = 0;
    let planeVy = 0;
    let resetDelay = 0;
    const trail: Array<{ x: number; y: number }> = [];

    interface StarRing {
      x: number;
      y: number;
      r: number;
      hit: boolean;
    }

    interface PopText {
      x: number;
      y: number;
      text: string;
      color: string;
      life: number;
    }

    let rings: StarRing[] = [];
    let deskX = 610;
    const pops: PopText[] = [];

    const setupThrowLayout = () => {
      deskX = 540 + Math.random() * 140;
      rings = [
        { x: 270 + Math.random() * 45, y: 110 + Math.random() * 110, r: 28, hit: false },
        { x: 430 + Math.random() * 55, y: 95 + Math.random() * 120, r: 28, hit: false },
      ];
      planeX = launchX;
      planeY = launchY;
      planeVx = 0;
      planeVy = 0;
      trail.length = 0;
      flying = false;
    };

    setupThrowLayout();

    const getCanvasPos = (clientX: number, clientY: number) => {
      const rect = canvas.getBoundingClientRect();
      return {
        x: ((clientX - rect.left) / rect.width) * W,
        y: ((clientY - rect.top) / rect.height) * H,
      };
    };

    const onPointerDown = (e: PointerEvent) => {
      if (ended || flying || resetDelay > 0) return;
      e.preventDefault();
      const pos = getCanvasPos(e.clientX, e.clientY);
      if (pos.x < 320) {
        dragging = true;
        dragX = pos.x;
        dragY = pos.y;
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!dragging) return;
      const pos = getCanvasPos(e.clientX, e.clientY);
      dragX = pos.x;
      dragY = pos.y;
    };

    const onPointerUp = () => {
      if (!dragging) return;
      dragging = false;
      const dx = launchX - dragX;
      const dy = launchY - dragY;
      const pull = Math.hypot(dx, dy);
      if (pull < 14) return;
      const clamped = Math.min(130, pull);
      const scale = (clamped / pull) * 5.8;
      planeVx = Math.max(160, dx * scale);
      planeVy = Math.min(-60, dy * scale);
      flying = true;
      playDoodleSound('swoosh', mutedRef.current);
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);

    let lastTime = performance.now();
    let rafId = 0;

    const completeThrow = (bonusText?: string, bonusPts = 0, color = '#0284C7') => {
      flying = false;
      if (bonusPts > 0) {
        score += bonusPts;
      }
      if (bonusText) {
        pops.push({ x: Math.min(W - 110, planeX), y: Math.max(48, planeY - 18), text: bonusText, color, life: 1.1 });
      }
      throwsLeft -= 1;
      onHudRef.current({
        score,
        primaryStat: `${throwsLeft} throw${throwsLeft === 1 ? '' : 's'} left`,
      });
      if (throwsLeft <= 0) {
        ended = true;
        playDoodleSound('fanfare', mutedRef.current);
        window.setTimeout(() => {
          onOverRef.current(score, 'Paper pilot champion!');
        }, 550);
      } else {
        resetDelay = 0.85;
      }
    };

    const loop = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      if (resetDelay > 0 && !ended) {
        resetDelay -= dt;
        if (resetDelay <= 0) {
          setupThrowLayout();
        }
      }

      if (flying && !ended) {
        // Gentle paper plane glide gravity + slight lift
        planeVy += 390 * dt;
        planeVx *= 1 - 0.14 * dt;
        planeX += planeVx * dt;
        planeY += planeVy * dt;

        trail.push({ x: planeX, y: planeY });
        if (trail.length > 42) trail.shift();

        // Check Star Rings
        for (const ring of rings) {
          if (!ring.hit && Math.hypot(planeX - ring.x, planeY - ring.y) < ring.r + 12) {
            ring.hit = true;
            score += 25;
            pops.push({ x: ring.x - 16, y: ring.y - 26, text: '+25 RING!', color: '#D97706', life: 1 });
            playDoodleSound('ding', mutedRef.current);
            onHudRef.current({
              score,
              primaryStat: `${throwsLeft} throw${throwsLeft === 1 ? '' : 's'} left`,
            });
          }
        }

        // Check Golden Desk Target landing
        if (planeY >= floorY - 26 && planeX >= deskX - 42 && planeX <= deskX + 42) {
          playDoodleSound('fanfare', mutedRef.current);
          completeThrow('+50 BULLSEYE!', 50, '#059669');
        } else if (planeY >= floorY - 6) {
          const distPts = Math.max(5, Math.round((planeX - launchX) / 28));
          playDoodleSound('splash', mutedRef.current);
          completeThrow(`+${distPts} glide`, distPts, '#0284C7');
        } else if (planeX > W + 30 || planeY < -80) {
          completeThrow('+15 zoomed off!', 15, '#0284C7');
        }
      }

      for (let i = pops.length - 1; i >= 0; i--) {
        pops[i].y -= 32 * dt;
        pops[i].life -= dt;
        if (pops[i].life <= 0) pops.splice(i, 1);
      }

      // Draw frame
      drawNotebookPaper(ctx, W, H);

      // Floor
      ctx.strokeStyle = '#1E293B';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, floorY + 2);
      ctx.lineTo(W, floorY + 2);
      ctx.stroke();

      // Golden Desk Target
      ctx.save();
      ctx.fillStyle = '#FEF08A';
      ctx.strokeStyle = '#1E293B';
      ctx.lineWidth = 2.6;
      ctx.fillRect(deskX - 40, floorY - 26, 80, 12);
      ctx.strokeRect(deskX - 40, floorY - 26, 80, 12);
      ctx.beginPath();
      ctx.moveTo(deskX - 30, floorY - 14);
      ctx.lineTo(deskX - 30, floorY + 2);
      ctx.moveTo(deskX + 30, floorY - 14);
      ctx.lineTo(deskX + 30, floorY + 2);
      ctx.stroke();
      ctx.fillStyle = '#92400E';
      ctx.font = '700 11px "IBM Plex Mono", monospace';
      ctx.fillText('TARGET +50', deskX - 34, floorY - 34);
      ctx.restore();

      // Star Rings
      for (const ring of rings) {
        ctx.save();
        ctx.strokeStyle = ring.hit ? '#10B981' : '#F59E0B';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.ellipse(ring.x, ring.y, 12, ring.r, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Stick figure thrower
      drawStickFigure(ctx, launchX - 20, floorY, { armsUp: flying });

      // Slingshot aim preview
      if (dragging) {
        const dx = launchX - dragX;
        const dy = launchY - dragY;
        const pull = Math.hypot(dx, dy);
        if (pull > 12) {
          const clamped = Math.min(130, pull);
          const scale = (clamped / pull) * 5.8;
          const vx0 = Math.max(160, dx * scale);
          const vy0 = Math.min(-60, dy * scale);
          ctx.save();
          ctx.fillStyle = '#0284C7';
          for (let step = 1; step <= 9; step++) {
            const t = step * 0.085;
            const px = launchX + vx0 * t;
            const py = launchY + vy0 * t + 0.5 * 390 * t * t;
            ctx.beginPath();
            ctx.arc(px, py, 3.2, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.strokeStyle = '#EA580C';
          ctx.lineWidth = 2.4;
          ctx.setLineDash([4, 4]);
          ctx.beginPath();
          ctx.moveTo(launchX, launchY);
          ctx.lineTo(dragX, dragY);
          ctx.stroke();
          ctx.restore();
        }
      }

      // Plane trail
      if (trail.length > 1) {
        ctx.save();
        ctx.strokeStyle = '#0284C7';
        ctx.lineWidth = 2.2;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.moveTo(trail[0].x, trail[0].y);
        for (const pt of trail) ctx.lineTo(pt.x, pt.y);
        ctx.stroke();
        ctx.restore();
      }

      // Draw Paper Plane
      ctx.save();
      ctx.translate(planeX, planeY);
      const angle = flying ? Math.atan2(planeVy, planeVx) : dragging ? -0.25 : -0.1;
      ctx.rotate(angle);
      ctx.strokeStyle = '#1E293B';
      ctx.lineWidth = 2.4;
      ctx.lineJoin = 'round';
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.moveTo(20, 0);
      ctx.lineTo(-14, -10);
      ctx.lineTo(-8, 0);
      ctx.lineTo(-14, 10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#BAE6FD';
      ctx.beginPath();
      ctx.moveTo(20, 0);
      ctx.lineTo(-8, 0);
      ctx.lineTo(-10, 7);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // Hint strip
      ctx.fillStyle = '#64748B';
      ctx.font = '600 13px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(
        flying
          ? 'Whoosh! Aiming for the star rings...'
          : 'Drag back from the stick figure, then let go to launch!',
        62,
        H - 16,
      );

      for (const p of pops) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.fillStyle = p.color;
        ctx.font = '700 16px "Bricolage Grotesque", sans-serif';
        ctx.fillText(p.text, p.x, p.y);
        ctx.restore();
      }

      rafId = requestAnimationFrame(loop);
    };

    onHudRef.current({ score: 0, primaryStat: '5 throws left' });
    rafId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(rafId);
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="w-full h-auto block rounded-xl border-2 border-[#1E293B] bg-[#FDFBF4] touch-none select-none cursor-grab active:cursor-grabbing"
      style={{ aspectRatio: '760 / 360' }}
    />
  );
};

// ============================================================================
// GOOFY ARCADE SHELL COMPONENT
// ============================================================================
export const GoofyArcade: React.FC<GoofyArcadeProps> = ({
  arcadeState,
  onSpendToken,
  onRecordScore,
  onToggleMute,
  onBackToStudy,
}) => {
  const [selectedGameId, setSelectedGameId] = useState<ArcadeGameId | null>(null);
  const [lobbyFilter, setLobbyFilter] = useState<LobbyFilter>('ALL');
  const [phase, setPhase] = useState<GamePhase>('TITLE_MENU');
  const [runNonce, setRunNonce] = useState(0);
  const [hud, setHud] = useState<ArcadeHudState>({
    score: 0,
    primaryStat: '',
    brainCue: null,
  });
  const [lastResult, setLastResult] = useState<{
    score: number;
    headline: string;
    bonusSummary?: string;
    isNewBest: boolean;
  } | null>(null);

  const selectedGame = ARCADE_GAMES.find((g) => g.id === selectedGameId) ?? null;
  const visibleGames =
    lobbyFilter === 'ALL'
      ? ARCADE_GAMES
      : ARCADE_GAMES.filter((g) => g.category === lobbyFilter);

  const handleStartGame = (gameId: ArcadeGameId) => {
    if (!onSpendToken()) return;
    setSelectedGameId(gameId);
    setLastResult(null);
    setHud({ score: 0, primaryStat: '', brainCue: null });
    setRunNonce((n) => n + 1);
    setPhase('PLAYING');
  };

  const handleRoundOver = (
    gameId: ArcadeGameId,
    finalScore: number,
    headline: string,
    bonusSummary?: string,
  ) => {
    const isNewBest = onRecordScore(gameId, finalScore);
    setLastResult({ score: finalScore, headline, bonusSummary, isNewBest });
    setPhase('ROUND_SUMMARY');
  };

  // Active Game Stage (Title / Playing / Round Summary)
  if (selectedGame) {
    const bestForGame = arcadeState.bestScores[selectedGame.id] ?? 0;

    return (
      <div className="mx-auto max-w-[920px] px-4 sm:px-6 py-6 sm:py-8 space-y-5">
        {/* Unobtrusive Top HUD Bar */}
        <div className="sketch-card rounded-2xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                setSelectedGameId(null);
                setPhase('TITLE_MENU');
              }}
              className="sketch-btn-secondary inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold cursor-pointer whitespace-nowrap"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>All Games</span>
            </button>
            <div>
              <h1 className="font-display text-lg font-bold text-slate-900 leading-tight">
                {selectedGame.title}
              </h1>
              <p className="text-xs text-slate-500">
                {selectedGame.controlLabel}
                {selectedGame.brainNote ? ` · ${selectedGame.brainNote}` : ''}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs font-mono tabular-nums text-slate-800">
            {phase === 'PLAYING' && (
              <>
                <span className="font-bold text-slate-900">Score: {hud.score}</span>
                <span aria-hidden="true" className="text-slate-300">·</span>
                <span className="text-[#0284C7] font-semibold">{hud.primaryStat}</span>
                {typeof hud.hearts === 'number' && (
                  <>
                    <span aria-hidden="true" className="text-slate-300">·</span>
                    <span className="inline-flex items-center gap-1" aria-label={`${hud.hearts} lives left`}>
                      {[0, 1, 2].map((idx) => (
                        <Heart
                          key={idx}
                          className={`w-4 h-4 ${
                            idx < hud.hearts!
                              ? 'fill-rose-500 text-rose-600'
                              : 'text-slate-300'
                          }`}
                        />
                      ))}
                    </span>
                  </>
                )}
              </>
            )}

            <span className="inline-flex items-center gap-1 text-amber-800 font-semibold">
              <Trophy className="w-3.5 h-3.5 text-amber-600" />
              Best {bestForGame}
            </span>

            <button
              type="button"
              onClick={onToggleMute}
              className="sketch-btn-secondary p-2 rounded-xl cursor-pointer"
              aria-label={arcadeState.soundMuted ? 'Unmute game sounds' : 'Mute game sounds'}
              title={arcadeState.soundMuted ? 'Sound Off' : 'Sound On'}
            >
              {arcadeState.soundMuted ? (
                <VolumeX className="w-4 h-4 text-slate-500" />
              ) : (
                <Volume2 className="w-4 h-4 text-[#0284C7]" />
              )}
            </button>
          </div>
        </div>

        {/* Stage Content */}
        {phase === 'PLAYING' && (
          <div className="sketch-card rounded-2xl p-4 sm:p-5 bg-white space-y-3.5">
            {/* Dedicated Live 11+ Brain Cue Strip above canvas (never blocks moving sprites) */}
            {hud.brainCue && (
              <div
                aria-live="polite"
                className="rounded-xl border-2 border-[#1E293B] bg-[#FEF9C3] px-4 py-2.5 flex flex-wrap items-center justify-between gap-2"
              >
                <span className="font-mono text-xs font-bold text-[#0284C7] shrink-0">
                  {hud.brainCue.tag}
                </span>
                <span className="font-display text-sm sm:text-base font-bold text-slate-900 flex-1 text-center sm:text-left">
                  {hud.brainCue.prompt}
                </span>
              </div>
            )}

            {selectedGame.id === 'bubblePop' && (
              <BubblePopCanvas
                key={runNonce}
                muted={arcadeState.soundMuted}
                onHudUpdate={setHud}
                onGameOver={(s, h, b) => handleRoundOver('bubblePop', s, h, b)}
              />
            )}
            {selectedGame.id === 'fishFlop' && (
              <FishFlopCanvas
                key={runNonce}
                muted={arcadeState.soundMuted}
                onHudUpdate={setHud}
                onGameOver={(s, h, b) => handleRoundOver('fishFlop', s, h, b)}
              />
            )}
            {selectedGame.id === 'paperPlane' && (
              <PaperPlaneCanvas
                key={runNonce}
                muted={arcadeState.soundMuted}
                onHudUpdate={setHud}
                onGameOver={(s, h, b) => handleRoundOver('paperPlane', s, h, b)}
              />
            )}
            {selectedGame.id === 'eraserBounce' && (
              <EraserBounceCanvas
                key={runNonce}
                muted={arcadeState.soundMuted}
                onHudUpdate={setHud}
                onGameOver={(s, h, b) => handleRoundOver('eraserBounce', s, h, b)}
              />
            )}
            {selectedGame.id === 'crabSplat' && (
              <CrabSplatCanvas
                key={runNonce}
                muted={arcadeState.soundMuted}
                onHudUpdate={setHud}
                onGameOver={(s, h, b) => handleRoundOver('crabSplat', s, h, b)}
              />
            )}
            {selectedGame.id === 'flappyFish' && (
              <FlappyFishCanvas
                key={runNonce}
                muted={arcadeState.soundMuted}
                onHudUpdate={setHud}
                onGameOver={(s, h, b) => handleRoundOver('flappyFish', s, h, b)}
              />
            )}
          </div>
        )}

        {phase === 'TITLE_MENU' && (
          <div className="sketch-card rounded-2xl overflow-hidden bg-white">
            <ArcadeGameDoodle gameId={selectedGame.id} />
            <div className="p-8 text-center space-y-5">
              <div className="space-y-2">
                <h2 className="font-display text-2xl font-bold text-slate-900">
                  {selectedGame.title}
                </h2>
                <p className="text-sm text-slate-600 max-w-md mx-auto">
                  {selectedGame.howToPlay}
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-3">
                {arcadeState.tokens > 0 ? (
                  <button
                    type="button"
                    onClick={() => handleStartGame(selectedGame.id)}
                    className="sketch-btn-primary inline-flex items-center gap-2 rounded-xl px-6 py-3 text-sm font-semibold cursor-pointer whitespace-nowrap"
                  >
                    <Play className="w-4 h-4" />
                    <span>Spend 1 Token & Play</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onBackToStudy}
                    className="sketch-btn-primary inline-flex items-center gap-2 rounded-xl px-6 py-3 text-sm font-semibold cursor-pointer whitespace-nowrap"
                  >
                    <span>Finish a Practice Set to Earn a Token</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {phase === 'ROUND_SUMMARY' && lastResult && (
          <div className="sketch-card rounded-2xl bg-[#FEFCE8] p-8 text-center space-y-6">
            <div className="flex justify-center">
              <DoodleBuddy mood="cheer" size={88} />
            </div>

            <div className="space-y-2">
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900">
                {lastResult.headline}
              </h2>
              <p className="font-mono text-lg font-bold text-[#0284C7] tabular-nums">
                Score: {lastResult.score}
                {lastResult.isNewBest && ' · New Personal Best!'}
              </p>
              {lastResult.bonusSummary && (
                <p className="text-sm font-medium text-emerald-800">{lastResult.bonusSummary}</p>
              )}
              <p className="text-xs text-slate-600 font-mono tabular-nums">
                Tokens left: {arcadeState.tokens}
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3">
              {arcadeState.tokens > 0 ? (
                <button
                  type="button"
                  onClick={() => handleStartGame(selectedGame.id)}
                  className="sketch-btn-primary inline-flex items-center gap-2 rounded-xl px-6 py-3 text-sm font-semibold cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Play Again (1 Token)</span>
                </button>
              ) : (
                <div className="text-xs font-medium text-amber-900 bg-amber-100 border-2 border-[#1E293B] rounded-xl px-4 py-2.5">
                  Out of tokens! Finish a practice set to win another goofy game.
                </div>
              )}

              <button
                type="button"
                onClick={onBackToStudy}
                className="sketch-btn-secondary inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold cursor-pointer whitespace-nowrap"
              >
                <span>Back to Study</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  // Arcade Game Lobby (6 Games + Category Filter)
  return (
    <div className="mx-auto max-w-[1120px] px-4 sm:px-6 py-6 sm:py-8 space-y-7">
      {/* Header Card with Stick-Figure Buddy & Token Wallet */}
      <section className="sketch-card rounded-2xl bg-[#FEF9C3] p-6 sm:p-8 flex flex-wrap items-center justify-between gap-6">
        <div className="flex items-center gap-5">
          <DoodleBuddy mood={arcadeState.tokens > 0 ? 'cheer' : 'wave'} size={78} />
          <div className="space-y-1.5">
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900">
              Goofy Arcade
            </h1>
            <p className="text-sm text-slate-700 max-w-xl">
              6 quick silly doodle games — including 3 Brain-Boost challenges! Finish any 11+
              practice set to earn a <strong className="font-semibold text-slate-900">Game Token</strong>,
              plus a bonus token when you hit today’s goal.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="sketch-card rounded-xl bg-white px-4 py-2.5 flex items-center gap-2.5">
            <GoofyFishIcon size={26} />
            <div>
              <div className="text-[11px] font-medium text-slate-500">Your Tokens</div>
              <div className="font-mono text-lg font-bold text-slate-900 tabular-nums leading-tight">
                {arcadeState.tokens}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onToggleMute}
            className="sketch-btn-secondary inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2.5 text-xs font-semibold cursor-pointer whitespace-nowrap"
          >
            {arcadeState.soundMuted ? (
              <>
                <VolumeX className="w-4 h-4 text-slate-500" />
                <span>Sounds Off</span>
              </>
            ) : (
              <>
                <Volume2 className="w-4 h-4 text-[#0284C7]" />
                <span>Sounds On</span>
              </>
            )}
          </button>
        </div>
      </section>

      {arcadeState.tokens === 0 && (
        <div className="sketch-card rounded-2xl bg-sky-50 px-6 py-4 flex flex-wrap items-center justify-between gap-4">
          <div className="text-sm text-slate-800">
            <strong>Need more tokens?</strong> Complete Today’s Practice, a Subject Drill, or a
            Fix-It retry to earn your next token right away.
          </div>
          <button
            type="button"
            onClick={onBackToStudy}
            className="sketch-btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold cursor-pointer whitespace-nowrap"
          >
            <span>Go to Study Home</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Clean Segmented Filter Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-white border-2 border-[#1E293B]">
          {(
            [
              ['ALL', 'All Games (6)'],
              ['BRAIN_BOOST', '11+ Brain-Boost (3)'],
              ['CLASSIC', 'Classic Goofy (3)'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setLobbyFilter(key)}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                lobbyFilter === key
                  ? 'bg-[#FEF9C3] text-slate-900 border border-[#1E293B]'
                  : 'text-slate-600 hover:text-slate-900 border border-transparent'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="text-xs text-slate-500 font-mono tabular-nums">
          Total games played: {arcadeState.totalRunsPlayed}
        </div>
      </div>

      {/* 6 Goofyfish-Style Game Cards (3x2 Grid on Desktop) */}
      <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {visibleGames.map((game) => {
          const best = arcadeState.bestScores[game.id] ?? 0;
          return (
            <div
              key={game.id}
              className="group sketch-card-interactive rounded-2xl overflow-hidden flex flex-col justify-between"
            >
              <div>
                <ArcadeGameDoodle gameId={game.id} />
                <div className="p-6 space-y-2.5">
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                    <span className="font-semibold text-slate-700 truncate">
                      {game.brainNote ? game.brainNote : game.controlLabel}
                    </span>
                    <span className="font-mono tabular-nums shrink-0">{game.durationLabel}</span>
                  </div>
                  <h2 className="font-display text-xl font-bold text-slate-900">{game.title}</h2>
                  <p className="text-xs text-slate-600 leading-relaxed">{game.tagline}</p>
                  <div className="pt-1 flex items-center justify-between gap-2 text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1.5 font-mono tabular-nums text-amber-800 font-semibold">
                      <Trophy className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                      <span>Best: {best}</span>
                    </span>
                    {game.brainNote && (
                      <span className="truncate">{game.controlLabel}</span>
                    )}
                  </div>
                </div>
              </div>

              <div className="px-6 pb-6">
                <button
                  type="button"
                  disabled={arcadeState.tokens <= 0}
                  onClick={() => handleStartGame(game.id)}
                  className="sketch-btn-primary w-full inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold cursor-pointer disabled:opacity-45 whitespace-nowrap"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>
                    {arcadeState.tokens > 0 ? 'Play (1 Token)' : 'Earn 1 Token to Play'}
                  </span>
                </button>
              </div>
            </div>
          );
        })}
      </section>
    </div>
  );
};
