import { type ReactNode, useId } from 'react';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';

/** Small "?" affordance + tooltip; also usable as a wrapper around any label. */
export function Tip({ tip, children, className }: { tip: string; children: ReactNode; className?: string }) {
  return (
    <Tooltip delayDuration={250}>
      <TooltipTrigger asChild>
        <span tabIndex={0} className={cn('cursor-help underline decoration-dotted decoration-muted-foreground/50 underline-offset-4 rounded-sm', className)}>
          {children}
        </span>
      </TooltipTrigger>
      <TooltipContent className="max-w-[260px] text-[13px] leading-snug">{tip}</TooltipContent>
    </Tooltip>
  );
}

function fmt(v: number, step: number) {
  const dec = step >= 1 ? 0 : step >= 0.1 ? 1 : step >= 0.01 ? 2 : 3;
  return v.toFixed(dec);
}

export function Fader(props: {
  label: string;
  tip: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit?: string;
  defaultValue?: number;
  disabled?: boolean;
  signed?: boolean;
  onChange: (v: number) => void;
  testId: string;
  size?: 'sm' | 'lg';
}) {
  const id = useId();
  const { value, min, max, step, unit = '', signed } = props;
  const fill = ((value - min) / (max - min || 1)) * 100;
  const shown = `${signed && value > 0 ? '+' : ''}${fmt(value, step)}${unit ? ` ${unit}` : ''}`;
  return (
    <div className={cn('group', props.disabled && 'opacity-50')}>
      <div className="flex items-baseline justify-between gap-2">
        <label htmlFor={id} className={cn('text-foreground/85', props.size === 'lg' ? 'text-sm font-semibold' : 'text-[13px]')}>
          <Tip tip={props.tip}>{props.label}</Tip>
        </label>
        <button
          type="button"
          title="Double-click to reset"
          onDoubleClick={() => props.defaultValue !== undefined && props.onChange(props.defaultValue)}
          className="font-mono text-[11px] tabular-nums text-muted-foreground transition-colors group-hover:text-[hsl(var(--mustard))]"
          data-testid={`value-${props.testId}`}
        >
          {shown}
        </button>
      </div>
      <input
        id={id}
        type="range"
        className="ty-range"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={props.disabled}
        style={{ ['--fill' as string]: `${fill}%` }}
        onChange={(e) => props.onChange(Number(e.target.value))}
        data-testid={`slider-${props.testId}`}
      />
    </div>
  );
}

/** Mechanical push-button row, like a deck's tape-select switches. */
export function Segmented<T extends string>(props: {
  label: string;
  tip: string;
  value: T;
  options: { value: T; label: string; sub?: string; tip?: string }[];
  onChange: (v: T) => void;
  testId: string;
}) {
  return (
    <div role="radiogroup" aria-label={props.label}>
      <div className="mb-1.5 text-[13px] text-foreground/85">
        <Tip tip={props.tip}>{props.label}</Tip>
      </div>
      <div className="grid gap-1" style={{ gridTemplateColumns: `repeat(${props.options.length}, minmax(0,1fr))` }}>
        {props.options.map((o) => {
          const on = o.value === props.value;
          const btn = (
            <button
              key={o.value}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => props.onChange(o.value)}
              data-testid={`option-${props.testId}-${o.value}`}
              className={cn(
                'relative rounded-sm border px-2 pb-1.5 pt-2 text-left transition-all duration-150 active:translate-y-px',
                on
                  ? 'border-primary/70 bg-primary/15 text-foreground shadow-[inset_0_2px_0_hsl(24_40%_2%/.5)]'
                  : 'border-border bg-secondary/60 text-muted-foreground shadow-[0_2px_0_hsl(24_40%_3%)] hover:text-foreground hover:border-foreground/25',
              )}
            >
              <span className={cn('absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full transition-colors', on ? 'bg-primary' : 'bg-foreground/15')} />
              <span className="block font-mono text-[11px] font-bold uppercase tracking-wider">{o.label}</span>
              {o.sub && <span className="block truncate text-[11px] opacity-70">{o.sub}</span>}
            </button>
          );
          return o.tip ? (
            <Tooltip key={o.value} delayDuration={350}>
              <TooltipTrigger asChild>{btn}</TooltipTrigger>
              <TooltipContent className="max-w-[240px] text-[13px]">{o.tip}</TooltipContent>
            </Tooltip>
          ) : (
            btn
          );
        })}
      </div>
    </div>
  );
}

/** Mechanical push-button row where individual options can be combined. */
export function ToggleButtons(props: {
  label: string;
  tip: string;
  options: { id: string; label: string; sub?: string; tip?: string; active: boolean; onClick: () => void }[];
  testId: string;
}) {
  return (
    <div role="group" aria-label={props.label}>
      <div className="mb-1.5 text-[13px] text-foreground/85">
        <Tip tip={props.tip}>{props.label}</Tip>
      </div>
      <div className="grid gap-1" style={{ gridTemplateColumns: `repeat(${props.options.length}, minmax(0,1fr))` }}>
        {props.options.map((o) => {
          const btn = (
            <button
              key={o.id}
              type="button"
              aria-pressed={o.active}
              onClick={o.onClick}
              data-testid={`option-${props.testId}-${o.id}`}
              className={cn(
                'relative rounded-sm border px-2 pb-1.5 pt-2 text-left transition-all duration-150 active:translate-y-px',
                o.active
                  ? 'border-primary/70 bg-primary/15 text-foreground shadow-[inset_0_2px_0_hsl(24_40%_2%/.5)]'
                  : 'border-border bg-secondary/60 text-muted-foreground shadow-[0_2px_0_hsl(24_40%_3%)] hover:text-foreground hover:border-foreground/25',
              )}
            >
              <span className={cn('absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full transition-colors', o.active ? 'bg-primary' : 'bg-foreground/15')} />
              <span className="block font-mono text-[11px] font-bold uppercase tracking-wider">{o.label}</span>
              {o.sub && <span className="block truncate text-[11px] opacity-70">{o.sub}</span>}
            </button>
          );
          return o.tip ? (
            <Tooltip key={o.id} delayDuration={350}>
              <TooltipTrigger asChild>{btn}</TooltipTrigger>
              <TooltipContent className="max-w-[240px] text-[13px]">{o.tip}</TooltipContent>
            </Tooltip>
          ) : (
            btn
          );
        })}
      </div>
    </div>
  );
}

export function PanelTitle({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <div className="mb-4 flex items-center gap-3">
      <h2 className="text-[13px] font-semibold uppercase tracking-[0.18em] text-foreground/90">{children}</h2>
      <span className="h-px flex-1 bg-border" />
      {right}
    </div>
  );
}

/** Mechanical On/Off toggle row for binary module controls (0 / 1). */
export function ToggleRow(props: {
  label: string;
  tip: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (checked: boolean) => void;
  testId: string;
}) {
  return (
    <div className={cn('flex items-center justify-between gap-3 py-0.5', props.disabled && 'opacity-50')}>
      <span className="text-[13px] text-foreground/85">
        <Tip tip={props.tip}>{props.label}</Tip>
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={props.checked}
        disabled={props.disabled}
        onClick={() => props.onChange(!props.checked)}
        data-testid={`switch-${props.testId}`}
        className={cn(
          'inline-flex items-center gap-2 rounded-sm border px-2.5 py-1 font-mono text-[11px] font-bold uppercase tracking-wider transition-all duration-150 active:translate-y-px',
          props.checked
            ? 'border-primary/70 bg-primary/15 text-foreground shadow-[inset_0_2px_0_hsl(24_40%_2%/.5)]'
            : 'border-border bg-secondary/60 text-muted-foreground shadow-[0_2px_0_hsl(24_40%_3%)] hover:border-foreground/25 hover:text-foreground',
        )}
      >
        <span className={cn('h-1.5 w-1.5 rounded-full transition-colors', props.checked ? 'bg-primary' : 'bg-foreground/20')} />
        {props.checked ? 'On' : 'Off'}
      </button>
    </div>
  );
}
