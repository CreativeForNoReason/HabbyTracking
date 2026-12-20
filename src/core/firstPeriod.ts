import { daysInPeriod, type Frequency } from './frequency'
import { isInPeriod, type Period } from './period'

export interface HabitTarget {
  targetMinutes: number
  frequency: Frequency
  createdAt: Date
}

const MS_PER_DAY = 24 * 60 * 60 * 1000

/**
 * The Target in minutes for one Period of a Habit. In the First Period of a weekly or monthly Habit
 * it is scaled down to the share of days left, counting the day of creation, rounded up to the
 * whole minute, so a Habit started late can still be Completed. Otherwise it is the full Target.
 */
export function targetForPeriod(habit: HabitTarget, period: Period): number {
  if (habit.frequency === 'daily' || !isInPeriod(period, habit.createdAt)) return habit.targetMinutes

  const creationDay = new Date(habit.createdAt.getFullYear(), habit.createdAt.getMonth(), habit.createdAt.getDate())
  // Rounded, because a daylight-saving change makes one "day" 23 or 25 hours long.
  const daysLeft = Math.round((period.end.getTime() - creationDay.getTime()) / MS_PER_DAY)
  const daysTotal = daysInPeriod(habit.frequency, period.start)
  return Math.ceil((habit.targetMinutes * daysLeft) / daysTotal)
}

/** Whether `period` is the Habit's scaled First Period (so screens can explain the smaller Target). */
export function isScaledFirstPeriod(habit: HabitTarget, period: Period): boolean {
  return targetForPeriod(habit, period) !== habit.targetMinutes
}
