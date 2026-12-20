import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router'
import { ProgressBar } from '../components/ProgressBar'
import { SessionList } from '../components/SessionList'
import { isScaledFirstPeriod } from '../core/firstPeriod'
import { formatMinutes, GOLD, HABIT_COLOURS } from '../core/habit'
import { formatClock, formatStatus, progress, sessionDurationMs } from '../core/progress'
import { formatStreakLength, streaks } from '../core/streak'
import { db, finishSession, getHabit, sessionsForHabit, startSession } from '../db/db'
import { useNow } from '../hooks/useNow'

const PER_PERIOD = { daily: 'today', weekly: 'this week', monthly: 'this month' } as const

export function HabitScreen() {
  const habitId = Number(useParams().habitId)
  const habit = useLiveQuery(() => getHabit(db, habitId), [habitId], null)
  const sessions = useLiveQuery(() => sessionsForHabit(db, habitId), [habitId])
  const running = sessions?.find((s) => s.end === null)
  const now = useNow(running !== undefined)
  const [busy, setBusy] = useState(false)

  const p = habit && sessions ? progress({ targetMinutes: habit.targetMinutes, frequency: habit.frequency, createdAt: habit.createdAt, sessions, now }) : null
  const streak = habit && sessions ? streaks({ targetMinutes: habit.targetMinutes, frequency: habit.frequency, createdAt: habit.createdAt, sessions, now }) : null
  const celebrating = useCelebration(p ? p.completed : null, running !== undefined)

  if (habit === null || sessions === undefined) return <div className="screen" />
  if (habit === undefined || !p) {
    return (
      <div className="screen">
        <header className="top-bar">
          <Link to="/" className="text-button">
            ‹ Habits
          </Link>
        </header>
        <p className="empty-state">This Habit doesn't exist.</p>
      </div>
    )
  }

  const colour = HABIT_COLOURS[habit.colour]

  async function toggle() {
    if (busy) return
    setBusy(true)
    try {
      if (running) await finishSession(db, running.id, new Date())
      else await startSession(db, habitId, new Date())
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="screen habit-screen">
      <header className="top-bar">
        <Link to="/" className="text-button">
          ‹ Habits
        </Link>
        <h1>{habit.name}</h1>
        <span className="top-bar-spacer" />
      </header>

      <div className="timer-block">
        <div className={running ? 'clock' : 'clock idle'} aria-label="Session time" role="timer">
          {formatClock(running ? sessionDurationMs(running, now) : 0)}
        </div>

        <div className="period-progress">
          <ProgressBar progress={p} colour={colour} label={`${habit.name} Progress`} large />
          <div className="period-progress-text">
            <span>
              {formatMinutes(Math.floor(p.recordedMs / 60_000))} of {formatMinutes(p.targetMs / 60_000)} {PER_PERIOD[habit.frequency]}
            </span>
            <span style={{ color: p.completed ? GOLD : undefined }}>{formatStatus(p)}</span>
          </div>
          {isScaledFirstPeriod(habit, p.period) && (
            <p className="first-period-note">
              Your first {habit.frequency === 'weekly' ? 'week' : 'month'}: the Target is scaled to the days left. The full{' '}
              {formatMinutes(habit.targetMinutes)} starts next {habit.frequency === 'weekly' ? 'week' : 'month'}.
            </p>
          )}
        </div>

        {streak && (
          <dl className="streak-stats">
            <div>
              <dt>Streak</dt>
              <dd>🔥 {formatStreakLength(streak.streak, habit.frequency)}</dd>
            </div>
            <div>
              <dt>Best Streak</dt>
              <dd>{formatStreakLength(streak.best, habit.frequency)}</dd>
            </div>
          </dl>
        )}

        <button
          type="button"
          className={running ? 'start-finish finish' : 'start-finish'}
          style={running ? undefined : { background: colour }}
          onClick={toggle}
          disabled={busy}
        >
          {running ? 'Finish' : 'Start'}
        </button>
      </div>

      <SessionList habitId={habitId} sessions={sessions} now={now} />

      {celebrating && (
        <div className="celebration" role="status">
          <div className="celebration-star" aria-hidden="true">
            ★
          </div>
          <div>Target reached!</div>
        </div>
      )}
    </div>
  )
}

/**
 * True for a moment when the Target is crossed while timing; not when the screen opens already Completed.
 * `completed` is null until the data has loaded.
 */
function useCelebration(completed: boolean | null, timing: boolean): boolean {
  const previous = useRef<boolean | null>(null)
  const [celebrating, setCelebrating] = useState(false)

  useEffect(() => {
    if (completed === null) return
    const wasCompleted = previous.current
    previous.current = completed
    if (wasCompleted === false && completed && timing) setCelebrating(true)
  }, [completed, timing])

  useEffect(() => {
    if (!celebrating) return
    const timer = window.setTimeout(() => setCelebrating(false), 2500)
    return () => window.clearTimeout(timer)
  }, [celebrating])

  return celebrating
}
