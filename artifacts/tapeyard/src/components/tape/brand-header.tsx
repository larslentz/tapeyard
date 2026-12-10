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
      <div className="flex items-center gap-3.5">
        <a
          href={import.meta.env.BASE_URL}
          aria-label="Reload Tapeyard"
          title="Reload Tapeyard"
          tabIndex={-1}
          className="shrink-0 transition-opacity hover:opacity-90"
        >
          <svg
            viewBox="0 0 64 42"
            className="h-[40px] w-[60px] drop-shadow-[0_3px_6px_hsl(24_40%_2%/.7)]"
            aria-hidden="true"
          >
            <rect x="1.5" y="1.5" width="61" height="39" rx="4.5" fill="#1e1712" stroke="#3c2f25" strokeWidth="1.5" />
            <circle cx="5.5" cy="5.5" r="1.2" fill="#100c09" stroke="#47382c" strokeWidth="0.6" />
            <circle cx="58.5" cy="5.5" r="1.2" fill="#100c09" stroke="#47382c" strokeWidth="0.6" />
            <circle cx="5.5" cy="36.5" r="1.2" fill="#100c09" stroke="#47382c" strokeWidth="0.6" />
            <circle cx="58.5" cy="36.5" r="1.2" fill="#100c09" stroke="#47382c" strokeWidth="0.6" />
            {/* Dark inner label with warm burnt-orange accent band */}
            <rect x="6.5" y="5" width="51" height="24" rx="2" fill="#2a2018" stroke="#3c2e23" strokeWidth="0.8" />
            <rect x="6.5" y="7.5" width="51" height="4" fill="#df6135" />
            {/* Tape window and reels */}
            <rect x="14.5" y="14" width="35" height="12" rx="6" fill="#110d0a" stroke="#3d2f24" strokeWidth="1" />
            <circle cx="22.5" cy="20" r="4.8" fill="#2c2017" />
            <circle cx="41.5" cy="20" r="4.8" fill="#2c2017" />
            <circle cx="22.5" cy="20" r="3.4" fill="#df6135" />
            <circle cx="41.5" cy="20" r="3.4" fill="#df6135" />
            <circle cx="22.5" cy="20" r="1.4" fill="#110d0a" />
            <circle cx="41.5" cy="20" r="1.4" fill="#110d0a" />
            <rect x="28.5" y="17.5" width="7" height="5" rx="1" fill="#1b140f" />
            {/* Bottom head bridge */}
            <path d="M16 40.5 L19 32.5 H45 L48 40.5 Z" fill="#17110d" stroke="#382b21" strokeWidth="1" />
            <circle cx="23.5" cy="36.5" r="1.3" fill="#0d0907" />
            <circle cx="40.5" cy="36.5" r="1.3" fill="#0d0907" />
            <circle cx="32" cy="36.5" r="1" fill="#0d0907" />
          </svg>
        </a>
        <div>
          <div className="flex items-center gap-3.5">
            <a
              href={import.meta.env.BASE_URL}
              aria-label="Reload Tapeyard"
              title="Reload Tapeyard"
              data-testid="link-reload-app"
              className="ty-brand-sticker inline-flex -rotate-[1.2deg] items-center rounded-[4px] px-3 py-1 shadow-[0_3px_0_hsl(24_40%_3%)] transition-transform hover:-rotate-[0.4deg] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background"
            >
              <h1 className="font-sans text-[23px] font-black uppercase leading-none tracking-[0.02em]" data-testid="text-brand">Tapeyard</h1>
            </a>
            <a
              href="https://sleekbio.com/larslentz"
              target="_blank"
              rel="noopener noreferrer"
              className="shrink-0 text-[11px] text-muted-foreground underline underline-offset-4 transition-colors hover:text-foreground"
              data-testid="link-author"
            >
              by Lars Lentz
            </a>
          </div>
          <p className="mt-1.5 font-mono text-[12px] text-muted-foreground">Make new sound old.</p>
        </div>
      </div>
      <div className="ml-auto mt-2 flex shrink-0 flex-col items-end gap-1 self-start font-mono uppercase text-muted-foreground">
        <div className="flex items-center gap-2 text-[10px] tracking-widest">
          <span className="h-2 w-2 rounded-full bg-accent shadow-[0_0_6px_hsl(var(--accent)/0.5)]" />
          <Tip tip="Decoding, processing and export all happen in this browser tab. Nothing is uploaded anywhere.">
            <span data-testid="status-local">Local only</span>
          </Tip>
        </div>
        <p className="text-[9px] tracking-wide" data-testid="text-last-updated">
          Last updated: <time dateTime={updatedAt} title="Date this version was built (UTC)">{updatedDate}</time>
        </p>
      </div>
    </div>
  );
}
