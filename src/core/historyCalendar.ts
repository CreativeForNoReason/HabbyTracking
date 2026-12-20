import { isInPeriod, periodContaining, type Period } from './period'
import { sessionDurationMs, type SessionTimes } from './progress'
import { settingFor, targetMinutesFor, type HabitTargets } from './targetHistory'

/** How a day is drawn: gold for every day of a Completed Period, the Habit's colour for a day with time in a Partial one. */
export type DayState = 'completed' | 'partial' | 'empty'

export interface CalendarDay {
  date: Date
  state: DayState
  isToday: boolean
  isFuture: boolean
}

export interface CalendarInput extends HabitTargets {
  sessions: readonly SessionTimes[]
  now: Date
}

/**
 * Every day of one month (`month` is 1–12) for a Habit's History Calendar. Each day belongs to the
 * Period of the Frequency in force on it, judged against that Period's Target (scaled in the First Period).
 */
export function calendarMonth(input: CalendarInput, year: number, month: number): CalendarDay[] {
  const { sessions, now } = input
  const completedByPeriod = new Map<string, boolean>()
  const today = startOfDay(now)

  const periodCompleted = (period: Period, key: string): boolean => {
    const known = completedByPeriod.get(key)
    if (known !== undefined) return known
    const recordedMs = sessions.filter((s) => isInPeriod(period, s.start)).reduce((total, s) => total + sessionDurationMs(s, now), 0)
    const completed = recordedMs >= Math.max(0, targetMinutesFor(input, period)) * 60_000
    completedByPeriod.set(key, completed)
    return completed
  }

  const days: CalendarDay[] = []
  for (let date = new Date(year, month - 1, 1); date.getMonth() === month - 1; date = new Date(year, month - 1, date.getDate() + 1)) {
    const day = periodContaining('daily', date)
    const frequency = settingFor(input, day).frequency
    const period = periodContaining(frequency, date)
    const completed = periodCompleted(period, `${frequency}:${period.start.getTime()}`)
    const hasTime = sessions.some((s) => isInPeriod(day, s.start))
    days.push({
      date,
      state: completed ? 'completed' : hasTime ? 'partial' : 'empty',
      isToday: date.getTime() === today.getTime(),
      isFuture: date > today,
    })
  }
  return days
}

/** The earliest month the History Calendar can go back to: the Habit's creation, or an earlier Session added by hand. */
export function firstCalendarMonth({ createdAt, sessions }: { createdAt: Date; sessions: readonly SessionTimes[] }): { year: number; month: number } {
  let first = createdAt
  for (const s of sessions) if (s.start < first) first = s.start
  return { year: first.getFullYear(), month: first.getMonth() + 1 }
}

function startOfDay(moment: Date): Date {
  return new Date(moment.getFullYear(), moment.getMonth(), moment.getDate())
}
