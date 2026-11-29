import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { defaults, moduleDefinitions, type Settings } from '@/audio/settings';
import { Switch } from '@/components/ui/switch';
import { Fader, Tip } from './controls';
import { cn } from '@/lib/utils';

/** Advanced panel: every DSP module, generated from metadata, each with bypass. */
export function ModulesPanel({ settings, setSettings }: { settings: Settings; setSettings: (fn: (s: Settings) => Settings) => void }) {
  const [open, setOpen] = useState(false);
  const base = defaults();

  const setParam = (id: string, key: string, v: number) =>
    setSettings((s) => {
      const m = s.modules[id] ?? base.modules[id] ?? { bypass: false, params: {} };
      return { ...s, modules: { ...s.modules, [id]: { ...m, params: { ...m.params, [key]: v } } } };
    });
  const setBypass = (id: string, bypass: boolean) =>
    setSettings((s) => {
      const m = s.modules[id] ?? base.modules[id] ?? { bypass: false, params: {} };
      return { ...s, modules: { ...s.modules, [id]: { ...m, bypass } } };
    });

  const activeCount = moduleDefinitions.filter((d) => !settings.modules[d.id]?.bypass).length;

  return (
    <section className="rounded-md border bg-card/60">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        data-testid="button-toggle-advanced"
        className="flex w-full items-center gap-3 px-4 py-3.5 text-left sm:px-5"
      >
        <span className="font-mono text-[11px] text-primary">04</span>
        <span className="text-[13px] font-semibold uppercase tracking-[0.18em]">Advanced</span>
        <span className="font-mono text-[11px] text-muted-foreground">
          {activeCount}/{moduleDefinitions.length} modules in path
        </span>
        <span className="h-px flex-1 bg-border" />
        <ChevronDown className={cn('h-4 w-4 text-muted-foreground transition-transform duration-300', open && 'rotate-180')} />
      </button>
      {open && (
        <div className="grid gap-3 border-t px-4 pb-5 pt-4 sm:px-5 md:grid-cols-2 xl:grid-cols-3">
          {moduleDefinitions.map((def, i) => {
            const m = settings.modules[def.id] ?? base.modules[def.id];
            const bypass = !!m?.bypass;
            return (
              <div
                key={def.id}
                className={cn('rise rounded-sm border p-3.5 transition-colors', bypass ? 'border-border/60 bg-transparent' : 'border-border bg-secondary/40')}
                style={{ animationDelay: `${i * 25}ms` }}
                data-testid={`card-module-${def.id}`}
              >
                <div className="mb-3 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[10px] text-muted-foreground">{String(i + 1).padStart(2, '0')}</span>
                      <h3 className={cn('text-sm font-semibold', bypass && 'text-muted-foreground line-through decoration-primary/60')}>
                        <Tip tip={def.description}>{def.name}</Tip>
                      </h3>
                    </div>
                  </div>
                  <label className="flex shrink-0 items-center gap-2 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                    {bypass ? 'Bypassed' : 'On'}
                    <Switch
                      checked={!bypass}
                      onCheckedChange={(on) => setBypass(def.id, !on)}
                      aria-label={`${def.name} ${bypass ? 'bypassed' : 'active'}`}
                      data-testid={`switch-bypass-${def.id}`}
                    />
                  </label>
                </div>
                <div className={cn('space-y-2.5', bypass && 'pointer-events-none opacity-40')}>
                  {def.controls.map((c) => (
                    <Fader
                      key={c.key}
                      label={c.label}
                      tip={c.tip}
                      min={c.min}
                      max={c.max}
                      step={c.step}
                      unit={c.unit}
                      signed={c.min < 0}
                      value={m?.params[c.key] ?? base.modules[def.id]?.params[c.key] ?? c.min}
                      defaultValue={base.modules[def.id]?.params[c.key]}
                      disabled={bypass}
                      onChange={(v) => setParam(def.id, c.key, v)}
                      testId={`${def.id}-${c.key}`}
                    />
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
