/**
 * User preset storage: localStorage plus JSON file import/export.
 * Factory presets come from the audio settings module and are read-only.
 */
import { useCallback, useEffect, useState } from 'react';
import { factoryPresets, sanitizeSettings, type Settings } from '@/audio/settings';
import { downloadBlob } from '@/audio/export';

export interface Preset {
  id: string;
  name: string;
  era: string;
  settings: Settings;
  user?: boolean;
}

const KEY = 'tapeyard.presets.v1';

function readStore(): Preset[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    if (!Array.isArray(arr)) return [];
    return arr
      .filter((p) => p && typeof p.name === 'string')
      .map((p) => ({
        id: String(p.id ?? crypto.randomUUID()),
        name: String(p.name).slice(0, 60),
        era: String(p.era ?? '').slice(0, 40),
        settings: sanitizeSettings(p.settings),
        user: true,
      }));
  } catch {
    return [];
  }
}

export const FACTORY: Preset[] = factoryPresets.map((p) => ({ ...p }));

export function usePresets() {
  const [userPresets, setUserPresets] = useState<Preset[]>(() => readStore());

  useEffect(() => {
    try {
      localStorage.setItem(
        KEY,
        JSON.stringify(userPresets.map(({ id, name, era, settings }) => ({ id, name, era, settings }))),
      );
    } catch {
      /* storage full or disabled: presets stay in memory for this session */
    }
  }, [userPresets]);

  const save = useCallback((name: string, era: string, settings: Settings) => {
    const p: Preset = { id: crypto.randomUUID(), name: name.trim() || 'Untitled tape', era: era.trim(), settings: structuredClone(settings), user: true };
    setUserPresets((list) => [...list, p]);
    return p;
  }, []);

  const overwrite = useCallback((id: string, settings: Settings) => {
    setUserPresets((list) => list.map((p) => (p.id === id ? { ...p, settings: structuredClone(settings) } : p)));
  }, []);

  const rename = useCallback((id: string, name: string, era: string) => {
    setUserPresets((list) => list.map((p) => (p.id === id ? { ...p, name: name.trim() || p.name, era: era.trim() } : p)));
  }, []);

  const remove = useCallback((id: string) => {
    setUserPresets((list) => list.filter((p) => p.id !== id));
  }, []);

  const exportJson = useCallback((presets: Preset[], filename: string) => {
    const body = JSON.stringify(
      { app: 'tapeyard', version: 1, presets: presets.map(({ name, era, settings }) => ({ name, era, settings })) },
      null,
      2,
    );
    downloadBlob(new Blob([body], { type: 'application/json' }), filename);
  }, []);

  /** Accepts {presets:[...]}, a bare array, or a single preset object. */
  const importJson = useCallback(async (file: File): Promise<number> => {
    if (file.size > 2_000_000) throw new Error('That preset file is unusually large.');
    const data = JSON.parse(await file.text());
    const items: unknown[] = Array.isArray(data) ? data : Array.isArray(data?.presets) ? data.presets : [data];
    const parsed: Preset[] = items
      .filter((x): x is Record<string, unknown> => !!x && typeof x === 'object')
      .map((x) => ({
        id: crypto.randomUUID(),
        name: String(x.name ?? 'Imported tape').slice(0, 60),
        era: String(x.era ?? '').slice(0, 40),
        settings: sanitizeSettings(x.settings ?? x),
        user: true,
      }));
    if (!parsed.length) throw new Error('No presets found in that file.');
    setUserPresets((list) => [...list, ...parsed]);
    return parsed.length;
  }, []);

  return { factory: FACTORY, userPresets, save, overwrite, rename, remove, exportJson, importJson };
}
