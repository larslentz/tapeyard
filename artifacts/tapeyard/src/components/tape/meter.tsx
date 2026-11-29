import { useEffect, useRef, useState } from 'react';
import type { TapeEngine } from '@/audio/engine';
import { cn } from '@/lib/utils';

const FLOOR = -48;

/** Segmented LED-style level meter driven by the engine's AnalyserNode. */
export function LevelMeter({ engine, playing }: { engine: TapeEngine; playing: boolean }) {
  const barRef = useRef<HTMLDivElement>(null);
  const [peak, setPeak] = useState(-Infinity);
  const [clip, setClip] = useState(false);
  const peakRef = useRef(-Infinity);

  useEffect(() => {
    if (!playing) {
      if (barRef.current) barRef.current.style.transform = 'scaleX(0)';
      return;
    }
    let raf = 0;
    let buf: Float32Array<ArrayBuffer> | null = null;
    let level = 0;
    const tick = () => {
      const an = engine.analyser;
      if (an) {
        if (!buf || buf.length !== an.fftSize) buf = new Float32Array(an.fftSize);
        an.getFloatTimeDomainData(buf);
        let m = 0;
        for (let i = 0; i < buf.length; i++) {
          const a = Math.abs(buf[i]);
          if (a > m) m = a;
        }
        const db = m > 0 ? 20 * Math.log10(m) : -Infinity;
        const norm = Math.max(0, Math.min(1, (db - FLOOR) / -FLOOR));
        level = norm > level ? norm : level * 0.92 + norm * 0.08;
        if (barRef.current) barRef.current.style.transform = `scaleX(${level})`;
        if (db > peakRef.current) {
          peakRef.current = db;
          setPeak(db);
        }
        if (m >= 0.999) setClip(true);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [engine, playing]);

  const reset = () => {
    peakRef.current = -Infinity;
    setPeak(-Infinity);
    setClip(false);
  };

  return (
    <div className="flex items-center gap-3" data-testid="meter-level">
      <div className="relative h-3 flex-1 overflow-hidden rounded-[2px] bg-[hsl(24_24%_5%)] ring-1 ring-border">
        <div
          ref={barRef}
          className="absolute inset-0 origin-left"
          style={{
            transform: 'scaleX(0)',
            background: 'linear-gradient(90deg, hsl(172 34% 42%) 0%, hsl(172 34% 46%) 62%, hsl(42 82% 60%) 80%, hsl(15 78% 53%) 94%, hsl(2 72% 52%) 100%)',
          }}
        />
        <div
          className="absolute inset-0"
          style={{ backgroundImage: 'repeating-linear-gradient(90deg, transparent 0 5px, hsl(24 24% 5%) 5px 7px)' }}
        />
      </div>
      <button
        type="button"
        onClick={reset}
        title="Click to reset peak hold"
        data-testid="button-reset-peak"
        className={cn(
          'w-[92px] rounded-sm border px-2 py-0.5 text-right font-mono text-[11px] tabular-nums transition-colors',
          clip ? 'border-destructive bg-destructive/20 text-destructive' : 'border-border text-muted-foreground hover:text-foreground',
        )}
      >
        {clip ? 'CLIP ' : 'PK '}
        {Number.isFinite(peak) ? `${peak.toFixed(1)}` : '-inf'}
      </button>
    </div>
  );
}
