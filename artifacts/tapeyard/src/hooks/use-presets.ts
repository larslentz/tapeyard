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

export function readStore(): Preset[] {
    let raw: string | null;
    try { raw = localStorage.getItem(KEY); } catch { return []; }
    if (!raw) return [];
    const arr = JSON.parse(raw);
    if (!Array.isArray(arr)) throw Error('Stored presets are not a preset list. Your stored data has not been overwritten.');
    const presets: Preset[] = arr
      .filter((p) => p && typeof p.name === 'string')
      .map((p) => ({
        id: String(p.id ?? crypto.randomUUID()),
        name: String(p.name).slice(0, 60),
        era: String(p.era ?? '').slice(0, 40),
        settings: sanitizeSettings(p.settings),
        user: true,
      }));
    return presets;
}

export const FACTORY: Preset[] = factoryPresets.map((p) => ({ ...p }));

export function writeStore(presets: Preset[]) {
  localStorage.setItem(KEY, JSON.stringify(presets.map(({ id, name, era, settings }) => ({ id, name, era, settings: sanitizeSettings(settings) }))));
}

export function presetJson(presets: Preset[]) {
  return JSON.stringify({ app: 'tapeyard', version: 2,
    presets: presets.map(({ name, era, settings }) => ({ name, era, settings: sanitizeSettings(settings) })),
  }, null, 2);
}

export function parsePresetJson(text: string): Preset[] {
  const data = JSON.parse(text);
  if (data?.presets && data.version !== undefined && data.version !== 1 && data.version !== 2)
    throw Error('This preset file uses an unsupported version.');
  const items: unknown[] = Array.isArray(data) ? data : Array.isArray(data?.presets) ? data.presets : [data];
  const parsed = items
    .filter((x): x is Record<string, unknown> => !!x && typeof x === 'object')
    .map((x) => ({
      id: crypto.randomUUID(), name: String(x.name ?? 'Imported tape').slice(0, 60),
      era: String(x.era ?? '').slice(0, 40), settings: sanitizeSettings(x.settings ?? x), user: true,
    }));
  if (!parsed.length) throw Error('No presets found in that file.');
  return parsed;
}

export function usePresets() {
  const [userPresets, setUserPresets] = useState<Preset[]>(() => readStore());

  useEffect(() => {
    try {
      writeStore(userPresets);
    } catch {
      /* storage full or disabled: presets stay in memory for this session */
    }
  }, [userPresets]);

  const save = useCallback((name: string, era: string, settings: Settings) => {
    const p: Preset = { id: crypto.randomUUID(), name: name.trim() || 'Untitled tape', era: era.trim(), settings: sanitizeSettings(settings), user: true };
    setUserPresets((list) => [...list, p]);
    return p;
  }, []);

  const overwrite = useCallback((id: string, settings: Settings) => {
    setUserPresets((list) => list.map((p) => (p.id === id ? { ...p, settings: sanitizeSettings(settings) } : p)));
  }, []);

  const rename = useCallback((id: string, name: string, era: string) => {
    setUserPresets((list) => list.map((p) => (p.id === id ? { ...p, name: name.trim() || p.name, era: era.trim() } : p)));
  }, []);

  const remove = useCallback((id: string) => {
    setUserPresets((list) => list.filter((p) => p.id !== id));
  }, []);

  const exportJson = useCallback((presets: Preset[], filename: string) => {
    const body = presetJson(presets);
    downloadBlob(new Blob([body], { type: 'application/json' }), filename);
  }, []);

  /** Accepts {presets:[...]}, a bare array, or a single preset object. */
  const importJson = useCallback(async (file: File): Promise<number> => {
    if (file.size > 2_000_000) throw new Error('That preset file is unusually large.');
    const parsed = parsePresetJson(await file.text());
    setUserPresets((list) => [...list, ...parsed]);
    return parsed.length;
  }, []);

  return { factory: FACTORY, userPresets, save, overwrite, rename, remove, exportJson, importJson };
}
