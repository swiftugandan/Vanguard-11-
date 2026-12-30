import React from 'react';

export type BuddyMood = 'wave' | 'cheer' | 'think' | 'run' | 'fix' | 'search' | 'breathe';

interface DoodleBuddyProps {
  mood: BuddyMood;
  size?: number;
  className?: string;
}

/**
 * Expressive Goofyfish-inspired hand-drawn stick-figure study buddy ("Sketch").
 * Renders crisp rounded ink lines (#1E293B) with subtle highlighter pops and gentle
 * compositor-only motion (respecting prefers-reduced-motion).
 */
export const DoodleBuddy: React.FC<DoodleBuddyProps> = ({
  mood,
  size = 64,
  className = '',
}) => {
  const animClass =
    mood === 'cheer'
      ? 'animate-doodle-cheer'
      : mood === 'breathe'
        ? 'animate-doodle-breathe'
        : mood === 'run' || mood === 'fix'
          ? 'animate-doodle-wiggle'
          : 'animate-doodle-bob';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 88 88"
      fill="none"
      aria-hidden="true"
      className={`shrink-0 select-none ${animClass} ${className}`}
    >
      {/* Subtle sketchbook highlighter circle behind buddy */}
      <circle
        cx="44"
        cy="48"
        r="30"
        fill={
          mood === 'cheer'
            ? '#DCFCE7'
            : mood === 'think'
              ? '#E0F2FE'
              : mood === 'fix'
                ? '#FEF3C7'
                : mood === 'run'
                  ? '#FFEDD5'
                  : mood === 'breathe'
                    ? '#E0F2FE'
                    : '#FEF9C3'
        }
      />

      {mood === 'wave' && (
        <g stroke="#1E293B" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
          {/* Head */}
          <circle cx="42" cy="24" r="11" fill="#FFFFFF" />
          {/* Tuft of hair */}
          <path d="M38 13 C37 9, 41 8, 42 12 C45 8, 48 10, 46 13" strokeWidth="2.4" />
          {/* Eyes & big grin */}
          <circle cx="38.5" cy="23" r="1.4" fill="#1E293B" stroke="none" />
          <circle cx="45.5" cy="22.5" r="1.4" fill="#1E293B" stroke="none" />
          <path d="M38 28 Q42.5 32.5 47 27.5" strokeWidth="2.5" />
          {/* Body */}
          <path d="M42 35 Q41 48 43 59" />
          {/* Left arm holding pencil */}
          <path d="M42 42 L26 49" />
          <path d="M18 42 L28 52" stroke="#0284C7" strokeWidth="4" />
          <path d="M16 40 L18.5 42.5" stroke="#F59E0B" strokeWidth="3.5" />
          {/* Right arm waving high */}
          <path d="M42 41 Q56 36 63 22" />
          {/* Motion lines around waving hand */}
          <path d="M68 18 Q71 22 69 27" stroke="#0284C7" strokeWidth="2.2" />
          <path d="M56 14 Q59 12 62 14" stroke="#0284C7" strokeWidth="2.2" />
          {/* Legs */}
          <path d="M43 59 L34 76" />
          <path d="M43 59 L53 75" />
          {/* Little goofy shoes */}
          <path d="M34 76 L28 76" />
          <path d="M53 75 L59 75" />
        </g>
      )}

      {mood === 'cheer' && (
        <g stroke="#1E293B" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
          {/* Starbursts */}
          <path d="M15 20 L19 20 M17 18 L17 22" stroke="#F59E0B" strokeWidth="2.6" />
          <path d="M70 16 L76 16 M73 13 L73 19" stroke="#0284C7" strokeWidth="2.6" />
          <path d="M72 42 L77 40" stroke="#10B981" strokeWidth="2.5" />
          <path d="M12 42 L17 44" stroke="#F59E0B" strokeWidth="2.5" />
          {/* Head */}
          <circle cx="44" cy="24" r="11" fill="#FFFFFF" />
          <path d="M40 13 C41 8, 45 9, 44 13 C47 9, 50 11, 48 13" strokeWidth="2.4" />
          {/* Happy squinting eyes & wide open smile */}
          <path d="M38 22 Q40 19.5 42 22" strokeWidth="2.3" />
          <path d="M46 22 Q48 19.5 50 22" strokeWidth="2.3" />
          <path d="M39 27 Q44 33 49 27 Z" fill="#F59E0B" strokeWidth="2.2" />
          {/* Body jumping */}
          <path d="M44 35 L44 56" />
          {/* Both arms thrown high in V */}
          <path d="M44 42 L23 26" />
          <path d="M44 42 L65 25" />
          {/* Star-jump legs */}
          <path d="M44 56 L29 71" />
          <path d="M44 56 L59 71" />
          {/* Ground bounce shadow */}
          <ellipse cx="44" cy="79" rx="14" ry="2.5" fill="#1E293B" opacity="0.16" stroke="none" />
        </g>
      )}

      {mood === 'think' && (
        <g stroke="#1E293B" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
          {/* Curly thought squiggle */}
          <path
            d="M62 18 C65 11, 74 12, 72 19 C70 23, 64 23, 66 28"
            stroke="#0284C7"
            strokeWidth="2.6"
          />
          <circle cx="67" cy="33" r="1.6" fill="#0284C7" stroke="none" />
          {/* Head tilted slightly */}
          <circle cx="40" cy="26" r="11" fill="#FFFFFF" />
          <path d="M35 15 C36 11, 40 11, 41 15" strokeWidth="2.3" />
          {/* Curious eyes & crooked thinking mouth */}
          <circle cx="37" cy="25" r="1.4" fill="#1E293B" stroke="none" />
          <circle cx="44" cy="24.5" r="1.4" fill="#1E293B" stroke="none" />
          <path d="M37 31 Q41 29.5 45 31.5" strokeWidth="2.4" />
          {/* Body */}
          <path d="M40 37 Q39 49 41 60" />
          {/* Hand tapping chin with pencil */}
          <path d="M40 43 L52 46 L48 34" />
          <path d="M49 34 L57 25" stroke="#F59E0B" strokeWidth="3.4" />
          {/* Other hand on hip */}
          <path d="M40 43 L27 50 L36 56" />
          {/* Legs */}
          <path d="M41 60 L34 76" />
          <path d="M41 60 L49 76" />
          <path d="M34 76 L29 76" />
          <path d="M49 76 L54 76" />
        </g>
      )}

      {mood === 'run' && (
        <g stroke="#1E293B" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
          {/* Speed lines */}
          <path d="M10 34 L21 34" stroke="#0284C7" strokeWidth="2.4" />
          <path d="M8 46 L18 46" stroke="#F59E0B" strokeWidth="2.4" />
          <path d="M12 58 L20 58" stroke="#0284C7" strokeWidth="2.4" />
          {/* Head leaning forward */}
          <circle cx="52" cy="24" r="10.5" fill="#FFFFFF" />
          <path d="M43 17 L37 14" strokeWidth="2.3" />
          <circle cx="55.5" cy="23" r="1.5" fill="#1E293B" stroke="none" />
          <path d="M51 29 Q56 31 59 28" strokeWidth="2.3" />
          {/* Forward-leaning torso */}
          <path d="M49 34 L41 55" />
          {/* Pumping arms */}
          <path d="M46 41 L64 38 L69 32" />
          <path d="M46 41 L30 46 L25 39" />
          {/* Striding legs */}
          <path d="M41 55 L58 63 L63 75" />
          <path d="M41 55 L28 65 L19 61" />
        </g>
      )}

      {mood === 'fix' && (
        <g stroke="#1E293B" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
          {/* Head */}
          <circle cx="38" cy="25" r="10.5" fill="#FFFFFF" />
          {/* Little backwards cap */}
          <path d="M29 20 Q38 12 47 20" fill="#F59E0B" strokeWidth="2.4" />
          <path d="M23 20 L31 20" strokeWidth="2.8" />
          {/* Determined smiling eyes */}
          <circle cx="36" cy="25" r="1.4" fill="#1E293B" stroke="none" />
          <circle cx="42.5" cy="25" r="1.4" fill="#1E293B" stroke="none" />
          <path d="M35.5 30 Q39.5 33 43.5 30" strokeWidth="2.3" />
          {/* Body */}
          <path d="M38 36 L38 59" />
          {/* Arm holding chunky cartoon wrench */}
          <path d="M38 43 L56 44" />
          <path d="M56 44 L67 33" stroke="#0284C7" strokeWidth="4.2" />
          <path d="M64 29 C69 27, 74 32, 70 36" stroke="#0284C7" strokeWidth="3" />
          {/* Spark near wrench */}
          <path d="M72 22 L76 20 M66 19 L67 15" stroke="#F59E0B" strokeWidth="2.4" />
          {/* Left arm */}
          <path d="M38 44 L25 53" />
          {/* Legs */}
          <path d="M38 59 L29 76" />
          <path d="M38 59 L48 76" />
        </g>
      )}

      {mood === 'search' && (
        <g stroke="#1E293B" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
          {/* Head */}
          <circle cx="36" cy="26" r="10.5" fill="#FFFFFF" />
          <path d="M32 15 C34 11, 38 11, 39 15" strokeWidth="2.3" />
          <circle cx="34" cy="25" r="1.4" fill="#1E293B" stroke="none" />
          <circle cx="40.5" cy="25" r="1.4" fill="#1E293B" stroke="none" />
          <path d="M35 31 Q38.5 33.5 42 31" strokeWidth="2.3" />
          {/* Body */}
          <path d="M36 37 L37 59" />
          {/* Holding big magnifying glass */}
          <path d="M37 44 L54 46" />
          <path d="M54 46 L59 38" stroke="#F59E0B" strokeWidth="4" />
          <circle cx="64" cy="30" r="10" fill="#E0F2FE" stroke="#0284C7" strokeWidth="3" />
          <path d="M60 26 Q64 23 68 27" stroke="#FFFFFF" strokeWidth="2.2" />
          {/* Other arm */}
          <path d="M36 44 L24 52" />
          {/* Legs */}
          <path d="M37 59 L29 76" />
          <path d="M37 59 L47 76" />
        </g>
      )}

      {mood === 'breathe' && (
        <g stroke="#1E293B" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
          {/* Calm floating clouds/swirls */}
          <path d="M14 26 Q18 22 22 26 Q26 22 30 26" stroke="#0284C7" strokeWidth="2.2" />
          <path d="M60 24 Q64 20 68 24 Q72 20 76 24" stroke="#0284C7" strokeWidth="2.2" />
          {/* Peaceful closed-eye face */}
          <circle cx="44" cy="27" r="11" fill="#FFFFFF" />
          <path d="M38.5 26 Q40.5 28.5 42.5 26" strokeWidth="2.3" />
          <path d="M45.5 26 Q47.5 28.5 49.5 26" strokeWidth="2.3" />
          <path d="M41 32 Q44 34.5 47 32" strokeWidth="2.3" />
          {/* Sitting cross-legged */}
          <path d="M44 38 L44 59" />
          <path d="M44 45 L28 54 L34 60" />
          <path d="M44 45 L60 54 L54 60" />
          <path d="M44 59 Q30 63 26 70 Q44 73 62 70 Q58 63 44 59" />
        </g>
      )}
    </svg>
  );
};

/**
 * Tiny grinning goofy fish doodle used as a playful charm on tokens, arcade cards, and badges.
 */
export const GoofyFishIcon: React.FC<{ size?: number; className?: string }> = ({
  size = 24,
  className = '',
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 36 28"
    fill="none"
    aria-hidden="true"
    className={`shrink-0 ${className}`}
  >
    <path
      d="M8 14 C11 6, 23 5, 29 13 C31 15, 29 18, 27 20 C21 24, 11 22, 8 14 Z"
      fill="#FDE047"
      stroke="#1E293B"
      strokeWidth="2.4"
      strokeLinejoin="round"
    />
    <path
      d="M8 14 L2 8 L3.5 14 L2 20 Z"
      fill="#38BDF8"
      stroke="#1E293B"
      strokeWidth="2.2"
      strokeLinejoin="round"
    />
    <circle cx="22.5" cy="12" r="2.6" fill="#FFFFFF" stroke="#1E293B" strokeWidth="1.8" />
    <circle cx="23.2" cy="12" r="1.1" fill="#1E293B" />
    <path d="M18 17.5 Q22 20 26 17" stroke="#1E293B" strokeWidth="2" strokeLinecap="round" />
  </svg>
);
