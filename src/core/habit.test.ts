import { describe, expect, it } from 'vitest'
import { formatMinutes, validateNewHabit } from './habit'

const now = new Date(2026, 11, 20, 12, 0)
const valid = { name: 'Practice guitar', hours: 0, minutes: 30, frequency: 'daily' as const, colour: 'blue' as const }

describe('validateNewHabit', () => {
  it('accepts a valid Habit and trims the name', () => {
    expect(validateNewHabit({ ...valid, name: '  Practice guitar ' }, now)).toEqual({
      ok: true,
      habit: { name: 'Practice guitar', targetMinutes: 30, frequency: 'daily', colour: 'blue' },
    })
  })

  it('rejects an empty name', () => {
    expect(validateNewHabit({ ...valid, name: '   ' }, now)).toMatchObject({ ok: false, errors: { name: expect.any(String) } })
  })

  it('combines hours and minutes into the Target and checks its limits', () => {
    expect(validateNewHabit({ ...valid, hours: 1, minutes: 30 }, now)).toMatchObject({ ok: true, habit: { targetMinutes: 90 } })
    expect(validateNewHabit({ ...valid, hours: 0, minutes: 0 }, now)).toMatchObject({ ok: false, errors: { target: expect.any(String) } })
    expect(validateNewHabit({ ...valid, hours: 24, minutes: 1 }, now)).toMatchObject({ ok: false, errors: { target: expect.any(String) } })
    expect(validateNewHabit({ ...valid, hours: 24, minutes: 1, frequency: 'weekly' }, now)).toMatchObject({ ok: true })
  })

  it('rejects minutes outside 0–59', () => {
    expect(validateNewHabit({ ...valid, hours: 0, minutes: 60 }, now)).toMatchObject({ ok: false, errors: { target: expect.any(String) } })
  })
})

describe('formatMinutes', () => {
  it('shows minutes, hours, or both', () => {
    expect(formatMinutes(30)).toBe('30 min')
    expect(formatMinutes(60)).toBe('1 h')
    expect(formatMinutes(90)).toBe('1 h 30 min')
    expect(formatMinutes(0)).toBe('0 min')
  })
})
