import { m } from '@lc/i18n/messages'
import { PAGE_WIDTH } from '@lc/ui'
import { useRouter } from '@tanstack/react-router'
import { useState } from 'react'

/** A fetch that never reached the server rejects with a TypeError; anything else the server did answer. */
export function isUnreachable(error: unknown): boolean {
  return error instanceof TypeError
}

/** What a route falls to when its loader or render throws: it depends on nothing the plan loads. */
export function RouteError({ error, reset }: { error: unknown; reset: () => void }) {
  const router = useRouter()
  const [trying, setTrying] = useState(false)
  const away = isUnreachable(error)
  const retry = async () => {
    setTrying(true)
    try {
      reset()
      await router.invalidate()
    } finally {
      setTrying(false)
    }
  }
  return (
    <div className={`${PAGE_WIDTH} px-3 pt-10 pb-10 md:px-5 md:pt-16`}>
      <div role="alert" className="px-[18px] text-center">
        <h1 className="text-[1.0625rem] font-semibold text-ink">
          {away ? m.boundary_away_title() : m.boundary_error_title()}
        </h1>
        <p className="mx-auto mt-2 max-w-md text-muted">{away ? m.boundary_away_text() : m.boundary_error_text()}</p>
        <button
          type="button"
          disabled={trying}
          onClick={() => void retry()}
          className="mt-4 rounded-lg border border-line bg-surface px-4 py-2 text-[0.875rem] font-medium text-ink hover:bg-surface-2 disabled:opacity-60"
        >
          {m.boundary_retry()}
        </button>
      </div>
    </div>
  )
}
