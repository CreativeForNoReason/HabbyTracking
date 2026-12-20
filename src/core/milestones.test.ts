import { describe, expect, it } from 'vitest'
import { describeMilestone, earnMilestones, milestoneBoard, newlyEarned, NO_MILESTONES } from './milestones'
import type { StreakRun } from './streak'

const day = (d: number) => new Date(2026, 9, d)
const run = (start: Date, length: number, frequency: StreakRun['frequency'] = 'daily'): StreakRun => ({ frequency, start, length })
const HOUR = 3_600_000

const streakCounts = (m: ReturnType<typeof earnMilestones>) => milestoneBoard(m).streak.map((b) => `${b.periods}×${b.count}`)
const timeEarned = (m: ReturnType<typeof earnMilestones>) => milestoneBoard(m).time.filter((b) => b.earned).map((b) => b.hours)

describe('Streak Milestones', () => {
  it('are earned at every multiple within a Streak: a 60-day Streak earns 7 ×8 and 30 ×2', () => {
    const m = earnMilestones(NO_MILESTONES, { runs: [run(day(1), 60)], totalMs: 0 })
    expect(streakCounts(m)).toEqual(['7×8', '30×2', '100×0', '365×0'])
  })

  it('keep their count after the Streak breaks, and a new Streak adds to it', () => {
    const first = earnMilestones(NO_MILESTONES, { runs: [run(day(1), 60)], totalMs: 0 })
    const broken = earnMilestones(first, { runs: [run(day(1), 60), run(day(63), 7)], totalMs: 0 })
    expect(streakCounts(broken)).toEqual(['7×9', '30×2', '100×0', '365×0'])
  })

  it('count a growing Streak once, not again for each length it passes', () => {
    let m = NO_MILESTONES
    for (let length = 1; length <= 14; length++) m = earnMilestones(m, { runs: [run(day(1), length)], totalMs: 0 })
    expect(streakCounts(m)[0]).toBe('7×2')
  })

  it('are never taken away when Sessions are deleted', () => {
    const earned = earnMilestones(NO_MILESTONES, { runs: [run(day(1), 30)], totalMs: 0 })
    const afterDelete = earnMilestones(earned, { runs: [run(day(1), 3)], totalMs: 0 })
    expect(streakCounts(afterDelete)).toEqual(['7×4', '30×1', '100×0', '365×0'])
    expect(earnMilestones(earned, { runs: [], totalMs: 0 })).toEqual(earned)
  })

  it('are not earned again for the same Periods when the first day of a Streak is deleted', () => {
    const earned = earnMilestones(NO_MILESTONES, { runs: [run(day(1), 14)], totalMs: 0 })
    const afterDelete = earnMilestones(earned, { runs: [run(day(2), 13)], totalMs: 0 })
    expect(streakCounts(afterDelete)[0]).toBe('7×2')
  })

  it('count a joined Streak once when a forgotten day is filled in', () => {
    // 10 days, a missed day, then 5 days: one 7. Filling in the missed day makes 16 days in a row: two 7s.
    const apart = earnMilestones(NO_MILESTONES, { runs: [run(day(1), 10), run(day(12), 5)], totalMs: 0 })
    expect(streakCounts(apart)[0]).toBe('7×1')
    const joined = earnMilestones(apart, { runs: [run(day(1), 16)], totalMs: 0 })
    expect(streakCounts(joined)[0]).toBe('7×2')
  })

  it('add Streaks of every Frequency together', () => {
    const m = earnMilestones(NO_MILESTONES, { runs: [run(day(1), 7), run(day(12), 7, 'weekly')], totalMs: 0 })
    expect(streakCounts(m)[0]).toBe('7×2')
  })
})

describe('Total-time Milestones', () => {
  it('are earned once each at 10, 50, 100 and 500 hours', () => {
    expect(timeEarned(earnMilestones(NO_MILESTONES, { runs: [], totalMs: 10 * HOUR - 1 }))).toEqual([])
    expect(timeEarned(earnMilestones(NO_MILESTONES, { runs: [], totalMs: 120 * HOUR }))).toEqual([10, 50, 100])
  })

  it('are kept when recorded time goes down', () => {
    const earned = earnMilestones(NO_MILESTONES, { runs: [], totalMs: 55 * HOUR })
    expect(timeEarned(earnMilestones(earned, { runs: [], totalMs: 2 * HOUR }))).toEqual([10, 50])
  })
})

describe('Newly earned Milestones', () => {
  it('names each Milestone whose count went up, for the celebration', () => {
    const before = earnMilestones(NO_MILESTONES, { runs: [run(day(1), 29)], totalMs: 9 * HOUR })
    const after = earnMilestones(before, { runs: [run(day(1), 30)], totalMs: 10 * HOUR })
    expect(newlyEarned(before, after)).toEqual([
      { kind: 'streak', periods: 30, count: 1 },
      { kind: 'time', hours: 10 },
    ])
  })

  it('is empty when nothing changed', () => {
    const m = earnMilestones(NO_MILESTONES, { runs: [run(day(1), 8)], totalMs: 0 })
    expect(newlyEarned(m, earnMilestones(m, { runs: [run(day(1), 8)], totalMs: 0 }))).toEqual([])
  })
})

describe('describeMilestone', () => {
  it("names a Milestone in the Habit's own Periods", () => {
    expect(describeMilestone({ kind: 'streak', periods: 7, count: 1 }, 'daily')).toBe('7-day Streak')
    expect(describeMilestone({ kind: 'streak', periods: 30, count: 2 }, 'weekly')).toBe('30-week Streak ×2')
    expect(describeMilestone({ kind: 'time', hours: 10 }, 'monthly')).toBe('10 hours in total')
  })
})

describe('Milestones over a long history', () => {
  it('are checked quickly for a three-year Streak already earned', () => {
    const runs = [run(new Date(2024, 0, 1), 1096)]
    const earned = earnMilestones(NO_MILESTONES, { runs, totalMs: 0 })
    expect(streakCounts(earned)).toEqual(['7×156', '30×36', '100×10', '365×3'])
    const started = performance.now()
    for (let i = 0; i < 10; i++) earnMilestones(earned, { runs, totalMs: 0 })
    expect((performance.now() - started) / 10).toBeLessThan(50)
  })
})
