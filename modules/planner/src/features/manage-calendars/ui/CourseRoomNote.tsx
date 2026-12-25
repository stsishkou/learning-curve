import { fmtDay, fmtHours } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import { parseLocal } from '@lc/plan-domain'
import type { CourseRoom } from '@lc/plan-domain/insights'

interface Props {
  room: CourseRoom
  /** The course goes before the others */
  checked: boolean
  onChange: (first: boolean) => void
}

const NAMED = 3
const day = (value: string) => fmtDay(parseLocal(`${value}T00:00`))

function reason({ end, cause, alone, courses }: CourseRoom): string {
  if (alone === null) return m.course_room_none()
  if (cause === 'days') return m.course_room_days({ date: day(alone) })
  const named = courses
    .slice(0, NAMED)
    .map(({ name, hours }) => m.course_room_item({ name, hours: fmtHours(hours) }))
    .join(', ')
  return m.course_room_full({
    end: day(end),
    courses: courses.length > NAMED ? m.course_room_more({ courses: named }) : named,
    date: day(alone),
  })
}

/** Why the course ends after its deadline, and the choice to put it first with what that moves (PL-course-late). */
export function CourseRoomNote({ room, checked, onChange }: Props) {
  const { first } = room
  return (
    <div data-course-room className="grid gap-2 text-[0.8125rem]/[1.45]">
      <p className="text-muted">{reason(room)}</p>
      {first ? (
        <label className="flex min-h-8 cursor-pointer items-start gap-2.5 max-md:min-h-11">
          <input
            type="checkbox"
            className="mt-0.5 size-4 flex-none accent-focus"
            checked={checked}
            onChange={(e) => onChange(e.currentTarget.checked)}
          />
          <span className="grid gap-0.5">
            <span className="font-semibold">{m.course_first()}</span>
            <span className="text-muted">
              {first.late
                ? m.course_first_late({ date: day(first.end), count: first.late })
                : m.course_first_end({ date: day(first.end) })}{' '}
              {m.course_first_moves({ count: first.moves.length })} {first.ends.length === 0 && m.course_first_same()}
            </span>
            {first.ends.map(({ calendar, name, from, to, late }) => (
              <span key={calendar} className="text-muted">
                {late
                  ? m.course_first_ends_late({ name, from: day(from), to: day(to), count: late })
                  : m.course_first_ends({ name, from: day(from), to: day(to) })}
              </span>
            ))}
          </span>
        </label>
      ) : (
        room.cause === 'courses' && <p className="text-muted">{m.course_first_kept()}</p>
      )}
    </div>
  )
}
