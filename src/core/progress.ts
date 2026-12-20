import type { Frequency } from './frequency'
import { formatMinutes } from './habit'
import { isInPeriod, periodContaining, type Period } from './period'
import { targetMinutesFor, type TargetSetting } from './targetHistory'

const MS_PER_MINUTE = 60_000

/** A Session's times. `end` is null while it is running. */
export interface SessionTimes {
  start: Date
  end: Date | null
}

export interface ProgressInput {
  targetMinutes: number
  frequency: Frequency
  /** When the Habit was created, so its First Period can use a scaled Target. */
  createdAt?: Date
  /** Earlier Targets, once the Habit has been edited. */
  targets?: readonly TargetSetting[]
  sessions: readonly SessionTimes[]
  now: Date
}

export interface Progress {
  period: Period
  recordedMs: number
  targetMs: number
  timeLeftMs: number
  overtimeMs: number
  completed: boolean
  /** 0 to 1, for the progress bar. */
  fraction: number
}

/** How long a Session lasted (up to `now` if running). Never negative, even after clock changes. */
export function sessionDurationMs(session: SessionTimes, now: Date): number {
  const end = session.end ?? now
  return Math.max(0, end.getTime() - session.start.getTime())
}

/**
 * Progress for one Habit. While a Session is running, this is the Period the Session started in
 * (so it doesn't drop to zero at midnight); otherwise the Period containing `now`.
 * Each Session counts wholly towards the Period containing its start.
 */
export function progress({ targetMinutes, frequency, createdAt, targets, sessions, now }: ProgressInput): Progress {
  const runningSession = sessions.find((s) => s.end === null)
  const period = periodContaining(frequency, runningSession ? runningSession.start : now)

  const recordedMs = sessions
    .filter((s) => isInPeriod(period, s.start))
    .reduce((total, s) => total + sessionDurationMs(s, now), 0)

  const periodTarget = createdAt ? targetMinutesFor({ targetMinutes, frequency, createdAt, targets }, period) : targetMinutes
  const targetMs = Math.max(0, periodTarget) * MS_PER_MINUTE
  const completed = recordedMs >= targetMs
  return {
    period,
    recordedMs,
    targetMs,
    timeLeftMs: Math.max(0, targetMs - recordedMs),
    overtimeMs: Math.max(0, recordedMs - targetMs),
    completed,
    fraction: targetMs === 0 ? 1 : Math.min(1, recordedMs / targetMs),
  }
}

/** "12 min to go", rounded up so a few seconds left never shows as 0. */
export function formatTimeLeft(ms: number): string {
  return `${formatMinutes(Math.ceil(ms / MS_PER_MINUTE))} to go`
}

/** "+12 min", rounded down. */
export function formatOvertime(ms: number): string {
  return `+${formatMinutes(Math.floor(ms / MS_PER_MINUTE))}`
}

/** The timer's clock: h:mm:ss. */
export function formatClock(ms: number): string {
  const totalSeconds = Math.floor(Math.max(0, ms) / 1000)
  const h = Math.floor(totalSeconds / 3600)
  const m = Math.floor((totalSeconds % 3600) / 60)
  const s = totalSeconds % 60
  return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

/** The status shown next to a progress bar: "12 min to go", "Completed" or "Completed +5 min". */
export function formatStatus(p: Pick<Progress, 'completed' | 'timeLeftMs' | 'overtimeMs'>): string {
  if (!p.completed) return formatTimeLeft(p.timeLeftMs)
  return p.overtimeMs >= MS_PER_MINUTE ? `Completed ${formatOvertime(p.overtimeMs)}` : 'Completed'
}
