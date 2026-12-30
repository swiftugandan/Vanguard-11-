import React, { useEffect, useRef } from 'react';
import {
  nextCrabTargetRule,
  nextFlappyGatePrompt,
  nextMathsBoostPrompt,
  type CrabTargetRule,
  type TwoChoiceBrainPrompt,
} from '../lib/arcadeBrainPuzzles.ts';
import { playDoodleSound } from '../lib/doodleSoundFx.ts';

export interface ArcadeHudState {
  score: number;
  primaryStat: string;
  hearts?: number;
  brainCue?: { tag: string; prompt: string } | null;
}

export interface CanvasGameProps {
  muted: boolean;
  onHudUpdate: (hud: ArcadeHudState) => void;
  onGameOver: (finalScore: number, headline: string, bonusSummary?: string) => void;
}

// ============================================================================
// SHARED SKETCHBOOK CANVAS HELPERS
// ============================================================================
export function drawNotebookPaper(ctx: CanvasRenderingContext2D, w: number, h: number, scrollOffsetY = 0) {
  ctx.fillStyle = '#FDFBF4';
  ctx.fillRect(0, 0, w, h);

  // Subtle horizontal notebook lines (can scroll seamlessly in vertical climbers)
  ctx.strokeStyle = 'rgba(147, 197, 253, 0.35)';
  ctx.lineWidth = 1;
  const spacing = 26;
  const startY = ((scrollOffsetY % spacing) + spacing) % spacing;
  for (let y = startY; y < h; y += spacing) {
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

export function drawStickFigure(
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

export function drawGoofyFish(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  fill: string,
  angle = 0,
  flapPhase = 0,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 2.4;
  ctx.lineJoin = 'round';

  // Tail
  ctx.fillStyle = '#FB923C';
  ctx.beginPath();
  ctx.moveTo(-r * 0.85, 0);
  ctx.lineTo(-r * 1.55, -r * 0.55);
  ctx.lineTo(-r * 1.32, 0);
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

  // Optional flapping wing-fin
  if (flapPhase !== 0) {
    const finLift = Math.sin(flapPhase) * r * 0.35;
    ctx.fillStyle = '#FDE047';
    ctx.beginPath();
    ctx.moveTo(-r * 0.15, -r * 0.05);
    ctx.quadraticCurveTo(r * 0.1, -r * 0.72 - finLift, r * 0.36, -r * 0.12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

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

function drawVerticalPencil(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  pointDown: boolean,
) {
  if (h <= 2) return;
  const tipH = Math.min(26, h * 0.45);
  const bodyH = Math.max(0, h - tipH);

  ctx.save();
  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 2.4;
  ctx.lineJoin = 'round';

  if (pointDown) {
    // Eraser cap near top if tall enough
    const eraserH = bodyH > 32 ? 14 : 0;
    if (eraserH > 0) {
      ctx.fillStyle = '#FDA4AF';
      ctx.fillRect(x, y, w, eraserH);
      ctx.strokeRect(x, y, w, eraserH);
    }
    // Yellow shaft
    ctx.fillStyle = '#FACC15';
    ctx.fillRect(x, y + eraserH, w, Math.max(0, bodyH - eraserH));
    ctx.strokeRect(x, y + eraserH, w, Math.max(0, bodyH - eraserH));
    // Vertical flutes
    ctx.strokeStyle = 'rgba(30,41,59,0.22)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(x + w * 0.34, y + eraserH);
    ctx.lineTo(x + w * 0.34, y + bodyH);
    ctx.moveTo(x + w * 0.66, y + eraserH);
    ctx.lineTo(x + w * 0.66, y + bodyH);
    ctx.stroke();
    // Wooden cone + graphite tip pointing down
    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = 2.4;
    ctx.fillStyle = '#FDE68A';
    ctx.beginPath();
    ctx.moveTo(x, y + bodyH);
    ctx.lineTo(x + w / 2, y + h);
    ctx.lineTo(x + w, y + bodyH);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#1E293B';
    ctx.beginPath();
    ctx.moveTo(x + w * 0.35, y + bodyH + tipH * 0.62);
    ctx.lineTo(x + w / 2, y + h);
    ctx.lineTo(x + w * 0.65, y + bodyH + tipH * 0.62);
    ctx.closePath();
    ctx.fill();
  } else {
    // Wooden cone + graphite tip pointing up
    ctx.fillStyle = '#FDE68A';
    ctx.beginPath();
    ctx.moveTo(x, y + tipH);
    ctx.lineTo(x + w / 2, y);
    ctx.lineTo(x + w, y + tipH);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#1E293B';
    ctx.beginPath();
    ctx.moveTo(x + w * 0.35, y + tipH * 0.38);
    ctx.lineTo(x + w / 2, y);
    ctx.lineTo(x + w * 0.65, y + tipH * 0.38);
    ctx.closePath();
    ctx.fill();

    // Yellow shaft
    const eraserH = bodyH > 32 ? 14 : 0;
    ctx.fillStyle = '#FACC15';
    ctx.fillRect(x, y + tipH, w, Math.max(0, bodyH - eraserH));
    ctx.strokeRect(x, y + tipH, w, Math.max(0, bodyH - eraserH));
    if (eraserH > 0) {
      ctx.fillStyle = '#FDA4AF';
      ctx.fillRect(x, y + h - eraserH, w, eraserH);
      ctx.strokeRect(x, y + h - eraserH, w, eraserH);
    }
  }

  ctx.restore();
}

// ============================================================================
// GAME 4: ERASER BOUNCE CLIMB (Doodle Tower Jump + 11+ Maths Boost Pads)
// ============================================================================
export const EraserBounceCanvas: React.FC<CanvasGameProps> = ({
  muted,
  onHudUpdate,
  onGameOver,
}) => {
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
    const H = 430;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    interface Platform {
      x: number;
      y: number;
      w: number;
      h: number;
      kind: 'eraser' | 'moving' | 'spring' | 'mathsPad';
      vx?: number;
      pairId?: number;
      label?: string;
      isCorrect?: boolean;
      resolved?: boolean;
      squished?: boolean;
    }

    interface Particle {
      x: number;
      y: number;
      vx: number;
      vy: number;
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

    let currentPrompt: TwoChoiceBrainPrompt = nextMathsBoostPrompt();
    let activePairId = 1;
    let tierCount = 0;
    let highestPlatformY = H - 36;

    const platforms: Platform[] = [
      // Generous wide starter eraser right underneath
      { x: W / 2 - 110, y: H - 34, w: 220, h: 18, kind: 'eraser' },
    ];

    const spawnNextTier = () => {
      tierCount += 1;
      const gapY = 68 + Math.random() * 14;
      highestPlatformY -= gapY;

      // Every 4th tier spawns a Golden 11+ Maths Boost Pair (if no unresolved pair exists)
      const hasUnresolvedPair = platforms.some((p) => p.kind === 'mathsPad' && !p.resolved);
      if (tierCount % 4 === 0 && !hasUnresolvedPair) {
        const pairId = activePairId;
        const correctOnLeft = Math.random() < 0.5;
        const leftX = 110 + Math.random() * 130;
        const rightX = W - 240 - Math.random() * 110;
        platforms.push(
          {
            x: leftX,
            y: highestPlatformY,
            w: 118,
            h: 24,
            kind: 'mathsPad',
            pairId,
            label: correctOnLeft ? currentPrompt.correctLabel : currentPrompt.decoyLabel,
            isCorrect: correctOnLeft,
          },
          {
            x: rightX,
            y: highestPlatformY,
            w: 118,
            h: 24,
            kind: 'mathsPad',
            pairId,
            label: correctOnLeft ? currentPrompt.decoyLabel : currentPrompt.correctLabel,
            isCorrect: !correctOnLeft,
          },
        );
        return;
      }

      const roll = Math.random();
      const kind: Platform['kind'] =
        roll < 0.16 ? 'spring' : roll < 0.36 ? 'moving' : 'eraser';
      const w = kind === 'spring' ? 104 : kind === 'moving' ? 112 : 108;
      const x = 66 + Math.random() * (W - w - 132);
      platforms.push({
        x,
        y: highestPlatformY,
        w,
        h: 18,
        kind,
        vx: kind === 'moving' ? (Math.random() < 0.5 ? 1 : -1) * (65 + Math.random() * 45) : 0,
      });
    };

    while (highestPlatformY > -80) {
      spawnNextTier();
    }

    let playerX = W / 2;
    let playerY = H - 50;
    let vy = -540;
    let targetX: number | null = null;
    let facingLeft = false;
    let rocketTimer = 0;
    let cameraScroll = 0;
    let heightScore = 0;
    let bonusScore = 0;
    let brainHits = 0;
    let timeLeft = 45;
    let ended = false;
    const keys = { left: false, right: false };

    const particles: Particle[] = [];
    const pops: PopText[] = [];

    const updateTargetFromPointer = (clientX: number) => {
      const rect = canvas.getBoundingClientRect();
      const relX = ((clientX - rect.left) / rect.width) * W;
      targetX = Math.max(24, Math.min(W - 24, relX));
    };

    const onPointerMove = (e: PointerEvent) => updateTargetFromPointer(e.clientX);
    const onPointerDown = (e: PointerEvent) => {
      e.preventDefault();
      updateTargetFromPointer(e.clientX);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        keys.left = true;
        targetX = null;
      }
      if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        keys.right = true;
        targetX = null;
      }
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

    const pushHud = () => {
      onHudRef.current({
        score: heightScore + bonusScore,
        primaryStat: `${Math.ceil(timeLeft)}s left · ${brainHits} boost${brainHits === 1 ? '' : 's'}`,
        brainCue: {
          tag: currentPrompt.tag,
          prompt: `Golden Boost Pad: ${currentPrompt.prompt}`,
        },
      });
    };

    const finish = (headline: string) => {
      if (ended) return;
      ended = true;
      playDoodleSound('fanfare', mutedRef.current);
      const total = heightScore + bonusScore;
      const summary =
        brainHits > 0
          ? `${brainHits} 11+ Maths rocket boost${brainHits === 1 ? '' : 's'} hit!`
          : 'Try landing on the yellow Maths Boost pads next round!';
      onOverRef.current(total, headline, summary);
    };

    const emitBurst = (x: number, y: number, colors: string[], count = 12) => {
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + Math.random() * 0.3;
        const spd = 70 + Math.random() * 140;
        particles.push({
          x,
          y,
          vx: Math.cos(angle) * spd,
          vy: Math.sin(angle) * spd - 40,
          color: colors[i % colors.length],
          life: 0.55 + Math.random() * 0.25,
        });
      }
    };

    const loop = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      if (!ended) {
        timeLeft = Math.max(0, timeLeft - dt);
        if (rocketTimer > 0) rocketTimer = Math.max(0, rocketTimer - dt);

        // Horizontal movement
        if (keys.left) {
          playerX -= 460 * dt;
          facingLeft = true;
        } else if (keys.right) {
          playerX += 460 * dt;
          facingLeft = false;
        } else if (targetX !== null) {
          const dx = targetX - playerX;
          if (Math.abs(dx) > 2) {
            facingLeft = dx < 0;
            playerX += dx * Math.min(1, dt * 11);
          }
        }

        // Smooth edge wrap
        if (playerX < -14) playerX = W + 14;
        if (playerX > W + 14) playerX = -14;

        // Vertical physics
        const prevY = playerY;
        vy += 1100 * dt;
        playerY += vy * dt;

        // Moving platforms
        for (const p of platforms) {
          if (p.kind === 'moving' && p.vx) {
            p.x += p.vx * dt;
            if (p.x < 54) {
              p.x = 54;
              p.vx *= -1;
            } else if (p.x + p.w > W - 26) {
              p.x = W - 26 - p.w;
              p.vx *= -1;
            }
          }
        }

        // Landing collision (only while falling)
        if (vy > 0) {
          for (const p of platforms) {
            const withinX = playerX + 16 > p.x && playerX - 16 < p.x + p.w;
            const crossedTop = prevY <= p.y + 8 && playerY >= p.y - 2;
            if (withinX && crossedTop) {
              playerY = p.y;
              if (p.kind === 'mathsPad' && !p.resolved) {
                // Mark the entire pair resolved
                for (const other of platforms) {
                  if (other.pairId === p.pairId) other.resolved = true;
                }
                if (p.isCorrect) {
                  vy = -860;
                  rocketTimer = 0.55;
                  brainHits += 1;
                  bonusScore += 35;
                  pops.push({
                    x: playerX - 42,
                    y: playerY - 52,
                    text: 'ROCKET +35!',
                    color: '#D97706',
                    life: 1.0,
                  });
                  emitBurst(playerX, playerY, ['#FACC15', '#38BDF8', '#4ADE80'], 16);
                  playDoodleSound('ding', mutedRef.current);
                  playDoodleSound('boing', mutedRef.current);
                  currentPrompt = nextMathsBoostPrompt(currentPrompt.prompt);
                  activePairId += 1;
                  pushHud();
                } else {
                  // Gentle comedic squish — no instant death!
                  p.squished = true;
                  vy = -450;
                  pops.push({
                    x: playerX - 32,
                    y: playerY - 48,
                    text: 'SQUISH!',
                    color: '#64748B',
                    life: 0.85,
                  });
                  playDoodleSound('rubOut', mutedRef.current);
                  currentPrompt = nextMathsBoostPrompt(currentPrompt.prompt);
                  activePairId += 1;
                  pushHud();
                }
              } else if (p.kind === 'spring') {
                vy = -760;
                bonusScore += 10;
                pops.push({
                  x: playerX - 24,
                  y: playerY - 48,
                  text: 'BOING +10',
                  color: '#059669',
                  life: 0.8,
                });
                emitBurst(playerX, playerY, ['#4ADE80', '#38BDF8'], 8);
                playDoodleSound('boing', mutedRef.current);
              } else {
                vy = -560;
                playDoodleSound('pencilTap', mutedRef.current);
              }
              break;
            }
          }
        }

        // Scroll camera upward as stick figure climbs
        if (playerY < H * 0.44) {
          const shift = H * 0.44 - playerY;
          playerY = H * 0.44;
          cameraScroll += shift;
          heightScore = Math.max(heightScore, Math.floor(cameraScroll / 14));
          highestPlatformY += shift;
          for (const p of platforms) {
            p.y += shift;
          }
          for (const pt of particles) pt.y += shift;
          for (const pop of pops) pop.y += shift;
        }

        // Recycle platforms that fell below the bottom
        let missedUnresolvedPair = false;
        for (let i = platforms.length - 1; i >= 0; i--) {
          if (platforms[i].y > H + 34) {
            if (platforms[i].kind === 'mathsPad' && !platforms[i].resolved) {
              missedUnresolvedPair = true;
            }
            platforms.splice(i, 1);
          }
        }
        if (missedUnresolvedPair && !platforms.some((p) => p.kind === 'mathsPad' && !p.resolved)) {
          currentPrompt = nextMathsBoostPrompt(currentPrompt.prompt);
          activePairId += 1;
          pushHud();
        }

        while (highestPlatformY > -70) {
          spawnNextTier();
        }

        // Update particles & pop text
        for (let i = particles.length - 1; i >= 0; i--) {
          const pt = particles[i];
          pt.vy += 420 * dt;
          pt.x += pt.vx * dt;
          pt.y += pt.vy * dt;
          pt.life -= dt;
          if (pt.life <= 0) particles.splice(i, 1);
        }
        for (let i = pops.length - 1; i >= 0; i--) {
          pops[i].y -= 36 * dt;
          pops[i].life -= dt;
          if (pops[i].life <= 0) pops.splice(i, 1);
        }

        // End checks
        if (playerY > H + 52) {
          finish('Tumbled off the notebook — awesome climb!');
        } else if (timeLeft <= 0) {
          finish('Time up — sky-high eraser climbing!');
        }

        hudTick += dt;
        if (hudTick >= 0.12) {
          hudTick = 0;
          pushHud();
        }
      }

      // Draw ruled paper scrolling cleanly with climb height
      drawNotebookPaper(ctx, W, H, cameraScroll);

      // Draw platforms
      for (const p of platforms) {
        ctx.save();
        ctx.strokeStyle = '#1E293B';
        ctx.lineWidth = 2.4;
        ctx.lineJoin = 'round';

        if (p.kind === 'mathsPad') {
          ctx.fillStyle = p.squished ? '#E2E8F0' : p.resolved ? '#BBF7D0' : '#FDE047';
          ctx.beginPath();
          ctx.roundRect(p.x, p.y, p.w, p.h, 7);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = p.squished ? '#64748B' : '#0F172A';
          ctx.font = '700 14px "IBM Plex Mono", monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(
            p.resolved && p.isCorrect ? `${p.label} ★` : `${p.label ?? ''}`,
            p.x + p.w / 2,
            p.y + p.h / 2 + 0.5,
          );
        } else if (p.kind === 'moving') {
          // Sliding green ruler ledge
          ctx.fillStyle = '#86EFAC';
          ctx.beginPath();
          ctx.roundRect(p.x, p.y, p.w, p.h, 4);
          ctx.fill();
          ctx.stroke();
          ctx.lineWidth = 1.6;
          for (let tx = p.x + 14; tx < p.x + p.w - 10; tx += 16) {
            ctx.beginPath();
            ctx.moveTo(tx, p.y);
            ctx.lineTo(tx, p.y + 7);
            ctx.stroke();
          }
        } else if (p.kind === 'spring') {
          // Eraser with spiral bounce coil on top
          ctx.fillStyle = '#BAE6FD';
          ctx.beginPath();
          ctx.roundRect(p.x, p.y, p.w, p.h, 5);
          ctx.fill();
          ctx.stroke();
          ctx.strokeStyle = '#0284C7';
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          const cx = p.x + p.w / 2;
          ctx.moveTo(cx - 14, p.y);
          ctx.lineTo(cx - 8, p.y - 9);
          ctx.lineTo(cx, p.y);
          ctx.lineTo(cx + 8, p.y - 9);
          ctx.lineTo(cx + 14, p.y);
          ctx.stroke();
        } else {
          // Classic pink-and-blue rubber eraser
          const pinkW = Math.round(p.w * 0.65);
          ctx.fillStyle = '#FDA4AF';
          ctx.beginPath();
          ctx.roundRect(p.x, p.y, pinkW + 4, p.h, [5, 0, 0, 5]);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#93C5FD';
          ctx.beginPath();
          ctx.roundRect(p.x + pinkW, p.y, p.w - pinkW, p.h, [0, 5, 5, 0]);
          ctx.fill();
          ctx.stroke();
        }

        ctx.restore();
      }

      // Rocket boost flame doodle under feet
      if (rocketTimer > 0) {
        ctx.save();
        ctx.fillStyle = '#F59E0B';
        ctx.strokeStyle = '#1E293B';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(playerX - 10, playerY + 2);
        ctx.lineTo(playerX, playerY + 24 + Math.random() * 8);
        ctx.lineTo(playerX + 10, playerY + 2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // Stick figure climber
      drawStickFigure(ctx, playerX, playerY, {
        airborne: true,
        armsUp: vy < -320 || rocketTimer > 0,
        facingLeft,
      });

      // Particles
      for (const pt of particles) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, pt.life);
        ctx.fillStyle = pt.color;
        ctx.strokeStyle = '#1E293B';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // Floating score pops
      for (const pop of pops) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, pop.life);
        ctx.fillStyle = pop.color;
        ctx.font = '700 17px "Bricolage Grotesque", sans-serif';
        ctx.fillText(pop.text, pop.x, pop.y);
        ctx.restore();
      }

      // Quiet bottom control reminder
      ctx.fillStyle = '#64748B';
      ctx.font = '600 12px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(
        'Slide mouse/finger or use Left/Right arrows · Land on the right yellow Maths Boost pad!',
        60,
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
      style={{ aspectRatio: '760 / 430' }}
    />
  );
};

// ============================================================================
// GAME 5: INK SPLAT WHACK-A-CRAB (Fast Reflex Tapping + 11+ Word/Number Rules)
// ============================================================================
export const CrabSplatCanvas: React.FC<CanvasGameProps> = ({
  muted,
  onHudUpdate,
  onGameOver,
}) => {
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
    const H = 400;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // 3x3 grid of large sketched inkpot burrows
    const holes: Array<{ x: number; y: number; keyNum: number }> = [];
    const cols = 3;
    const rows = 3;
    const colStart = 175;
    const colGap = 205;
    const rowStart = 118;
    const rowGap = 112;
    let num = 1;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        holes.push({ x: colStart + c * colGap, y: rowStart + r * rowGap, keyNum: num });
        num += 1;
      }
    }

    interface CrabSlot {
      active: boolean;
      kind: 'target' | 'decoy' | 'golden';
      label: string;
      progress: number; // 0..1 pop-up height
      phase: 'rising' | 'stay' | 'falling';
      stayTimer: number;
      wigglePhase: number;
    }

    interface SplatMark {
      x: number;
      y: number;
      color: string;
      life: number;
      radius: number;
    }

    interface PopText {
      x: number;
      y: number;
      text: string;
      color: string;
      life: number;
    }

    const slots: CrabSlot[] = holes.map(() => ({
      active: false,
      kind: 'target',
      label: '',
      progress: 0,
      phase: 'falling',
      stayTimer: 0,
      wigglePhase: 0,
    }));

    const usedRuleIds: string[] = [];
    let currentRule: CrabTargetRule = nextCrabTargetRule(usedRuleIds);
    usedRuleIds.push(currentRule.id);

    let ruleTimer = 11.5;
    let spawnTimer = 0.35;
    let timeLeft = 45;
    let score = 0;
    let streak = 0;
    let hearts = 3;
    let correctSplats = 0;
    let ended = false;

    const splats: SplatMark[] = [];
    const pops: PopText[] = [];

    const pushHud = () => {
      onHudRef.current({
        score,
        primaryStat: `${Math.ceil(timeLeft)}s left`,
        hearts,
        brainCue: {
          tag: currentRule.tag,
          prompt: `${currentRule.cue}  (Keys 1–9 or Tap!)`,
        },
      });
    };

    const finish = (headline: string) => {
      if (ended) return;
      ended = true;
      playDoodleSound('fanfare', mutedRef.current);
      const summary = `${correctSplats} spot-on 11+ crab splat${correctSplats === 1 ? '' : 's'}!`;
      onOverRef.current(score, headline, summary);
    };

    const spawnCrab = () => {
      const activeCount = slots.filter((s) => s.active).length;
      if (activeCount >= 4) return;
      const freeIndices = slots
        .map((s, idx) => (!s.active ? idx : -1))
        .filter((idx) => idx >= 0);
      if (freeIndices.length === 0) return;

      const idx = freeIndices[Math.floor(Math.random() * freeIndices.length)];
      const roll = Math.random();
      const kind: CrabSlot['kind'] =
        roll < 0.12 ? 'golden' : roll < 0.66 ? 'target' : 'decoy';
      const label =
        kind === 'golden'
          ? '★ BONUS'
          : kind === 'target'
            ? currentRule.targets[Math.floor(Math.random() * currentRule.targets.length)]
            : currentRule.decoys[Math.floor(Math.random() * currentRule.decoys.length)];

      slots[idx] = {
        active: true,
        kind,
        label,
        progress: 0.05,
        phase: 'rising',
        stayTimer: kind === 'golden' ? 1.85 : 2.15 + Math.random() * 0.75,
        wigglePhase: Math.random() * Math.PI * 2,
      };
    };

    const hitSlot = (idx: number) => {
      if (ended) return;
      const slot = slots[idx];
      const hole = holes[idx];
      if (!slot || !slot.active || slot.progress < 0.2) return;

      // Clear crab immediately
      slot.active = false;
      slot.progress = 0;

      if (slot.kind === 'golden') {
        streak += 1;
        correctSplats += 1;
        score += 30;
        splats.push({ x: hole.x, y: hole.y - 24, color: '#FACC15', life: 0.7, radius: 34 });
        pops.push({ x: hole.x - 36, y: hole.y - 54, text: 'CROWN +30!', color: '#D97706', life: 0.95 });
        playDoodleSound('splat', mutedRef.current);
        playDoodleSound('ding', mutedRef.current);
      } else if (slot.kind === 'target') {
        streak += 1;
        correctSplats += 1;
        const pts = 20 + Math.min(25, (streak - 1) * 5);
        score += pts;
        const inkPalette = ['#38BDF8', '#4ADE80', '#A78BFA', '#FB923C'];
        splats.push({
          x: hole.x,
          y: hole.y - 24,
          color: inkPalette[correctSplats % inkPalette.length],
          life: 0.65,
          radius: 30,
        });
        pops.push({
          x: hole.x - 36,
          y: hole.y - 54,
          text: streak > 1 ? `SPLAT +${pts} (${streak}x)` : `SPLAT +${pts}`,
          color: '#0284C7',
          life: 0.9,
        });
        playDoodleSound('splat', mutedRef.current);
      } else {
        streak = 0;
        hearts -= 1;
        splats.push({ x: hole.x, y: hole.y - 24, color: '#F43F5E', life: 0.7, radius: 28 });
        pops.push({ x: hole.x - 38, y: hole.y - 54, text: 'INK BACKFIRE!', color: '#DC2626', life: 0.95 });
        playDoodleSound('bonk', mutedRef.current);
        if (hearts <= 0) {
          finish('Inky fingers — super speedy spotting!');
        }
      }
      pushHud();
    };

    const onPointerDown = (e: PointerEvent) => {
      if (ended) return;
      e.preventDefault();
      const rect = canvas.getBoundingClientRect();
      const px = ((e.clientX - rect.left) / rect.width) * W;
      const py = ((e.clientY - rect.top) / rect.height) * H;

      // Generous hit box around each burrow & crab placard
      for (let i = 0; i < holes.length; i++) {
        const h = holes[i];
        if (Math.abs(px - h.x) <= 74 && py >= h.y - 84 && py <= h.y + 24) {
          hitSlot(i);
          break;
        }
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (ended) return;
      if (e.key >= '1' && e.key <= '9') {
        const idx = Number(e.key) - 1;
        if (idx >= 0 && idx < holes.length) {
          hitSlot(idx);
        }
      }
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);

    let lastTime = performance.now();
    let hudTick = 0;
    let rafId = 0;

    const drawCrab = (
      x: number,
      baseY: number,
      slot: CrabSlot,
    ) => {
      const lift = slot.progress * 52;
      const cy = baseY + 12 - lift;
      const wobble = Math.sin(slot.wigglePhase) * 3;
      const bodyColor = slot.kind === 'golden' ? '#FACC15' : '#FB7185';

      ctx.save();
      // Clip to above the inkpot lip so crabs emerge smoothly from the burrow
      ctx.beginPath();
      ctx.rect(x - 86, baseY - 102, 172, 108);
      ctx.clip();

      ctx.strokeStyle = '#1E293B';
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      // Snapping claws
      ctx.beginPath();
      ctx.moveTo(x - 24, cy + 4);
      ctx.quadraticCurveTo(x - 38, cy - 6 + wobble, x - 34, cy - 16 + wobble);
      ctx.moveTo(x + 24, cy + 4);
      ctx.quadraticCurveTo(x + 38, cy - 6 - wobble, x + 34, cy - 16 - wobble);
      ctx.stroke();

      ctx.fillStyle = bodyColor;
      ctx.beginPath();
      ctx.arc(x - 35, cy - 18 + wobble, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x + 35, cy - 18 - wobble, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Crab shell body
      ctx.fillStyle = bodyColor;
      ctx.beginPath();
      ctx.ellipse(x, cy + 8, 28, 18, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Goofy stalk eyes
      ctx.beginPath();
      ctx.moveTo(x - 10, cy - 8);
      ctx.lineTo(x - 13, cy - 18);
      ctx.moveTo(x + 10, cy - 8);
      ctx.lineTo(x + 13, cy - 18);
      ctx.stroke();

      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(x - 13, cy - 20, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x + 13, cy - 20, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#1E293B';
      ctx.beginPath();
      ctx.arc(x - 12, cy - 20, 2, 0, Math.PI * 2);
      ctx.arc(x + 14, cy - 20, 2, 0, Math.PI * 2);
      ctx.fill();

      // Crown for golden bonus crab
      if (slot.kind === 'golden') {
        ctx.fillStyle = '#FEF08A';
        ctx.beginPath();
        ctx.moveTo(x - 12, cy - 25);
        ctx.lineTo(x - 14, cy - 35);
        ctx.lineTo(x - 5, cy - 29);
        ctx.lineTo(x, cy - 38);
        ctx.lineTo(x + 5, cy - 29);
        ctx.lineTo(x + 14, cy - 35);
        ctx.lineTo(x + 12, cy - 25);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      // Cheeky grin
      ctx.beginPath();
      ctx.arc(x, cy + 9, 8, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.lineWidth = 2;
      ctx.stroke();

      // High-contrast word/number placard held cleanly over crab
      const cardW = Math.max(76, slot.label.length * 9.5 + 20);
      const cardY = cy - 52;
      ctx.fillStyle = slot.kind === 'golden' ? '#FEF08A' : '#FFFFFF';
      ctx.strokeStyle = '#1E293B';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.roundRect(x - cardW / 2, cardY, cardW, 24, 6);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#0F172A';
      ctx.font = '700 13px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(slot.label, x, cardY + 12.5);

      ctx.restore();
    };

    const loop = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      if (!ended) {
        timeLeft = Math.max(0, timeLeft - dt);

        // Rotate 11+ target rule smoothly every ~11.5 seconds
        ruleTimer -= dt;
        if (ruleTimer <= 0 && timeLeft > 3) {
          ruleTimer = 11.5;
          currentRule = nextCrabTargetRule(usedRuleIds.slice(-4));
          usedRuleIds.push(currentRule.id);
          // Gently duck active word/number crabs so players never suffer a surprise rule switch
          for (const slot of slots) {
            if (slot.active && slot.kind !== 'golden') {
              slot.phase = 'falling';
              slot.stayTimer = 0;
            }
          }
          playDoodleSound('skillUnlock', mutedRef.current);
          pushHud();
        }

        // Spawn crabs steadily
        spawnTimer -= dt;
        if (spawnTimer <= 0) {
          spawnCrab();
          spawnTimer = Math.max(0.48, 0.86 - (45 - timeLeft) * 0.006);
        }

        // Animate crab pop-up / stay / duck
        for (const slot of slots) {
          if (!slot.active) continue;
          slot.wigglePhase += dt * 7;
          if (slot.phase === 'rising') {
            slot.progress += dt * 4.4;
            if (slot.progress >= 1) {
              slot.progress = 1;
              slot.phase = 'stay';
            }
          } else if (slot.phase === 'stay') {
            slot.stayTimer -= dt;
            if (slot.stayTimer <= 0) {
              slot.phase = 'falling';
            }
          } else {
            slot.progress -= dt * 3.8;
            if (slot.progress <= 0) {
              slot.progress = 0;
              slot.active = false;
            }
          }
        }

        for (let i = splats.length - 1; i >= 0; i--) {
          splats[i].life -= dt;
          if (splats[i].life <= 0) splats.splice(i, 1);
        }
        for (let i = pops.length - 1; i >= 0; i--) {
          pops[i].y -= 34 * dt;
          pops[i].life -= dt;
          if (pops[i].life <= 0) pops.splice(i, 1);
        }

        if (timeLeft <= 0 && !ended) {
          finish('Time up — ink-splatting legend!');
        }

        hudTick += dt;
        if (hudTick >= 0.12) {
          hudTick = 0;
          pushHud();
        }
      }

      drawNotebookPaper(ctx, W, H);

      // Draw burrows + emerging crabs
      for (let i = 0; i < holes.length; i++) {
        const hole = holes[i];
        const slot = slots[i];

        // Back rim of burrow
        ctx.save();
        ctx.fillStyle = '#1E293B';
        ctx.beginPath();
        ctx.ellipse(hole.x, hole.y + 8, 52, 13, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#334155';
        ctx.beginPath();
        ctx.ellipse(hole.x, hole.y + 6, 44, 9, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        if (slot.active) {
          drawCrab(hole.x, hole.y, slot);
        }

        // Front lip highlight + subtle keyboard key badge
        ctx.save();
        ctx.strokeStyle = '#1E293B';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.ellipse(hole.x, hole.y + 8, 52, 13, 0, 0.08 * Math.PI, 0.92 * Math.PI);
        ctx.stroke();

        ctx.fillStyle = '#94A3B8';
        ctx.font = '600 10px "IBM Plex Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(String(hole.keyNum), hole.x + 60, hole.y + 12);
        ctx.restore();
      }

      // Draw watercolour ink splats
      for (const s of splats) {
        ctx.save();
        ctx.globalAlpha = Math.min(1, s.life * 1.6);
        ctx.fillStyle = s.color;
        ctx.strokeStyle = '#1E293B';
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let k = 0; k < 8; k++) {
          const a = (Math.PI * 2 * k) / 8;
          const r = k % 2 === 0 ? s.radius : s.radius * 0.56;
          const sx = s.x + Math.cos(a) * r;
          const sy = s.y + Math.sin(a) * r;
          if (k === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // Floating pops
      for (const pop of pops) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, pop.life);
        ctx.fillStyle = pop.color;
        ctx.font = '700 16px "Bricolage Grotesque", sans-serif';
        ctx.fillText(pop.text, pop.x, pop.y);
        ctx.restore();
      }

      if (!ended) {
        rafId = requestAnimationFrame(loop);
      }
    };

    pushHud();
    rafId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(rafId);
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="w-full h-auto block rounded-xl border-2 border-[#1E293B] bg-[#FDFBF4] touch-none select-none cursor-pointer"
      style={{ aspectRatio: '760 / 400' }}
    />
  );
};

// ============================================================================
// GAME 6: FLAPPY GOOFY FISH (Tap Through Giant Pencils + 11+ Dual Brain Gates)
// ============================================================================
export const FlappyFishCanvas: React.FC<CanvasGameProps> = ({
  muted,
  onHudUpdate,
  onGameOver,
}) => {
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

    const fishX = 164;
    const fishR = 16;

    interface PencilColumn {
      x: number;
      w: number;
      kind: 'single' | 'brainGate';
      // For 'single': gapCenter + gapH
      gapCenter?: number;
      gapH?: number;
      // For 'brainGate': two spacious gates separated by a short middle divider
      topGapCenter?: number;
      botGapCenter?: number;
      gateH?: number;
      prompt?: TwoChoiceBrainPrompt;
      correctIsTop?: boolean;
      passed: boolean;
      hit?: boolean;
    }

    interface Bubble {
      x: number;
      y: number;
      r: number;
      life: number;
    }

    interface PopText {
      x: number;
      y: number;
      text: string;
      color: string;
      life: number;
    }

    let fishY = H * 0.48;
    let fishVy = -140;
    let flapPhase = 0;
    let hearts = 3;
    let invulnTimer = 0;
    let score = 0;
    let streak = 0;
    let brainHits = 0;
    let timeLeft = 45;
    let ended = false;
    let colCount = 0;
    let lastPromptText = '';

    const columns: PencilColumn[] = [];
    const bubbles: Bubble[] = [];
    const pops: PopText[] = [];

    const spawnColumn = (startX: number) => {
      colCount += 1;
      // Every 2nd column is a Dual-Path 11+ Brain Gate (starting right on column #1 so brain fun begins immediately!)
      const isBrain = colCount % 2 === 1;
      if (isBrain) {
        const prompt = nextFlappyGatePrompt(lastPromptText);
        lastPromptText = prompt.prompt;
        columns.push({
          x: startX,
          w: 44,
          kind: 'brainGate',
          topGapCenter: 102,
          botGapCenter: 278,
          gateH: 118,
          prompt,
          correctIsTop: Math.random() < 0.5,
          passed: false,
        });
      } else {
        columns.push({
          x: startX,
          w: 42,
          kind: 'single',
          gapCenter: 115 + Math.random() * 150,
          gapH: 128,
          passed: false,
        });
      }
    };

    spawnColumn(W + 40);
    spawnColumn(W + 340);

    const getUpcomingCue = (): { tag: string; prompt: string } => {
      const nextGate = columns.find((c) => c.kind === 'brainGate' && !c.passed && c.prompt);
      if (nextGate?.prompt) {
        return {
          tag: nextGate.prompt.tag,
          prompt: `Swim through the right answer: ${nextGate.prompt.prompt}`,
        };
      }
      return {
        tag: 'Swim',
        prompt: 'Tap or press Space to glide between the giant pencils!',
      };
    };

    const pushHud = () => {
      onHudRef.current({
        score,
        primaryStat: `${Math.ceil(timeLeft)}s left`,
        hearts,
        brainCue: getUpcomingCue(),
      });
    };

    const doFlap = () => {
      if (ended) return;
      fishVy = -275;
      flapPhase = 1.6;
      bubbles.push(
        { x: fishX - 18, y: fishY + 4, r: 4.5, life: 0.65 },
        { x: fishX - 24, y: fishY - 4, r: 3, life: 0.5 },
      );
      playDoodleSound('flap', mutedRef.current);
    };

    const onPointerDown = (e: PointerEvent) => {
      e.preventDefault();
      doFlap();
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault();
        if (!e.repeat) doFlap();
      }
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);

    let lastTime = performance.now();
    let hudTick = 0;
    let rafId = 0;

    const finish = (headline: string) => {
      if (ended) return;
      ended = true;
      playDoodleSound('fanfare', mutedRef.current);
      const summary =
        brainHits > 0
          ? `${brainHits} 11+ Brain Gate${brainHits === 1 ? '' : 's'} nailed mid-swim!`
          : 'Great fin control through the pencil forest!';
      onOverRef.current(score, headline, summary);
    };

    const takeBonk = (label: string) => {
      if (invulnTimer > 0 || ended) return;
      hearts -= 1;
      streak = 0;
      invulnTimer = 1.3;
      fishVy = -210;
      pops.push({ x: fishX - 18, y: fishY - 26, text: label, color: '#DC2626', life: 0.9 });
      playDoodleSound('bonk', mutedRef.current);
      pushHud();
      if (hearts <= 0) {
        finish('Bumped a pencil — super flappy swimming!');
      }
    };

    const loop = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      if (!ended) {
        timeLeft = Math.max(0, timeLeft - dt);
        if (invulnTimer > 0) invulnTimer = Math.max(0, invulnTimer - dt);
        flapPhase += dt * 12;

        // Gentle kid-friendly fish physics
        fishVy += 740 * dt;
        fishVy = Math.max(-340, Math.min(340, fishVy));
        fishY += fishVy * dt;

        // Soft ceiling & water floor bounce instead of cheap instant death
        if (fishY < 24) {
          fishY = 24;
          fishVy = 40;
        }
        if (fishY > H - 24) {
          fishY = H - 24;
          fishVy = -230;
          takeBonk('SPLASH!');
        }

        const speed = Math.min(220, 175 + (45 - timeLeft) * 1.0);

        for (let i = columns.length - 1; i >= 0; i--) {
          const col = columns[i];
          col.x -= speed * dt;

          // Build solid vertical pencil segments for this column
          const segments: Array<{ y: number; h: number }> = [];
          if (col.kind === 'single') {
            const topEnd = (col.gapCenter ?? H / 2) - (col.gapH ?? 128) / 2;
            const botStart = (col.gapCenter ?? H / 2) + (col.gapH ?? 128) / 2;
            segments.push({ y: 0, h: Math.max(0, topEnd) });
            segments.push({ y: botStart, h: Math.max(0, H - botStart) });
          } else {
            const gH = col.gateH ?? 118;
            const topTop = (col.topGapCenter ?? 102) - gH / 2;
            const topBot = (col.topGapCenter ?? 102) + gH / 2;
            const botTop = (col.botGapCenter ?? 278) - gH / 2;
            const botBot = (col.botGapCenter ?? 278) + gH / 2;
            segments.push({ y: 0, h: Math.max(0, topTop) });
            segments.push({ y: topBot, h: Math.max(0, botTop - topBot) });
            segments.push({ y: botBot, h: Math.max(0, H - botBot) });
          }

          // Check pencil collision
          const withinX = fishX + fishR - 4 > col.x && fishX - fishR + 4 < col.x + col.w;
          if (withinX && invulnTimer <= 0) {
            for (const seg of segments) {
              if (seg.h > 4 && fishY + fishR - 5 > seg.y && fishY - fishR + 5 < seg.y + seg.h) {
                takeBonk('BONK!');
                break;
              }
            }
          }

          // Score when fish passes center of column
          if (!col.passed && col.x + col.w / 2 < fishX) {
            col.passed = true;
            if (col.kind === 'brainGate' && col.prompt) {
              const choseTop = fishY < H / 2;
              const isRight = choseTop === Boolean(col.correctIsTop);
              if (isRight) {
                streak += 1;
                brainHits += 1;
                const pts = 30 + Math.min(20, (streak - 1) * 5);
                score += pts;
                pops.push({
                  x: fishX + 12,
                  y: Math.max(36, fishY - 22),
                  text: streak > 1 ? `BRAIN +${pts} (${streak}x!)` : `BRAIN +${pts}!`,
                  color: '#059669',
                  life: 1.0,
                });
                playDoodleSound('ding', mutedRef.current);
              } else {
                streak = 0;
                score += 5;
                pops.push({
                  x: fishX + 12,
                  y: Math.max(36, fishY - 22),
                  text: `Oops! (${col.prompt.correctLabel}) +5`,
                  color: '#D97706',
                  life: 1.05,
                });
                playDoodleSound('gentleNudge', mutedRef.current);
              }
            } else {
              score += 10;
              pops.push({
                x: fishX + 12,
                y: Math.max(36, fishY - 22),
                text: '+10',
                color: '#0284C7',
                life: 0.75,
              });
              playDoodleSound('splash', mutedRef.current);
            }
            pushHud();
          }

          if (col.x + col.w < -60) {
            columns.splice(i, 1);
          }
        }

        // Maintain comfortable column spacing
        const rightmostX = columns.reduce((mx, c) => Math.max(mx, c.x), 0);
        if (rightmostX < W - 260) {
          spawnColumn(W + 45);
        }

        for (let i = bubbles.length - 1; i >= 0; i--) {
          bubbles[i].x -= 65 * dt;
          bubbles[i].y -= 35 * dt;
          bubbles[i].life -= dt;
          if (bubbles[i].life <= 0) bubbles.splice(i, 1);
        }

        for (let i = pops.length - 1; i >= 0; i--) {
          pops[i].y -= 30 * dt;
          pops[i].life -= dt;
          if (pops[i].life <= 0) pops.splice(i, 1);
        }

        if (timeLeft <= 0 && !ended) {
          finish('Time up — champion flappy fish!');
        }

        hudTick += dt;
        if (hudTick >= 0.12) {
          hudTick = 0;
          pushHud();
        }
      }

      // Draw ruled paper
      drawNotebookPaper(ctx, W, H);

      // Draw pencil columns & answer bubbles
      for (const col of columns) {
        if (col.kind === 'single') {
          const topEnd = (col.gapCenter ?? H / 2) - (col.gapH ?? 128) / 2;
          const botStart = (col.gapCenter ?? H / 2) + (col.gapH ?? 128) / 2;
          drawVerticalPencil(ctx, col.x, 0, col.w, topEnd, true);
          drawVerticalPencil(ctx, col.x, botStart, col.w, H - botStart, false);
        } else {
          const gH = col.gateH ?? 118;
          const topCenter = col.topGapCenter ?? 102;
          const botCenter = col.botGapCenter ?? 278;
          const topTop = topCenter - gH / 2;
          const topBot = topCenter + gH / 2;
          const botTop = botCenter - gH / 2;
          const botBot = botCenter + gH / 2;

          drawVerticalPencil(ctx, col.x, 0, col.w, topTop, true);
          // Middle eraser divider block between top and bottom answer gates
          const midH = Math.max(0, botTop - topBot);
          if (midH > 2) {
            ctx.save();
            ctx.fillStyle = '#FDA4AF';
            ctx.strokeStyle = '#1E293B';
            ctx.lineWidth = 2.4;
            ctx.beginPath();
            ctx.roundRect(col.x, topBot, col.w, midH, 8);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = '#93C5FD';
            ctx.beginPath();
            ctx.roundRect(col.x, topBot + midH * 0.52, col.w, midH * 0.48, [0, 0, 8, 8]);
            ctx.fill();
            ctx.stroke();
            ctx.restore();
          }
          drawVerticalPencil(ctx, col.x, botBot, col.w, H - botBot, false);

          // Draw Top & Bottom Answer Bubbles inside the two open gates
          if (col.prompt) {
            const topText = col.correctIsTop ? col.prompt.correctLabel : col.prompt.decoyLabel;
            const botText = col.correctIsTop ? col.prompt.decoyLabel : col.prompt.correctLabel;
            const gates = [
              { y: topCenter, text: topText, isRight: Boolean(col.correctIsTop) },
              { y: botCenter, text: botText, isRight: !col.correctIsTop },
            ];
            for (const g of gates) {
              ctx.save();
              const pillW = Math.max(58, g.text.length * 10 + 20);
              const gx = col.x + col.w / 2 - pillW / 2;
              const gy = g.y - 16;
              ctx.fillStyle = col.passed
                ? g.isRight
                  ? '#BBF7D0'
                  : '#F1F5F9'
                : '#FFFFFF';
              ctx.strokeStyle = col.passed && g.isRight ? '#059669' : '#0284C7';
              ctx.lineWidth = 2.4;
              ctx.beginPath();
              ctx.roundRect(gx, gy, pillW, 32, 16);
              ctx.fill();
              ctx.stroke();

              ctx.fillStyle = '#0F172A';
              ctx.font = '700 14px "IBM Plex Mono", monospace';
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              ctx.fillText(g.text, col.x + col.w / 2, g.y + 0.5);
              ctx.restore();
            }
          }
        }
      }

      // Draw water bubbles behind fish
      for (const b of bubbles) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, b.life);
        ctx.fillStyle = '#E0F2FE';
        ctx.strokeStyle = '#0284C7';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // Draw Goofy Fish (with protective translucent bubble shield during brief invulnerability)
      const tilt = Math.max(-0.42, Math.min(0.45, fishVy / 520));
      if (invulnTimer > 0) {
        ctx.save();
        ctx.fillStyle = 'rgba(56, 189, 248, 0.22)';
        ctx.strokeStyle = '#0284C7';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(fishX, fishY, fishR + 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      if (invulnTimer <= 0 || Math.floor(invulnTimer * 14) % 2 === 0) {
        drawGoofyFish(ctx, fishX, fishY, fishR, '#38BDF8', tilt, flapPhase);
      }

      // Floating score pops
      for (const pop of pops) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, pop.life);
        ctx.fillStyle = pop.color;
        ctx.font = '700 16px "Bricolage Grotesque", sans-serif';
        ctx.fillText(pop.text, pop.x, pop.y);
        ctx.restore();
      }

      // Subtle bottom hint
      ctx.fillStyle = '#64748B';
      ctx.font = '600 12px "Plus Jakarta Sans", sans-serif';
      ctx.fillText('Tap anywhere or press Space to flap · Aim for the right answer bubble!', 60, H - 10);

      if (!ended) {
        rafId = requestAnimationFrame(loop);
      }
    };

    pushHud();
    rafId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(rafId);
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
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
