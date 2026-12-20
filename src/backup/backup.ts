import { FREQUENCIES } from '../core/frequency'
import { STREAK_MILESTONES, TIME_MILESTONES } from '../core/milestones'
import { HABIT_COLOURS, type Habit } from '../core/habit'
import type { Session } from '../db/db'

/** Everything stored on the device. Later tickets add tables here (and a check below). */
export interface BackupData {
  habits: Habit[]
  sessions: Session[]
}

/** Bumped only if the file's own layout changes; table contents follow `schemaVersion`. */
const FORMAT = 1
const APP = 'HabbyTracking'

interface BackupFile {
  app: typeof APP
  format: number
  /** The database schema version the data was exported from. */
  schemaVersion: number
  exportedAt: Date
  data: Partial<Record<keyof BackupData, unknown[]>>
}

export type ParseResult = { ok: true; data: BackupData; exportedAt: Date } | { ok: false; error: string }

const DATE_TAG = '$date'

/** Writes a backup as JSON. Dates are tagged so they come back as dates. */
export function serializeBackup(data: BackupData, meta: { schemaVersion: number; exportedAt: Date }): string {
  const file: BackupFile = { app: APP, format: FORMAT, schemaVersion: meta.schemaVersion, exportedAt: meta.exportedAt, data }
  return JSON.stringify(
    file,
    // A function (not an arrow) so `this[key]` is the original value, before Date.toJSON runs.
    function (this: Record<string, unknown>, key: string, value: unknown) {
      const original = this[key]
      return original instanceof Date ? { [DATE_TAG]: original.toISOString() } : value
    },
    1,
  )
}

/** Reads and checks a backup file. Nothing is trusted: any problem gives a message and no data. */
export function parseBackup(text: string, currentSchemaVersion: number): ParseResult {
  let file: unknown
  try {
    file = JSON.parse(text, (_key, value: unknown) =>
      isRecord(value) && typeof value[DATE_TAG] === 'string' && Object.keys(value).length === 1 ? new Date(value[DATE_TAG]) : value,
    )
  } catch {
    return fail("This file isn't a HabbyTracking backup.")
  }

  if (!isRecord(file) || file.app !== APP || !isRecord(file.data) || typeof file.schemaVersion !== 'number') {
    return fail("This file isn't a HabbyTracking backup.")
  }
  if (file.format !== FORMAT || file.schemaVersion > currentSchemaVersion) {
    return fail('This backup was made by a newer version of HabbyTracking. Update the app, then try again.')
  }

  const habits = file.data.habits ?? []
  const sessions = file.data.sessions ?? []
  if (!Array.isArray(habits) || !habits.every(isHabit)) return fail('Some Habits in this backup are damaged.')
  if (!Array.isArray(sessions) || !sessions.every(isSession)) return fail('Some Sessions in this backup are damaged.')

  const habitIds = new Set(habits.map((h) => h.id))
  if (habitIds.size !== habits.length) return fail('Some Habits in this backup are damaged.')
  if (!sessions.every((s) => habitIds.has(s.habitId))) return fail('Some Sessions in this backup belong to no Habit.')
  if (sessions.filter((s) => s.end === null).length > 1) return fail('This backup has more than one running Session.')

  const exportedAt = isValidDate(file.exportedAt) ? file.exportedAt : new Date(NaN)
  return { ok: true, data: { habits, sessions }, exportedAt }
}

function fail(error: string): ParseResult {
  return { ok: false, error }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isValidDate(value: unknown): value is Date {
  return value instanceof Date && !Number.isNaN(value.getTime())
}

function isId(value: unknown): value is number {
  return Number.isInteger(value) && (value as number) > 0
}

function isHabit(value: unknown): value is Habit {
  return (
    isRecord(value) &&
    isId(value.id) &&
    typeof value.name === 'string' &&
    value.name.trim() !== '' &&
    Number.isInteger(value.targetMinutes) &&
    (value.targetMinutes as number) >= 1 &&
    (FREQUENCIES as readonly unknown[]).includes(value.frequency) &&
    typeof value.colour === 'string' &&
    Object.hasOwn(HABIT_COLOURS, value.colour) &&
    isValidDate(value.createdAt) &&
    (value.archivedAt === undefined || value.archivedAt === null || isValidDate(value.archivedAt)) &&
    (value.targets === undefined || (Array.isArray(value.targets) && value.targets.length > 0 && value.targets.every(isTargetSetting))) &&
    (value.milestones === undefined || isMilestones(value.milestones))
  )
}

function isMilestones(value: unknown): boolean {
  return (
    isRecord(value) &&
    Array.isArray(value.streaks) &&
    value.streaks.every(
      (a) =>
        isRecord(a) &&
        (STREAK_MILESTONES as readonly unknown[]).includes(a.periods) &&
        (FREQUENCIES as readonly unknown[]).includes(a.frequency) &&
        isValidDate(a.from) &&
        isValidDate(a.to),
    ) &&
    Array.isArray(value.hours) &&
    value.hours.every((h) => (TIME_MILESTONES as readonly unknown[]).includes(h))
  )
}

function isTargetSetting(value: unknown): boolean {
  return (
    isRecord(value) &&
    isValidDate(value.from) &&
    Number.isInteger(value.targetMinutes) &&
    (value.targetMinutes as number) >= 1 &&
    (FREQUENCIES as readonly unknown[]).includes(value.frequency)
  )
}

function isSession(value: unknown): value is Session {
  return (
    isRecord(value) &&
    isId(value.id) &&
    isId(value.habitId) &&
    isValidDate(value.start) &&
    (value.end === null || isValidDate(value.end))
  )
}
