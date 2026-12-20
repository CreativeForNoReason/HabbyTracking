import type { Frequency } from './frequency'
import { isValidTarget, maximumTargetMinutes } from './targetLimits'
import type { Milestones } from './milestones'
import type { TargetSetting } from './targetHistory'

/** The palette a Habit can use. Gold is never offered: it only ever means Completed. */
export const HABIT_COLOURS = {
  blue: '#3b82f6',
  green: '#22c55e',
  teal: '#14b8a6',
  purple: '#a855f7',
  pink: '#ec4899',
  red: '#ef4444',
  orange: '#f97316',
  slate: '#64748b',
} as const

export type HabitColour = keyof typeof HABIT_COLOURS

export const GOLD = '#e5b80b'

/** What the New Habit form starts with. */
export const BLANK_HABIT: NewHabit = { name: '', targetMinutes: 30, frequency: 'daily', colour: 'blue' }

export interface NewHabit {
  name: string
  targetMinutes: number
  frequency: Frequency
  colour: HabitColour
}

export interface Habit extends NewHabit {
  id: number
  createdAt: Date
  /** When the Habit was Archived; null or missing while it is on the main list. */
  archivedAt?: Date | null
  /** Every Target and Frequency it has had, oldest first. Missing until the Target or Frequency is first edited. */
  targets?: TargetSetting[]
  /** The Milestones earned so far. Missing until the first one is earned. */
  milestones?: Milestones
}

export interface HabitDraft {
  name: string
  hours: number
  minutes: number
  frequency: Frequency
  colour: HabitColour
}

export type HabitDraftErrors = Partial<Record<'name' | 'target', string>>

export type ValidationResult = { ok: true; habit: NewHabit } | { ok: false; errors: HabitDraftErrors }

/** Checks a create-Habit form against the rules, judging the Target for the Period containing `now`. */
export function validateNewHabit(draft: HabitDraft, now: Date): ValidationResult {
  const errors: HabitDraftErrors = {}
  const name = draft.name.trim()
  if (name === '') errors.name = 'Give the Habit a name.'

  const { hours, minutes, frequency } = draft
  const wholeParts = Number.isInteger(hours) && Number.isInteger(minutes) && hours >= 0 && minutes >= 0 && minutes < 60
  const targetMinutes = hours * 60 + minutes
  if (!wholeParts || !isValidTarget(targetMinutes, frequency, now)) {
    errors.target = `The Target must be between 1 min and ${formatMinutes(maximumTargetMinutes(frequency, now))}.`
  }

  if (errors.name || errors.target) return { ok: false, errors }
  return { ok: true, habit: { name, targetMinutes, frequency, colour: draft.colour } }
}

/** Formats whole minutes as "30 min", "1 h" or "1 h 30 min". */
export function formatMinutes(totalMinutes: number): string {
  const hours = Math.floor(totalMinutes / 60)
  const minutes = totalMinutes % 60
  if (hours === 0) return `${minutes} min`
  if (minutes === 0) return `${hours} h`
  return `${hours} h ${minutes} min`
}
