import { describe, expect, it } from 'vitest'
import { targetForPeriod } from './firstPeriod'
import { periodContaining } from './period'

const at = (y: number, m: number, d: number, h = 12) => new Date(y, m - 1, d, h)

describe('Target for a First Period', () => {
  it('scales a weekly Target by the days left, counting the day of creation, rounded up', () => {
    // Saturday 19 Dec 2026: Saturday and Sunday left, 2/7 of 180 min = 51.4 → 52 min.
    const habit = { targetMinutes: 180, frequency: 'weekly' as const, createdAt: at(2026, 12, 19) }
    expect(targetForPeriod(habit, periodContaining('weekly', at(2026, 12, 19)))).toBe(52)
  })

  it('scales a monthly Target by the days left in that month', () => {
    // 20 January 2027: 12 of 31 days left, 12/31 of 600 min = 232.3 → 233 min (3 h 53 min).
    // The handoff's 3 h 52 min example rounded down; the rule says round up.
    const habit = { targetMinutes: 600, frequency: 'monthly' as const, createdAt: at(2027, 1, 20) }
    expect(targetForPeriod(habit, periodContaining('monthly', at(2027, 1, 20)))).toBe(233)
  })

  it('uses the full Target when created on a Monday or on the 1st, at any time of day', () => {
    const monday = { targetMinutes: 180, frequency: 'weekly' as const, createdAt: at(2026, 12, 14, 23) }
    expect(targetForPeriod(monday, periodContaining('weekly', at(2026, 12, 14)))).toBe(180)
    const first = { targetMinutes: 600, frequency: 'monthly' as const, createdAt: at(2027, 2, 1, 0) }
    expect(targetForPeriod(first, periodContaining('monthly', at(2027, 2, 1)))).toBe(600)
  })

  it('never scales a daily Target', () => {
    const habit = { targetMinutes: 30, frequency: 'daily' as const, createdAt: at(2026, 12, 19, 23) }
    expect(targetForPeriod(habit, periodContaining('daily', at(2026, 12, 19)))).toBe(30)
  })

  it('counts February as 28 or 29 days', () => {
    // 15 Feb: 14 of 28 days left in 2027, 15 of 29 in 2028.
    const in2027 = { targetMinutes: 600, frequency: 'monthly' as const, createdAt: at(2027, 2, 15) }
    expect(targetForPeriod(in2027, periodContaining('monthly', at(2027, 2, 15)))).toBe(300)
    const in2028 = { targetMinutes: 600, frequency: 'monthly' as const, createdAt: at(2028, 2, 15) }
    expect(targetForPeriod(in2028, periodContaining('monthly', at(2028, 2, 15)))).toBe(311) // 600 × 15/29 = 310.3
  })

  it('counts whole days across a daylight-saving change', () => {
    // Created Thursday 25 Mar 2027; the week includes the 23-hour Sunday 28 Mar. 4 of 7 days left.
    const habit = { targetMinutes: 70, frequency: 'weekly' as const, createdAt: at(2027, 3, 25) }
    expect(targetForPeriod(habit, periodContaining('weekly', at(2027, 3, 25)))).toBe(40)
  })

  it('uses the full Target from the second Period onwards', () => {
    const habit = { targetMinutes: 180, frequency: 'weekly' as const, createdAt: at(2026, 12, 19) }
    expect(targetForPeriod(habit, periodContaining('weekly', at(2026, 12, 21)))).toBe(180)
  })
})
