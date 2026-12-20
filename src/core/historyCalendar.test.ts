import { describe, expect, it } from 'vitest'
import { calendarMonth, firstCalendarMonth } from './historyCalendar'
import { changeTarget } from './targetHistory'

const at = (y: number, m: number, d: number, h = 0, min = 0) => new Date(y, m - 1, d, h, min)
const MIN = 60_000
const session = (start: Date, minutes: number) => ({ start, end: new Date(start.getTime() + minutes * MIN) })
const running = (start: Date) => ({ start, end: null })
const now = at(2026, 12, 20, 15)

/** The states of the given days of December 2026, as "day:state". */
function states(days: ReturnType<typeof calendarMonth>, ...numbers: number[]) {
  return numbers.map((n) => `${n}:${days.find((d) => d.date.getDate() === n)!.state}`)
}

describe('History Calendar', () => {
  const daily = { targetMinutes: 30, frequency: 'daily' as const, createdAt: at(2026, 12, 1, 8) }

  it('lists every day of the month, in order', () => {
    const days = calendarMonth({ ...daily, sessions: [], now }, 2026, 12)
    expect(days).toHaveLength(31)
    expect(days[0].date).toEqual(at(2026, 12, 1))
    expect(days[30].date).toEqual(at(2026, 12, 31))
  })

  it('shows Completed days gold, Partial days in colour, and other days empty', () => {
    const sessions = [session(at(2026, 12, 3, 9), 30), session(at(2026, 12, 4, 9), 10), session(at(2026, 12, 4, 18), 25)]
    const days = calendarMonth({ ...daily, sessions: [...sessions, session(at(2026, 12, 5, 9), 12)], now }, 2026, 12)
    expect(states(days, 2, 3, 4, 5)).toEqual(['2:empty', '3:completed', '4:completed', '5:partial'])
  })

  it('counts a Session on the day it started', () => {
    const days = calendarMonth({ ...daily, sessions: [session(at(2026, 12, 6, 23, 50), 30)], now }, 2026, 12)
    expect(states(days, 6, 7)).toEqual(['6:completed', '7:empty'])
  })

  it('turns every day of a Completed week gold, even days with no Sessions', () => {
    const weekly = { targetMinutes: 120, frequency: 'weekly' as const, createdAt: at(2026, 11, 30, 8) }
    // Week of Monday 7 Dec: 60 + 60 min, Completed. Week of 14 Dec: 30 min, Partial.
    const sessions = [session(at(2026, 12, 8, 9), 60), session(at(2026, 12, 12, 9), 60), session(at(2026, 12, 16, 9), 30)]
    const days = calendarMonth({ ...weekly, sessions, now }, 2026, 12)
    expect(states(days, 6, 7, 8, 9, 13)).toEqual(['6:empty', '7:completed', '8:completed', '9:completed', '13:completed'])
    expect(states(days, 14, 15, 16, 17)).toEqual(['14:empty', '15:empty', '16:partial', '17:empty'])
  })

  it('turns a whole Completed month gold', () => {
    const monthly = { targetMinutes: 600, frequency: 'monthly' as const, createdAt: at(2026, 11, 1, 8) }
    const days = calendarMonth({ ...monthly, sessions: [session(at(2026, 11, 20, 9), 600)], now }, 2026, 11)
    expect(days.every((d) => d.state === 'completed')).toBe(true)
  })

  it('shows the current Period live, including a running Session', () => {
    const days = calendarMonth({ ...daily, sessions: [running(at(2026, 12, 20, 14, 40))], now }, 2026, 12)
    expect(states(days, 20)).toEqual(['20:partial'])
    const later = calendarMonth({ ...daily, sessions: [running(at(2026, 12, 20, 14, 40))], now: at(2026, 12, 20, 15, 10) }, 2026, 12)
    expect(states(later, 20)).toEqual(['20:completed'])
  })

  it('marks today and the days still to come', () => {
    const days = calendarMonth({ ...daily, sessions: [], now }, 2026, 12)
    expect(days.filter((d) => d.isToday).map((d) => d.date.getDate())).toEqual([20])
    expect(days.filter((d) => d.isFuture).map((d) => d.date.getDate())).toEqual([21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31])
  })

  it("judges the First Period against its scaled Target", () => {
    // Weekly 3 h created Saturday 19 Dec: 52 min Completes that week.
    const weekly = { targetMinutes: 180, frequency: 'weekly' as const, createdAt: at(2026, 12, 19, 12) }
    const days = calendarMonth({ ...weekly, sessions: [session(at(2026, 12, 19, 13), 52)], now }, 2026, 12)
    expect(states(days, 14, 19, 20)).toEqual(['14:completed', '19:completed', '20:completed'])
  })

  it('judges each past Period against the Target it had', () => {
    const targets = changeTarget(daily, { targetMinutes: 60, frequency: 'daily' }, at(2026, 12, 10, 8))
    const edited = { ...daily, targetMinutes: 60, targets }
    const sessions = [session(at(2026, 12, 9, 9), 30), session(at(2026, 12, 10, 9), 30)]
    const days = calendarMonth({ ...edited, sessions, now }, 2026, 12)
    expect(states(days, 9, 10)).toEqual(['9:completed', '10:partial'])
  })

  it('uses the Frequency in force on each day', () => {
    // Daily until Sunday 13 Dec, weekly 2 h from Monday 14 Dec.
    const targets = changeTarget(daily, { targetMinutes: 120, frequency: 'weekly' }, at(2026, 12, 14, 8))
    const edited = { ...daily, targetMinutes: 120, frequency: 'weekly' as const, targets }
    const sessions = [session(at(2026, 12, 12, 9), 30), session(at(2026, 12, 15, 9), 120)]
    const days = calendarMonth({ ...edited, sessions, now }, 2026, 12)
    expect(states(days, 11, 12, 13, 14, 15, 20)).toEqual(['11:empty', '12:completed', '13:empty', '14:completed', '15:completed', '20:completed'])
  })
})

describe('First calendar month', () => {
  it('is the month the Habit was created in', () => {
    expect(firstCalendarMonth({ createdAt: at(2026, 10, 5), sessions: [] })).toEqual({ year: 2026, month: 10 })
  })

  it('reaches back to a Session added by hand before that', () => {
    expect(firstCalendarMonth({ createdAt: at(2026, 10, 5), sessions: [session(at(2026, 8, 30, 9), 10)] })).toEqual({ year: 2026, month: 8 })
  })
})
