import React, { useId } from 'react';
import type { NvrFeature, NvrPanel, NvrPrimitive } from '../types/vanguard.ts';

interface NvrSvgRendererProps {
  panel: NvrPanel;
  size?: number;
  activeXray?: NvrFeature | null;
  className?: string;
}

function regularPolygonPoints(cx: number, cy: number, r: number, sides: number): string {
  const pts: string[] = [];
  for (let i = 0; i < sides; i++) {
    const angle = (Math.PI * 2 * i) / sides - Math.PI / 2;
    const x = cx + r * Math.cos(angle);
    const y = cy + r * Math.sin(angle);
    pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
  }
  return pts.join(' ');
}

function starPoints(cx: number, cy: number, rOuter: number): string {
  const rInner = rOuter * 0.44;
  const pts: string[] = [];
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? rOuter : rInner;
    const angle = (Math.PI * i) / 5 - Math.PI / 2;
    pts.push(`${(cx + r * Math.cos(angle)).toFixed(1)},${(cy + r * Math.sin(angle)).toFixed(1)}`);
  }
  return pts.join(' ');
}

export const NvrSvgRenderer: React.FC<NvrSvgRendererProps> = ({
  panel,
  size = 112,
  activeXray = null,
  className = '',
}) => {
  const uid = useId().replace(/:/g, '');
  const hatchId = `hatch-${uid}`;
  const dotsId = `dots-${uid}`;

  const getFill = (shading: NvrPrimitive['shading']) => {
    switch (shading) {
      case 'solid':
        return activeXray === 'SHADING' ? '#1D4ED8' : '#111827';
      case 'hatch':
        return `url(#${hatchId})`;
      case 'dots':
        return `url(#${dotsId})`;
      case 'gray':
        return '#9CA3AF';
      default:
        return '#FAF9F5';
    }
  };

  const baseStroke = activeXray === 'SHAPE' ? '#1D4ED8' : '#111827';
  const strokeW = activeXray === 'SHAPE' ? 2.8 : 2;

  const renderPrimitive = (p: NvrPrimitive, idx: number) => {
    const cx = p.cx ?? 50;
    const cy = p.cy ?? 50;
    const sz = p.size ?? 28;
    const rot = p.rotation ?? 0;
    const transform = `rotate(${rot} ${cx} ${cy})`;
    const fill = getFill(p.shading);

    if (p.kind === 'polygon') {
      const sides = p.sides ?? 3;
      return (
        <g key={idx} transform={transform}>
          <polygon
            points={regularPolygonPoints(cx, cy, sz, sides)}
            fill={fill}
            stroke={baseStroke}
            strokeWidth={strokeW}
            strokeLinejoin="round"
          />
          {activeXray === 'SIZE' && (
            <circle cx={cx} cy={cy} r={sz + 3} fill="none" stroke="#D97706" strokeDasharray="3 2" strokeWidth={1.5} />
          )}
        </g>
      );
    }

    if (p.kind === 'rect') {
      return (
        <g key={idx} transform={transform}>
          <rect
            x={cx - sz / 2}
            y={cy - sz / 2}
            width={sz}
            height={sz}
            fill={fill}
            stroke={baseStroke}
            strokeWidth={strokeW}
          />
          {activeXray === 'SIZE' && (
            <rect
              x={cx - sz / 2 - 4}
              y={cy - sz / 2 - 4}
              width={sz + 8}
              height={sz + 8}
              fill="none"
              stroke="#D97706"
              strokeDasharray="3 2"
              strokeWidth={1.4}
            />
          )}
        </g>
      );
    }

    if (p.kind === 'circle') {
      return (
        <g key={idx}>
          <circle cx={cx} cy={cy} r={sz} fill={fill} stroke={baseStroke} strokeWidth={strokeW} />
          {activeXray === 'SIZE' && (
            <circle cx={cx} cy={cy} r={sz + 4} fill="none" stroke="#D97706" strokeDasharray="3 2" strokeWidth={1.4} />
          )}
        </g>
      );
    }

    if (p.kind === 'star') {
      return (
        <polygon
          key={idx}
          transform={transform}
          points={starPoints(cx, cy, sz)}
          fill={fill}
          stroke={baseStroke}
          strokeWidth={strokeW}
          strokeLinejoin="round"
        />
      );
    }

    if (p.kind === 'arrow') {
      // Upward-pointing GL arrow centred at (cx, cy), rotated by `rot`
      const half = sz;
      const shaftW = sz * 0.28;
      const headW = sz * 0.62;
      const d = `
        M ${cx} ${cy - half}
        L ${cx + headW} ${cy - half * 0.12}
        L ${cx + shaftW} ${cy - half * 0.12}
        L ${cx + shaftW} ${cy + half}
        L ${cx - shaftW} ${cy + half}
        L ${cx - shaftW} ${cy - half * 0.12}
        L ${cx - headW} ${cy - half * 0.12}
        Z
      `;
      return (
        <g key={idx} transform={transform}>
          <path d={d} fill={fill} stroke={baseStroke} strokeWidth={strokeW} strokeLinejoin="round" />
          {activeXray === 'ROTATION' && (
            <>
              <circle cx={cx} cy={cy - half - 4} r={3.5} fill="#0284C7" />
              <path
                d={`M ${cx - 12} ${cy - half - 2} A 16 16 0 0 1 ${cx + 12} ${cy - half - 2}`}
                fill="none"
                stroke="#0284C7"
                strokeWidth={1.8}
              />
            </>
          )}
          {activeXray === 'REFLECTION' && (
            <line x1={94} y1={8} x2={94} y2={92} stroke="#DC2626" strokeWidth={2} strokeDasharray="4 3" />
          )}
        </g>
      );
    }

    if (p.kind === 'dot') {
      const count = p.count ?? 1;
      const r = p.size ?? 4.5;
      const spacing = r * 2.5;
      const startX = cx - ((count - 1) * spacing) / 2;
      return (
        <g key={idx}>
          {Array.from({ length: count }).map((_, i) => {
            const dx = startX + i * spacing;
            return (
              <g key={i}>
                <circle
                  cx={dx}
                  cy={cy}
                  r={r}
                  fill={activeXray === 'NUMBER' ? '#D97706' : getFill(p.shading ?? 'solid')}
                  stroke="#111827"
                  strokeWidth={1.4}
                />
                {activeXray === 'POSITION' && (
                  <circle cx={dx} cy={cy} r={r + 4} fill="none" stroke="#059669" strokeWidth={1.5} strokeDasharray="2 2" />
                )}
              </g>
            );
          })}
        </g>
      );
    }

    if (p.kind === 'net_cube') {
      // Cross cube net: 4-square vertical spine (0,1,2,3) + left wing (4) & right wing (5) attached to square 1
      const faces = p.faces ?? ['★', '▲', '●', '■', '◆', '✚'];
      const sq = 20;
      const coords = [
        { x: 40, y: 8, sym: faces[0], oppositeGroup: 1 },
        { x: 40, y: 28, sym: faces[1], oppositeGroup: 2 },
        { x: 40, y: 48, sym: faces[2], oppositeGroup: 1 },
        { x: 40, y: 68, sym: faces[3], oppositeGroup: 2 },
        { x: 20, y: 28, sym: faces[4], oppositeGroup: 3 },
        { x: 60, y: 28, sym: faces[5], oppositeGroup: 3 },
      ];
      return (
        <g key={idx}>
          {coords.map((c, i) => {
            const highlightFill =
              activeXray === 'POSITION'
                ? c.oppositeGroup === 1
                  ? '#DBEAFE'
                  : c.oppositeGroup === 2
                    ? '#FEF3C7'
                    : '#DCFCE7'
                : '#FAF9F5';
            return (
              <g key={i}>
                <rect
                  x={c.x}
                  y={c.y}
                  width={sq}
                  height={sq}
                  fill={highlightFill}
                  stroke="#111827"
                  strokeWidth={1.6}
                />
                <text
                  x={c.x + sq / 2}
                  y={c.y + sq / 2 + 4.5}
                  textAnchor="middle"
                  fontSize="12"
                  fontWeight="700"
                  fill="#111827"
                >
                  {c.sym}
                </text>
              </g>
            );
          })}
        </g>
      );
    }

    if (p.kind === 'fold_paper') {
      const holes = p.holes ?? [{ x: 75, y: 26 }];
      return (
        <g key={idx}>
          <rect x={14} y={14} width={72} height={72} fill="#FAF9F5" stroke="#111827" strokeWidth={1.8} />
          <rect x={50} y={14} width={36} height={72} fill="#E5E7EB" stroke="#111827" strokeWidth={1.4} />
          <line
            x1={50}
            y1={8}
            x2={50}
            y2={92}
            stroke={activeXray === 'REFLECTION' ? '#DC2626' : '#111827'}
            strokeWidth={2}
            strokeDasharray="4 3"
          />
          {holes.map((h, i) => (
            <g key={i}>
              <circle cx={h.x} cy={h.y} r={5.5} fill="#111827" />
              {activeXray === 'REFLECTION' && (
                <circle
                  cx={100 - h.x}
                  cy={h.y}
                  r={5.5}
                  fill="none"
                  stroke="#DC2626"
                  strokeWidth={2}
                  strokeDasharray="2 2"
                />
              )}
            </g>
          ))}
        </g>
      );
    }

    if (p.kind === 'iso_blocks') {
      const blocks = p.blocks ?? [];
      // Painter's algorithm sort: back-to-front, bottom-to-top
      const sorted = [...blocks].sort((a, b) => a.x + a.y - (b.x + b.y) || a.z - b.z);
      const u = 13;
      const originX = 48;
      const originY = 66;
      const project = (x: number, y: number, z: number) => ({
        px: originX + (x - y) * u * 0.9,
        py: originY + (x + y) * u * 0.48 - z * u * 0.95,
      });

      return (
        <g key={idx}>
          {sorted.map((b, i) => {
            const topCenter = project(b.x, b.y, b.z + 1);
            const pT = { x: topCenter.px, y: topCenter.py - u * 0.48 };
            const pR = { x: topCenter.px + u * 0.9, y: topCenter.py };
            const pB = { x: topCenter.px, y: topCenter.py + u * 0.48 };
            const pL = { x: topCenter.px - u * 0.9, y: topCenter.py };
            const dy = u * 0.95;

            return (
              <g key={i}>
                {/* Top Face */}
                <polygon
                  points={`${pT.x},${pT.y} ${pR.x},${pR.y} ${pB.x},${pB.y} ${pL.x},${pL.y}`}
                  fill={activeXray === 'NUMBER' ? '#DBEAFE' : '#FAF9F5'}
                  stroke="#111827"
                  strokeWidth={1.3}
                  strokeLinejoin="round"
                />
                {/* Left Face */}
                <polygon
                  points={`${pL.x},${pL.y} ${pB.x},${pB.y} ${pB.x},${pB.y + dy} ${pL.x},${pL.y + dy}`}
                  fill="#D6D3C9"
                  stroke="#111827"
                  strokeWidth={1.3}
                  strokeLinejoin="round"
                />
                {/* Right Face */}
                <polygon
                  points={`${pB.x},${pB.y} ${pR.x},${pR.y} ${pR.x},${pR.y + dy} ${pB.x},${pB.y + dy}`}
                  fill="#9CA3AF"
                  stroke="#111827"
                  strokeWidth={1.3}
                  strokeLinejoin="round"
                />
              </g>
            );
          })}
        </g>
      );
    }

    return null;
  };

  return (
    <div className={`inline-flex flex-col items-center ${className}`}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 100 100"
        className="rounded border border-[#D6D3C9] bg-[#FAF9F5] select-none"
        aria-label={panel.caption ?? 'Non-verbal reasoning diagram'}
      >
        <defs>
          <pattern id={hatchId} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="6" height="6" fill="#FAF9F5" />
            <line
              x1="0"
              y1="0"
              x2="0"
              y2="6"
              stroke={activeXray === 'SHADING' ? '#1D4ED8' : '#111827'}
              strokeWidth="2.2"
            />
          </pattern>
          <pattern id={dotsId} width="6" height="6" patternUnits="userSpaceOnUse">
            <rect width="6" height="6" fill="#FAF9F5" />
            <circle cx="3" cy="3" r="1.2" fill="#111827" />
          </pattern>
        </defs>

        {panel.isQuestionMark ? (
          <text
            x="50"
            y="62"
            textAnchor="middle"
            fontSize="36"
            fontWeight="700"
            fill="#6B7280"
            fontFamily="IBM Plex Mono, monospace"
          >
            ?
          </text>
        ) : (
          panel.primitives.map((p, i) => renderPrimitive(p, i))
        )}
      </svg>
      {panel.caption && (
        <span className="mt-1.5 text-xs font-mono text-[#4B5563] tabular-nums">{panel.caption}</span>
      )}
    </div>
  );
};
