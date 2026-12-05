import { useRef, useState } from 'react';
import { Download, Plus, Save, Upload } from 'lucide-react';
import { sanitizeSettings, type Settings } from '@/audio/settings';
import { usePresets, type Preset } from '@/hooks/use-presets';
import { useToast } from '@/hooks/use-toast';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { PanelTitle } from './controls';
import { PresetRow } from './preset-row';

export function PresetsPanel({
  settings,
  setSettings,
  activeId,
  setActive,
}: {
  settings: Settings;
  setSettings: (s: Settings) => void;
  activeId: string | null;
  setActive: (p: Preset | null) => void;
}) {
  const presets = usePresets();
  const { toast } = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const [editing, setEditing] = useState<{ mode: 'save' | 'rename'; id?: string; name: string; era: string } | null>(null);
  const [deleting, setDeleting] = useState<Preset | null>(null);

  const apply = (p: Preset) => {
    const next = sanitizeSettings(structuredClone(p.settings));
    if (settings.lockSeed) {
      next.seed = settings.seed;
      next.lockSeed = true;
    }
    setSettings(next);
    setActive(p);
  };

  const submitEdit = () => {
    if (!editing) return;
    if (editing.mode === 'save') {
      const p = presets.save(editing.name, editing.era, settings);
      setActive(p);
      toast({ title: 'Preset saved', description: `"${p.name}" is on your shelf.` });
    } else if (editing.id) {
      presets.rename(editing.id, editing.name, editing.era);
      toast({ title: 'Preset renamed' });
    }
    setEditing(null);
  };

  const rename = (p: Preset) => setEditing({ mode: 'rename', id: p.id, name: p.name, era: p.era });

  const activeUser = presets.userPresets.find((p) => p.id === activeId);

  return (
    <section className="rounded-md border bg-card/60 p-4 sm:p-5">
      <PanelTitle>Presets</PanelTitle>
      <p className="mb-2 font-mono text-[10px] uppercase tracking-widest text-muted-foreground">Factory shelf</p>
      <ul className="space-y-0.5">
        {presets.factory.map((p) => (
          <PresetRow key={p.id} preset={p} active={p.id === activeId} onApply={apply} onRename={rename} onDelete={setDeleting} />
        ))}
      </ul>

      <div className="mt-5 mb-2 flex items-center justify-between">
        <p className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">Your tapes</p>
        <span className="font-mono text-[10px] text-muted-foreground">{presets.userPresets.length}</span>
      </div>
      {presets.userPresets.length === 0 ? (
        <div className="rounded-sm border border-dashed px-3 py-4 text-center">
          <p className="font-hand text-xl text-foreground/70">nothing on this shelf yet</p>
          <p className="mt-1 text-xs text-muted-foreground">Dial something in and save it, or import a JSON file.</p>
        </div>
      ) : (
        <ul className="space-y-0.5">
          {presets.userPresets.map((p) => (
            <PresetRow key={p.id} preset={p} active={p.id === activeId} onApply={apply} onRename={rename} onDelete={setDeleting} />
          ))}
        </ul>
      )}

      <div className="mt-4 grid grid-cols-2 gap-1.5">
        <button type="button" className="ty-btn" onClick={() => setEditing({ mode: 'save', name: '', era: String(1979 + Math.floor(Math.random() * 20)) })} data-testid="button-save-preset">
          <Plus className="h-3.5 w-3.5" /> Save as new
        </button>
        <button
          type="button"
          className="ty-btn"
          disabled={!activeUser}
          title={activeUser ? `Overwrite "${activeUser.name}"` : 'Select one of your presets to overwrite it'}
          onClick={() => {
            if (!activeUser) return;
            presets.overwrite(activeUser.id, settings);
            toast({ title: 'Preset updated', description: `"${activeUser.name}" now holds these settings.` });
          }}
          data-testid="button-update-preset"
        >
          <Save className="h-3.5 w-3.5" /> Update
        </button>
        <button type="button" className="ty-btn" onClick={() => fileRef.current?.click()} data-testid="button-import-presets">
          <Upload className="h-3.5 w-3.5" /> Import
        </button>
        <button
          type="button"
          className="ty-btn"
          disabled={presets.userPresets.length === 0}
          onClick={() => presets.exportJson(presets.userPresets, 'tapeyard-presets.json')}
          data-testid="button-export-presets"
        >
          <Download className="h-3.5 w-3.5" /> Export
        </button>
      </div>
      <input
        ref={fileRef}
        type="file"
        accept="application/json,.json"
        className="hidden"
        data-testid="input-import-presets"
        onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (!f) return;
          try {
            const n = await presets.importJson(f);
            toast({ title: 'Presets imported', description: `${n} preset${n === 1 ? '' : 's'} added to your shelf.` });
          } catch (err) {
            toast({ title: "Couldn't read that preset file", description: err instanceof Error ? err.message : 'Check that it is a Tapeyard JSON export.', variant: 'destructive' });
          }
        }}
      />

      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="border-border bg-card text-foreground sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="font-hand text-3xl font-bold">{editing?.mode === 'rename' ? 'Relabel this tape' : 'Label this tape'}</DialogTitle>
          </DialogHeader>
          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              submitEdit();
            }}
          >
            <label className="block text-xs text-muted-foreground">
              Name
              <Input autoFocus maxLength={60} value={editing?.name ?? ''} onChange={(e) => setEditing((x) => (x ? { ...x, name: e.target.value } : x))} className="mt-1" data-testid="input-preset-name" />
            </label>
            <label className="block text-xs text-muted-foreground">
              Era (printed on the J-card)
              <Input maxLength={40} value={editing?.era ?? ''} onChange={(e) => setEditing((x) => (x ? { ...x, era: e.target.value } : x))} className="mt-1" data-testid="input-preset-era" />
            </label>
            <DialogFooter>
              <button type="submit" className="ty-btn ty-btn-primary w-full sm:w-auto" disabled={!editing?.name.trim()} data-testid="button-confirm-preset">
                {editing?.mode === 'rename' ? 'Rename' : 'Save preset'}
              </button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deleting} onOpenChange={(o) => !o && setDeleting(null)}>
        <AlertDialogContent className="border-border bg-card text-foreground">
          <AlertDialogHeader>
            <AlertDialogTitle>Toss "{deleting?.name}"?</AlertDialogTitle>
            <AlertDialogDescription>This removes the preset from this browser. Export first if you want a copy.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="button-cancel-delete">Keep it</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              data-testid="button-confirm-delete"
              onClick={() => {
                if (deleting) {
                  presets.remove(deleting.id);
                  if (deleting.id === activeId) setActive(null);
                }
                setDeleting(null);
              }}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
