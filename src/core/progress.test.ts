import { describe, expect, it } from 'vitest'
import { formatClock, formatOvertime, formatStatus, formatTimeLeft, progress } from './progress'

const at = (y: number, m: number, d: number, h = 0, min = 0, s = 0) => new Date(y, m - 1, d, h, min, s)
const MIN = 60_000
const session = (start: Date, minutes: number) => ({ start, end: new Date(start.getTime() + minutes * MIN) })
const running = (start: Date) => ({ start, end: null })

describe('Progress', () => {
  it('counts only Sessions in the current Period', () => {
    const p = progress({
      targetMinutes: 30,
      frequency: 'daily',
      sessions: [session(at(2026, 12, 18, 9), 20), session(at(2026, 12, 19, 9), 10), session(at(2026, 12, 19, 11), 5)],
      now: at(2026, 12, 19, 15),
    })
    expect(p.recordedMs).toBe(15 * MIN)
    expect(p.timeLeftMs).toBe(15 * MIN)
    expect(p.completed).toBe(false)
    expect(p.fraction).toBe(0.5)
    expect(p.overtimeMs).toBe(0)
  })

  it('includes a running Session up to now', () => {
    const p = progress({ targetMinutes: 30, frequency: 'daily', sessions: [running(at(2026, 12, 19, 14, 50))], now: at(2026, 12, 19, 15, 2) })
    expect(p.recordedMs).toBe(12 * MIN)
  })

  it("counts a Session's whole time towards the Period it started in", () => {
    const sessions = [session(at(2026, 12, 18, 23, 40), 40)]
    const lateEvening = progress({ targetMinutes: 30, frequency: 'daily', sessions, now: at(2026, 12, 18, 23, 59) })
    expect(lateEvening.recordedMs).toBe(40 * MIN)
    expect(lateEvening.completed).toBe(true)

    const nextMorning = progress({ targetMinutes: 30, frequency: 'daily', sessions, now: at(2026, 12, 19, 8) })
    expect(nextMorning.recordedMs).toBe(0)
  })

  it('shows the Period a running Session started in, even after midnight', () => {
    const p = progress({
      targetMinutes: 30,
      frequency: 'daily',
      sessions: [session(at(2026, 12, 18, 12), 10), running(at(2026, 12, 18, 23, 50))],
      now: at(2026, 12, 19, 0, 20),
    })
    expect(p.period.start).toEqual(at(2026, 12, 18))
    expect(p.recordedMs).toBe(40 * MIN)
    expect(p.completed).toBe(true)
  })

  it('reports Overtime beyond the Target', () => {
    const p = progress({ targetMinutes: 30, frequency: 'daily', sessions: [session(at(2026, 12, 19, 9), 42)], now: at(2026, 12, 19, 15) })
    expect(p.completed).toBe(true)
    expect(p.fraction).toBe(1)
    expect(p.timeLeftMs).toBe(0)
    expect(p.overtimeMs).toBe(12 * MIN)
  })

  it('starts each week from zero on Monday', () => {
    const sessions = [session(at(2026, 12, 20, 10), 60)]
    expect(progress({ targetMinutes: 120, frequency: 'weekly', sessions, now: at(2026, 12, 20, 22) }).recordedMs).toBe(60 * MIN)
    expect(progress({ targetMinutes: 120, frequency: 'weekly', sessions, now: at(2026, 12, 21, 9) }).recordedMs).toBe(0)
  })

  it('counts a negative duration (clock change) as zero', () => {
    const p = progress({
      targetMinutes: 30,
      frequency: 'daily',
      sessions: [{ start: at(2026, 12, 19, 10), end: at(2026, 12, 19, 9) }],
      now: at(2026, 12, 19, 15),
    })
    expect(p.recordedMs).toBe(0)
  })

  it('never divides by a zero Target', () => {
    const p = progress({ targetMinutes: 0, frequency: 'daily', sessions: [], now: at(2026, 12, 19, 15) })
    expect(p.fraction).toBe(1)
    expect(Number.isFinite(p.fraction)).toBe(true)
  })
})

describe('Display formats', () => {
  it('rounds time left up to the minute', () => {
    expect(formatTimeLeft(30 * MIN)).toBe('30 min to go')
    expect(formatTimeLeft(1000)).toBe('1 min to go')
    expect(formatTimeLeft(89 * MIN + 1)).toBe('1 h 30 min to go')
  })

  it('rounds Overtime down to the minute', () => {
    expect(formatOvertime(12 * MIN + 59_000)).toBe('+12 min')
    expect(formatOvertime(59_000)).toBe('+0 min')
  })

  it('shows the clock as h:mm:ss', () => {
    expect(formatClock(0)).toBe('0:00:00')
    expect(formatClock((65 * 60 + 7) * 1000 + 999)).toBe('1:05:07')
    expect(formatClock(-5000)).toBe('0:00:00')
  })
})

describe('Status text', () => {
  it('shows time left, Completed, or Completed with Overtime', () => {
    expect(formatStatus({ completed: false, timeLeftMs: 12 * MIN, overtimeMs: 0 })).toBe('12 min to go')
    expect(formatStatus({ completed: true, timeLeftMs: 0, overtimeMs: 30_000 })).toBe('Completed')
    expect(formatStatus({ completed: true, timeLeftMs: 0, overtimeMs: 5 * MIN })).toBe('Completed +5 min')
  })
})

describe('Progress in a First Period', () => {
  const createdAt = at(2026, 12, 19, 12) // Saturday
  const weekly = { targetMinutes: 180, frequency: 'weekly' as const, createdAt }

  it('judges the First Period against the scaled Target', () => {
    const p = progress({ ...weekly, sessions: [session(at(2026, 12, 19, 13), 52)], now: at(2026, 12, 20, 9) })
    expect(p.targetMs).toBe(52 * MIN)
    expect(p.completed).toBe(true)
  })

  it('uses the full Target in the next Period', () => {
    const p = progress({ ...weekly, sessions: [session(at(2026, 12, 21, 13), 52)], now: at(2026, 12, 21, 15) })
    expect(p.targetMs).toBe(180 * MIN)
    expect(p.timeLeftMs).toBe(128 * MIN)
  })
})

describe('Progress after an edit', () => {
  it('uses the new Target for the current Period, and the old one for a Session still running from before', async () => {
    const { changeTarget } = await import('./targetHistory')
    const habit = { targetMinutes: 30, frequency: 'daily' as const, createdAt: at(2026, 12, 1, 8) }
    const targets = changeTarget(habit, { targetMinutes: 60, frequency: 'daily' }, at(2026, 12, 19, 10))
    const edited = { ...habit, targetMinutes: 60, targets }

    const today = progress({ ...edited, sessions: [session(at(2026, 12, 19, 9), 40)], now: at(2026, 12, 19, 12) })
    expect(today.targetMs).toBe(60 * MIN)
    expect(today.completed).toBe(false)
    expect(today.timeLeftMs).toBe(20 * MIN)

    const lateLastNight = progress({ ...edited, sessions: [running(at(2026, 12, 18, 23, 50))], now: at(2026, 12, 19, 0, 30) })
    expect(lateLastNight.targetMs).toBe(30 * MIN)
    expect(lateLastNight.completed).toBe(true)
  })
})
