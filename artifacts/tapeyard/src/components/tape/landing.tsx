import { useRef, useState } from 'react';
import { AlertTriangle, CassetteTape, ChevronDown, Keyboard, ShieldCheck, Upload, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Cassette } from './cassette';

const USES = [
  'Age your own recordings, demos, and field recordings into "found tape" material.',
  'Make a "found cassette" edition of a piano or ambient piece as a stylistic release.',
  'Create diegetic tape sound for film, video, and games.',
  'Learn how deck grade, tape type, and noise reduction shape a recording.',
];

export function Landing({
  accept,
  busy,
  busyLabel,
  error,
  onDismissError,
  onFile,
}: {
  accept: string;
  busy: boolean;
  busyLabel?: string;
  error: string | null;
  onDismissError: () => void;
  onFile: (f: File | undefined) => void;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const [drag, setDrag] = useState(false);
  const pick = () => { if (!busy) ref.current?.click(); };

  return (
    <div className="ty-landing min-h-[100dvh]">
      <div className="mx-auto max-w-[1088px] px-[14px] pb-12 lg:px-6">
        <header className="flex items-start gap-2 pt-3">
          <CassetteTape className="mt-1 h-9 w-9 shrink-0 text-[hsl(var(--l-primary))]" aria-hidden="true" />
          <div>
            <div className="label-paper relative flex items-center gap-3 overflow-hidden rounded-[3px] pb-2 pl-3 pr-4 pt-1 shadow-[0_3px_0_hsl(24_40%_3%)]">
              <span className="absolute inset-x-0 bottom-[4px] h-[3px] bg-primary" />
              <span className="absolute inset-x-0 bottom-[1px] h-[2px] bg-accent" />
              <span className="font-mono text-[10px] font-bold text-[#2a1d15]">A</span>
              <h1 className="font-hand text-[28px] font-bold leading-none" data-testid="text-brand">Tapeyard</h1>
            </div>
            <p className="mt-1 font-mono text-[10px] text-[hsl(var(--l-muted))]">Make new sound found.</p>
          </div>
          <span className="ml-auto mt-2 flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-widest text-[hsl(var(--l-muted))]" data-testid="status-local">
            <ShieldCheck className="h-3.5 w-3.5 text-accent" /> Local only
          </span>
        </header>

        <section className="mt-14 grid items-center gap-10 md:mt-[60px] md:grid-cols-[minmax(0,1fr)_300px] md:pr-7 lg:mt-20 lg:grid-cols-[minmax(0,1fr)_380px] lg:pr-0">
          <div className="ty-rise">
            <p className="font-mono text-[10px] uppercase tracking-[0.15em] text-[hsl(var(--l-muted))]">Your browser. Your tape deck.</p>
            <h2 className="mt-3 text-[40px] font-black leading-[1.02] tracking-tight sm:text-[42px] lg:text-[60px]">
              Make new<br /><span className="text-[hsl(var(--l-primary))]">sound found.</span>
            </h2>
            <p className="mt-5 max-w-[350px] text-[12px] leading-relaxed text-[hsl(var(--l-muted))] lg:max-w-[430px] lg:text-[15px]">
              Turn your recordings into an old cassette found in a thrift-store bin. Tape warmth, wandering pitch, hiss, and a little wear. It never leaves this device.
            </p>
            <button type="button" onClick={pick} disabled={busy} className="ty-landing-btn mt-6" data-testid="button-pick-file">
              <Upload className="h-4 w-4" /> Choose audio
            </button>
            <div aria-live="polite" role="status" className={cn('font-mono text-[11px] text-[hsl(var(--l-muted))]', busy && 'mt-3')} data-testid="status-busy">
              {busy ? `${busyLabel ?? 'Loading'}...` : null}
            </div>
            {error && (
              <div role="alert" className="mt-2 flex max-w-[460px] items-start gap-2 rounded-[4px] border border-destructive/60 bg-[hsl(var(--l-card))] p-3 text-sm">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
                <p className="flex-1" data-testid="text-error">{error}</p>
                <button type="button" aria-label="Dismiss" onClick={onDismissError} className="text-[hsl(var(--l-muted))] hover:text-foreground" data-testid="button-dismiss-error"><X className="h-4 w-4" /></button>
              </div>
            )}
          </div>

          <div
            role="button"
            tabIndex={0}
            aria-label="Drop audio here, or press Enter to choose a file"
            aria-busy={busy}
            onClick={pick}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); } }}
            onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
            onDragLeave={() => setDrag(false)}
            onDrop={(e) => { e.preventDefault(); setDrag(false); if (!busy) onFile(e.dataTransfer.files?.[0]); }}
            className={cn('flex aspect-square w-full cursor-pointer flex-col items-center justify-center rounded-[8px] border border-dashed p-6 text-center transition-colors',
              drag ? 'border-[hsl(var(--l-primary))] bg-[hsl(var(--l-primary)/0.08)]' : 'border-[hsl(var(--l-primary)/0.55)]', busy && 'cursor-wait opacity-70')}
            data-testid="dropzone"
          >
            <Cassette playing={false} progress={0} title="blank C-60" sub="Type I normal / NR off" busy={busy} />
            <p className="mt-6 text-[15px] font-bold">{drag ? 'Let go to load' : 'Drop a track on the deck.'}</p>
            <p className="mt-1.5 font-mono text-[10px] text-[hsl(var(--l-muted))]">WAV MP3 FLAC AIFF M4A OGG · up to 15 min</p>
            <p className="mt-1 text-[10px] text-[hsl(var(--l-muted))]">Format support depends on your browser's decoder.</p>
          </div>
          <input ref={ref} type="file" accept={accept} className="hidden" data-testid="input-file" onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = ''; }} />
        </section>

        <section className="ty-card mt-16 p-3 sm:p-4 md:mt-20" data-testid="section-suggested-uses">
          <h2 className="font-mono text-[10px] uppercase tracking-[0.15em] text-[hsl(var(--l-muted))]">Suggested uses</h2>
          <ul className="mt-4 space-y-2.5 text-[15px] text-foreground/90">
            {USES.map((text) => (
              <li key={text} className="flex gap-3">
                <span className="mt-[9px] h-px w-4 shrink-0 bg-primary" />
                {text}
              </li>
            ))}
          </ul>
          <p className="mt-5 border-l-2 border-accent pl-3 text-sm text-muted-foreground">
            Source note: good sources include your own recordings, tracks you've composed or performed, public-domain or CC0 audio, and music you've licensed for this use. If you use AI-generated music, check the generator's terms for commercial use, and note that purely AI-generated audio may not be protected by copyright.
          </p>
          <p className="mt-3 flex gap-2 border-l-2 border-[hsl(var(--mustard))] pl-3 text-sm text-muted-foreground">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[hsl(var(--mustard))]" />
            Notice: Tapeyard processes audio on your device and doesn't grant any rights to it. Only upload audio you have permission to use.
          </p>
        </section>

        <div className="mt-3 grid items-start gap-3 md:grid-cols-2">
          <section className="ty-card p-3 sm:p-4">
            <h2 className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.15em] text-[hsl(var(--l-muted))]"><ShieldCheck className="h-3.5 w-3.5" /> Private by design</h2>
            <p className="mt-2 text-[13px] text-[hsl(var(--l-muted))]">No uploads, no accounts, no audio servers. Audio is decoded, processed and exported in your browser. Presets stay in this browser's storage. The published app is cached for offline use after its first full load. Select your audio again each session; nothing is kept.</p>
          </section>
          <details open className="ty-card group p-3 sm:p-4">
            <summary className="flex cursor-pointer list-none items-center gap-2 font-mono text-[10px] uppercase tracking-[0.15em] text-[hsl(var(--l-muted))] [&::-webkit-details-marker]:hidden" data-testid="toggle-keys-tips">
              <Keyboard className="h-3.5 w-3.5" /> Keys and tips
              <ChevronDown className="ml-auto h-3.5 w-3.5 transition-transform group-open:rotate-180" />
            </summary>
            <ul className="mt-2 space-y-1.5 text-[13px] text-[hsl(var(--l-muted))]">
              <li><kbd className="ty-kbd">Space</kbd> play / pause</li>
              <li><kbd className="ty-kbd">A</kbd> compare Original and Tapeyard</li>
              <li>Shortcuts and all deck controls become available after a file loads.</li>
              <li>Format support depends on your browser's decoder. If a file won't open, try WAV.</li>
            </ul>
          </details>
        </div>
      </div>
    </div>
  );
}
