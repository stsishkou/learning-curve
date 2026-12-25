import { fmtDay } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import { parseLocal } from '@lc/plan-domain'
import type { WhatIfReport, WhatIfRow } from '@lc/plan-domain/insights'

import { shiftText, standingText } from '../model/what-if'

/** One scenario worked out, under the words of its levers */
export interface Variant {
  name: string
  report: WhatIfReport
}

interface Props {
  /** The one put by, then the one being edited */
  variants: readonly [Variant, Variant]
  quiet: boolean
}

const dayText = (value: string) => fmtDay(parseLocal(`${value}T00:00`))

function Cell({ row, quiet }: { row: WhatIfRow | undefined; quiet: boolean }) {
  if (!row) return <>–</>
  if (row.aside) return <>{m.whatif_aside_row()}</>
  const standing = quiet ? null : standingText(row.after)
  return (
    <>
      <span className="block font-medium">{row.after.finish ? dayText(row.after.finish) : '–'}</span>
      {row.days !== null && <span className="block text-muted">{shiftText(row.days)}</span>}
      {standing !== null && <span className="block text-muted">{standing}</span>}
      {!quiet && row.after.percent !== null && (
        <span className="block text-muted">{m.forecast_chance({ percent: row.after.percent })}</span>
      )}
    </>
  )
}

/** Two scenarios beside the plan as it is: each course's finish in all three (WIF-compare). */
export function WhatIfCompare({ variants, quiet }: Props) {
  const [first] = variants
  return (
    <table
      data-whatif-compare
      className="w-full table-fixed border-collapse text-left text-[0.8125rem] tabular-nums max-md:text-[0.75rem]"
    >
      <caption className="sr-only">{m.whatif_compare_table()}</caption>
      <thead className="align-bottom text-muted">
        <tr>
          <th scope="col" className="w-[31%] py-1 pr-2 font-medium md:pr-3">
            {m.whatif_col_course()}
          </th>
          <th scope="col" className="py-1 pr-2 font-medium md:pr-3">
            {m.whatif_col_now()}
          </th>
          {variants.map(({ name }, i) => (
            <th key={i === 0 ? 'put-by' : 'edited'} scope="col" className="py-1 pr-2 font-medium md:pr-3">
              {i === 0 ? m.whatif_variant_first() : m.whatif_variant_second()}
              <span className="block font-semibold text-ink">{name}</span>
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {first.report.rows.map((row) => (
          <tr key={row.calendar} className="border-t border-line align-top">
            <th scope="row" className="py-1.5 pr-2 font-medium break-words hyphens-auto md:pr-3">
              {row.name}
            </th>
            <td className="py-1.5 pr-2 md:pr-3">{row.now.finish ? dayText(row.now.finish) : '–'}</td>
            {variants.map(({ report }, i) => (
              <td key={i === 0 ? 'put-by' : 'edited'} className="py-1.5 pr-2 md:pr-3">
                <Cell row={report.rows.find((r) => r.calendar === row.calendar)} quiet={quiet} />
              </td>
            ))}
          </tr>
        ))}
        <tr className="border-t border-line align-top">
          <th scope="row" className="py-1.5 pr-2 font-medium break-words hyphens-auto md:pr-3">
            {m.whatif_compare_moved()}
          </th>
          <td className="py-1.5 pr-2 md:pr-3">–</td>
          {variants.map(({ report }, i) => (
            <td key={i === 0 ? 'put-by' : 'edited'} className="py-1.5 pr-2 md:pr-3">
              {report.moved}
            </td>
          ))}
        </tr>
      </tbody>
    </table>
  )
}
