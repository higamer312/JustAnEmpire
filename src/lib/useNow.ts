import { useEffect, useState } from 'react'

/** How often time-based counts refresh while a page stays open. */
export const NOW_TICK_MS = 15_000

/**
 * Current time in milliseconds, refreshed on an interval and when the window
 * becomes visible or focused again. Use it for "due now" counts so cards that
 * become due while the panel or new-tab page stays open show up without a
 * reload.
 */
export function useNow(intervalMs = NOW_TICK_MS): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const refresh = () => setNow(Date.now())
    const id = window.setInterval(refresh, intervalMs)
    const onVisible = () => {
      if (document.visibilityState === 'visible') refresh()
    }
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('focus', refresh)
    return () => {
      window.clearInterval(id)
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('focus', refresh)
    }
  }, [intervalMs])
  return now
}
