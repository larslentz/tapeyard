import { useEffect, useRef } from 'react';
import { cn } from '@/lib/utils';

/**
 * Peak waveform on canvas. With no buffer it draws a "blank tape" baseline
 * with leader marks, so the panel reads as a real lane before upload.
 */
export function Waveform({
  buffer,
  color,
  label,
  position,
  duration,
  onSeek,
  stale,
  emptyText,
  active,
  testId,
}: {
  buffer: AudioBuffer | null;
  color: string;
  label: string;
  position: number;
  duration: number;
  onSeek?: (s: number) => void;
  stale?: boolean;
  emptyText: string;
  active?: boolean;
  testId: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const peaksRef = useRef<Float32Array | null>(null);

  useEffect(() => {
    if (!buffer) {
      peaksRef.current = null;
      return;
    }
    const cols = 1200;
    const peaks = new Float32Array(cols * 2);
    const chs = Array.from({ length: buffer.numberOfChannels }, (_, i) => buffer.getChannelData(i));
    const per = Math.max(1, Math.floor(buffer.length / cols));
    for (let c = 0; c < cols; c++) {
      let lo = 0;
      let hi = 0;
      const start = c * per;
      for (let i = start; i < start + per && i < buffer.length; i += 4) {
        for (const ch of chs) {
          const v = ch[i];
          if (v < lo) lo = v;
          if (v > hi) hi = v;
        }
      }
      peaks[c * 2] = lo;
      peaks[c * 2 + 1] = hi;
    }
    peaksRef.current = peaks;
  }, [buffer]);

  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const dpr = window.devicePixelRatio || 1;
    const w = cv.clientWidth;
    const h = cv.clientHeight;
    cv.width = w * dpr;
    cv.height = h * dpr;
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, w, h);
    const mid = h / 2;
    const peaks = peaksRef.current;
    if (!peaks) {
      ctx.strokeStyle = 'rgba(233,220,194,0.16)';
      ctx.setLineDash([2, 6]);
      ctx.beginPath();
      ctx.moveTo(0, mid);
      ctx.lineTo(w, mid);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(233,220,194,0.12)';
      for (let x = 0; x < w; x += w / 24) ctx.fillRect(x, mid - 4, 1, 8);
      return;
    }
    const cols = peaks.length / 2;
    const played = duration ? position / duration : 0;
    for (let x = 0; x < w; x++) {
      const c = Math.floor((x / w) * cols);
      const lo = peaks[c * 2];
      const hi = peaks[c * 2 + 1];
      ctx.fillStyle = x / w < played ? color : 'rgba(233,220,194,0.28)';
      ctx.fillRect(x, mid - hi * mid * 0.92, 1, Math.max(1, (hi - lo) * mid * 0.92));
    }
  });

  const pct = duration ? (position / duration) * 100 : 0;

  return (
    <div className={cn('relative rounded-sm border bg-[hsl(24_24%_5%)] transition-colors', active ? 'border-foreground/25' : 'border-border')}>
      <div className="pointer-events-none absolute left-2 top-1.5 z-10 flex items-center gap-2">
        <span className="h-1.5 w-1.5 rounded-full" style={{ background: color }} />
        <span className="font-mono text-[10px] uppercase tracking-widest text-foreground/70">{label}</span>
        {stale && <span className="font-mono text-[10px] uppercase tracking-widest text-[hsl(var(--mustard))]">settings changed</span>}
      </div>
      <canvas
        ref={ref}
        className={cn('block h-24 w-full sm:h-28', onSeek && buffer && 'cursor-pointer', stale && 'opacity-45')}
        data-testid={testId}
        onClick={(e) => {
          if (!onSeek || !buffer) return;
          const r = e.currentTarget.getBoundingClientRect();
          onSeek(((e.clientX - r.left) / r.width) * duration);
        }}
      />
      {!buffer && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center px-6 text-center text-xs text-muted-foreground">
          <span className="bg-[hsl(24_24%_5%)] px-2">{emptyText}</span>
        </div>
      )}
      {buffer && (
        <div className="pointer-events-none absolute inset-y-0 w-px bg-[hsl(var(--mustard))]" style={{ left: `${pct}%` }} />
      )}
    </div>
  );
}
