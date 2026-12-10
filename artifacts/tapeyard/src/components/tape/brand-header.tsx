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
      <div>
        <a
          href={import.meta.env.BASE_URL}
          aria-label="Reload Tapeyard"
          title="Reload Tapeyard"
          data-testid="link-reload-app"
          className="label-paper relative flex items-center overflow-hidden rounded-[3px] py-1 pl-3 pr-4 shadow-[0_3px_0_hsl(24_40%_3%)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background"
          style={{ backgroundSize: '100% 22px', backgroundPositionY: '-6px' }}
        >
          <span className="absolute inset-x-0 bottom-[7px] h-[5px] bg-primary" />
          <span className="absolute inset-x-0 bottom-[3px] h-[2px] bg-accent" />
          <h1 className="relative z-10 font-sans text-[22px] font-black uppercase leading-none tracking-tight" data-testid="text-brand">Tapeyard</h1>
        </a>
        <p className="mt-1 text-[12px] text-muted-foreground">Make new sound old.</p>
      </div>
      <a
        href="https://sleekbio.com/larslentz"
        target="_blank"
        rel="noopener noreferrer"
        className="mt-2 shrink-0 self-start text-[11px] text-muted-foreground underline underline-offset-2 transition-colors hover:text-foreground"
        data-testid="link-author"
      >
        by Lars Lentz
      </a>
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
