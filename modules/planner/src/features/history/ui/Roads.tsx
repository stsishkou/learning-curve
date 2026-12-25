import { m } from '@lc/i18n/messages'
import { HISTORY_KEEP_DAYS, type HistoryRoad } from '@lc/plan-domain'
import { Button, ChevronDown, ChevronRight } from '@lc/ui'
import { useEffect, useRef, useState } from 'react'

import { digestText } from '../model/digest'
import { HistoryStepRow, keyedLines, lineTime } from './HistoryStepRow'
import { GO, NOTE } from './styles'

interface Props {
  /** Newest first */
  roads: readonly HistoryRoad[]
  /** The road opened to its lines */
  open: string | null
  onOpen: (id: string | null) => void
  /** Makes the road's changes again as one update; the window says why when they no longer fit. Absent where the plan cannot be changed. */
  onWalk?: ((road: HistoryRoad) => Promise<void>) | undefined
  /** Absent where the plan cannot be changed */
  onForget?: ((id: string) => void) | undefined
}

/** Changes that were undone and then written over, to read, walk again or forget while they are kept. */
export function Roads({ roads, open, onOpen, onWalk, onForget }: Props) {
  return (
    <section className="mt-3 grid gap-2" data-roads>
      <div className="px-1">
        <h3 className="text-[0.875rem] font-semibold">{m.history_roads()}</h3>
        <p className="text-[0.78125rem] text-muted">{m.history_roads_hint({ days: HISTORY_KEEP_DAYS })}</p>
      </div>
      <ul className="grid gap-2">
        {roads.map((road) => (
          <Road
            key={road.id}
            road={road}
            open={open === road.id}
            onToggle={() => onOpen(open === road.id ? null : road.id)}
            onWalk={onWalk}
            onForget={onForget && (() => onForget(road.id))}
          />
        ))}
      </ul>
    </section>
  )
}

interface RoadProps {
  road: HistoryRoad
  open: boolean
  onToggle: () => void
  onWalk?: ((road: HistoryRoad) => Promise<void>) | undefined
  onForget?: (() => void) | undefined
}

function Road({ road, open, onToggle, onWalk, onForget }: RoadProps) {
  const [asking, setAsking] = useState(false)
  const card = useRef<HTMLLIElement>(null)
  const count = road.steps.length
  const digest = digestText(road.steps)
  // Opened from its fork on the line, the road may be out of view.
  useEffect(() => {
    if (open) card.current?.scrollIntoView({ block: 'nearest' })
  }, [open])

  const walk = async () => {
    setAsking(false)
    await onWalk?.(road)
  }

  return (
    <li ref={card} className="rounded-xl border border-dashed border-line" data-road={road.id}>
      <h4>
        <button
          type="button"
          className="grid w-full grid-cols-[22px_minmax(0,1fr)_auto] items-baseline gap-x-2.5 rounded-xl px-3 pt-2 pb-1 text-left hover:bg-surface-2"
          aria-expanded={open}
          onClick={() => {
            setAsking(false)
            onToggle()
          }}
        >
          <span aria-hidden className="grid place-items-center self-center text-muted">
            {open ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
          </span>
          <span className="min-w-0 text-[0.84375rem] font-medium">{lineTime(road)}</span>
          <span className="text-[0.78125rem] text-muted tabular-nums">{m.history_changes({ count })}</span>
        </button>
      </h4>
      <p className="pr-3 pb-2 pl-[46px] text-[0.8125rem] text-muted">{digest}</p>
      {open && (
        <div className="px-1 pb-2">
          <ol className="grid grid-cols-[minmax(0,1fr)]">
            {keyedLines(road.steps).map(({ line, key }) => (
              <HistoryStepRow
                key={key}
                step={line}
                state={undefined}
                picked={false}
                time={lineTime(line)}
                detour={false}
                bracketed={false}
                tidying={false}
              />
            ))}
          </ol>
          {asking ? (
            <div className={`${NOTE} mx-2 mt-1.5 flex flex-wrap items-center gap-2`}>
              <p className="basis-full" role="status">
                {m.history_road_walk_ask({ count, digest })}
              </p>
              <button type="button" className={GO} onClick={() => void walk()}>
                {m.history_road_walk_run({ count })}
              </button>
              <Button className="max-md:flex-1" onClick={() => setAsking(false)}>
                {m.history_stay()}
              </Button>
            </div>
          ) : (
            (onWalk ?? onForget) && (
              <div className="mt-1.5 flex flex-wrap gap-2 px-2">
                {onWalk && (
                  // One change says what it is in the row above; more are counted before they are made.
                  <Button className="max-md:flex-1" onClick={() => (count > 1 ? setAsking(true) : void walk())}>
                    {m.history_road_walk()}
                  </Button>
                )}
                {onForget && (
                  <Button className="max-md:flex-1" onClick={onForget}>
                    {m.history_road_forget()}
                  </Button>
                )}
              </div>
            )
          )}
        </div>
      )}
    </li>
  )
}
