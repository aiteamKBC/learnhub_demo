import { Check } from 'lucide-react'

import { cn } from '@/lib/cn'
import { radioKeyDown, radioTabIndex } from '@/lib/radio'
import { timetable } from '@/lib/schedule'

/** One weekly group of an intake, as the API sends it (catalogue, my place, company slots). */
export type SlotOption = {
  id: string
  label?: string
  weekday?: number | null
  starts_at?: string | null
  ends_at?: string | null
  tutor_name?: string | null
  full: boolean
}

/** M38 (plan L1): pick the weekly class time of an intake. A full group can't be picked; the
 * current one stays pickable so it reads as chosen. */
export function SlotPicker({ slots, value, onChange, label = 'Weekly class time', current }: { slots: SlotOption[]; value: string | null; onChange: (id: string) => void; label?: string; current?: string | null }) {
  const pickable = slots.filter((g) => !g.full || g.id === current)
  const checked = pickable.findIndex((g) => g.id === value)
  return (
    <div role="radiogroup" aria-label={label} className="grid gap-1.5">
      <p className="text-sm font-medium">{label}</p>
      <div className="stagger grid gap-1.5">
        {slots.map((g) => {
          const on = value === g.id
          const full = g.full && g.id !== current
          const i = pickable.indexOf(g)
          return (
            <button
              key={g.id}
              type="button"
              role="radio"
              aria-checked={on}
              disabled={full}
              tabIndex={full ? -1 : radioTabIndex(i, checked)}
              onKeyDown={(e) => radioKeyDown(e, i, pickable.length, (j) => onChange(pickable[j].id))}
              onClick={() => onChange(g.id)}
              className={cn(
                'flex min-h-11 items-center justify-between gap-3 rounded-md border px-3 py-2 text-left text-[13px] transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-55',
                on ? 'border-primary bg-primary-soft text-primary-soft-text' : 'border-border hover:bg-surface-2',
              )}
            >
              <span className="min-w-0">
                <span className="block font-medium">{g.weekday != null || g.starts_at ? timetable(g) : (g.label ?? timetable(g))}</span>
                {g.tutor_name ? <span className="block text-xs text-muted">With {g.tutor_name}</span> : null}
              </span>
              {full ? <span className="shrink-0 text-xs text-muted">Full</span> : on ? <Check className="size-4 shrink-0" /> : g.id === current ? <span className="shrink-0 text-xs text-muted">Your slot</span> : null}
            </button>
          )
        })}
      </div>
    </div>
  )
}
