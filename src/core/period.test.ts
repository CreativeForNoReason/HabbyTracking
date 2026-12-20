import { describe, expect, it } from 'vitest'
import { periodContaining } from './period'

// Local time in the test time zone (Europe/Vilnius). Months are 0-based.
const at = (y: number, m: number, d: number, h = 0, min = 0) => new Date(y, m - 1, d, h, min)

describe('Period containing a moment', () => {
  it('daily: midnight to midnight', () => {
    expect(periodContaining('daily', at(2026, 12, 19, 15, 30))).toEqual({ start: at(2026, 12, 19), end: at(2026, 12, 20) })
  })

  it('weekly: Monday to Monday, whatever the locale', () => {
    expect(periodContaining('weekly', at(2026, 12, 20, 23, 59))).toEqual({ start: at(2026, 12, 14), end: at(2026, 12, 21) })
    expect(periodContaining('weekly', at(2026, 12, 21))).toEqual({ start: at(2026, 12, 21), end: at(2026, 12, 28) })
  })

  it('weekly: a week across the new year is one Period', () => {
    const period = { start: at(2026, 12, 28), end: at(2027, 1, 4) }
    expect(periodContaining('weekly', at(2026, 12, 31, 12))).toEqual(period)
    expect(periodContaining('weekly', at(2027, 1, 1, 12))).toEqual(period)
  })

  it('monthly: the 1st to the 1st of the next month', () => {
    expect(periodContaining('monthly', at(2028, 2, 29, 12))).toEqual({ start: at(2028, 2, 1), end: at(2028, 3, 1) })
    expect(periodContaining('monthly', at(2026, 12, 31, 23, 59))).toEqual({ start: at(2026, 12, 1), end: at(2027, 1, 1) })
  })

  it('daily: a 23-hour daylight-saving day still runs midnight to midnight', () => {
    expect(periodContaining('daily', at(2027, 3, 28, 12))).toEqual({ start: at(2027, 3, 28), end: at(2027, 3, 29) })
  })
})
