import { describe, expect, it } from 'vitest'
import { periodContaining } from './period'
import { changeTarget, settingFor, targetMinutesFor, targetSettings } from './targetHistory'

const at = (y: number, m: number, d: number, h = 0, min = 0) => new Date(y, m - 1, d, h, min)

const created = at(2026, 12, 1, 14)
const habit = { createdAt: created, targetMinutes: 30, frequency: 'daily' as const }

describe('Target history', () => {
  it('starts with the Target and Frequency the Habit was created with', () => {
    expect(targetSettings(habit)).toEqual([{ from: created, targetMinutes: 30, frequency: 'daily' }])
  })

  it('applies a new Target from the start of the current Period', () => {
    const targets = changeTarget(habit, { targetMinutes: 45, frequency: 'daily' }, at(2026, 12, 10, 18))
    expect(targets).toEqual([
      { from: created, targetMinutes: 30, frequency: 'daily' },
      { from: at(2026, 12, 10), targetMinutes: 45, frequency: 'daily' },
    ])
  })

  it('keeps one setting per Period when the Target is changed twice in it', () => {
    const once = { ...habit, targets: changeTarget(habit, { targetMinutes: 45, frequency: 'daily' }, at(2026, 12, 10, 9)) }
    const twice = changeTarget(once, { targetMinutes: 60, frequency: 'daily' }, at(2026, 12, 10, 18))
    expect(twice).toEqual([
      { from: created, targetMinutes: 30, frequency: 'daily' },
      { from: at(2026, 12, 10), targetMinutes: 60, frequency: 'daily' },
    ])
  })

  it('changes nothing when the Target and Frequency stay the same', () => {
    expect(changeTarget(habit, { targetMinutes: 30, frequency: 'daily' }, at(2026, 12, 10, 18))).toEqual(targetSettings(habit))
  })

  it('starts a new Frequency from the start of its own current Period', () => {
    // Daily to weekly on Thursday 10 Dec: the new weekly setting starts Monday 7 Dec.
    const targets = changeTarget(habit, { targetMinutes: 180, frequency: 'weekly' }, at(2026, 12, 10, 18))
    expect(targets.at(-1)).toEqual({ from: at(2026, 12, 7), targetMinutes: 180, frequency: 'weekly' })
  })

  it('replaces settings that the new one starts before', () => {
    // Created 10 Dec, changed to monthly on 20 Dec: the monthly setting from 1 Dec covers the whole history.
    const lateHabit = { createdAt: at(2026, 12, 10, 14), targetMinutes: 30, frequency: 'daily' as const }
    expect(changeTarget(lateHabit, { targetMinutes: 600, frequency: 'monthly' }, at(2026, 12, 20, 9))).toEqual([
      { from: at(2026, 12, 1), targetMinutes: 600, frequency: 'monthly' },
    ])
  })

  it('judges each Period against the Target in force when it started', () => {
    const edited = { ...habit, targets: changeTarget(habit, { targetMinutes: 45, frequency: 'daily' }, at(2026, 12, 10, 18)) }
    expect(settingFor(edited, periodContaining('daily', at(2026, 12, 9, 12))).targetMinutes).toBe(30)
    expect(settingFor(edited, periodContaining('daily', at(2026, 12, 10, 8))).targetMinutes).toBe(45)
    expect(settingFor(edited, periodContaining('daily', at(2026, 12, 11, 8))).targetMinutes).toBe(45)
    // Sessions added by hand before the Habit was created use its first Target.
    expect(settingFor(edited, periodContaining('daily', at(2026, 11, 20, 8))).targetMinutes).toBe(30)
  })

  it('scales the setting in force for the First Period', () => {
    const weekly = { createdAt: at(2026, 12, 19, 12), targetMinutes: 180, frequency: 'weekly' as const }
    const edited = { ...weekly, targets: changeTarget(weekly, { targetMinutes: 360, frequency: 'weekly' }, at(2026, 12, 20, 9)) }
    // Created on Saturday: 2 of 7 days left, 2/7 of 360 = 102.9 → 103 min.
    expect(targetMinutesFor(edited, periodContaining('weekly', at(2026, 12, 20, 9)))).toBe(103)
    expect(targetMinutesFor(edited, periodContaining('weekly', at(2026, 12, 21, 9)))).toBe(360)
  })
})
