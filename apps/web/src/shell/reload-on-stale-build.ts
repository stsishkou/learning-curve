const KEY = 'lc-stale-reload'
const WINDOW_MS = 30_000

function shouldReload(win: Window): boolean {
  try {
    const last = Number(win.sessionStorage.getItem(KEY))
    const now = Date.now()
    if (last > 0 && now - last < WINDOW_MS) return false
    win.sessionStorage.setItem(KEY, String(now))
    return true
  } catch {
    // Without storage there is no way to tell a second failure from the first, so reloading could loop.
    return false
  }
}

// A rebuilt server no longer serves the old build's lazy scripts. One reload fetches the new build; a second
// failure within the window means the script is missing for another reason, so its error is left to surface.
export function reloadOnStaleBuild(win: Window): () => void {
  const onError = (event: Event) => {
    if (!shouldReload(win)) return
    event.preventDefault()
    win.location.reload()
  }
  win.addEventListener('vite:preloadError', onError)
  return () => win.removeEventListener('vite:preloadError', onError)
}
