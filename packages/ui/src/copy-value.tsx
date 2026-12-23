import { useEffect, useState } from 'react'

import { Check, Copy } from './icons'

interface Props {
  /** The text shown whole and copied as it is */
  value: string
  /** The button's words: before the copy, and for a moment after it */
  labels: { copy: string; copied: string }
}

/** A value to paste elsewhere, such as an address, with a button that copies it. */
export function CopyValue({ value, labels }: Props) {
  const [copied, setCopied] = useState(false)
  useEffect(() => {
    if (!copied) return undefined
    const timer = setTimeout(() => setCopied(false), 1500)
    return () => clearTimeout(timer)
  }, [copied])

  async function copy() {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(true)
    } catch {
      // No clipboard here: the value is selectable as text.
    }
  }

  return (
    <span className="flex min-w-0 items-center gap-2 rounded-lg border border-line-soft bg-surface-2 py-1 pr-1 pl-2.5">
      <code className="min-w-0 flex-1 font-mono text-[0.78125rem] break-all text-ink select-all">{value}</code>
      <button
        type="button"
        className="flex flex-none items-center gap-1 rounded-md px-2 py-1 text-[0.78125rem] font-medium text-muted hover:bg-surface hover:text-ink pointer-coarse:min-h-11"
        onClick={() => void copy()}
      >
        {copied ? <Check size={13} aria-hidden /> : <Copy size={13} aria-hidden />}
        <span aria-live="polite">{copied ? labels.copied : labels.copy}</span>
      </button>
    </span>
  )
}
