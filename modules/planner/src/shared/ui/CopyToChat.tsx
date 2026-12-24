import { m } from '@lc/i18n/messages'
import { Button, ExternalLink } from '@lc/ui'
import { useState } from 'react'

import { CHATS } from '../lib'

interface Props {
  /** What goes to the clipboard, for the person to paste into a chat */
  text: string
  /** The copy button's words */
  label: string
}

/** The copy button and the chat apps that open in the same press: nothing is sent from here and no key is held. */
export function CopyToChat({ text, label }: Props) {
  const [copied, setCopied] = useState<'done' | 'failed' | null>(null)
  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      setCopied('done')
    } catch {
      setCopied('failed')
    }
  }
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button primary onClick={() => void copy()}>
        {copied === 'done' ? m.copied() : copied === 'failed' ? m.copy_failed() : label}
      </Button>
      <span className="text-muted">{m.ai_open_in()}</span>
      {CHATS.map((chat) => (
        <a
          key={chat.name}
          className="hit flex items-center gap-1.5 rounded-[10px] border border-line bg-surface px-3 py-1.5 font-medium hover:bg-surface-2"
          href={chat.href}
          target="_blank"
          rel="noreferrer"
          onClick={() => void copy()}
        >
          {chat.name} <ExternalLink size={13} aria-hidden />
        </a>
      ))}
    </div>
  )
}
