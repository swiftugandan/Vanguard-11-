import React, { useState } from 'react';
import { CheckCircle2 } from 'lucide-react';

interface AnalogueWallClockProps {
  durationSeconds: number;
  elapsedSeconds: number;
  startMinute?: number;
  startHour?: number;
  showTarget?: boolean;
  calibrationMode?: boolean;
  onCalibrationConfirmed?: () => void;
  size?: number;
}

export const AnalogueWallClock: React.FC<AnalogueWallClockProps> = ({
  durationSeconds,
  elapsedSeconds,
  startMinute = 0,
  startHour = 9,
  showTarget = true,
  calibrationMode = false,
  onCalibrationConfirmed,
  size = 132,
}) => {
  const [feedback, setFeedback] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState(false);

  const isCompact = size < 100 && !calibrationMode;
  const durationMinutes = Math.max(1, Math.round(durationSeconds / 60));
  const targetMinute = (startMinute + durationMinutes) % 60;
  const currentTotalMinutes = startMinute + elapsedSeconds / 60;
  const secondAngle = (elapsedSeconds % 60) * 6;
  const minuteAngle = (currentTotalMinutes % 60) * 6;
  const hourAngle = ((startHour % 12) + currentTotalMinutes / 60) * 30;
  const targetAngle = targetMinute * 6;

  const polarToCart = (cx: number, cy: number, r: number, angleDeg: number) => {
    const rad = ((angleDeg - 90) * Math.PI) / 180;
    return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
  };

  const remainingFraction = Math.max(0, 1 - elapsedSeconds / Math.max(1, durationSeconds));
  const sweepDeg = Math.min(359, remainingFraction * durationMinutes * 6);
  const arcRadius = isCompact ? 46 : 44;
  const arcStart = polarToCart(60, 60, arcRadius, minuteAngle);
  const arcEnd = polarToCart(60, 60, arcRadius, minuteAngle + sweepDeg);
  const largeArc = sweepDeg > 180 ? 1 : 0;

  const isSignalSweep =
    showTarget && durationSeconds - elapsedSeconds <= 90 && durationSeconds - elapsedSeconds > 0;

  const handleDialClick = (e: React.MouseEvent<SVGSVGElement>) => {
    if (!calibrationMode || confirmed) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = e.clientX - cx;
    const dy = e.clientY - cy;
    let deg = (Math.atan2(dy, dx) * 180) / Math.PI + 90;
    if (deg < 0) deg += 360;
    const tappedMinute = Math.round(deg / 6) % 60;

    const diff = Math.min(
      Math.abs(tappedMinute - targetMinute),
      60 - Math.abs(tappedMinute - targetMinute),
    );
    if (diff <= 3) {
      setConfirmed(true);
      setFeedback(`Spot on! Time ends at :${String(targetMinute).padStart(2, '0')}.`);
      setTimeout(() => onCalibrationConfirmed?.(), 450);
    } else {
      setFeedback(
        `Nearly—count ${durationMinutes} mins from 12 (near the ${
          targetMinute === 0 ? '12' : Math.round(targetMinute / 5) || 12
        }).`,
      );
    }
  };

  return (
    <div className="inline-flex flex-col items-center">
      <svg
        width={size}
        height={size}
        viewBox="0 0 120 120"
        onClick={handleDialClick}
        className={`select-none shrink-0 ${calibrationMode ? 'cursor-crosshair' : ''}`}
        aria-label="Exam wall clock"
      >
        {/* Crisp High-Contrast Face */}
        <circle
          cx="60"
          cy="60"
          r="56"
          fill="#FFFFFF"
          stroke={isSignalSweep ? '#D97706' : '#0F172A'}
          strokeWidth={isCompact ? '3.5' : isSignalSweep ? '3.5' : '2.4'}
        />

        {/* Remaining Time Wedge (Timed Mode Only) */}
        {showTarget && !calibrationMode && sweepDeg > 1 && (
          <path
            d={`M 60 60 L ${arcStart.x.toFixed(1)} ${arcStart.y.toFixed(1)} A ${arcRadius} ${arcRadius} 0 ${largeArc} 1 ${arcEnd.x.toFixed(1)} ${arcEnd.y.toFixed(1)} Z`}
            fill={isSignalSweep ? 'rgba(217, 119, 6, 0.26)' : 'rgba(2, 132, 199, 0.16)'}
          />
        )}

        {/* Dial Ticks: 12 crisp hour markers on compact view, full 60 ticks on large view */}
        {isCompact
          ? Array.from({ length: 12 }).map((_, i) => {
              const isCardinal = i % 3 === 0;
              const p1 = polarToCart(60, 60, isCardinal ? 42 : 46, i * 30);
              const p2 = polarToCart(60, 60, 52, i * 30);
              return (
                <line
                  key={i}
                  x1={p1.x}
                  y1={p1.y}
                  x2={p2.x}
                  y2={p2.y}
                  stroke={isCardinal ? '#0F172A' : '#64748B'}
                  strokeWidth={isCardinal ? 3 : 2}
                  strokeLinecap="round"
                />
              );
            })
          : Array.from({ length: 60 }).map((_, i) => {
              const isHour = i % 5 === 0;
              const p1 = polarToCart(60, 60, isHour ? 45 : 49, i * 6);
              const p2 = polarToCart(60, 60, 52, i * 6);
              return (
                <line
                  key={i}
                  x1={p1.x}
                  y1={p1.y}
                  x2={p2.x}
                  y2={p2.y}
                  stroke={isHour ? '#0F172A' : '#94A3B8'}
                  strokeWidth={isHour ? 2 : 0.9}
                />
              );
            })}

        {/* Numerals: Crisp large numbers on full clock; bold 12/3/6/9 omitted on tiny compact dial to prevent crowding */}
        {!isCompact &&
          [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((num, idx) => {
            const pos = polarToCart(60, 60, 35.5, idx * 30);
            return (
              <text
                key={num}
                x={pos.x}
                y={pos.y + 3.8}
                textAnchor="middle"
                fontSize="10.5"
                fontWeight="700"
                fill="#0F172A"
                fontFamily="IBM Plex Mono, monospace"
              >
                {num}
              </text>
            );
          })}

        {/* Red Finish Marker (Timed Mode Only) */}
        {showTarget && (!calibrationMode || confirmed) && (() => {
          const tp = polarToCart(60, 60, isCompact ? 48 : 49.5, targetAngle);
          return <circle cx={tp.x} cy={tp.y} r={isCompact ? '5' : '4'} fill="#DC2626" />;
        })()}

        {/* Hour Hand */}
        {(() => {
          const h = polarToCart(60, 60, isCompact ? 25 : 26, hourAngle);
          return (
            <line
              x1="60"
              y1="60"
              x2={h.x}
              y2={h.y}
              stroke="#0F172A"
              strokeWidth={isCompact ? '4.4' : '3.4'}
              strokeLinecap="round"
            />
          );
        })()}

        {/* Minute Hand */}
        {(() => {
          const m = polarToCart(60, 60, isCompact ? 38 : 40, minuteAngle);
          return (
            <line
              x1="60"
              y1="60"
              x2={m.x}
              y2={m.y}
              stroke="#0284C7"
              strokeWidth={isCompact ? '3.4' : '2.6'}
              strokeLinecap="round"
            />
          );
        })()}

        {/* Live Second Hand (Visible whenever clock is running) */}
        {!calibrationMode && (() => {
          const s = polarToCart(60, 60, isCompact ? 42 : 43, secondAngle);
          const tail = polarToCart(60, 60, 10, secondAngle + 180);
          return (
            <line
              x1={tail.x}
              y1={tail.y}
              x2={s.x}
              y2={s.y}
              stroke={isSignalSweep ? '#D97706' : '#DC2626'}
              strokeWidth={isCompact ? '2' : '1.4'}
              strokeLinecap="round"
            />
          );
        })()}

        {/* Centre Pin */}
        <circle cx="60" cy="60" r={isCompact ? '4' : '3.2'} fill="#0F172A" />
      </svg>

      {calibrationMode && (
        <div className="mt-4 text-center space-y-1.5 max-w-xs">
          <p className="text-sm font-medium text-slate-900">
            Tap where the big hand will point after {durationMinutes} minutes.
          </p>
          {feedback && (
            <p
              className={`text-xs font-medium inline-flex items-center gap-1 ${
                confirmed ? 'text-emerald-700' : 'text-amber-700'
              }`}
            >
              {confirmed && <CheckCircle2 className="w-3.5 h-3.5" />}
              {feedback}
            </p>
          )}
        </div>
      )}
    </div>
  );
};
