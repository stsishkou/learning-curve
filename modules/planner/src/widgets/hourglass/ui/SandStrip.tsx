import { calendarColor } from '@lc/ui'
import { useEffect, useRef, useState } from 'react'

import { mix, readToken, sandGrain, WHITE, type Rgba } from '../lib/palette'
import { usePixelFit } from '../lib/use-pixel-fit'
import { useScheme } from '../lib/use-scheme'
import { BEFORE, COLUMNS, drawStrip, EMPTY, ROWS, SAND, SAND_TOP } from '../model/strip'

interface Props {
  /** The share of the session done, earlier sittings included, 0…1 */
  share: number
  /** The plan is passed: the sand turns the colour of today's line */
  over?: boolean | undefined
  /** The share of the session done in earlier sittings */
  before?: number | undefined
  /** Where on the session the next break falls, 0…1 */
  breakAt?: number | undefined
  /** Where on the session sessions like it usually end, 0…1 */
  typical?: number | undefined
  /** The course's colour; without one the sand takes the ink */
  color?: string | undefined
  /** Sizes the box; the strip is the largest that fits it on whole device pixels */
  className?: string | undefined
}

const [cells, grain] = [new Uint8Array(COLUMNS * ROWS), sandGrain(COLUMNS * ROWS)]

/**
 * The session as sand poured along a strip: it fills from the left, the earlier sittings paler, and turns red once
 * the plan is passed. A green mark is the next break, a grey one where sessions like it usually end. Drawn as the
 * hourglass is, a pixel a cell. It is a picture only (`aria-hidden`): the page says the time in words.
 */
export function SandStrip({ share, before = 0, over = false, breakAt, typical, color, className = '' }: Props) {
  const box = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const probes = useRef<HTMLSpanElement>(null)
  const fit = usePixelFit(box, COLUMNS, ROWS)
  const scheme = useScheme()
  const [tokens, setTokens] = useState<{ sand: Rgba; over: Rgba; ink: Rgba; surface: Rgba } | null>(null)

  useEffect(() => {
    const read = (name: string) => (probes.current ? readToken(probes.current, name) : WHITE)
    setTokens({ sand: read('sand'), over: read('over'), ink: read('ink'), surface: read('surface') })
  }, [color, scheme])

  useEffect(() => {
    const context = canvas.current?.getContext('2d')
    if (!context || !tokens) return
    const sand = over ? tokens.over : tokens.sand
    const kinds: Rgba[] = []
    kinds[EMPTY] = [tokens.ink[0], tokens.ink[1], tokens.ink[2], 22]
    kinds[BEFORE] = mix(sand, tokens.surface, 0.45)
    kinds[SAND_TOP] = mix(sand, WHITE, 0.3)
    const shades = [sand, mix(sand, WHITE, 0.12), mix(sand, tokens.ink, 0.12)]
    drawStrip(share, before, cells)
    const image = context.createImageData(COLUMNS, ROWS)
    for (const [i, kind] of cells.entries()) {
      const rgba = kind === SAND ? shades[grain[i] ?? 0] : kinds[kind]
      if (rgba) image.data.set(rgba, i * 4)
    }
    context.putImageData(image, 0, 0)
  }, [share, before, over, tokens])

  const mark = (at: number) => ({ left: fit.left + Math.max(0, Math.min(1, at)) * COLUMNS * fit.cell })
  return (
    <div ref={box} className={`relative ${className}`} style={calendarColor(color)} aria-hidden>
      <span ref={probes} hidden>
        <span data-probe="sand" className="text-cal" />
        <span data-probe="over" className="text-today" />
        <span data-probe="ink" className="text-ink" />
        <span data-probe="surface" className="text-surface" />
      </span>
      <canvas
        ref={canvas}
        width={COLUMNS}
        height={ROWS}
        className="absolute rounded-[2px] [image-rendering:pixelated]"
        style={{
          left: fit.left,
          top: fit.top,
          width: COLUMNS * fit.cell,
          height: ROWS * fit.cell,
          visibility: fit.cell ? undefined : 'hidden',
        }}
      />
      {fit.cell > 0 && breakAt !== undefined && breakAt < 1 && (
        <b
          data-tick="break"
          className="absolute inset-y-0 w-0.5 -translate-x-1/2 rounded bg-done"
          style={mark(breakAt)}
        />
      )}
      {fit.cell > 0 && typical !== undefined && (
        <b
          data-tick="typical"
          className="absolute inset-y-0 w-0.5 -translate-x-1/2 rounded bg-muted"
          style={mark(typical)}
        />
      )}
    </div>
  )
}
