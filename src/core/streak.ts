import { targetForPeriod } from './firstPeriod'
import type { Frequency } from './frequency'
import { isInPeriod, periodContaining } from './period'
import { sessionDurationMs, type SessionTimes } from './progress'

export interface StreakInput {
  targetMinutes: number
  frequency: Frequency
  createdAt: Date
  sessions: readonly SessionTimes[]
  now: Date
}

export interface Streaks {
  /** Completed Periods in a row, up to now. */
  streak: number
  /** The longest Streak ever reached. */
  best: number
}

/**
 * The Streak and Best Streak, recalculated from the Sessions. Each Session counts towards the
 * Period it started in. A Period that is still open (the current one, or the one a running
 * Session started in) adds to the Streak once Completed but never breaks it.
 */
export function streaks({ targetMinutes, frequency, createdAt, sessions, now }: StreakInput): Streaks {
  const sorted = [...sessions].sort((a, b) => a.start.getTime() - b.start.getTime())
  const runningStart = sessions.find((s) => s.end === null)?.start
  const firstMoment = sorted.length > 0 && sorted[0].start < createdAt ? sorted[0].start : createdAt
  const current = periodContaining(frequency, now)

  let streak = 0
  let best = 0
  let next = 0 // index into `sorted` of the first Session not yet counted
  for (let period = periodContaining(frequency, firstMoment); period.start <= current.start; period = periodContaining(frequency, period.end)) {
    let recordedMs = 0
    while (next < sorted.length && sorted[next].start < period.end) {
      if (isInPeriod(period, sorted[next].start)) recordedMs += sessionDurationMs(sorted[next], now)
      next++
    }

    const targetMs = Math.max(0, targetForPeriod({ targetMinutes, frequency, createdAt }, period)) * 60_000
    const stillOpen = period.start.getTime() === current.start.getTime() || (runningStart !== undefined && isInPeriod(period, runningStart))
    if (recordedMs >= targetMs) streak++
    else if (!stillOpen) streak = 0
    best = Math.max(best, streak)
  }
  return { streak, best }
}

const UNITS: Record<Frequency, [string, string]> = { daily: ['day', 'days'], weekly: ['week', 'weeks'], monthly: ['month', 'months'] }

/** "1 day", "5 weeks", "0 months". */
export function formatStreakLength(count: number, frequency: Frequency): string {
  const [one, many] = UNITS[frequency]
  return `${count} ${count === 1 ? one : many}`
}
