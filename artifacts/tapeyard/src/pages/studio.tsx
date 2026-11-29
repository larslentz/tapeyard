import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Dice5, FileAudio, Lock, Pause, Play, Repeat, RotateCcw, SkipBack, Unlock, Upload, Waves, X } from 'lucide-react';
import { defaults, factoryPresets, type Settings } from '@/audio/settings';
import { useTape, fmtTime } from '@/hooks/use-tape';
import type { Preset } from '@/hooks/use-presets';
import { Landing } from '@/components/tape/landing';
import { Cassette } from '@/components/tape/cassette';
import { Waveform } from '@/components/tape/waveform';
import { LevelMeter } from '@/components/tape/meter';
import { Fader, PanelTitle, Segmented, Tip } from '@/components/tape/controls';
import { ModulesPanel } from '@/components/tape/modules-panel';
import { PresetsPanel } from '@/components/tape/presets-panel';
import { JCardPanel } from '@/components/tape/jcard-panel';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';

const ACCEPT = '.wav,.mp3,.flac,.aif,.aiff,.m4a,.ogg,.oga,audio/*';
const TAPE_LABEL: Record<Settings['tape'], string> = { I: 'Type I normal', II: 'Type II chrome', IV: 'Type IV metal' };
const NR_LABEL: Record<Settings['noiseReduction'], string> = { off: 'NR off', B: 'NR B-type', C: 'NR C-type' };

function isTypingTarget(t: EventTarget | null) {
  const el = t as HTMLElement | null;
  if (!el) return false;
  const tag = el.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable || !!el.closest('[role="dialog"]');
}

export default function Studio() {
  const tape = useTape();
  const { settings, source, busy, playing } = tape;
  const { toast } = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const [drag, setDrag] = useState(false);
  const [preset, setPreset] = useState<Preset | null>(() => {
    const p = factoryPresets[0];
    return p ? { ...p } : null;
  });
  const [title, setTitle] = useState('');
  const [modified, setModified] = useState(false);
  const has = !!source;
  const locked = !!busy;

  // Load the first factory preset on boot so the studio opens "loaded".
  useEffect(() => {
    if (preset) tape.setSettings(structuredClone(preset.settings));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const set = (patch: Partial<Settings>) => {
    tape.setSettings((s) => ({ ...s, ...patch }));
    setModified(true);
  };
  const setFn = (fn: (s: Settings) => Settings) => {
    tape.setSettings(fn);
    setModified(true);
  };

  const onFile = async (f: File | undefined) => {
    if (!f) return;
    await tape.loadFile(f);
    setTitle((t) => t || f.name.replace(/\.[^.]+$/, ''));
  };

  // Keyboard shortcuts. Ignored while typing or inside dialogs.
  const keysRef = useRef({ tape, has, locked });
  keysRef.current = { tape, has, locked };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || isTypingTarget(e.target)) return;
      const { tape: t, has: h, locked: l } = keysRef.current;
      if (!h || l) return;
      if (e.code === 'Space') {
        e.preventDefault();
        t.toggle();
      } else if (e.key === 'a' || e.key === 'A') {
        t.setAB(!t.abOriginal);
      } else if (e.key === 'l' || e.key === 'L') {
        t.setLoop(!t.loop);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        void t.seek(t.position - 5);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        void t.seek(t.position + 5);
      } else if (e.key === 'Home' || e.key === '0') {
        void t.seek(0);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const presetName = preset ? preset.name + (modified ? ' (tweaked)' : '') : 'Custom tape';
  const era = preset?.era ?? 'undated';
  const exportName = (ext: string) => `${(title || source?.name.replace(/\.[^.]+$/, '') || 'tapeyard').replace(/[\\/:*?"<>|]+/g, '')} - ${preset?.name ?? 'Tapeyard'}.${ext}`;

  const doExport = async (fmt: 'wav' | 'mp3') => {
    const ok = await tape.exportAudio(fmt, exportName(fmt), !settings.lockSeed);
    if (ok) toast({ title: 'Tape dubbed', description: `${fmt === 'wav' ? '24-bit WAV' : '320 kbps MP3'} is in your downloads.` });
  };

  const duration = tape.duration || source?.duration || 0;
  const progress = duration ? tape.position / duration : 0;

  if (!source) {
    return (
      <Landing
        accept={ACCEPT}
        busy={locked}
        busyLabel={busy?.label}
        error={tape.error}
        onDismissError={() => tape.setError(null)}
        onFile={(f) => void onFile(f)}
      />
    );
  }

  return (
    <div className="min-h-[100dvh]">
      {/* ---------- Cassette-label header ---------- */}
      <header className="sticky top-0 z-40 border-b border-border/70 bg-background/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1320px] items-center gap-4 px-4 py-2.5 sm:px-6">
          <div className="label-paper relative flex items-center gap-3 overflow-hidden rounded-[3px] py-1 pl-3 pr-4 shadow-[0_3px_0_hsl(24_40%_3%)]" style={{ backgroundSize: '100% 22px', backgroundPositionY: '-6px' }}>
            <span className="absolute inset-x-0 bottom-[7px] h-[5px] bg-primary" />
            <span className="absolute inset-x-0 bottom-[3px] h-[2px] bg-accent" />
            <span className="font-mono text-[10px] font-bold tracking-widest text-[#2a1d15]">A</span>
            <h1 className="font-hand text-[28px] font-bold leading-none" data-testid="text-brand">Tapeyard</h1>
            <span className="hidden font-mono text-[9px] uppercase tracking-[0.2em] text-[#6b5640] sm:inline">C-60 / make new sound found</span>
          </div>
          <div className="ml-auto flex items-center gap-2 font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
            <span className="relative flex h-2 w-2">
              <span className="absolute inset-0 animate-ping rounded-full bg-accent/60" />
              <span className="relative h-2 w-2 rounded-full bg-accent" />
            </span>
            <Tip tip="Decoding, processing and export all happen in this browser tab. Nothing is uploaded anywhere.">
              <span data-testid="status-local">Local only</span>
            </Tip>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1320px] space-y-5 px-4 pb-16 pt-6 sm:px-6">
        {/* ---------- Deck: hero + transport ---------- */}
        <section className="grid gap-5 lg:grid-cols-[400px_minmax(0,1fr)]">
          <div
            className={cn(
              'relative rounded-md border bg-card/60 p-5 transition-colors',
              drag ? 'border-primary bg-primary/10' : 'border-border',
            )}
            onDragOver={(e) => {
              e.preventDefault();
              setDrag(true);
            }}
            onDragLeave={() => setDrag(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDrag(false);
              if (!locked) void onFile(e.dataTransfer.files?.[0]);
            }}
            data-testid="dropzone"
          >
            <Cassette
              playing={playing}
              busy={busy?.kind !== undefined && busy.kind !== 'loading'}
              progress={progress}
              title={title || source?.name.replace(/\.[^.]+$/, '') || 'blank C-60'}
              sub={`${TAPE_LABEL[settings.tape]} / ${NR_LABEL[settings.noiseReduction]}`}
            />
            {!has ? (
              <div className="mt-5 text-center">
                <p className="text-lg font-semibold leading-tight">Drop a track on the deck.</p>
                <p className="mt-1 text-sm text-muted-foreground">WAV, MP3, FLAC, AIFF, M4A or OGG, up to 15 minutes. It never leaves this device.</p>
                <div className="mt-4 flex flex-wrap justify-center gap-2">
                  <button type="button" className="ty-btn ty-btn-primary" onClick={() => fileRef.current?.click()} disabled={locked} data-testid="button-pick-file">
                    <Upload className="h-4 w-4" /> Choose audio
                  </button>
                  <button type="button" className="ty-btn" onClick={() => void tape.loadDemo()} disabled={locked} data-testid="button-load-demo">
                    <Waves className="h-4 w-4" /> Try the late-night demo
                  </button>
                </div>
              </div>
            ) : (
              <div className="mt-4 flex items-start gap-3 rounded-sm border bg-background/50 p-3">
                <FileAudio className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold" data-testid="text-filename">{source.name}</p>
                  <p className="font-mono text-[11px] text-muted-foreground" data-testid="text-file-meta">
                    {fmtTime(source.duration)} / {(source.sampleRate / 1000).toFixed(1)} kHz decoded / {source.channels === 1 ? 'mono' : 'stereo'}
                  </p>
                </div>
                <button type="button" className="ty-btn !px-2 !py-1 text-xs" onClick={() => fileRef.current?.click()} disabled={locked} data-testid="button-replace-file">
                  Swap
                </button>
              </div>
            )}
            {busy?.kind === 'loading' && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 rounded-md bg-background/80 backdrop-blur-sm">
                <div className="h-1 w-40 overflow-hidden rounded bg-border">
                  <div className="h-full w-1/3 animate-[shimmer_1.1s_ease-in-out_infinite] bg-primary" />
                </div>
                <p className="font-mono text-xs text-muted-foreground">{busy.label}...</p>
              </div>
            )}
            <input ref={fileRef} type="file" accept={ACCEPT} className="hidden" data-testid="input-file" onChange={(e) => { void onFile(e.target.files?.[0]); e.target.value = ''; }} />
          </div>

          <div className="flex flex-col gap-3 rounded-md border bg-card/60 p-4 sm:p-5">
            <PanelTitle
              n="01"
              right={
                <span className="font-mono text-[11px] tabular-nums text-muted-foreground" data-testid="text-time">
                  {fmtTime(tape.position)} / {fmtTime(duration)}
                </span>
              }
            >
              Deck
            </PanelTitle>
            <Waveform
              buffer={tape.original}
              color="hsl(172 34% 52%)"
              label="Original"
              active={tape.abOriginal}
              position={tape.position}
              duration={duration}
              onSeek={(s) => void tape.seek(s)}
              emptyText="The source lane. Load audio to see it."
              testId="canvas-wave-original"
            />
            <div className="relative">
              <Waveform
                buffer={tape.processed}
                color="hsl(15 78% 58%)"
                label="Tapeyard"
                active={!tape.abOriginal}
                stale={tape.stale && !!tape.processed}
                position={tape.position}
                duration={duration}
                onSeek={(s) => void tape.seek(s)}
                emptyText={has ? 'Preview plays live. Render to draw the aged waveform.' : 'The aged lane. Render after loading audio.'}
                testId="canvas-wave-processed"
              />
              {has && (!tape.processed || tape.stale) && busy?.kind !== 'rendering' && (
                <button type="button" className="ty-btn absolute bottom-2 right-2 !py-1 text-xs" onClick={() => void tape.renderPreview()} disabled={locked} data-testid="button-render-preview">
                  {tape.processed ? 'Re-render' : 'Render waveform'}
                </button>
              )}
              {busy?.kind === 'rendering' && (
                <div className="absolute inset-x-2 bottom-2 h-1 overflow-hidden rounded bg-border">
                  <div className="h-full origin-left bg-primary transition-transform" style={{ transform: `scaleX(${busy.progress ?? 0})` }} />
                </div>
              )}
            </div>

            {/* transport */}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button type="button" aria-label="Back to start" className="ty-btn ty-key" disabled={!has || locked} onClick={() => void tape.seek(0)} data-testid="button-rewind">
                <SkipBack className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label={playing ? 'Pause' : 'Play'}
                className={cn('ty-btn ty-key !px-5', playing && 'ty-key-down')}
                disabled={!has || locked}
                onClick={tape.toggle}
                data-testid="button-play"
              >
                {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                <span className="font-mono text-[11px] uppercase">{playing ? 'Pause' : 'Play'}</span>
              </button>
              <button
                type="button"
                aria-pressed={tape.loop}
                className={cn('ty-btn ty-key', tape.loop && 'ty-key-down')}
                disabled={!has}
                onClick={() => tape.setLoop(!tape.loop)}
                data-testid="button-loop"
              >
                <Repeat className="h-4 w-4" /> <span className="font-mono text-[11px] uppercase">Loop</span>
              </button>

              <div role="group" aria-label="A/B monitor" className="ml-auto flex rounded-sm border bg-background/60 p-0.5">
                {(['Original', 'Tapeyard'] as const).map((l) => {
                  const on = (l === 'Original') === tape.abOriginal;
                  return (
                    <button
                      key={l}
                      type="button"
                      aria-pressed={on}
                      disabled={!has}
                      onClick={() => tape.setAB(l === 'Original')}
                      data-testid={`button-ab-${l.toLowerCase()}`}
                      className={cn(
                        'rounded-[2px] px-3 py-1.5 font-mono text-[11px] uppercase tracking-wider transition-all disabled:opacity-40',
                        on ? (l === 'Original' ? 'bg-accent text-accent-foreground' : 'bg-primary text-primary-foreground') : 'text-muted-foreground hover:text-foreground',
                      )}
                    >
                      {l === 'Original' ? 'A  Original' : 'B  Tapeyard'}
                    </button>
                  );
                })}
              </div>
            </div>
            <LevelMeter engine={tape.engine} playing={playing} />
            <p className="flex flex-wrap gap-x-4 gap-y-1 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
              <span><Kbd>Space</Kbd> play</span>
              <span><Kbd>A</Kbd> A/B</span>
              <span><Kbd>L</Kbd> loop</span>
              <span><Kbd>{'<'}</Kbd><Kbd>{'>'}</Kbd> 5 s</span>
              <Tip tip="A/B monitoring is level-matched live by RMS (within 12 dB) so louder never wins by default. It is not LUFS and never changes exports." className="normal-case">
                RMS-matched A/B
              </Tip>
            </p>
          </div>
        </section>

        {/* ---------- Controls ---------- */}
        <section className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
          <div className="rounded-md border bg-card/60 p-4 sm:p-5">
            <PanelTitle
              n="03"
              right={
                <button type="button" className="flex items-center gap-1 font-mono text-[10px] uppercase tracking-wider text-muted-foreground hover:text-foreground" onClick={() => { tape.setSettings(defaults()); setPreset(null); setModified(false); }} data-testid="button-reset-settings">
                  <RotateCcw className="h-3 w-3" /> Reset
                </button>
              }
            >
              Tape & deck
            </PanelTitle>

            <div className="mb-6 rounded-sm border border-primary/30 bg-primary/[0.06] p-4">
              <Fader
                size="lg"
                label="Age"
                tip="The macro. Scales every module at once, from a fresh tape (0) to a thirty-year-old bin find (100)."
                value={settings.age}
                min={0}
                max={100}
                step={1}
                defaultValue={defaults().age}
                onChange={(v) => set({ age: v })}
                testId="age"
              />
              <div className="mt-1 flex justify-between font-hand text-base text-muted-foreground">
                <span>shrink-wrapped</span>
                <span>car glovebox</span>
                <span>thrift bin</span>
              </div>
            </div>

            <div className="grid gap-5 md:grid-cols-2">
              <Segmented
                label="Tape type"
                tip="The formulation. Each has its own frequency response, saturation and hiss."
                value={settings.tape}
                onChange={(v) => set({ tape: v })}
                testId="tape"
                options={[
                  { value: 'I', label: 'Type I', sub: 'normal', tip: 'Ferric. Darkest and noisiest.' },
                  { value: 'II', label: 'Type II', sub: 'chrome', tip: 'Balanced, crisper top end.' },
                  { value: 'IV', label: 'Type IV', sub: 'metal', tip: 'Brightest; keeps peaks cleaner.' },
                ]}
              />
              <Segmented
                label="Noise reduction"
                tip="Playback-side approximation of cassette companding. Not a licensed emulation."
                value={settings.noiseReduction}
                onChange={(v) => set({ noiseReduction: v })}
                testId="nr"
                options={[
                  { value: 'off', label: 'Off', sub: 'raw hiss' },
                  { value: 'B', label: 'B-type', sub: 'consumer' },
                  { value: 'C', label: 'C-type', sub: 'stronger' },
                ]}
              />
              <div className="md:col-span-2">
                <Segmented
                  label="Deck grade"
                  tip="The machine. Sets wow/flutter amount, head bump and high-frequency loss, separately from the tape."
                  value={settings.deck}
                  onChange={(v) => set({ deck: v })}
                  testId="deck"
                  options={[
                    { value: 'boombox', label: 'Boombox', sub: 'cheap', tip: 'Wobbly, boomy, rolled-off.' },
                    { value: 'mid', label: 'Mid-range', sub: 'home deck', tip: 'A decent hi-fi separates deck.' },
                    { value: 'reference', label: 'Reference', sub: 'three-head', tip: 'Stable transport, extended highs.' },
                    { value: 'portable', label: 'Portable', sub: 'pocket', tip: 'Darkest and least stable of all.' },
                  ]}
                />
              </div>
              <Fader label="Mix" tip="Wet/dry blend between the original and the tape." value={settings.mix} min={0} max={100} step={1} unit="%" defaultValue={defaults().mix} onChange={(v) => set({ mix: v })} testId="mix" />
              <Fader label="Output" tip="Final output gain after the limiter stage, in dB." value={settings.output} min={-24} max={24} step={0.5} unit="dB" signed defaultValue={defaults().output} onChange={(v) => set({ output: v })} testId="output" />
            </div>

            {/* seed */}
            <div className="mt-6 flex flex-wrap items-center gap-3 rounded-sm border border-dashed p-3">
              <Tip tip="Hiss, dropouts, chewed-tape events and drift come from a seeded random generator. Same seed, same full export.">
                <span className="text-[13px]">Seed</span>
              </Tip>
              <span className="rounded-[2px] bg-background px-2 py-1 font-mono text-sm tabular-nums text-[hsl(var(--mustard))]" data-testid="text-seed">
                {settings.seed}
              </span>
              <button
                type="button"
                className="ty-btn !py-1 text-xs"
                disabled={settings.lockSeed}
                onClick={() => set({ seed: Math.floor(Math.random() * 999_999) + 1 })}
                data-testid="button-reroll-seed"
              >
                <Dice5 className="h-3.5 w-3.5" /> Re-roll
              </button>
              <label className="ml-auto flex cursor-pointer items-center gap-2 text-xs text-muted-foreground">
                <input type="checkbox" className="peer sr-only" checked={settings.lockSeed} onChange={(e) => set({ lockSeed: e.target.checked })} data-testid="checkbox-lock-seed" />
                <span className="flex h-6 w-6 items-center justify-center rounded-sm border transition-colors peer-checked:border-[hsl(var(--mustard))] peer-checked:text-[hsl(var(--mustard))] peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-[hsl(var(--ring))]">
                  {settings.lockSeed ? <Lock className="h-3.5 w-3.5" /> : <Unlock className="h-3.5 w-3.5" />}
                </span>
                <Tip tip="Locked: every export uses this seed and is reproducible. Unlocked: each export rolls a fresh seed.">Lock seed</Tip>
              </label>
            </div>
          </div>

          <PresetsPanel
            settings={settings}
            setSettings={(s) => {
              tape.setSettings(s);
              setModified(false);
            }}
            activeId={preset?.id ?? null}
            setActive={(p) => {
              setPreset(p);
              setModified(false);
            }}
          />
        </section>

        <ModulesPanel settings={settings} setSettings={setFn} />

        {/* ---------- Export ---------- */}
        <section className="rounded-md border bg-card/60 p-4 sm:p-5">
          <PanelTitle n="05">Dub it down</PanelTitle>
          <div className="flex flex-col gap-4 md:flex-row md:items-center">
            <div className="flex-1">
              <p className="text-sm">
                Renders the full tape offline with <span className="text-foreground">{presetName}</span>, then saves it.
              </p>
              <p className="mt-0.5 font-mono text-[11px] text-muted-foreground" data-testid="text-export-name">
                {has ? exportName('wav') : 'Load audio to enable export.'}
              </p>
            </div>
            <div className="flex gap-2">
              <button type="button" className="ty-btn ty-btn-primary" disabled={!has || locked} onClick={() => void doExport('wav')} data-testid="button-export-wav">
                WAV <span className="font-mono text-[10px] opacity-75">24-bit</span>
              </button>
              <button type="button" className="ty-btn" disabled={!has || locked} onClick={() => void doExport('mp3')} data-testid="button-export-mp3">
                MP3 <span className="font-mono text-[10px] opacity-75">320k</span>
              </button>
            </div>
          </div>
          {busy?.kind === 'exporting' && (
            <div className="mt-4" data-testid="status-export">
              <div className="mb-1.5 flex justify-between font-mono text-[11px] text-muted-foreground">
                <span>{busy.label}...</span>
                <span className="tabular-nums">{Math.round((busy.progress ?? 0) * 100)}%</span>
              </div>
              <div className="h-2 overflow-hidden rounded-[2px] bg-background ring-1 ring-border">
                <div className="h-full origin-left bg-primary transition-transform duration-200" style={{ transform: `scaleX(${busy.progress ?? 0})`, backgroundImage: 'repeating-linear-gradient(90deg, transparent 0 6px, hsl(24 24% 5% / .35) 6px 8px)' }} />
              </div>
              <p className="mt-1.5 text-xs text-muted-foreground">Long tracks take a while. Keep this tab open; other controls wait until it finishes.</p>
            </div>
          )}
        </section>

        <JCardPanel
          data={{ title: title || source?.name.replace(/\.[^.]+$/, '') || 'untitled', presetName: preset?.name ?? 'Custom tape', era, tape: TAPE_LABEL[settings.tape], nr: NR_LABEL[settings.noiseReduction], seed: settings.seed }}
          onTitle={setTitle}
        />

        {/* ---------- Suggested uses ---------- */}
        <section className="grid gap-6 rounded-md border bg-card/40 p-5 sm:p-7 md:grid-cols-[220px_minmax(0,1fr)]">
          <div>
            <p className="font-mono text-[11px] text-primary">07</p>
            <h2 className="mt-1 font-hand text-4xl font-bold leading-none">Suggested uses</h2>
          </div>
          <div>
            <ul className="space-y-2.5 text-[15px] text-foreground/90">
              {[
                'Age your own recordings, demos, and field recordings into "found tape" material.',
                'Make a "found cassette" edition of a piano or ambient piece as a stylistic release.',
                'Create diegetic tape sound for film, video, and games.',
                'Learn how deck grade, tape type, and noise reduction shape a recording.',
              ].map((t, i) => (
                <li key={i} className="flex gap-3">
                  <span className="mt-[9px] h-px w-4 shrink-0 bg-primary" />
                  {t}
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
          </div>
        </section>
      </main>

      <footer className="border-t border-border/70 py-6 text-center font-mono text-[10px] uppercase tracking-[0.25em] text-muted-foreground">
        Tapeyard / make new sound found / works offline once loaded
      </footer>

      {tape.error && (
        <div role="alert" className="fixed bottom-4 left-1/2 z-50 flex w-[min(92vw,520px)] -translate-x-1/2 items-start gap-3 rounded-sm border border-destructive/60 bg-card p-3 shadow-xl">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
          <p className="flex-1 text-sm" data-testid="text-error">{tape.error}</p>
          <button type="button" aria-label="Dismiss" onClick={() => tape.setError(null)} className="text-muted-foreground hover:text-foreground" data-testid="button-dismiss-error">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );
}

function Kbd({ children }: { children: string }) {
  return <kbd className="mr-1 rounded-[2px] border border-border bg-background px-1 py-px text-foreground/80">{children}</kbd>;
}
