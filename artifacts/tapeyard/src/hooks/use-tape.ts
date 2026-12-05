/**
 * useTape: owns the TapeEngine instance and all transport / render / export
 * state. Components never touch the engine directly; they go through here so
 * that busy-locking (one long operation at a time) is enforced in one place.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { TapeEngine } from '@/audio/engine';
import { defaults, type Settings } from '@/audio/settings';
import { downloadAudio } from '@/audio/export';
import sampleSessionUrl from '@/assets/pastoral-breakbeat-sample.mp3?url';

export type BusyKind = 'loading' | 'rendering' | 'exporting';
export interface BusyState {
  kind: BusyKind;
  label: string;
  progress: number | null;
}
export interface SourceInfo {
  name: string;
  duration: number;
  sampleRate: number;
  channels: number;
  isDemo: boolean;
}

const MAX_SECONDS = 15 * 60;

/** Turn engine / decoder errors into something a musician can act on. */
export function friendlyError(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err ?? '');
  if (/15|too long|minute/i.test(msg) && /min|long|cap/i.test(msg))
    return 'That track runs longer than 15 minutes. Trim it down and try again.';
  if (/decode|EncodingError|unsupported|format/i.test(msg))
    return "Your browser couldn't decode that file. Try WAV, MP3, FLAC, AIFF, M4A or OGG.";
  if (/memory|allocation/i.test(msg))
    return 'The browser ran out of memory. Try a shorter file or close other tabs.';
  return msg || 'Something went sideways in the tape path. Try again.';
}

export function useTape() {
  const engineRef = useRef<TapeEngine | null>(null);
  if (!engineRef.current) engineRef.current = new TapeEngine();
  const engine = engineRef.current;

  const [settings, setSettings] = useState<Settings>(() => defaults());
  const [source, setSource] = useState<SourceInfo | null>(null);
  const [original, setOriginalBuf] = useState<AudioBuffer | null>(null);
  const [processed, setProcessed] = useState<AudioBuffer | null>(null);
  const [stale, setStale] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [position, setPosition] = useState(0);
  const [loop, setLoopState] = useState(false);
  const [abOriginal, setAbOriginal] = useState(false);
  const [duration, setDuration] = useState(0);
  const [busy, setBusy] = useState<BusyState | null>(null);
  const [error, setError] = useState<string | null>(null);

  const busyRef = useRef(false);
  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  // Live parameter updates: no restart, and any rendered waveform goes stale.
  const firstRun = useRef(true);
  useEffect(() => {
    if (firstRun.current) {
      firstRun.current = false;
      return;
    }
    engine.update(settings);
    setDuration(engine.duration);
    setStale(true);
  }, [settings, engine]);

  useEffect(() => {
    engine.onended = () => setPlaying(false);
    return () => {
      engine.onended = null;
    };
  }, [engine]);

  useEffect(() => () => engine.dispose(), [engine]);

  // Playhead polling while playing.
  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    let last = 0;
    const tick = (t: number) => {
      if (t - last > 50) {
        last = t;
        setPosition(engine.position);
        if (!engine.playing) setPlaying(false);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, engine]);

  /** Wrap a long operation so nothing else can start until it settles. */
  const exclusive = useCallback(
    async <T,>(state: BusyState, fn: () => Promise<T>): Promise<T | undefined> => {
      if (busyRef.current) return undefined;
      busyRef.current = true;
      setBusy(state);
      setError(null);
      try {
        return await fn();
      } catch (e) {
        setError(friendlyError(e));
        return undefined;
      } finally {
        busyRef.current = false;
        setBusy(null);
      }
    },
    [],
  );

  const adopt = useCallback(
    (buf: AudioBuffer, name: string, isDemo: boolean) => {
      setOriginalBuf(buf);
      setProcessed(null);
      setStale(false);
      setPosition(0);
      setPlaying(false);
      setDuration(engine.duration || buf.duration);
      setSource({
        name,
        duration: buf.duration,
        sampleRate: buf.sampleRate,
        channels: buf.numberOfChannels,
        isDemo,
      });
    },
    [engine],
  );

  const loadFile = useCallback(
    (file: File) =>
      exclusive({ kind: 'loading', label: `Threading ${file.name}`, progress: null }, async () => {
        if (engine.playing) engine.pause();
        setPlaying(false);
        const buf = await engine.load(file);
        if (buf.duration > MAX_SECONDS + 0.5) throw new Error('Track is too long: 15 minute cap');
        adopt(buf, file.name, false);
      }),
    [engine, exclusive, adopt],
  );

  const loadDemo = useCallback(
    () =>
      exclusive({ kind: 'loading', label: 'Synthesizing the late-night demo', progress: null }, async () => {
        if (engine.playing) engine.pause();
        setPlaying(false);
        const buf = await engine.demo();
        adopt(buf, 'Late-night demo', true);
      }),
    [engine, exclusive, adopt],
  );

  const loadSample = useCallback(
    () =>
      exclusive({ kind: 'loading', label: 'Loading sample session', progress: null }, async () => {
        if (engine.playing) engine.pause();
        setPlaying(false);
        const response = await fetch(sampleSessionUrl);
        if (!response.ok) throw new Error('Could not load the sample session. Check your connection and try again.');
        const file = new File([await response.blob()], 'Pastoral Breakbeat.mp3', { type: 'audio/mpeg' });
        const buf = await engine.load(file);
        adopt(buf, file.name, true);
        return true;
      }),
    [engine, exclusive, adopt],
  );

  const play = useCallback(async () => {
    if (!engine.buffer || busyRef.current) return;
    try {
      await engine.play(settingsRef.current);
      setPlaying(true);
    } catch (e) {
      setError(friendlyError(e));
    }
  }, [engine]);

  const pause = useCallback(() => {
    engine.pause();
    setPlaying(false);
    setPosition(engine.position);
  }, [engine]);

  const toggle = useCallback(() => {
    if (engine.playing) pause();
    else void play();
  }, [engine, play, pause]);

  const seek = useCallback(
    async (seconds: number) => {
      if (!engine.buffer || busyRef.current) return;
      const t = Math.max(0, Math.min(engine.duration, seconds));
      setPosition(t);
      try {
        await engine.seek(t, settingsRef.current);
      } catch (e) {
        setError(friendlyError(e));
      }
    },
    [engine],
  );

  const setLoop = useCallback(
    (v: boolean) => {
      engine.loop = v;
      engine.update(settingsRef.current);
      setLoopState(v);
    },
    [engine],
  );

  const setAB = useCallback(
    (orig: boolean) => {
      engine.original = orig;
      engine.setOriginal(orig);
      setAbOriginal(orig);
    },
    [engine],
  );

  /** Explicit, user-initiated offline render for the processed waveform. */
  const renderPreview = useCallback(
    () =>
      exclusive({ kind: 'rendering', label: 'Rendering the tape', progress: 0 }, async () => {
        if (!engine.buffer) return;
        setPlaying(false);
        const out = await engine.render(settingsRef.current, (p) =>
          setBusy((b) => (b ? { ...b, progress: p } : b)),
        );
        setProcessed(out);
        setStale(false);
      }),
    [engine, exclusive],
  );

  const exportAudio = useCallback(
    (format: 'wav' | 'mp3', filename: string, rerollFirst: boolean) =>
      exclusive({ kind: 'exporting', label: 'Recording to tape', progress: 0 }, async () => {
        if (!engine.buffer) return;
        setPlaying(false);
        let s = settingsRef.current;
        if (rerollFirst) {
          s = { ...s, seed: Math.floor(Math.random() * 999_999) + 1 };
          setSettings(s);
        }
        const out = await engine.render(s, (p) =>
          setBusy((b) => (b ? { ...b, label: 'Recording to tape', progress: p * 0.7 } : b)),
        );
        setProcessed(out);
        setStale(false);
        setBusy((b) => (b ? { ...b, label: format === 'mp3' ? 'Encoding MP3, 320 kbps' : 'Writing 24-bit WAV', progress: 0.7 } : b));
        await downloadAudio(out, format, filename, (p) =>
          setBusy((b) => (b ? { ...b, progress: 0.7 + p * 0.3 } : b)),
        );
        return true;
      }),
    [engine, exclusive],
  );

  return {
    engine,
    settings,
    setSettings,
    source,
    original,
    processed,
    stale,
    playing,
    position,
    duration,
    loop,
    abOriginal,
    busy,
    error,
    setError,
    loadFile,
    loadDemo,
    loadSample,
    play,
    pause,
    toggle,
    seek,
    setLoop,
    setAB,
    renderPreview,
    exportAudio,
  };
}

export type Tape = ReturnType<typeof useTape>;

export function fmtTime(s: number): string {
  if (!Number.isFinite(s) || s < 0) s = 0;
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60);
  return `${m}:${sec.toString().padStart(2, '0')}`;
}
