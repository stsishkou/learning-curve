import { m } from '@lc/i18n/messages'
import { FIDGET_MINUTES, TIDY_RECIPES, type TidyPreview, type TidyRecipe } from '@lc/plan-domain'
import { Button } from '@lc/ui'
import { useId } from 'react'

import { NOTE } from './styles'

const RECIPE: Record<TidyRecipe, { name: () => string; hint: () => string }> = {
  detours: { name: m.history_recipe_detours, hint: m.history_recipe_detours_hint },
  fidgets: {
    name: m.history_recipe_fidgets,
    hint: () => m.history_recipe_fidgets_hint({ minutes: FIDGET_MINUTES }),
  },
  undone: { name: m.history_recipe_undone, hint: m.history_recipe_undone_hint },
  weeks: { name: m.history_recipe_weeks, hint: m.history_recipe_weeks_hint },
  finished: { name: m.history_recipe_finished, hint: m.history_recipe_finished_hint },
}

interface Props {
  preview: TidyPreview
  picked: readonly TidyRecipe[]
  onPick: (recipes: TidyRecipe[]) => void
}

/** What tidying can take, each with how many steps it would take alone. What goes is struck out in the list. */
export function TidyPanel({ preview, picked, onPick }: Props) {
  const id = useId()
  return (
    <div className="grid content-start gap-2" data-tidy>
      {TIDY_RECIPES.map((recipe) => {
        const count = preview.counts[recipe]
        const on = picked.includes(recipe)
        return (
          <div
            key={recipe}
            className={`rounded-xl border px-3 py-2 ${on && count ? 'border-focus' : 'border-line'} ${count ? '' : 'opacity-60'}`}
          >
            <label
              className={`flex items-baseline gap-2 text-[0.84375rem] font-medium ${count ? 'cursor-pointer' : ''}`}
            >
              <input
                type="checkbox"
                className="size-4 flex-none translate-y-0.5"
                checked={on && count > 0}
                disabled={!count}
                aria-describedby={`${id}-${recipe}`}
                onChange={() => onPick(on ? picked.filter((one) => one !== recipe) : [...picked, recipe])}
              />
              <span>
                {RECIPE[recipe].name()} <span className="font-normal text-muted tabular-nums">· {count}</span>
              </span>
            </label>
            <p
              id={`${id}-${recipe}`}
              className={`mt-0.5 pl-6 text-[0.78125rem] text-muted ${count ? '' : 'max-md:hidden'}`}
            >
              {RECIPE[recipe].hint()}
            </p>
          </div>
        )
      })}
      <p className="px-1 text-[0.78125rem] text-muted">{m.history_tidy_kept()}</p>
    </div>
  )
}

interface ClearedProps {
  count: number
  /** Days left to put them back */
  days: number
  /** Absent where the plan cannot be changed */
  onPutBack?: (() => void) | undefined
}

/** The last tidy, while its steps can be put back */
export function ClearedNote({ count, days, onPutBack }: ClearedProps) {
  return (
    <div className={`${NOTE} mb-2 flex flex-wrap items-center gap-x-3 gap-y-2`} data-cleared>
      <p className="min-w-0 flex-1 basis-60">
        {m.history_cleared({ count })} {m.history_cleared_days({ days })}
      </p>
      {onPutBack && (
        <Button className="border-today text-today-ink max-md:flex-1" onClick={onPutBack}>
          {m.history_put_back()}
        </Button>
      )}
    </div>
  )
}
