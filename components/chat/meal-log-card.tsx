'use client'

import { IconCamera, IconSalad } from '@tabler/icons-react'
import { cn } from '@/lib/utils'

/**
 * A member's shared meal log in chat (US-TN-09). The backend builds this
 * payload from the member's own NutritionMealLog when they share it, so it is
 * a snapshot of the meal as logged at that moment.
 */
export interface MealLogCardPayload {
  mealLogId?: string
  date?: string | null
  mealType?: string | null
  status?: string
  consumedAt?: string | null
  items?: { name: string; quantityG: number; caloriesKcal: number; proteinG: number; carbsG: number; fatG: number }[]
  itemCount?: number
  totals?: { caloriesKcal?: number; proteinG?: number; carbsG?: number; fatG?: number }
  notes?: string
  photoCount?: number
}

const MEAL_LABELS: Record<string, string> = {
  Breakfast: 'Breakfast',
  Lunch: 'Lunch',
  Dinner: 'Dinner',
  Snack: 'Snack',
  PreWorkout: 'Pre-workout',
  PostWorkout: 'Post-workout',
  EarlyMorning: 'Early morning',
  DuringWorkout: 'During workout',
}

export function mealLogTitle(p: MealLogCardPayload | undefined): string {
  const meal = p?.mealType ? (MEAL_LABELS[p.mealType] ?? p.mealType) : 'Meal'
  return `${meal} log`
}

const fmt = (n: number | undefined) => {
  const v = Number(n) || 0
  return Number.isInteger(v) ? String(v) : v.toFixed(1)
}

function dateLabel(date: string | null | undefined): string | null {
  if (!date) return null
  const d = new Date(`${date}T00:00:00`)
  if (Number.isNaN(d.getTime())) return date
  return d.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })
}

export function MealLogCard({ payload, mine }: { payload: MealLogCardPayload | undefined; mine: boolean }) {
  const p = payload ?? {}
  const items = p.items ?? []
  const more = Math.max(0, (p.itemCount ?? items.length) - items.length)
  const totals = p.totals ?? {}
  const when = dateLabel(p.date)

  return (
    <div
      className={cn(
        'min-w-[240px] max-w-[320px] rounded-xl border p-3 text-foreground',
        mine ? 'border-primary-foreground/20 bg-background/90' : 'border-border/60 bg-background/70',
      )}
      data-testid="meal-log-card"
    >
      <div className="flex items-center gap-2">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
          <IconSalad className="size-4" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">{mealLogTitle(p)}</p>
          {when && <p className="text-[11px] text-muted-foreground">{when}</p>}
        </div>
        <span className="shrink-0 text-right">
          <span className="block text-base font-bold leading-none">{fmt(totals.caloriesKcal)}</span>
          <span className="text-[10px] uppercase tracking-wide text-muted-foreground">kcal</span>
        </span>
      </div>

      <div className="mt-2.5 grid grid-cols-3 gap-1.5 text-center">
        {(
          [
            ['Protein', totals.proteinG],
            ['Carbs', totals.carbsG],
            ['Fat', totals.fatG],
          ] as const
        ).map(([label, value]) => (
          <div key={label} className="rounded-md bg-muted/70 px-1.5 py-1">
            <p className="text-xs font-semibold">{fmt(value)} g</p>
            <p className="text-[10px] text-muted-foreground">{label}</p>
          </div>
        ))}
      </div>

      {items.length > 0 && (
        <ul className="mt-2.5 space-y-1 border-t border-border/50 pt-2">
          {items.map((it, i) => (
            <li key={`${it.name}-${i}`} className="flex items-baseline justify-between gap-2 text-xs">
              <span className="min-w-0 truncate">
                {it.name}
                <span className="text-muted-foreground"> · {fmt(it.quantityG)} g</span>
              </span>
              <span className="shrink-0 tabular-nums text-muted-foreground">{fmt(it.caloriesKcal)} kcal</span>
            </li>
          ))}
          {more > 0 && <li className="text-[11px] text-muted-foreground">+{more} more</li>}
        </ul>
      )}

      {(p.notes || (p.photoCount ?? 0) > 0) && (
        <div className="mt-2 flex items-start gap-2 text-[11px] text-muted-foreground">
          {p.notes && <p className="min-w-0 flex-1 italic break-words">&ldquo;{p.notes}&rdquo;</p>}
          {(p.photoCount ?? 0) > 0 && (
            <span className="inline-flex shrink-0 items-center gap-1">
              <IconCamera className="size-3.5" /> {p.photoCount}
            </span>
          )}
        </div>
      )}
    </div>
  )
}
