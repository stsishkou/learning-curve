import { fmtDuration } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import { statedMinutes, type CourseModule } from '@lc/plan-domain'
import { INPUT } from '@lc/ui'
import { useId } from 'react'

/** What the person wrote for one module: kept by its title, so editing the list does not move it to another one */
export interface ModuleAim {
  goal: string
  link: string
}

interface Props {
  modules: CourseModule[]
  aims: Readonly<Record<string, ModuleAim>>
  onChange: (title: string, aim: ModuleAim) => void
}

// Shown only once the person has left a field with a wrong value or submitted it.
const CHECKED = `${INPUT} user-invalid:border-today`
const NO_AIM: ModuleAim = { goal: '', link: '' }

/** The goal and the link of each module of a new course, both optional. */
export function ModuleGoals({ modules, aims, onChange }: Props) {
  const ids = useId()
  const missing = modules.filter((module) => !aims[module.title]?.goal.trim()).length
  return (
    <section aria-labelledby={`${ids}-title`} className="grid gap-2 text-[0.8125rem] text-muted">
      <h3 id={`${ids}-title`} className="text-[0.8125rem] font-semibold text-ink">
        {m.course_goals()}
      </h3>
      <p>{m.course_goals_hint()}</p>
      <ol className="grid max-h-96 gap-3 overflow-y-auto pr-1">
        {modules.map((module, index) => {
          const aim = aims[module.title] ?? NO_AIM
          const id = `${ids}-${index}`
          // A title can come twice in a pasted list: the earlier ones with it tell them apart.
          const repeat = modules.slice(0, index).filter((other) => other.title === module.title).length
          const minutes = statedMinutes(module)
          return (
            <li key={`${module.title}#${repeat}`}>
              <fieldset className="grid gap-1.5 md:grid-cols-[auto_minmax(0,1fr)] md:items-center md:gap-x-3">
                <legend className="mb-1 text-ink">
                  {index + 1}. {module.title}
                  {minutes !== null && (
                    <span className="text-muted tabular-nums"> · {fmtDuration(minutes * 60_000)}</span>
                  )}
                </legend>
                <label htmlFor={`${id}-goal`}>{m.course_goal_done()}</label>
                <input
                  id={`${id}-goal`}
                  className={INPUT}
                  autoComplete="off"
                  enterKeyHint="next"
                  maxLength={300}
                  value={aim.goal}
                  onChange={(e) => onChange(module.title, { ...aim, goal: e.target.value })}
                />
                <label htmlFor={`${id}-link`}>{m.course_goal_link()}</label>
                <input
                  id={`${id}-link`}
                  type="url"
                  inputMode="url"
                  pattern="https?://\S+"
                  className={CHECKED}
                  autoComplete="off"
                  enterKeyHint="next"
                  placeholder="https://"
                  value={aim.link}
                  onChange={(e) => onChange(module.title, { ...aim, link: e.target.value })}
                />
              </fieldset>
            </li>
          )
        })}
      </ol>
      {missing > 0 && (
        <p className="tabular-nums">{m.course_goals_missing({ count: missing, total: modules.length })}</p>
      )}
    </section>
  )
}
