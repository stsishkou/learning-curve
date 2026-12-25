export const DEBRIEF_SETTLED_KEY = 'learning-curve:debrief-settled'
/** A season of sessions: an older one is never ended again anyway */
const KEEP = 200

function read(): string[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(DEBRIEF_SETTLED_KEY) ?? '[]')
    return Array.isArray(saved) ? saved.filter((uid) => typeof uid === 'string') : []
  } catch {
    return []
  }
}

/** Whether the question at the end of the session `uid` was answered or skipped: it is asked once, per browser. */
export const debriefSettled = (uid: string): boolean => read().includes(uid)

/** Remembers that the session's end was answered or skipped; nothing counts it, nothing shows it. */
export function settleDebrief(uid: string): void {
  try {
    localStorage.setItem(
      DEBRIEF_SETTLED_KEY,
      JSON.stringify([...read().filter((other) => other !== uid), uid].slice(-KEEP)),
    )
  } catch {
    // storage unavailable: the question may be asked once more, which costs a press
  }
}
