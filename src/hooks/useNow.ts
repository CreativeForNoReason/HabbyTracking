import { useEffect, useState } from 'react'

/**
 * The current time, for computing Progress. Ticks every second while `ticking` (a Session is running).
 * Otherwise it refreshes at the next local midnight, where every Period starts, so Progress resets
 * on time even when nothing is running. It also refreshes when the app comes back to the foreground,
 * because timers don't run while an iPhone web app is in the background.
 */
export function useNow(ticking: boolean): Date {
  const [now, setNow] = useState(() => new Date())
  // When idle, a new day re-arms the timeout for the following midnight.
  const idleDay = ticking ? null : now.toDateString()

  useEffect(() => {
    const refresh = () => setNow(new Date())
    refresh()

    let timer: number
    if (ticking) {
      timer = window.setInterval(refresh, 1000)
    } else {
      const current = new Date()
      const nextMidnight = new Date(current.getFullYear(), current.getMonth(), current.getDate() + 1)
      timer = window.setTimeout(refresh, nextMidnight.getTime() - current.getTime() + 50)
    }

    const onVisible = () => {
      if (document.visibilityState === 'visible') refresh()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      window.clearInterval(timer)
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [ticking, idleDay])

  return now
}
