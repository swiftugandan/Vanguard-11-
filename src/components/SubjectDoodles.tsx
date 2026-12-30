import React from 'react';
import type { DomainCode } from '../types/vanguard.ts';

/**
 * Goofyfish-inspired Home Hero illustration:
 * Hand-drawn stick-figure adventurer, giant pencil, stacked puzzle blocks,
 * goofy grinning fish buddy, and notebook doodles on cream paper.
 */
export const HeroGoofyfishScene: React.FC<{ goalReached?: boolean }> = ({
  goalReached = false,
}) => (
  <div className="relative w-full h-full min-h-[240px] bg-[#FEF9C3] flex items-center justify-center p-5 overflow-hidden select-none">
    {/* Faint horizontal notebook lines */}
    <div
      className="absolute inset-0 opacity-35 pointer-events-none"
      style={{
        backgroundImage: 'repeating-linear-gradient(transparent, transparent 23px, #93C5FD 24px)',
      }}
    />
    {/* Red notebook margin line */}
    <div className="absolute inset-y-0 left-7 w-[2px] bg-rose-300/70 pointer-events-none" />

    <svg
      viewBox="0 0 340 240"
      className="relative z-10 w-full max-w-[330px] h-auto"
      fill="none"
      aria-hidden="true"
    >
      {/* Floating doodle stars & squiggles */}
      <g stroke="#1E293B" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
        <path d="M46 42 L54 42 M50 38 L50 46" stroke="#0284C7" />
        <path d="M294 38 L302 38 M298 34 L298 42" stroke="#EA580C" />
        <path d="M276 74 Q284 66 292 74 Q300 82 308 74" stroke="#0284C7" strokeWidth="2.2" />
        <circle cx="72" cy="70" r="4" fill="#38BDF8" />
        <circle cx="264" cy="44" r="3.5" fill="#4ADE80" />
      </g>

      {/* Stacked sketchbook books on left */}
      <g stroke="#1E293B" strokeWidth="2.6" strokeLinejoin="round">
        <rect x="34" y="176" width="76" height="22" rx="4" fill="#38BDF8" />
        <line x1="46" y1="176" x2="46" y2="198" />
        <rect x="44" y="154" width="68" height="22" rx="4" fill="#FB923C" />
        <line x1="56" y1="154" x2="56" y2="176" />
        <rect x="40" y="134" width="58" height="20" rx="4" fill="#4ADE80" />
      </g>

      {/* Giant leaning yellow pencil */}
      <g transform="rotate(-14 140 160)" stroke="#1E293B" strokeWidth="2.8" strokeLinejoin="round">
        <rect x="96" y="128" width="112" height="18" rx="3" fill="#FACC15" />
        <rect x="82" y="128" width="14" height="18" rx="3" fill="#FDA4AF" />
        <rect x="95" y="128" width="7" height="18" fill="#E2E8F0" />
        <polygon points="208,128 228,137 208,146" fill="#FDE68A" />
        <polygon points="221,134 228,137 221,140" fill="#1E293B" />
      </g>

      {/* Expressive Stick-Figure Hero */}
      <g
        className={goalReached ? 'animate-doodle-cheer' : 'animate-doodle-bob'}
        style={{ transformOrigin: '166px 116px' }}
        stroke="#1E293B"
        strokeWidth="3.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {/* Head */}
        <circle cx="166" cy="70" r="18" fill="#FFFFFF" />
        {/* Hair tuft */}
        <path d="M159 52 C158 44, 165 44, 166 51 C171 44, 177 48, 173 53" strokeWidth="3" />
        {/* Eyes & Big Smile */}
        {goalReached ? (
          <>
            <path d="M157 68 Q160 64 163 68" strokeWidth="2.8" />
            <path d="M169 68 Q172 64 175 68" strokeWidth="2.8" />
            <path d="M158 76 Q166 84 174 76 Z" fill="#F59E0B" strokeWidth="2.4" />
          </>
        ) : (
          <>
            <circle cx="160" cy="68" r="2.2" fill="#1E293B" stroke="none" />
            <circle cx="172" cy="67.5" r="2.2" fill="#1E293B" stroke="none" />
            <path d="M159 76 Q166.5 83 174 75.5" strokeWidth="2.8" />
          </>
        )}
        {/* Torso */}
        <path d="M166 88 Q164 112 167 132" />
        {/* Arms */}
        {goalReached ? (
          <>
            <path d="M165 98 L134 74" />
            <path d="M165 98 L198 72" />
          </>
        ) : (
          <>
            <path d="M165 99 L140 118" />
            <path d="M165 98 Q190 92 204 68" />
            {/* Wave lines */}
            <path d="M212 62 Q217 69 213 77" stroke="#0284C7" strokeWidth="2.6" />
          </>
        )}
        {/* Legs */}
        <path d="M167 132 L149 172 L139 172" />
        <path d="M167 132 L188 170 L199 168" />
      </g>

      {/* Goofy Grinning Fish jumping beside our buddy */}
      <g
        className="animate-doodle-wiggle"
        style={{ transformOrigin: '266px 146px' }}
        stroke="#1E293B"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path
          d="M234 150 C242 128, 276 124, 294 146 C298 151, 294 159, 286 164 C269 174, 242 170, 234 150 Z"
          fill="#38BDF8"
        />
        <path d="M234 150 L216 134 L222 150 L216 166 Z" fill="#FACC15" />
        {/* Top silly fin */}
        <path d="M256 132 Q265 117 274 132" fill="#FB923C" />
        {/* Goofy big eye */}
        <circle cx="277" cy="144" r="6.5" fill="#FFFFFF" />
        <circle cx="279" cy="144" r="2.6" fill="#1E293B" stroke="none" />
        {/* Cheeky grin */}
        <path d="M266 157 Q278 164 289 156" strokeWidth="2.6" />
        {/* Water splash drops */}
        <path d="M242 184 Q264 176 286 184" stroke="#0284C7" strokeWidth="2.6" />
        <circle cx="234" cy="179" r="3" fill="#BAE6FD" stroke="#0284C7" strokeWidth="1.8" />
        <circle cx="296" cy="177" r="3" fill="#BAE6FD" stroke="#0284C7" strokeWidth="1.8" />
      </g>

      {/* Hand-drawn ground line */}
      <path
        d="M24 202 Q170 197 316 203"
        stroke="#1E293B"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </svg>
  </div>
);

/**
 * Hand-inked Goofyfish-style subject card artwork replacing static photos.
 */
export const SubjectDoodleArtwork: React.FC<{ domain: DomainCode }> = ({ domain }) => {
  if (domain === 'ENGLISH') {
    return (
      <div className="h-36 w-full bg-[#E0F2FE] border-b-2 border-[#1E293B] flex items-center justify-center overflow-hidden relative">
        <svg
          viewBox="0 0 220 132"
          className="w-full h-full max-w-[220px] transition-transform duration-150 group-hover-doodle-tilt"
          fill="none"
          aria-hidden="true"
        >
          {/* Floating storybook letters */}
          <text x="26" y="34" fill="#0284C7" fontFamily="Bricolage Grotesque, sans-serif" fontWeight="700" fontSize="18">
            Aa
          </text>
          <text x="172" y="32" fill="#EA580C" fontFamily="Bricolage Grotesque, sans-serif" fontWeight="700" fontSize="17">
            ?!
          </text>
          <path d="M56 26 Q66 18 76 26" stroke="#0284C7" strokeWidth="2.2" strokeLinecap="round" />

          {/* Giant open storybook */}
          <g stroke="#1E293B" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
            <path d="M36 96 Q74 86 110 98 Q146 86 184 96 L180 116 Q144 106 110 116 Q76 106 40 116 Z" fill="#FFFFFF" />
            <path d="M110 98 L110 116" />
            <path d="M52 103 L96 101" stroke="#94A3B8" strokeWidth="2" />
            <path d="M124 101 L168 103" stroke="#94A3B8" strokeWidth="2" />
          </g>

          {/* Stick figure sitting on the book reading happily */}
          <g stroke="#1E293B" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="98" cy="48" r="11" fill="#FFFFFF" />
            <circle cx="95" cy="47" r="1.4" fill="#1E293B" stroke="none" />
            <circle cx="102" cy="47" r="1.4" fill="#1E293B" stroke="none" />
            <path d="M95 53 Q99 56 103 53" strokeWidth="2.2" />
            <path d="M98 59 L98 84" />
            <path d="M98 67 L118 72" />
            <path d="M98 67 L81 74" />
            <path d="M98 84 L84 96" />
            <path d="M98 84 L112 96" />
            {/* Tiny mini book in hand */}
            <rect x="116" y="65" width="16" height="14" rx="2" fill="#FDE047" strokeWidth="2.2" />
          </g>

          {/* Silly doodle owl perched on right page */}
          <g stroke="#1E293B" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
            <ellipse cx="158" cy="77" rx="11" ry="13" fill="#FDE68A" />
            <circle cx="154" cy="74" r="3" fill="#FFFFFF" />
            <circle cx="162" cy="74" r="3" fill="#FFFFFF" />
            <circle cx="154" cy="74" r="1" fill="#1E293B" stroke="none" />
            <circle cx="162" cy="74" r="1" fill="#1E293B" stroke="none" />
            <polygon points="158,77 156,81 160,81" fill="#F97316" />
          </g>
        </svg>
      </div>
    );
  }

  if (domain === 'VR') {
    return (
      <div className="h-36 w-full bg-[#FEF9C3] border-b-2 border-[#1E293B] flex items-center justify-center overflow-hidden relative">
        <svg
          viewBox="0 0 220 132"
          className="w-full h-full max-w-[220px] transition-transform duration-150 group-hover-doodle-tilt"
          fill="none"
          aria-hidden="true"
        >
          {/* Juggling letter tiles A, B, C in arc */}
          <g stroke="#1E293B" strokeWidth="2.4" strokeLinejoin="round">
            <rect x="44" y="24" width="26" height="26" rx="5" fill="#FFFFFF" transform="rotate(-12 57 37)" />
            <text x="51" y="43" fill="#0284C7" fontFamily="IBM Plex Mono, monospace" fontWeight="700" fontSize="15">A</text>

            <rect x="97" y="12" width="26" height="26" rx="5" fill="#BAE6FD" transform="rotate(6 110 25)" />
            <text x="105" y="31" fill="#1E293B" fontFamily="IBM Plex Mono, monospace" fontWeight="700" fontSize="15">B</text>

            <rect x="150" y="24" width="26" height="26" rx="5" fill="#BBF7D0" transform="rotate(14 163 37)" />
            <text x="158" y="43" fill="#1E293B" fontFamily="IBM Plex Mono, monospace" fontWeight="700" fontSize="15">C</text>
          </g>

          {/* Dashed juggling arc */}
          <path
            d="M72 44 Q110 6 148 44"
            stroke="#EA580C"
            strokeWidth="2"
            strokeDasharray="4 4"
            strokeLinecap="round"
          />

          {/* Stick figure juggling happily */}
          <g stroke="#1E293B" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="110" cy="60" r="11" fill="#FFFFFF" />
            <circle cx="106.5" cy="59" r="1.4" fill="#1E293B" stroke="none" />
            <circle cx="113.5" cy="59" r="1.4" fill="#1E293B" stroke="none" />
            <path d="M106 65 Q110 69 114 65" strokeWidth="2.2" />
            <path d="M110 71 L110 96" />
            <path d="M110 79 L76 68 L70 57" />
            <path d="M110 79 L144 68 L150 57" />
            <path d="M110 96 L96 118 L89 118" />
            <path d="M110 96 L124 118 L131 118" />
          </g>
        </svg>
      </div>
    );
  }

  if (domain === 'MATHS') {
    return (
      <div className="h-36 w-full bg-[#DCFCE7] border-b-2 border-[#1E293B] flex items-center justify-center overflow-hidden relative">
        <svg
          viewBox="0 0 220 132"
          className="w-full h-full max-w-[220px] transition-transform duration-150 group-hover-doodle-tilt"
          fill="none"
          aria-hidden="true"
        >
          {/* Floating sketched maths symbols */}
          <text x="24" y="34" fill="#059669" fontFamily="IBM Plex Mono, monospace" fontWeight="700" fontSize="18">
            + ×
          </text>
          <text x="166" y="36" fill="#0284C7" fontFamily="IBM Plex Mono, monospace" fontWeight="700" fontSize="18">
            ¾ =
          </text>

          {/* Giant ruler seesaw */}
          <g stroke="#1E293B" strokeWidth="2.6" strokeLinejoin="round">
            <polygon points="110,96 96,118 124,118" fill="#F59E0B" />
            <g transform="rotate(-7 110 96)">
              <rect x="34" y="88" width="152" height="14" rx="3" fill="#FDE047" />
              <line x1="56" y1="88" x2="56" y2="95" strokeWidth="2" />
              <line x1="80" y1="88" x2="80" y2="95" strokeWidth="2" />
              <line x1="110" y1="88" x2="110" y2="97" strokeWidth="2" />
              <line x1="140" y1="88" x2="140" y2="95" strokeWidth="2" />
              <line x1="164" y1="88" x2="164" y2="95" strokeWidth="2" />
            </g>
          </g>

          {/* Stick figure balancing on the ruler */}
          <g stroke="#1E293B" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="96" cy="40" r="10.5" fill="#FFFFFF" />
            <circle cx="93" cy="39" r="1.4" fill="#1E293B" stroke="none" />
            <circle cx="99.5" cy="39" r="1.4" fill="#1E293B" stroke="none" />
            <path d="M93 45 Q96.5 48 100 45" strokeWidth="2.2" />
            <path d="M96 51 L98 73" />
            {/* Wide balancing arms */}
            <path d="M97 58 L64 52" />
            <path d="M97 58 L130 62" />
            <path d="M98 73 L88 92" />
            <path d="M98 73 L109 89" />
          </g>

          {/* Weight block on right side of ruler */}
          <rect x="150" y="64" width="24" height="22" rx="4" fill="#38BDF8" stroke="#1E293B" strokeWidth="2.5" />
          <text x="157" y="80" fill="#FFFFFF" fontFamily="IBM Plex Mono, monospace" fontWeight="700" fontSize="13">
            9
          </text>
        </svg>
      </div>
    );
  }

  // NVR_SPATIAL: Shapes & 3D
  return (
    <div className="h-36 w-full bg-[#FFEDD5] border-b-2 border-[#1E293B] flex items-center justify-center overflow-hidden relative">
      <svg
        viewBox="0 0 220 132"
        className="w-full h-full max-w-[220px] transition-transform duration-150 group-hover-doodle-tilt"
        fill="none"
        aria-hidden="true"
      >
        {/* 3D sketched cube & floating triangle */}
        <g stroke="#1E293B" strokeWidth="2.5" strokeLinejoin="round">
          {/* Bottom Cube */}
          <polygon points="134,82 158,72 182,82 158,92" fill="#BAE6FD" />
          <polygon points="134,82 158,92 158,116 134,106" fill="#38BDF8" />
          <polygon points="158,92 182,82 182,106 158,116" fill="#0284C7" />
          {/* Floating spinning triangle */}
          <polygon points="48,30 64,54 32,54" fill="#FDE047" />
          <path d="M58 26 Q72 24 72 38" stroke="#EA580C" strokeWidth="2.2" strokeLinecap="round" />
          {/* Floating star shape */}
          <circle cx="176" cy="36" r="10" fill="#4ADE80" />
        </g>

        {/* Stick figure lifting a smaller 3D block */}
        <g stroke="#1E293B" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="88" cy="54" r="10.5" fill="#FFFFFF" />
          <circle cx="85" cy="53" r="1.4" fill="#1E293B" stroke="none" />
          <circle cx="91.5" cy="53" r="1.4" fill="#1E293B" stroke="none" />
          <path d="M85 59 Q88.5 62 92 59" strokeWidth="2.2" />
          <path d="M88 65 L90 91" />
          {/* Arms lifting cube */}
          <path d="M89 72 L112 66 L124 54" />
          <path d="M89 72 L109 78 L122 68" />
          <path d="M90 91 L78 114 L71 114" />
          <path d="M90 91 L104 114 L111 114" />
          {/* Lifted square */}
          <rect x="118" y="42" width="22" height="22" rx="4" fill="#FB923C" strokeWidth="2.5" />
        </g>
      </svg>
    </div>
  );
};

export type ArcadeGameId =
  | 'bubblePop'
  | 'fishFlop'
  | 'paperPlane'
  | 'eraserBounce'
  | 'crabSplat'
  | 'flappyFish';

/**
 * Hand-drawn thumbnails for the 6 Goofy Arcade reward mini-games.
 */
export const ArcadeGameDoodle: React.FC<{ gameId: ArcadeGameId }> = ({ gameId }) => {
  if (gameId === 'bubblePop') {
    return (
      <div className="h-36 w-full bg-[#FEF9C3] border-b-2 border-[#1E293B] flex items-center justify-center overflow-hidden">
        <svg viewBox="0 0 220 132" className="w-full h-full max-w-[220px] transition-transform duration-150 group-hover-doodle-tilt" fill="none" aria-hidden="true">
          {/* Popped sparkle burst on top right */}
          <g stroke="#0284C7" strokeWidth="2.4" strokeLinecap="round">
            <path d="M162 24 L162 14 M174 30 L182 24 M176 44 L186 46 M150 28 L142 22" />
            <text x="150" y="45" fill="#EA580C" fontFamily="Bricolage Grotesque, sans-serif" fontWeight="700" fontSize="13">
              POP!
            </text>
          </g>

          {/* Big floating sky bubble with tiny goofy fish inside */}
          <g stroke="#1E293B" strokeWidth="2.4">
            <circle cx="62" cy="48" r="24" fill="#E0F2FE" />
            <path d="M47 37 Q53 31 61 32" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" />
            <path d="M54 50 C58 43, 68 43, 73 49 C68 55, 58 55, 54 50 Z" fill="#FB923C" strokeWidth="1.8" />
            <path d="M54 50 L48 46 L50 50 L48 54 Z" fill="#FACC15" strokeWidth="1.8" />
            <circle cx="67" cy="48" r="1.4" fill="#1E293B" stroke="none" />
          </g>

          {/* Medium rainbow star bubble */}
          <g stroke="#1E293B" strokeWidth="2.4">
            <circle cx="116" cy="36" r="18" fill="#FDE68A" />
            <path d="M106 27 Q110 23 116 24" stroke="#FFFFFF" strokeWidth="2.5" strokeLinecap="round" />
            <polygon points="116,28 118.5,33.5 124,34 119.8,37.8 121,43.5 116,40.4 111,43.5 112.2,37.8 108,34 113.5,33.5" fill="#FFFFFF" strokeWidth="1.7" strokeLinejoin="round" />
          </g>

          {/* Small lower bubble */}
          <circle cx="174" cy="86" r="14" fill="#BBF7D0" stroke="#1E293B" strokeWidth="2.2" />
          <path d="M167 79 Q170 76 175 77" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" />

          {/* Happy stick figure reaching up to pop a bubble */}
          <g stroke="#1E293B" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="112" cy="76" r="9.5" fill="#FFFFFF" />
            <circle cx="115" cy="75" r="1.4" fill="#1E293B" stroke="none" />
            <path d="M109 80 Q113 83 116 79" strokeWidth="2" />
            <path d="M112 86 L112 106" />
            <path d="M112 93 L144 62" />
            <path d="M112 94 L92 100" />
            <path d="M112 106 L101 122" />
            <path d="M112 106 L124 122" />
          </g>
        </svg>
      </div>
    );
  }

  if (gameId === 'fishFlop') {
    return (
      <div className="h-36 w-full bg-[#E0F2FE] border-b-2 border-[#1E293B] flex items-center justify-center overflow-hidden">
        <svg viewBox="0 0 220 132" className="w-full h-full max-w-[220px] transition-transform duration-150 group-hover-doodle-tilt" fill="none" aria-hidden="true">
          {/* Puddle */}
          <ellipse cx="110" cy="116" rx="84" ry="8" fill="#7DD3FC" stroke="#1E293B" strokeWidth="2.2" />
          {/* Flying goofy fish */}
          <g stroke="#1E293B" strokeWidth="2.4" strokeLinejoin="round">
            <path d="M52 40 C58 28, 76 28, 84 38 C76 48, 58 48, 52 40 Z" fill="#FDE047" />
            <path d="M52 40 L42 33 L44 40 L42 47 Z" fill="#FB923C" />
            <circle cx="74" cy="37" r="2.2" fill="#1E293B" stroke="none" />
          </g>
          <g stroke="#1E293B" strokeWidth="2.4" strokeLinejoin="round">
            <path d="M150 32 C156 22, 172 22, 180 30 C172 40, 156 40, 150 32 Z" fill="#4ADE80" />
            <path d="M150 32 L141 26 L143 32 L141 38 Z" fill="#38BDF8" />
            <circle cx="171" cy="30" r="2" fill="#1E293B" stroke="none" />
          </g>
          {/* Stick figure holding butterfly net */}
          <g stroke="#1E293B" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="112" cy="64" r="9.5" fill="#FFFFFF" />
            <circle cx="109" cy="63" r="1.4" fill="#1E293B" stroke="none" />
            <circle cx="115" cy="63" r="1.4" fill="#1E293B" stroke="none" />
            <path d="M109 68 Q112 71 115 68" strokeWidth="2" />
            <path d="M112 74 L112 96" />
            <path d="M112 82 L90 76 L72 60" />
            <ellipse cx="64" cy="54" rx="14" ry="8" fill="#FFFFFF" stroke="#0284C7" strokeWidth="2.4" />
            <path d="M112 82 L128 88" />
            <path d="M112 96 L102 114" />
            <path d="M112 96 L122 114" />
          </g>
        </svg>
      </div>
    );
  }

  if (gameId === 'paperPlane') {
    return (
      <div className="h-36 w-full bg-[#DCFCE7] border-b-2 border-[#1E293B] flex items-center justify-center overflow-hidden">
        <svg viewBox="0 0 220 132" className="w-full h-full max-w-[220px] transition-transform duration-150 group-hover-doodle-tilt" fill="none" aria-hidden="true">
          {/* Flight trail */}
          <path d="M40 94 Q102 36 174 44" stroke="#0284C7" strokeWidth="2.4" strokeDasharray="5 5" strokeLinecap="round" />
          {/* Floating Star Ring */}
          <ellipse cx="122" cy="54" rx="10" ry="20" stroke="#F59E0B" strokeWidth="3.2" />
          {/* Paper Plane */}
          <g stroke="#1E293B" strokeWidth="2.5" strokeLinejoin="round">
            <polygon points="154,40 196,46 160,60 165,49" fill="#FFFFFF" />
            <polygon points="165,49 196,46 168,57" fill="#BAE6FD" />
          </g>
          {/* Stick figure throwing */}
          <g stroke="#1E293B" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="44" cy="64" r="9.5" fill="#FFFFFF" />
            <circle cx="47" cy="63" r="1.4" fill="#1E293B" stroke="none" />
            <path d="M44 74 L42 96" />
            <path d="M43 82 L64 74" />
            <path d="M43 82 L28 88" />
            <path d="M42 96 L32 114" />
            <path d="M42 96 L52 114" />
          </g>
        </svg>
      </div>
    );
  }

  if (gameId === 'eraserBounce') {
    return (
      <div className="h-36 w-full bg-[#EDE9FE] border-b-2 border-[#1E293B] flex items-center justify-center overflow-hidden">
        <svg viewBox="0 0 220 132" className="w-full h-full max-w-[220px] transition-transform duration-150 group-hover-doodle-tilt" fill="none" aria-hidden="true">
          {/* Bouncing arc trails */}
          <path d="M58 96 Q84 44 114 48" stroke="#0284C7" strokeWidth="2.2" strokeDasharray="4 4" strokeLinecap="round" />
          {/* Bottom pink/blue eraser platform */}
          <g stroke="#1E293B" strokeWidth="2.4" strokeLinejoin="round">
            <rect x="30" y="98" width="38" height="14" rx="4" fill="#FDA4AF" />
            <rect x="64" y="98" width="22" height="14" rx="4" fill="#93C5FD" />
          </g>
          {/* Golden Maths Boost Ledge */}
          <g stroke="#1E293B" strokeWidth="2.4" strokeLinejoin="round">
            <rect x="130" y="76" width="60" height="20" rx="5" fill="#FDE047" />
            <text x="160" y="90" textAnchor="middle" fill="#1E293B" fontFamily="IBM Plex Mono, monospace" fontWeight="700" fontSize="12">
              56 ★
            </text>
          </g>
          {/* Spring coil on lower right */}
          <path d="M148 114 L154 108 L160 114 L166 108 L172 114" stroke="#1E293B" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          {/* Happy leaping stick figure */}
          <g stroke="#1E293B" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="110" cy="30" r="9.5" fill="#FFFFFF" />
            <circle cx="107" cy="29" r="1.4" fill="#1E293B" stroke="none" />
            <circle cx="113" cy="29" r="1.4" fill="#1E293B" stroke="none" />
            <path d="M107 34 Q110 37 113 34" strokeWidth="2" />
            <path d="M110 40 L110 60" />
            <path d="M110 46 L94 34" />
            <path d="M110 46 L126 34" />
            <path d="M110 60 L98 74" />
            <path d="M110 60 L122 72" />
          </g>
          {/* Doodle sparkles */}
          <path d="M174 34 L182 34 M178 30 L178 38" stroke="#D97706" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M38 42 L46 42 M42 38 L42 46" stroke="#0284C7" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      </div>
    );
  }

  if (gameId === 'crabSplat') {
    return (
      <div className="h-36 w-full bg-[#FFE4E6] border-b-2 border-[#1E293B] flex items-center justify-center overflow-hidden">
        <svg viewBox="0 0 220 132" className="w-full h-full max-w-[220px] transition-transform duration-150 group-hover-doodle-tilt" fill="none" aria-hidden="true">
          {/* Watercolour ink splat burst on left */}
          <g stroke="#1E293B" strokeWidth="2.2" strokeLinejoin="round">
            <path d="M52 50 C44 38, 60 32, 66 42 C76 34, 86 46, 74 54 C84 64, 70 76, 62 64 C52 74, 38 62, 52 50 Z" fill="#38BDF8" />
            <circle cx="38" cy="40" r="3.5" fill="#0284C7" />
            <circle cx="84" cy="36" r="3" fill="#FACC15" />
          </g>
          {/* Sketched Inkpot Burrow */}
          <ellipse cx="142" cy="108" rx="46" ry="11" fill="#1E293B" />
          <ellipse cx="142" cy="106" rx="38" ry="7" fill="#334155" />
          {/* Goofy Doodle Crab popping out with a word sign */}
          <g stroke="#1E293B" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
            {/* Claws */}
            <path d="M114 82 Q100 72 104 60" />
            <path d="M98 58 Q104 52 110 58 Q104 65 98 58 Z" fill="#FB7185" />
            <path d="M170 82 Q184 72 180 60" />
            <path d="M174 58 Q180 52 186 58 Q180 65 174 58 Z" fill="#FB7185" />
            {/* Body */}
            <ellipse cx="142" cy="86" rx="28" ry="19" fill="#FB7185" />
            {/* Goofy stalk eyes */}
            <path d="M132 69 L128 56" />
            <path d="M152 69 L156 56" />
            <circle cx="128" cy="54" r="6" fill="#FFFFFF" />
            <circle cx="156" cy="54" r="6" fill="#FFFFFF" />
            <circle cx="129" cy="54" r="2.2" fill="#1E293B" stroke="none" />
            <circle cx="157" cy="54" r="2.2" fill="#1E293B" stroke="none" />
            {/* Cheeky smile */}
            <path d="M133 88 Q142 95 151 88" strokeWidth="2.2" />
            {/* Mini word tag held on shell */}
            <rect x="118" y="20" width="52" height="20" rx="5" fill="#FEF08A" strokeWidth="2.2" />
            <text x="144" y="34" textAnchor="middle" fill="#1E293B" fontFamily="IBM Plex Mono, monospace" fontWeight="700" fontSize="10.5">
              BOLD!
            </text>
          </g>
        </svg>
      </div>
    );
  }

  // flappyFish
  return (
    <div className="h-36 w-full bg-[#CCFBF1] border-b-2 border-[#1E293B] flex items-center justify-center overflow-hidden">
      <svg viewBox="0 0 220 132" className="w-full h-full max-w-[220px] transition-transform duration-150 group-hover-doodle-tilt" fill="none" aria-hidden="true">
        {/* Giant Vertical Pencils */}
        <g stroke="#1E293B" strokeWidth="2.4" strokeLinejoin="round">
          {/* Top pencil pointing down */}
          <rect x="142" y="-4" width="24" height="36" fill="#FACC15" />
          <polygon points="142,32 154,48 166,32" fill="#FDE68A" />
          <polygon points="150,42 154,48 158,42" fill="#1E293B" />
          {/* Bottom pencil pointing up */}
          <rect x="142" y="102" width="24" height="34" fill="#FACC15" />
          <polygon points="142,102 154,86 166,102" fill="#FDE68A" />
          <polygon points="150,92 154,86 158,92" fill="#1E293B" />
        </g>

        {/* Answer Gate Bubble between pencils */}
        <g stroke="#1E293B" strokeWidth="2.2">
          <rect x="136" y="54" width="36" height="24" rx="12" fill="#FFFFFF" />
          <text x="154" y="70" textAnchor="middle" fill="#0284C7" fontFamily="IBM Plex Mono, monospace" fontWeight="700" fontSize="12">
            48
          </text>
        </g>

        {/* Bubble trail behind flapping fish */}
        <circle cx="34" cy="70" r="4" fill="#FFFFFF" stroke="#0284C7" strokeWidth="1.8" />
        <circle cx="48" cy="60" r="3" fill="#FFFFFF" stroke="#0284C7" strokeWidth="1.8" />
        <circle cx="44" cy="80" r="2.5" fill="#FFFFFF" stroke="#0284C7" strokeWidth="1.8" />

        {/* Grinning Flappy Goofy Fish */}
        <g stroke="#1E293B" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
          <path d="M68 68 L52 56 L57 68 L52 80 Z" fill="#FB923C" />
          <ellipse cx="86" cy="68" rx="22" ry="15" fill="#38BDF8" />
          {/* Little flapping wing-fin */}
          <path d="M78 65 Q86 50 96 63" fill="#FDE047" />
          {/* Big goofy eye */}
          <circle cx="96" cy="64" r="5.5" fill="#FFFFFF" />
          <circle cx="97.5" cy="64" r="2.2" fill="#1E293B" stroke="none" />
          {/* Grin */}
          <path d="M88 74 Q96 79 104 73" strokeWidth="2.2" />
        </g>
      </svg>
    </div>
  );
};
