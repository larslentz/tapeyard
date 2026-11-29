import { Tip } from './controls';

/** One cassette-label identity shared by the file-loading page and studio. */
export function BrandHeader() {
  return (
    <div className="flex w-full flex-wrap items-center gap-x-4 gap-y-2">
      <div
        className="label-paper relative flex items-center gap-3 overflow-hidden rounded-[3px] py-1 pl-3 pr-4 shadow-[0_3px_0_hsl(24_40%_3%)]"
        style={{ backgroundSize: '100% 22px', backgroundPositionY: '-6px' }}
      >
        <span className="absolute inset-x-0 bottom-[7px] h-[5px] bg-primary" />
        <span className="absolute inset-x-0 bottom-[3px] h-[2px] bg-accent" />
        <span className="font-mono text-[10px] font-bold tracking-widest text-[#2a1d15]">A</span>
        <h1 className="font-hand text-[28px] font-bold leading-none" data-testid="text-brand">Tapeyard</h1>
        <span className="hidden font-mono text-[9px] uppercase tracking-[0.2em] text-[#6b5640] sm:inline">
          C-60 / make new sound found
        </span>
      </div>
      <a
        href="https://sleekbio.com/larslentz"
        target="_blank"
        rel="noopener noreferrer"
        className="shrink-0 text-[11px] text-muted-foreground underline underline-offset-2 transition-colors hover:text-foreground"
        data-testid="link-author"
      >
        by Lars Lentz
      </a>
      <div className="ml-auto flex shrink-0 items-center gap-2 font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
        <span className="h-2 w-2 rounded-full bg-accent shadow-[0_0_6px_hsl(var(--accent)/0.5)]" />
        <Tip tip="Decoding, processing and export all happen in this browser tab. Nothing is uploaded anywhere.">
          <span data-testid="status-local">Local only</span>
        </Tip>
      </div>
    </div>
  );
}
