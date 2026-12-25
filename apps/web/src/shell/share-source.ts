import type { ShareSource } from '@lc/calendar-export'

import { getShares, removeShare, renewShare, saveShare } from '#/server/shares'

/** The addresses given to others, as the server keeps them. */
export const SHARES: ShareSource = {
  list: () => getShares(),
  save: (share) => saveShare({ data: share }),
  renew: (id) => renewShare({ data: id }),
  remove: (id) => removeShare({ data: id }),
  addressOf: (key) => new URL(`/api/shared/${key}.ics`, window.location.origin).href,
}
