import { cn } from '@/lib/utils';

// Keep the component type stable across playhead updates so CSS rotation
// continues instead of restarting whenever the parent renders.
function Reel({ cx, r, spin, busy }: { cx: number; r: number; spin: boolean; busy?: boolean }) {
  return (
    <g>
      <circle cx={cx} cy={152} r={r} fill="#3a2a1f" style={{ transition: 'r .4s linear' }} />
      <circle cx={cx} cy={152} r={r} fill="url(#pack)" opacity="0.6" style={{ transition: 'r .4s linear' }} />
      <g className={cn('reel', spin && 'spinning', busy && 'fast')}>
        <circle cx={cx} cy={152} r={19} fill="#efe3c8" />
        {[0, 60, 120, 180, 240, 300].map((a) => (
          <rect key={a} x={cx - 2.5} y={136} width={5} height={8} rx={1} fill="#2a1d15" transform={`rotate(${a} ${cx} 152)`} />
        ))}
        <circle cx={cx} cy={152} r={7} fill="#2a1d15" />
      </g>
    </g>
  );
}

/**
 * SVG cassette. Reels spin while playing; the tape pack moves from the left
 * hub to the right one as the playhead advances.
 */
export function Cassette({
  playing,
  progress,
  title,
  sub,
  busy,
  className,
}: {
  playing: boolean;
  progress: number;
  title: string;
  sub: string;
  busy?: boolean;
  className?: string;
}) {
  const p = Math.max(0, Math.min(1, progress || 0));
  const minR = 22;
  const maxR = 50;
  const leftR = maxR - (maxR - minR) * p;
  const rightR = minR + (maxR - minR) * p;
  const spin = playing || !!busy;

  return (
    <svg viewBox="0 0 400 260" className={cn('w-full drop-shadow-[0_20px_30px_hsl(24_40%_2%/.7)]', className)} role="img" aria-label={`Cassette: ${title}`}>
      <defs>
        <radialGradient id="pack">
          <stop offset="40%" stopColor="#5a3e2a" />
          <stop offset="100%" stopColor="#1e140e" />
        </radialGradient>
        <linearGradient id="shell" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3b2b21" />
          <stop offset="1" stopColor="#21170f" />
        </linearGradient>
      </defs>
      <rect x="6" y="6" width="388" height="248" rx="16" fill="url(#shell)" stroke="#4d392b" strokeWidth="2" />
      {[18, 382].flatMap((x) => [18, 242].map((y) => <circle key={`${x}${y}`} cx={x} cy={y} r={4} fill="#170f0a" stroke="#5b4535" />))}
      {/* label */}
      <rect x="28" y="22" width="344" height="168" rx="8" fill="#e9dcc2" />
      <rect x="28" y="22" width="344" height="40" rx="8" fill="#e9dcc2" />
      <rect x="28" y="62" width="344" height="8" fill="#d9542a" />
      <rect x="28" y="72" width="344" height="3" fill="#3f8f86" />
      <text x="44" y="50" fontFamily="'Nothing You Could Do', cursive" fontWeight="400" fontSize="24" fill="#26335a">
        {title.length > 28 ? title.slice(0, 27) + '...' : title}
      </text>
      <text x="356" y="48" textAnchor="end" fontFamily="'Space Mono', monospace" fontSize="11" fontWeight="700" fill="#2a1d15">A</text>
      <text x="44" y="96" fontFamily="'Space Mono', monospace" fontSize="10" fill="#6b5640" letterSpacing="1.5">
        {sub.toUpperCase().slice(0, 44)}
      </text>
      {/* window */}
      <rect x="92" y="110" width="216" height="84" rx="42" fill="#140d09" stroke="#3a2a1f" strokeWidth="3" />
      <clipPath id="win">
        <rect x="92" y="110" width="216" height="84" rx="42" />
      </clipPath>
      <g clipPath="url(#win)">
        <Reel cx={140} r={leftR} spin={spin} busy={busy} />
        <Reel cx={260} r={rightR} spin={spin} busy={busy} />
        <rect x="186" y="128" width="28" height="48" fill="#1b120d" stroke="#3a2a1f" />
      </g>
      {/* bottom trapezoid */}
      <path d="M92 254 L112 210 H288 L308 254 Z" fill="#2b1f17" stroke="#4d392b" strokeWidth="2" />
      {[140, 175, 225, 260].map((x) => (
        <circle key={x} cx={x} cy={232} r={6} fill="#120c08" />
      ))}
    </svg>
  );
}
