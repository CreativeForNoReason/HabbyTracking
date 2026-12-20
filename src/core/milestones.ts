import type { Frequency } from './frequency'
import { periodContaining, type Period } from './period'
import type { StreakRun } from './streak'

/** What a Streak Milestone counts, in the Habit's own Periods. */
export const PERIODS: Record<Frequency, string> = { daily: 'days', weekly: 'weeks', monthly: 'months' }

/** Streak lengths, in Periods, earned again at every multiple within a Streak. */
export const STREAK_MILESTONES = [7, 30, 100, 365] as const
/** Hours of total recorded time, each earned once. */
export const TIME_MILESTONES = [10, 50, 100, 500] as const

/** One Streak Milestone earned: the `periods` Completed Periods in a row it was earned for, from `from` up to `to`. */
export interface StreakAward {
  periods: number
  frequency: Frequency
  from: Date
  to: Date
}

/**
 * The Milestones a Habit has earned. Stored rather than recalculated, so they are never taken away.
 * Each Streak Milestone remembers the Periods it was earned for, so a Period counts towards each
 * Milestone only once, however its Sessions are later edited.
 */
export interface Milestones {
  streaks: StreakAward[]
  hours: number[]
}

export const NO_MILESTONES: Milestones = { streaks: [], hours: [] }

/**
 * Adds what the Habit's Streaks and total time earn now to what it had. Nothing already earned is lost.
 * Within each Streak, every run of `m` Completed Periods not yet counted towards Milestone `m` earns it again.
 */
export function earnMilestones(earned: Milestones, now: { runs: readonly StreakRun[]; totalMs: number }): Milestones {
  let streaks = earned.streaks
  for (const m of STREAK_MILESTONES) {
    for (const run of now.runs) {
      if (run.length < m) continue
      const counted = new Set(streaks.filter((a) => a.periods === m && a.frequency === run.frequency).flatMap((a) => periodStarts(a.frequency, a.from, a.to)))
      let fresh: Period[] = []
      for (const period of periodsOf(run)) {
        if (counted.has(period.start.getTime())) {
          fresh = []
          continue
        }
        fresh.push(period)
        if (fresh.length === m) {
          streaks = [...streaks, { periods: m, frequency: run.frequency, from: fresh[0].start, to: period.end }]
          fresh = []
        }
      }
    }
  }
  const hours = TIME_MILESTONES.filter((h) => earned.hours.includes(h) || now.totalMs >= h * 3_600_000)
  return { streaks, hours }
}

function periodsOf(run: StreakRun): Period[] {
  const periods = [periodContaining(run.frequency, run.start)]
  while (periods.length < run.length) periods.push(periodContaining(run.frequency, periods.at(-1)!.end))
  return periods
}

function periodStarts(frequency: Frequency, from: Date, to: Date): number[] {
  const starts: number[] = []
  for (let p = periodContaining(frequency, from); p.start < to; p = periodContaining(frequency, p.end)) starts.push(p.start.getTime())
  return starts
}

export interface StreakBadge {
  periods: number
  /** Lifetime count: how many times it has been earned across all Streaks. */
  count: number
}

export interface TimeBadge {
  hours: number
  earned: boolean
}

/** Every Milestone, earned or not, as the Habit screen shows them. */
export function milestoneBoard(m: Milestones): { streak: StreakBadge[]; time: TimeBadge[] } {
  return {
    streak: STREAK_MILESTONES.map((periods) => ({ periods, count: m.streaks.filter((a) => a.periods === periods).length })),
    time: TIME_MILESTONES.map((hours) => ({ hours, earned: m.hours.includes(hours) })),
  }
}

export type EarnedMilestone = { kind: 'streak'; periods: number; count: number } | { kind: 'time'; hours: number }

/** The Milestones earned between two states, for the celebration. */
export function newlyEarned(before: Milestones, after: Milestones): EarnedMilestone[] {
  const was = milestoneBoard(before)
  const now = milestoneBoard(after)
  const earned: EarnedMilestone[] = []
  now.streak.forEach((b, i) => {
    if (b.count > was.streak[i].count) earned.push({ kind: 'streak', periods: b.periods, count: b.count })
  })
  now.time.forEach((b, i) => {
    if (b.earned && !was.time[i].earned) earned.push({ kind: 'time', hours: b.hours })
  })
  return earned
}

/** Whether two states hold the same Milestones. */
export function sameMilestones(a: Milestones, b: Milestones): boolean {
  return (
    a.streaks.length === b.streaks.length &&
    a.hours.length === b.hours.length &&
    a.hours.every((h, i) => b.hours[i] === h)
  )
}

/** "7-day Streak", "7-day Streak ×3", "10 hours in total". */
export function describeMilestone(m: EarnedMilestone, frequency: Frequency): string {
  if (m.kind === 'time') return `${m.hours} hours in total`
  const streak = `${m.periods}-${PERIODS[frequency].slice(0, -1)} Streak`
  return m.count > 1 ? `${streak} ×${m.count}` : streak
}
