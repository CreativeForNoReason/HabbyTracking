import type { Frequency } from './frequency'
import { isInPeriod, periodContaining } from './period'
import { sessionDurationMs, type SessionTimes } from './progress'
import { targetMinutesFor, targetSettings, type TargetSetting } from './targetHistory'

export interface StreakInput {
  targetMinutes: number
  frequency: Frequency
  createdAt: Date
  /** Earlier Targets, once the Habit has been edited. */
  targets?: readonly TargetSetting[]
  sessions: readonly SessionTimes[]
  now: Date
}

/** One unbroken Streak: its Frequency, the start of its first Period, and how many Periods it has Completed. */
export interface StreakRun {
  frequency: Frequency
  start: Date
  length: number
}

export interface Streaks {
  /** Completed Periods in a row, up to now. */
  streak: number
  /** The longest Streak ever reached. */
  best: number
  /** The Frequency the Best Streak was counted in, which differs from the Habit's after a Frequency change. */
  bestFrequency: Frequency
  /** Every Streak so far, oldest first, the current one last if it is still going. */
  runs: StreakRun[]
}

/**
 * The Streak and Best Streak, recalculated from the Sessions. Each Session counts towards the
 * Period it started in, and each Period is judged against the Target in force when it started.
 * A Period that is still open (the current one, or the one a running Session started in) adds to
 * the Streak once Completed but never breaks it. Changing the Frequency starts a new Streak from
 * the current Period: day and week Streaks can't be added together. The Best Streak spans all of them.
 */
export function streaks(input: StreakInput): Streaks {
  const { createdAt, sessions, now } = input
  const sorted = [...sessions].sort((a, b) => a.start.getTime() - b.start.getTime())
  const runningStart = sessions.find((s) => s.end === null)?.start
  const firstMoment = sorted.length > 0 && sorted[0].start < createdAt ? sorted[0].start : createdAt

  // Runs of settings with the same Frequency. Each run counts its own Streak.
  const settings = targetSettings(input)
  const runs: { frequency: Frequency; from: Date }[] = []
  for (const s of settings) if (runs.at(-1)?.frequency !== s.frequency) runs.push({ frequency: s.frequency, from: s.from })

  let streak = 0
  let best = 0
  let bestFrequency = runs.at(-1)!.frequency
  const all: StreakRun[] = []
  runs.forEach((run, i) => {
    const isLast = i === runs.length - 1
    const current = periodContaining(run.frequency, now)
    const until = isLast ? null : runs[i + 1].from
    streak = 0
    let next = 0 // index into `sorted` of the first Session not yet counted
    const first = periodContaining(run.frequency, i === 0 ? firstMoment : run.from)
    for (let period = first; period.start <= current.start && (until === null || period.start < until); period = periodContaining(run.frequency, period.end)) {
      let recordedMs = 0
      while (next < sorted.length && sorted[next].start < period.end) {
        if (isInPeriod(period, sorted[next].start)) recordedMs += sessionDurationMs(sorted[next], now)
        next++
      }

      const targetMs = Math.max(0, targetMinutesFor(input, period)) * 60_000
      const stillOpen = isLast && (period.start.getTime() === current.start.getTime() || (runningStart !== undefined && isInPeriod(period, runningStart)))
      if (recordedMs >= targetMs) {
        if (++streak === 1) all.push({ frequency: run.frequency, start: period.start, length: 0 })
        all.at(-1)!.length = streak
      } else if (!stillOpen) streak = 0
      if (streak > best || (streak === best && isLast)) {
        best = streak
        bestFrequency = run.frequency
      }
    }
  })
  return { streak, best, bestFrequency, runs: all }
}

const UNITS: Record<Frequency, [string, string]> = { daily: ['day', 'days'], weekly: ['week', 'weeks'], monthly: ['month', 'months'] }

/** "1 day", "5 weeks", "0 months". */
export function formatStreakLength(count: number, frequency: Frequency): string {
  const [one, many] = UNITS[frequency]
  return `${count} ${count === 1 ? one : many}`
}
