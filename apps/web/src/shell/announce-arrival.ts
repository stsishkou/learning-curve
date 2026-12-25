import { arriveAtPlanner } from '#/server/focus'

const KEY = 'lc.arrived'

/** Tells the server the planner was opened, once for a tab or a window: a reload is not a new start. */
export async function announceArrival(storage: Storage): Promise<void> {
  if (storage.getItem(KEY) !== null) return
  try {
    await arriveAtPlanner()
    storage.setItem(KEY, '1')
  } catch {
    // A server out of reach is told by the next page that loads.
  }
}
