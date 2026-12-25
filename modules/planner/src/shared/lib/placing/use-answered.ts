import { useEffect, useState } from 'react'

/**
 * Which questions the person already answered in this browser, kept under `storageKey`: an offer asked once is not
 * asked again after a reload. Where storage is unavailable the answer lasts until the page is closed.
 */
export function useAnswered(storageKey: string): { has: (id: string) => boolean; add: (id: string) => void } {
  const [answered, setAnswered] = useState<readonly string[]>([])
  useEffect(() => {
    try {
      const raw: unknown = JSON.parse(localStorage.getItem(storageKey) ?? '[]')
      if (Array.isArray(raw)) setAnswered(raw.filter((id): id is string => typeof id === 'string'))
    } catch {
      // storage unavailable or damaged: nothing was answered
    }
  }, [storageKey])
  return {
    has: (id) => answered.includes(id),
    add: (id) => {
      const next = [...answered.filter((it) => it !== id), id].slice(-20)
      setAnswered(next)
      try {
        localStorage.setItem(storageKey, JSON.stringify(next))
      } catch {
        // ignore: the answer then lasts until the page is closed
      }
    },
  }
}
