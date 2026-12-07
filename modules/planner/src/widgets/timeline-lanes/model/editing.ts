/** What the lanes can ask the host to do; without it they only show. Days are `YYYY-MM-DD`. */
export interface LaneEditing {
  /** The course was clicked or tapped */
  onSelect: (calendar: string) => void
  /** Moves the calendar's sessions that are not done by whole weeks */
  onMove?: ((calendar: string, days: number) => void) | undefined
  /** Asks for the calendar to go on from the day and still finish when it does: present where it can be re-balanced */
  onStart?: ((calendar: string, day: string) => void) | undefined
  /** Asks to re-balance the calendar so that it finishes by the day */
  onFinish?: ((calendar: string, day: string) => void) | undefined
  /** Makes the day the calendar's deadline */
  onDeadline?: ((calendar: string, day: string) => void) | undefined
}
