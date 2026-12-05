import { Pencil, Trash2 } from 'lucide-react';
import type { Preset } from '@/hooks/use-presets';
import { cn } from '@/lib/utils';

/** A stable component type keeps pointer/focus targets alive during playback. */
export function PresetRow({
  preset: p,
  active,
  onApply,
  onRename,
  onDelete,
}: {
  preset: Preset;
  active: boolean;
  onApply: (preset: Preset) => void;
  onRename: (preset: Preset) => void;
  onDelete: (preset: Preset) => void;
}) {
  return (
    <li className="group relative">
      <button
        type="button"
        onClick={() => onApply(p)}
        aria-pressed={active}
        data-testid={`button-preset-${p.id}`}
        className={cn(
          'flex w-full items-baseline gap-3 rounded-sm border-l-2 py-2 pl-3 pr-16 text-left transition-all',
          active ? 'border-primary bg-primary/10' : 'border-transparent hover:border-foreground/30 hover:bg-secondary/50',
        )}
      >
        <span className={cn('truncate text-sm', active ? 'font-semibold text-foreground' : 'text-foreground/85')}>{p.name}</span>
        <span className="ml-auto shrink-0 font-hand text-lg leading-none text-[hsl(var(--mustard))]">{p.era}</span>
      </button>
      {p.user && (
        <div className="absolute right-1 top-1/2 flex -translate-y-1/2 gap-0.5 opacity-60 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">
          <button
            type="button"
            aria-label={`Rename ${p.name}`}
            onClick={() => onRename(p)}
            className="rounded-sm p-1.5 text-muted-foreground hover:bg-secondary hover:text-foreground"
            data-testid={`button-rename-${p.id}`}
          >
            <Pencil className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            aria-label={`Delete ${p.name}`}
            onClick={() => onDelete(p)}
            className="rounded-sm p-1.5 text-muted-foreground hover:bg-destructive/20 hover:text-destructive"
            data-testid={`button-delete-${p.id}`}
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </li>
  );
}
