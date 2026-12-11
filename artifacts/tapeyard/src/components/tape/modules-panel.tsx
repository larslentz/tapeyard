import { useId, useState } from 'react';
import { ChevronDown, Power } from 'lucide-react';
import { defaults, moduleDefinitions, type Settings } from '@/audio/settings';
import { motionDepths } from '@/audio/motion';
import { Fader, ToggleRow } from './controls';
import { cn } from '@/lib/utils';

/** Compact cassette signal chain, with independent bypass and disclosure controls. */
export function ModulesPanel({ settings, setSettings }: { settings: Settings; setSettings: (fn: (s: Settings) => Settings) => void }) {
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const sectionId = useId();
  const base = defaults();
  const physical = motionDepths(settings);

  const setParam = (id: string, key: string, v: number) =>
    setSettings((s) => {
      const m = s.modules[id] ?? base.modules[id] ?? { bypass: false, params: {} };
      const params = { ...m.params, [key]: v };
      const calibrating = id === 'motion' && key === 'amount';
      if (calibrating) delete params.depth;
      return { ...s, ...(calibrating ? { motionVersion: 2 as const } : {}), modules: { ...s.modules, [id]: { ...m, params } } };
    });
  const setBypass = (id: string, bypass: boolean) =>
    setSettings((s) => {
      const m = s.modules[id] ?? base.modules[id] ?? { bypass: false, params: {} };
      return { ...s, modules: { ...s.modules, [id]: { ...m, bypass } } };
    });

  const activeCount = moduleDefinitions.filter((d) => !settings.modules[d.id]?.bypass).length;

  return (
    <section aria-labelledby={`${sectionId}-title`} data-testid="section-signal-chain">
      <div className="mb-3 flex items-end justify-between gap-4">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">Signal Chain</p>
          <h2 id={`${sectionId}-title`} className="mt-1 text-lg font-bold leading-tight">The back room</h2>
        </div>
        <p className="text-right font-mono text-[10px] text-muted-foreground">
          {activeCount}/{moduleDefinitions.length} modules in path
        </p>
      </div>
        <div className="grid items-start gap-2.5 md:grid-cols-2">
          {moduleDefinitions.map((def) => {
            const m = settings.modules[def.id] ?? base.modules[def.id];
            const bypass = !!m?.bypass;
            const open = !!expanded[def.id];
            const panelId = `${sectionId}-${def.id}`;
            return (
              <div
                key={def.id}
                className={cn('overflow-hidden rounded-lg border transition-colors', bypass ? 'border-border/60 bg-card/30' : 'border-border bg-card/70')}
                data-testid={`card-module-${def.id}`}
              >
                <div className="flex items-center gap-3 px-3">
                    <button
                      type="button"
                      role="switch"
                      aria-checked={!bypass}
                      aria-label={`${def.name} ${bypass ? 'bypassed' : 'active'}`}
                      title={bypass ? `Enable ${def.name}` : `Bypass ${def.name}`}
                      onClick={() => setBypass(def.id, !bypass)}
                      data-testid={`switch-bypass-${def.id}`}
                      className={cn('flex h-7 w-7 shrink-0 items-center justify-center rounded-full border transition-colors', bypass ? 'border-border bg-secondary text-muted-foreground hover:text-foreground' : 'border-primary bg-primary text-primary-foreground hover:bg-primary/85')}
                    >
                      <Power className="h-4 w-4" aria-hidden="true" />
                    </button>
                  <h3 className="min-w-0 flex-1">
                    <button
                      type="button"
                      aria-expanded={open}
                      aria-controls={panelId}
                      onClick={() => setExpanded((current) => ({ ...current, [def.id]: !current[def.id] }))}
                      className="flex min-h-[58px] w-full items-center gap-3 py-2.5 text-left"
                      data-testid={`button-expand-module-${def.id}`}
                    >
                      <span className="min-w-0 flex-1">
                        <span className={cn('block text-[13px] font-semibold leading-snug', bypass && 'text-muted-foreground')}>{def.name}</span>
                        <span className="mt-0.5 block text-[11px] font-normal leading-snug text-muted-foreground">{def.description}</span>
                      </span>
                      <ChevronDown aria-hidden="true" className={cn('h-3.5 w-3.5 shrink-0 text-muted-foreground transition-transform', open && 'rotate-180')} />
                    </button>
                  </h3>
                </div>
                <div id={panelId} hidden={!open} className={cn('space-y-2.5 border-t p-3.5', bypass && 'opacity-50')}>
                  {def.controls.map((c) => {
                    const val = m?.params[c.key] ?? base.modules[def.id]?.params[c.key] ?? c.min;
                    if (c.min === 0 && c.max === 1 && c.step === 1) {
                      return (
                        <ToggleRow
                          key={c.key}
                          label={c.label}
                          tip={c.tip}
                          checked={val >= 0.5}
                          disabled={bypass}
                          onChange={(on) => setParam(def.id, c.key, on ? 1 : 0)}
                          testId={`${def.id}-${c.key}`}
                        />
                      );
                    }
                    return (
                      <Fader
                        key={c.key}
                        label={c.label}
                        tip={c.tip}
                        min={c.min}
                        max={c.max}
                        step={c.step}
                        unit={c.unit}
                        signed={c.min < 0}
                        value={val}
                        defaultValue={base.modules[def.id]?.params[c.key]}
                        disabled={bypass}
                        onChange={(v) => setParam(def.id, c.key, v)}
                        testId={`${def.id}-${c.key}`}
                      />
                    );
                  })}
                  {def.id === 'mechanism' && (
                    <p className="text-[11px] leading-relaxed text-muted-foreground">
                      Transport clicks occur only at the start and end of the track. Restart playback from the beginning to hear the start click.
                    </p>
                  )}
                  {def.id === 'motion' && (
                    <div className="space-y-2 text-[11px] leading-relaxed text-muted-foreground" data-testid="motion-mapping">
                      <p className="font-mono">Peak speed deviation: Wow {physical.wowPercent.toFixed(3)}% · Flutter {physical.flutterPercent.toFixed(3)}%</p>
                      <p>Amount is a 0–100 creative macro. Wow = 3 × (Amount / 100)²%; Flutter = (Amount / 100)²%, before Age ×{physical.ageScale.toFixed(2)} and deck ×{physical.deckScale.toFixed(4)}. Contributions add; their peaks need not coincide.</p>
                      <p>Rate changes speed, not steady-state depth. Drift and scrape add smaller bounded contributions. Other modules can add pitch movement.</p>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
    </section>
  );
}
