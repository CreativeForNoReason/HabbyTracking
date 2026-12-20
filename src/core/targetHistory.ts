import { targetForPeriod } from './firstPeriod'
import type { Frequency } from './frequency'
import { periodContaining, type Period } from './period'

/** A Target and Frequency, in force from `from` until the next setting. */
export interface TargetSetting {
  from: Date
  targetMinutes: number
  frequency: Frequency
}

/** What the Target rules need to know about a Habit. `targets` is missing until the Target or Frequency is first edited. */
export interface HabitTargets {
  createdAt: Date
  targetMinutes: number
  frequency: Frequency
  targets?: readonly TargetSetting[]
}

/** Every Target setting the Habit has had, oldest first. */
export function targetSettings(habit: HabitTargets): TargetSetting[] {
  if (habit.targets && habit.targets.length > 0) return [...habit.targets]
  return [{ from: habit.createdAt, targetMinutes: habit.targetMinutes, frequency: habit.frequency }]
}

/**
 * The settings after an edit. A new Target or Frequency applies from the start of the current Period
 * (of the new Frequency) onwards; earlier Periods keep the Target they had. A setting that the new one
 * starts on or before is replaced, so editing twice in one Period keeps only the latest.
 */
export function changeTarget(habit: HabitTargets, next: { targetMinutes: number; frequency: Frequency }, now: Date): TargetSetting[] {
  const settings = targetSettings(habit)
  const current = settings.at(-1)!
  if (current.targetMinutes === next.targetMinutes && current.frequency === next.frequency) return settings

  const from = periodContaining(next.frequency, now).start
  return [...settings.filter((s) => s.from < from), { from, targetMinutes: next.targetMinutes, frequency: next.frequency }]
}

/** The setting in force when `period` started. Periods before the first setting use the first one. */
export function settingFor(habit: HabitTargets, period: Period): TargetSetting {
  const settings = targetSettings(habit)
  let found = settings[0]
  for (const s of settings) if (s.from <= period.start) found = s
  return found
}

/** The Target in minutes for `period`, including the First Period's scaling. */
export function targetMinutesFor(habit: HabitTargets, period: Period): number {
  const setting = settingFor(habit, period)
  return targetForPeriod({ targetMinutes: setting.targetMinutes, frequency: setting.frequency, createdAt: habit.createdAt }, period)
}
