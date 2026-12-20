/** How often a Habit resets. */
export type Frequency = 'daily' | 'weekly' | 'monthly'

export const FREQUENCIES: readonly Frequency[] = ['daily', 'weekly', 'monthly']

/** Number of calendar days in the Period of `frequency` that contains `date` (local time). */
export function daysInPeriod(frequency: Frequency, date: Date): number {
  switch (frequency) {
    case 'daily':
      return 1
    case 'weekly':
      return 7
    case 'monthly':
      // Day 0 of the next month is the last day of this one.
      return new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate()
  }
}
