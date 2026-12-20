import { describe, expect, it } from 'vitest'
import { formatStreakLength, streaks } from './streak'

const at = (y: number, m: number, d: number, h = 0, min = 0) => new Date(y, m - 1, d, h, min)
const MIN = 60_000
const session = (start: Date, minutes: number) => ({ start, end: new Date(start.getTime() + minutes * MIN) })
const running = (start: Date) => ({ start, end: null })

/** A 30 min daily Session at 9:00 on each of these days of December 2026. */
const dailyDone = (...days: number[]) => days.map((d) => session(at(2026, 12, d, 9), 30))
const daily = { targetMinutes: 30, frequency: 'daily' as const, createdAt: at(2026, 12, 1, 8) }

describe('Streak', () => {
  it('is 0 for a new Habit with no Sessions', () => {
    expect(streaks({ ...daily, sessions: [], now: at(2026, 12, 1, 12) })).toMatchObject({ streak: 0, best: 0 })
  })

  it('counts Completed Periods in a row', () => {
    const r = streaks({ ...daily, sessions: dailyDone(1, 2, 3, 4, 5), now: at(2026, 12, 5, 20) })
    expect(r).toMatchObject({ streak: 5, best: 5 })
  })

  it('is not broken by a current Period that is not yet Completed', () => {
    // A 5-day Streak shows 5 all day today.
    const sessions = [...dailyDone(1, 2, 3, 4, 5), session(at(2026, 12, 6, 9), 10)]
    expect(streaks({ ...daily, sessions, now: at(2026, 12, 6, 23, 59) })).toMatchObject({ streak: 5, best: 5 })
  })

  it('counts the current Period once it is Completed', () => {
    expect(streaks({ ...daily, sessions: dailyDone(1, 2, 3, 4, 5, 6), now: at(2026, 12, 6, 12) }).streak).toBe(6)
  })

  it('resets to 0 once a Period ends uncompleted, keeping the Best Streak', () => {
    expect(streaks({ ...daily, sessions: dailyDone(1, 2, 3, 4, 5), now: at(2026, 12, 7, 0, 1) })).toMatchObject({ streak: 0, best: 5 })
  })

  it('treats a Partial Period as a break', () => {
    const sessions = [...dailyDone(1, 2, 3), session(at(2026, 12, 4, 9), 29), ...dailyDone(5, 6)]
    expect(streaks({ ...daily, sessions, now: at(2026, 12, 6, 20) })).toMatchObject({ streak: 2, best: 3 })
  })

  it('keeps the longest run as the Best Streak', () => {
    const sessions = dailyDone(1, 2, 3, 4, 6, 7, 9, 10, 11)
    expect(streaks({ ...daily, sessions, now: at(2026, 12, 11, 20) })).toMatchObject({ streak: 3, best: 4 })
  })

  it('adds Sessions within a Period together', () => {
    const sessions = [session(at(2026, 12, 1, 9), 10), session(at(2026, 12, 1, 18), 20)]
    expect(streaks({ ...daily, sessions, now: at(2026, 12, 1, 20) }).streak).toBe(1)
  })

  it("counts a Session in the Period it started in", () => {
    // 23:50 on the 1st to 00:20 on the 2nd completes the 1st only.
    const sessions = [session(at(2026, 12, 1, 23, 50), 30)]
    expect(streaks({ ...daily, sessions, now: at(2026, 12, 2, 20) })).toMatchObject({ streak: 1, best: 1 })
    expect(streaks({ ...daily, sessions, now: at(2026, 12, 3, 0, 1) })).toMatchObject({ streak: 0, best: 1 })
  })

  it('counts a running Session up to now, and does not break while it still runs past midnight', () => {
    const sessions = [...dailyDone(1, 2), running(at(2026, 12, 3, 23, 50))]
    expect(streaks({ ...daily, sessions, now: at(2026, 12, 4, 0, 5) }).streak).toBe(2)
    expect(streaks({ ...daily, sessions, now: at(2026, 12, 4, 0, 25) }).streak).toBe(3)
  })

  it('counts weekly Habits in weeks', () => {
    // Created Monday 30 Nov; 2 h each week; the current week (from 21 Dec) is still open.
    const weekly = { targetMinutes: 120, frequency: 'weekly' as const, createdAt: at(2026, 11, 30, 8) }
    const sessions = [
      session(at(2026, 12, 1, 9), 60), session(at(2026, 12, 6, 9), 60), // week of 30 Nov
      session(at(2026, 12, 7, 9), 120), // week of 7 Dec
      session(at(2026, 12, 20, 9), 120), // week of 14 Dec
    ]
    expect(streaks({ ...weekly, sessions, now: at(2026, 12, 22, 12) })).toMatchObject({ streak: 3, best: 3 })
    expect(streaks({ ...weekly, sessions, now: at(2026, 12, 28, 0, 1) })).toMatchObject({ streak: 0, best: 3 })
  })

  it('counts monthly Habits in months', () => {
    const monthly = { targetMinutes: 600, frequency: 'monthly' as const, createdAt: at(2026, 10, 1, 8) }
    const sessions = [session(at(2026, 10, 3, 9), 600), session(at(2026, 11, 30, 9), 600)]
    expect(streaks({ ...monthly, sessions, now: at(2026, 12, 15) })).toMatchObject({ streak: 2, best: 2 })
  })

  it("judges the First Period against its scaled Target", () => {
    // Weekly 3 h created on Saturday 19 Dec: 52 min Completes that week.
    const weekly = { targetMinutes: 180, frequency: 'weekly' as const, createdAt: at(2026, 12, 19, 12) }
    const sessions = [session(at(2026, 12, 20, 9), 52)]
    expect(streaks({ ...weekly, sessions, now: at(2026, 12, 21, 9) })).toMatchObject({ streak: 1, best: 1 })
    expect(streaks({ ...weekly, sessions: [session(at(2026, 12, 20, 9), 51)], now: at(2026, 12, 21, 9) }).best).toBe(0)
  })

  it('is recalculated from the Sessions, so removing one breaks the run', () => {
    const sessions = dailyDone(1, 2, 3, 4, 5)
    const withoutThird = sessions.filter((_, i) => i !== 2)
    expect(streaks({ ...daily, sessions: withoutThird, now: at(2026, 12, 5, 20) })).toMatchObject({ streak: 2, best: 2 })
  })

  it('handles years of daily Periods quickly', () => {
    const longAgo = { ...daily, createdAt: at(2016, 1, 1, 8) }
    const sessions = Array.from({ length: 3650 }, (_, i) => session(at(2016, 1, 1 + i, 9), 30))
    const started = performance.now()
    const r = streaks({ ...longAgo, sessions, now: at(2025, 12, 29, 20) })
    expect(r.best).toBe(3650)
    expect(performance.now() - started).toBeLessThan(500)
  })
})

describe('formatStreakLength', () => {
  it("uses the Habit's own Periods", () => {
    expect(formatStreakLength(1, 'daily')).toBe('1 day')
    expect(formatStreakLength(5, 'weekly')).toBe('5 weeks')
    expect(formatStreakLength(0, 'monthly')).toBe('0 months')
  })
})

describe('Streak after an edit', () => {
  it('keeps a past Completed Period Completed when the Target goes up', async () => {
    const { changeTarget } = await import('./targetHistory')
    // 30 min done on 1–5 Dec; on 6 Dec the Target becomes 60 min.
    const targets = changeTarget(daily, { targetMinutes: 60, frequency: 'daily' }, at(2026, 12, 6, 8))
    const sessions = dailyDone(1, 2, 3, 4, 5)
    expect(streaks({ ...daily, targetMinutes: 60, targets, sessions, now: at(2026, 12, 6, 12) })).toMatchObject({ streak: 5, best: 5 })
    // Another 30 min on the 6th no longer Completes it.
    expect(streaks({ ...daily, targetMinutes: 60, targets, sessions: [...sessions, session(at(2026, 12, 6, 9), 30)], now: at(2026, 12, 7, 0, 1) })).toMatchObject({
      streak: 0,
      best: 5,
    })
  })

  it('keeps a past Partial Period Partial when the Target goes down', async () => {
    const { changeTarget } = await import('./targetHistory')
    const sessions = [...dailyDone(1, 2), session(at(2026, 12, 3, 9), 20), ...dailyDone(4)]
    const targets = changeTarget(daily, { targetMinutes: 20, frequency: 'daily' }, at(2026, 12, 4, 8))
    expect(streaks({ ...daily, targetMinutes: 20, targets, sessions, now: at(2026, 12, 4, 12) })).toMatchObject({ streak: 1, best: 2 })
  })

  it('starts a new Streak when the Frequency changes, keeping the Best Streak', async () => {
    const { changeTarget } = await import('./targetHistory')
    // Daily 1–6 Dec (a 6-day Streak), then weekly 2 h from Monday 7 Dec.
    const targets = changeTarget(daily, { targetMinutes: 120, frequency: 'weekly' }, at(2026, 12, 7, 8))
    const edited = { ...daily, targetMinutes: 120, frequency: 'weekly' as const, targets }
    const sessions = dailyDone(1, 2, 3, 4, 5, 6)
    expect(streaks({ ...edited, sessions, now: at(2026, 12, 7, 12) })).toMatchObject({ streak: 0, best: 6 })

    const thisWeek = [...sessions, session(at(2026, 12, 8, 9), 120)]
    expect(streaks({ ...edited, sessions: thisWeek, now: at(2026, 12, 8, 12) })).toMatchObject({ streak: 1, best: 6 })
    expect(streaks({ ...edited, sessions: thisWeek, now: at(2026, 12, 8, 12) }).bestFrequency).toBe('daily')
  })
})

describe('Best Streak Frequency', () => {
  it("is the Habit's Frequency until a Streak in another one is longer", () => {
    expect(streaks({ ...daily, sessions: dailyDone(1, 2), now: at(2026, 12, 2, 20) }).bestFrequency).toBe('daily')
    expect(streaks({ ...daily, sessions: [], now: at(2026, 12, 2, 20) }).bestFrequency).toBe('daily')
  })
})

describe('Streak runs', () => {
  it('lists every Streak with the start of its first Period and its length', () => {
    const r = streaks({ ...daily, sessions: dailyDone(1, 2, 3, 5, 6, 8), now: at(2026, 12, 8, 12) })
    expect(r.runs).toEqual([
      { frequency: 'daily', start: at(2026, 12, 1), length: 3 },
      { frequency: 'daily', start: at(2026, 12, 5), length: 2 },
      { frequency: 'daily', start: at(2026, 12, 8), length: 1 },
    ])
  })
})
