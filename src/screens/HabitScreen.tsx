import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { HistoryCalendar } from '../components/HistoryCalendar'
import { MilestoneBoard } from '../components/MilestoneBoard'
import { ProgressBar } from '../components/ProgressBar'
import { SessionList } from '../components/SessionList'
import { isScaledFirstPeriod } from '../core/firstPeriod'
import { formatMinutes, GOLD, HABIT_COLOURS } from '../core/habit'
import { describeMilestone, earnMilestones, NO_MILESTONES, sameMilestones, type EarnedMilestone } from '../core/milestones'
import { formatClock, formatStatus, progress, sessionDurationMs } from '../core/progress'
import { formatStreakLength, streaks } from '../core/streak'
import { archiveHabit, db, deleteHabit, finishSession, getHabit, recordMilestones, restoreHabit, sessionsForHabit, startSession } from '../db/db'
import { useNow } from '../hooks/useNow'

const PER_PERIOD = { daily: 'today', weekly: 'this week', monthly: 'this month' } as const

export function HabitScreen() {
  const habitId = Number(useParams().habitId)
  const navigate = useNavigate()
  const habit = useLiveQuery(() => getHabit(db, habitId), [habitId], null)
  const sessions = useLiveQuery(() => sessionsForHabit(db, habitId), [habitId])
  const running = sessions?.find((s) => s.end === null)
  const now = useNow(running !== undefined)
  const [busy, setBusy] = useState(false)

  const p = habit && sessions ? progress({ targetMinutes: habit.targetMinutes, frequency: habit.frequency, createdAt: habit.createdAt, targets: habit.targets, sessions, now }) : null
  const streak = habit && sessions ? streaks({ targetMinutes: habit.targetMinutes, frequency: habit.frequency, createdAt: habit.createdAt, targets: habit.targets, sessions, now }) : null
  const celebrating = useCelebration(p ? p.completed : null, running !== undefined)

  // Milestones are stored as they are earned, so they are never taken away.
  const stored = habit?.milestones ?? NO_MILESTONES
  const totalMs = sessions ? sessions.reduce((total, s) => total + sessionDurationMs(s, now), 0) : 0
  const milestonesDue = !!streak && !sameMilestones(stored, earnMilestones(stored, { runs: streak.runs, totalMs }))
  const earned = useEarnedMilestones(habitId, milestonesDue)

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
  const archived = !!habit.archivedAt
  const backTo = archived ? '/archived' : '/'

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

  async function act(action: () => Promise<void>) {
    if (busy) return
    setBusy(true)
    try {
      await action()
    } finally {
      setBusy(false)
    }
  }

  const archive = () =>
    act(async () => {
      await archiveHabit(db, habitId, new Date())
      navigate('/', { replace: true })
    })

  const restore = () => act(() => restoreHabit(db, habitId))

  const remove = () =>
    act(async () => {
      const count = sessions.length === 1 ? 'its 1 Session' : `all its ${sessions.length} Sessions`
      if (!window.confirm(`Delete “${habit.name}” and ${count} for good? This can’t be undone.`)) return
      await deleteHabit(db, habitId)
      navigate(backTo, { replace: true })
    })

  return (
    <div className="screen habit-screen">
      <header className="top-bar">
        <Link to={backTo} className="text-button">
          ‹ {archived ? 'Archived' : 'Habits'}
        </Link>
        <h1>{habit.name}</h1>
        <Link to={`/habit/${habitId}/edit`} className="text-button">
          Edit
        </Link>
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
              <dd>{formatStreakLength(streak.best, streak.bestFrequency)}</dd>
            </div>
          </dl>
        )}

        {archived ? (
          <div className="archived-note">
            <p className="muted">This Habit is Archived: it is hidden from the main list, with all its history kept.</p>
            <button type="button" className="start-finish" style={{ background: colour }} onClick={restore} disabled={busy}>
              Restore
            </button>
          </div>
        ) : (
          <button
            type="button"
            className={running ? 'start-finish finish' : 'start-finish'}
            style={running ? undefined : { background: colour }}
            onClick={toggle}
            disabled={busy}
          >
            {running ? 'Finish' : 'Start'}
          </button>
        )}
      </div>

      <HistoryCalendar
        key={habitId}
        input={{ targetMinutes: habit.targetMinutes, frequency: habit.frequency, createdAt: habit.createdAt, targets: habit.targets, sessions, now }}
        colour={colour}
      />

      <MilestoneBoard milestones={habit.milestones} frequency={habit.frequency} colour={colour} />

      <SessionList habitId={habitId} sessions={sessions} now={now} />

      <div className="habit-actions">
        {!archived && (
          <button type="button" className="secondary-button" onClick={archive} disabled={busy}>
            Archive Habit
          </button>
        )}
        <button type="button" className="danger-button" onClick={remove} disabled={busy}>
          Delete Habit
        </button>
      </div>

      {earned.length > 0 ? (
        <div className="celebration milestone-celebration" role="status">
          <div className="celebration-star" aria-hidden="true">
            🏅
          </div>
          <div>Milestone earned!</div>
          {earned.map((m) => (
            <div key={describeMilestone(m, habit.frequency)} className="celebration-detail">
              {describeMilestone(m, habit.frequency)}
            </div>
          ))}
        </div>
      ) : celebrating && (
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

/** Stores newly earned Milestones whenever there are some, and holds them for a moment to celebrate. */
function useEarnedMilestones(habitId: number, due: boolean): EarnedMilestone[] {
  const [earned, setEarned] = useState<EarnedMilestone[]>([])

  useEffect(() => {
    if (!due) return
    recordMilestones(db, habitId, new Date()).then((fresh) => {
      if (fresh.length > 0) setEarned(fresh)
    })
  }, [habitId, due])

  useEffect(() => {
    if (earned.length === 0) return
    const timer = window.setTimeout(() => setEarned([]), 3500)
    return () => window.clearTimeout(timer)
  }, [earned])

  return earned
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
