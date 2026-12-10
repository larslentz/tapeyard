import { Tip } from './controls';

declare const __TAPEYARD_UPDATED_AT__: string;

const updatedAt = __TAPEYARD_UPDATED_AT__;
const updatedDate = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
  timeZone: 'UTC',
}).format(new Date(updatedAt));

/** One cassette-label identity shared by the file-loading page and studio. */
export function BrandHeader() {
  return (
    <div className="flex w-full flex-wrap items-center gap-x-4 gap-y-2">
      <div className="flex items-center gap-4">
        <a
          href={import.meta.env.BASE_URL}
          aria-label="Reload Tapeyard"
          title="Reload Tapeyard"
          tabIndex={-1}
          className="shrink-0 transition-opacity hover:opacity-90"
        >
          <svg
            viewBox="0 0 64 42"
            className="h-[46px] w-[69px] drop-shadow-[0_3px_6px_hsl(24_40%_2%/.7)]"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="ty-logo-shell" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#3b2b21" />
                <stop offset="1" stopColor="#21170f" />
              </linearGradient>
              <clipPath id="ty-logo-win">
                <rect x="14.5" y="17.5" width="35" height="13.5" rx="6.75" />
              </clipPath>
            </defs>
            <rect x="1" y="1" width="62" height="40" rx="3.2" fill="url(#ty-logo-shell)" stroke="#4d392b" strokeWidth="1" />
            <circle cx="3.8" cy="3.8" r="0.9" fill="#170f0a" stroke="#5b4535" strokeWidth="0.5" />
            <circle cx="60.2" cy="3.8" r="0.9" fill="#170f0a" stroke="#5b4535" strokeWidth="0.5" />
            <circle cx="3.8" cy="38.2" r="0.9" fill="#170f0a" stroke="#5b4535" strokeWidth="0.5" />
            <circle cx="60.2" cy="38.2" r="0.9" fill="#170f0a" stroke="#5b4535" strokeWidth="0.5" />
            {/* Cream cassette label with orange and teal stripes */}
            <rect x="5" y="4" width="54" height="26.5" rx="1.8" fill="#e9dcc2" />
            <rect x="5" y="10.2" width="54" height="1.8" fill="#d9542a" />
            <rect x="5" y="12.5" width="54" height="0.9" fill="#3f8f86" />
            {/* Tape window and spoked cream reels */}
            <rect x="14.5" y="17.5" width="35" height="13.5" rx="6.75" fill="#140d09" stroke="#3a2a1f" strokeWidth="0.9" />
            <g clipPath="url(#ty-logo-win)">
              <circle cx="22.5" cy="24.25" r="6.4" fill="#3a2a1f" />
              <circle cx="41.5" cy="24.25" r="4.8" fill="#3a2a1f" />
              {[22.5, 41.5].map((cx) => (
                <g key={cx}>
                  <circle cx={cx} cy={24.25} r="3.4" fill="#efe3c8" />
                  {[0, 60, 120, 180, 240, 300].map((a) => (
                    <rect
                      key={a}
                      x={cx - 0.45}
                      y={21.4}
                      width="0.9"
                      height="1.5"
                      rx="0.2"
                      fill="#2a1d15"
                      transform={`rotate(${a} ${cx} 24.25)`}
                    />
                  ))}
                  <circle cx={cx} cy={24.25} r="1.25" fill="#2a1d15" />
                </g>
              ))}
              <rect x="29.5" y="20.4" width="5" height="7.7" fill="#1b120d" stroke="#3a2a1f" strokeWidth="0.5" />
            </g>
            {/* Bottom trapezoid */}
            <path d="M15 40.5 L18.5 33.5 H45.5 L49 40.5 Z" fill="#2b1f17" stroke="#4d392b" strokeWidth="0.9" />
            <circle cx="22.5" cy="37" r="1.1" fill="#120c08" />
            <circle cx="28" cy="37" r="1.1" fill="#120c08" />
            <circle cx="36" cy="37" r="1.1" fill="#120c08" />
            <circle cx="41.5" cy="37" r="1.1" fill="#120c08" />
          </svg>
        </a>
        <div>
          <div className="flex items-center gap-3.5">
            <a
              href={import.meta.env.BASE_URL}
              aria-label="Reload Tapeyard"
              title="Reload Tapeyard"
              data-testid="link-reload-app"
              className="ty-brand-sticker inline-flex -rotate-[1.2deg] items-center rounded-[4px] px-3.5 py-1.5 shadow-[0_3px_0_hsl(24_40%_3%)] transition-transform hover:-rotate-[0.4deg] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background"
            >
              <h1 className="font-sans text-[27px] font-black uppercase leading-none tracking-[0.02em]" data-testid="text-brand">Tapeyard</h1>
            </a>
            <a
              href="https://sleekbio.com/larslentz"
              target="_blank"
              rel="noopener noreferrer"
              className="shrink-0 text-[13px] text-muted-foreground underline underline-offset-4 transition-colors hover:text-foreground"
              data-testid="link-author"
            >
              by Lars Lentz
            </a>
          </div>
          <p className="mt-1.5 font-mono text-[13px] text-muted-foreground">Make new sound old.</p>
        </div>
      </div>
      <div className="ml-auto flex shrink-0 flex-col items-end gap-1.5 self-center font-mono text-muted-foreground">
        <div className="flex items-center gap-2 text-[11px] uppercase tracking-[0.14em]">
          <span className="h-2.5 w-2.5 rounded-full bg-accent shadow-[0_0_6px_hsl(var(--accent)/0.5)]" />
          <Tip tip="Decoding, processing and export all happen in this browser tab. Nothing is uploaded anywhere.">
            <span data-testid="status-local">Local only</span>
          </Tip>
        </div>
        <p className="text-[11px] tracking-[0.04em]" data-testid="text-last-updated">
          <span className="uppercase">Last updated:</span>{' '}
          <time dateTime={updatedAt} title="Date this version was built (UTC)">{updatedDate}</time>
        </p>
      </div>
    </div>
  );
}
