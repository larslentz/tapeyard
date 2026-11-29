import { useEffect, useRef, useState } from 'react';
import { ImageDown } from 'lucide-react';
import { downloadBlob } from '@/audio/export';
import { drawJCard, type JCardData } from '@/lib/jcard';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { PanelTitle } from './controls';

export function JCardPanel({ data, onTitle }: { data: Omit<JCardData, 'notes'>; onTitle: (t: string) => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [notes, setNotes] = useState('recorded off the back porch\nside A only');
  const [saving, setSaving] = useState(false);

  const full: JCardData = { ...data, notes };
  const key = JSON.stringify(full);

  useEffect(() => {
    if (ref.current) void drawJCard(ref.current, full);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const save = async () => {
    setSaving(true);
    try {
      const cv = document.createElement('canvas');
      await drawJCard(cv, full);
      const blob = await new Promise<Blob | null>((r) => cv.toBlob(r, 'image/png'));
      if (blob) downloadBlob(blob, `${(data.title || 'tapeyard').replace(/[^\w\- ]+/g, '').trim() || 'tapeyard'} j-card.png`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="rounded-md border bg-card/60 p-4 sm:p-5">
      <PanelTitle n="06">J-card</PanelTitle>
      <div className="grid gap-5 md:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <div className="space-y-3">
          <label className="block text-xs text-muted-foreground">
            Title
            <Input value={data.title} maxLength={60} onChange={(e) => onTitle(e.target.value)} className="mt-1" data-testid="input-jcard-title" />
          </label>
          <label className="block text-xs text-muted-foreground">
            Liner scrawl (up to four lines)
            <Textarea value={notes} rows={4} maxLength={200} onChange={(e) => setNotes(e.target.value)} className="mt-1 font-hand text-lg" data-testid="input-jcard-notes" />
          </label>
          <p className="text-xs text-muted-foreground">
            Preset name and era come from the tape you picked:{' '}
            <span className="text-foreground">{data.presetName}</span>, <span className="font-hand text-base text-[hsl(var(--mustard))]">{data.era}</span>
          </p>
          <button type="button" className="ty-btn ty-btn-primary" onClick={save} disabled={saving} data-testid="button-download-jcard">
            <ImageDown className="h-4 w-4" /> {saving ? 'Inking...' : 'Download PNG'}
          </button>
        </div>
        <div className="flex justify-center">
          <canvas
            ref={ref}
            className="w-full max-w-[380px] -rotate-1 rounded-[2px] shadow-[0_24px_40px_-12px_hsl(24_40%_2%/.8)] transition-transform duration-500 hover:rotate-0"
            aria-label="J-card preview"
            data-testid="canvas-jcard"
          />
        </div>
      </div>
    </section>
  );
}
