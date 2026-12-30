import React, { useEffect, useRef } from 'react';

export interface InkStroke {
  points: Array<{ x: number; y: number }>;
  isEraser: boolean;
}

interface MarginScratchpadProps {
  activeTool: 'POINTER' | 'PEN' | 'ERASER';
  strokes: InkStroke[];
  onChangeStrokes: (next: InkStroke[]) => void;
  onSheetBoundaryCrossed: () => void;
}

export const MarginScratchpad: React.FC<MarginScratchpadProps> = ({
  activeTool,
  strokes,
  onChangeStrokes,
  onSheetBoundaryCrossed,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const activeStrokeRef = useRef<InkStroke | null>(null);
  const strokesRef = useRef<InkStroke[]>(strokes);
  const foulCooldownRef = useRef(0);

  strokesRef.current = strokes;

  const redraw = (allStrokes: InkStroke[], live?: InkStroke | null) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    const list = live ? [...allStrokes, live] : allStrokes;
    for (const s of list) {
      if (s.points.length < 2) continue;
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      if (s.isEraser) {
        ctx.globalCompositeOperation = 'destination-out';
        ctx.lineWidth = 18;
      } else {
        ctx.globalCompositeOperation = 'source-over';
        // HB-pencil graphite ink
        ctx.strokeStyle = 'rgba(31, 41, 55, 0.78)';
        ctx.lineWidth = 2.1;
      }
      ctx.beginPath();
      ctx.moveTo(s.points[0].x, s.points[0].y);
      for (let i = 1; i < s.points.length; i++) {
        ctx.lineTo(s.points[i].x, s.points[i].y);
      }
      ctx.stroke();
      ctx.restore();
    }
  };

  useEffect(() => {
    redraw(strokes, null);
  }, [strokes]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const onResize = () => redraw(strokesRef.current, activeStrokeRef.current);
    window.addEventListener('resize', onResize);
    let observer: ResizeObserver | null = null;
    if (canvas && typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(onResize);
      observer.observe(canvas);
    }
    return () => {
      window.removeEventListener('resize', onResize);
      observer?.disconnect();
    };
  }, []);

  const isInkActive = activeTool === 'PEN' || activeTool === 'ERASER';

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isInkActive) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.setPointerCapture(e.pointerId);
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    drawingRef.current = true;
    activeStrokeRef.current = {
      points: [{ x, y }],
      isEraser: activeTool === 'ERASER',
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current || !activeStrokeRef.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    // Guardrail: dragging pencil down off the question page onto the Answer Sheet row below
    if (activeTool === 'PEN' && y > rect.height - 4) {
      const now = Date.now();
      if (now - foulCooldownRef.current > 1500) {
        foulCooldownRef.current = now;
        onSheetBoundaryCrossed();
      }
      drawingRef.current = false;
      activeStrokeRef.current = null;
      redraw(strokes, null);
      return;
    }

    activeStrokeRef.current.points.push({ x, y });
    redraw(strokes, activeStrokeRef.current);
  };

  const finishStroke = () => {
    if (!drawingRef.current || !activeStrokeRef.current) return;
    const finished = activeStrokeRef.current;
    drawingRef.current = false;
    activeStrokeRef.current = null;
    if (finished.points.length >= 2) {
      onChangeStrokes([...strokes, finished]);
    } else {
      redraw(strokes, null);
    }
  };

  return (
    <canvas
      ref={canvasRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={finishStroke}
      onPointerCancel={finishStroke}
      className={`absolute inset-0 w-full h-full z-20 ${
        isInkActive ? 'pointer-events-auto touch-none cursor-crosshair' : 'pointer-events-none'
      }`}
      aria-label="Booklet margin scratchpad ink layer"
    />
  );
};
