import { daysInPeriod, type Frequency } from './frequency'

export const MINIMUM_TARGET_MINUTES = 1
const MINUTES_PER_DAY = 24 * 60

/**
 * The largest Target, in minutes, for the Period of `frequency` containing `date`:
 * 24 h for each day in it. Counted in whole days, so a daylight-saving day still allows 24 h.
 */
export function maximumTargetMinutes(frequency: Frequency, date: Date): number {
  return daysInPeriod(frequency, date) * MINUTES_PER_DAY
}

/** Whether `minutes` is an allowed Target: whole minutes, at least 1, at most the maximum. */
export function isValidTarget(minutes: number, frequency: Frequency, date: Date): boolean {
  return (
    Number.isInteger(minutes) &&
    minutes >= MINIMUM_TARGET_MINUTES &&
    minutes <= maximumTargetMinutes(frequency, date)
  )
}
