import { m } from '@lc/i18n/messages'
import { readPasted, type CourseDraft, type TwoPart } from '@lc/plan-domain/intake'
import { Button, FIELD, INPUT } from '@lc/ui'
import { useEffect, useId, useRef, useState } from 'react'

import { CopyToChat } from '../../../shared/ui'

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** The course's link as typed, kept as the draft's page */
  link: string
  /** A draft from the pasted text; the form decides how it enters the module list */
  /** `again` is a re-read of the same text, which replaces the list it made without asking */
  onDraft: (draft: CourseDraft, again: boolean) => void
}

const DEFAULT_MINUTES = '60'
const READS: readonly TwoPart[] = ['ms', 'hm']

/**
 * The way in for a course no provider reads: a syllabus or a table of contents pasted as text, read here with no
 * network and no model (IN-paste-dialog). A photo or a PDF goes through the person's own chat, which answers lines the
 * reader takes (IN-paste-chat).
 */
export function PasteSyllabus({ open, onOpenChange, link, onDraft }: Props) {
  const ids = useId()
  const area = useRef<HTMLTextAreaElement>(null)
  const [text, setText] = useState('')
  const [minutes, setMinutes] = useState(DEFAULT_MINUTES)
  const [none, setNone] = useState(false)
  const [scan, setScan] = useState(false)
  const [clock, setClock] = useState<{ count: number; read: TwoPart } | null>(null)

  useEffect(() => {
    if (open) area.current?.focus()
  }, [open])

  function make(twoPart?: TwoPart) {
    const each = Number(minutes.replace(',', '.'))
    const draft = readPasted(text, {
      defaultMinutes: each > 0 ? Math.round(each) : null,
      link: link.trim(),
      ...(twoPart ? { twoPart } : {}),
    })
    setNone(draft === null)
    setClock(draft?.twoPart ?? null)
    if (draft) onDraft(draft, twoPart !== undefined)
  }

  return (
    <div className="grid gap-2">
      <Button
        type="button"
        className="justify-self-start"
        aria-expanded={open}
        aria-controls={`${ids}-panel`}
        onClick={() => onOpenChange(!open)}
      >
        {m.course_paste_open()}
      </Button>
      {open && (
        <div
          id={`${ids}-panel`}
          className="grid gap-3 rounded-xl border border-line-soft p-3.5 text-[0.8125rem]/[1.45]"
        >
          <div className={FIELD}>
            <label htmlFor={`${ids}-text`}>{m.course_paste_label()}</label>
            <textarea
              ref={area}
              id={`${ids}-text`}
              className={`${INPUT} field-sizing-content max-h-[14lh] min-h-[5lh] w-full resize-y`}
              rows={5}
              spellCheck={false}
              aria-describedby={`${ids}-hint`}
              value={text}
              onChange={(e) => {
                setText(e.target.value)
                setNone(false)
              }}
            />
            <p id={`${ids}-hint`}>{m.course_paste_hint()}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor={`${ids}-each`}>{m.course_paste_each()}</label>
            <input
              id={`${ids}-each`}
              type="number"
              inputMode="numeric"
              min={0}
              max={600}
              step={5}
              className={`${INPUT} w-20`}
              value={minutes}
              aria-describedby={`${ids}-each-hint`}
              onChange={(e) => setMinutes(e.target.value)}
              onKeyDown={(e) => {
                if (e.key !== 'Enter') return
                e.preventDefault()
                make()
              }}
            />
            <Button type="button" primary disabled={!text.trim()} onClick={() => make()}>
              {m.course_paste_make()}
            </Button>
          </div>
          <p id={`${ids}-each-hint`}>{m.course_paste_each_hint()}</p>
          {clock && (
            <fieldset className="grid gap-1.5">
              <legend className="mb-1">{m.course_paste_clock()}</legend>
              <div className="flex flex-wrap gap-x-4 gap-y-1">
                {READS.map((read) => (
                  <label key={read} className="hit inline-flex items-center gap-1.5">
                    <input
                      type="radio"
                      name={`${ids}-clock`}
                      checked={clock.read === read}
                      onChange={() => make(read)}
                    />
                    {read === 'ms' ? m.course_paste_clock_ms() : m.course_paste_clock_hm()}
                  </label>
                ))}
              </div>
              <p>{m.course_paste_clock_hint({ count: clock.count })}</p>
            </fieldset>
          )}
          {none && (
            <p role="status" className="text-today-ink">
              {m.course_paste_none()}
            </p>
          )}
          <div className="grid gap-2">
            <Button
              type="button"
              className="justify-self-start"
              aria-expanded={scan}
              aria-controls={`${ids}-scan`}
              onClick={() => setScan((now) => !now)}
            >
              {m.course_scan_open()}
            </Button>
            {scan && (
              <div id={`${ids}-scan`} className="grid gap-2">
                <p className="text-muted">{m.course_scan_hint()}</p>
                <CopyToChat text={m.course_scan_prompt()} label={m.course_scan_copy()} />
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
