import { describe, expect, it } from 'vitest'
import { isValidTarget, maximumTargetMinutes } from './targetLimits'

const DAY = 24 * 60

// Months are 0-based in Date: new Date(2026, 11, 20) is 20 December 2026, local time.
const dec20 = new Date(2026, 11, 20, 12, 0)

describe('Target limits', () => {
  it('needs at least 1 minute', () => {
    expect(isValidTarget(0, 'daily', dec20)).toBe(false)
    expect(isValidTarget(1, 'daily', dec20)).toBe(true)
  })

  it('allows at most 24 h for a daily Habit', () => {
    expect(isValidTarget(1440, 'daily', dec20)).toBe(true)
    expect(isValidTarget(1441, 'daily', dec20)).toBe(false)
  })

  it('allows at most 7 × 24 h for a weekly Habit', () => {
    expect(isValidTarget(10080, 'weekly', dec20)).toBe(true)
    expect(isValidTarget(10081, 'weekly', dec20)).toBe(false)
  })

  it("allows at most the month's days × 24 h for a monthly Habit", () => {
    expect(maximumTargetMinutes('monthly', new Date(2027, 1, 10))).toBe(28 * DAY)
    expect(maximumTargetMinutes('monthly', new Date(2028, 1, 10))).toBe(29 * DAY)
    expect(maximumTargetMinutes('monthly', dec20)).toBe(31 * DAY)
  })

  it('counts whole days, so a 23-hour daylight-saving day still allows 24 h', () => {
    expect(maximumTargetMinutes('daily', new Date(2027, 2, 28, 12, 0))).toBe(DAY)
  })

  it('rejects fractions and non-numbers', () => {
    expect(isValidTarget(1.5, 'daily', dec20)).toBe(false)
    expect(isValidTarget(Number.NaN, 'daily', dec20)).toBe(false)
  })
})
