import { m } from '@lc/i18n/messages'
import { Button } from '@lc/ui'

interface Props {
  /** Open sessions outside the study hours */
  count: number
  /** The last look found no room for any of them */
  full: boolean
  /** Shows them in the study hours before anything is stored */
  onShow: () => void
  onKeep: () => void
}

/** The sessions the study hours left behind, and the one press that shows them moved in (PL-hours-card). */
export function IntoHoursCard({ count, full, onShow, onKeep }: Props) {
  return (
    <section
      aria-labelledby="into-hours-title"
      data-into-hours
      className="mb-3 rounded-xl border border-line bg-surface px-3.5 py-3 text-[0.84375rem]"
    >
      <h2 id="into-hours-title" className="text-[0.90625rem] font-semibold">
        {m.into_hours_count({ count })}
      </h2>
      <p className="mt-1 text-muted" role={full ? 'status' : undefined}>
        {full ? m.into_hours_full() : m.into_hours_body()}
      </p>
      <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-2">
        {!full && (
          <Button primary className="hit" onClick={onShow}>
            {m.into_hours_go()}
          </Button>
        )}
        <button type="button" className="hit font-semibold text-focus hover:underline" onClick={onKeep}>
          {m.into_hours_keep()}
        </button>
      </div>
    </section>
  )
}
