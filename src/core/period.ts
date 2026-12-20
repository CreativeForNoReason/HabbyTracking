import type { Frequency } from './frequency'

/** A calendar Period: `start` inclusive, `end` exclusive, both at local midnight. */
export interface Period {
  start: Date
  end: Date
}

/**
 * The Period of `frequency` that contains `moment`, in local time.
 * Days run midnight to midnight, weeks Monday to Sunday (regardless of locale), months the 1st to the last day.
 * Built from calendar fields, never by adding hours, so daylight-saving days stay whole.
 */
export function periodContaining(frequency: Frequency, moment: Date): Period {
  const y = moment.getFullYear()
  const m = moment.getMonth()
  const d = moment.getDate()
  switch (frequency) {
    case 'daily':
      return { start: new Date(y, m, d), end: new Date(y, m, d + 1) }
    case 'weekly': {
      const daysSinceMonday = (moment.getDay() + 6) % 7
      return { start: new Date(y, m, d - daysSinceMonday), end: new Date(y, m, d - daysSinceMonday + 7) }
    }
    case 'monthly':
      return { start: new Date(y, m, 1), end: new Date(y, m + 1, 1) }
  }
}

export function isInPeriod(period: Period, moment: Date): boolean {
  return moment >= period.start && moment < period.end
}
