import { useLiveQuery } from 'dexie-react-hooks'
import { Link, Outlet, useMatch } from 'react-router'
import { HABIT_COLOURS } from '../core/habit'
import { formatClock, sessionDurationMs } from '../core/progress'
import { db, getHabit, runningSession } from '../db/db'
import { useNow } from '../hooks/useNow'

/** Wraps every screen, and shows the running Session's bar on all of them except that Habit's own screen. */
export function AppShell() {
  const running = useLiveQuery(async () => {
    const session = await runningSession(db)
    if (!session) return null
    const habit = await getHabit(db, session.habitId)
    return habit ? { session, habit } : null
  }, [])
  const habitMatch = useMatch('/habit/:habitId')
  const onRunningHabitScreen = running != null && habitMatch?.params.habitId === String(running.habit.id)
  const showBar = running != null && !onRunningHabitScreen

  return (
    <div className={showBar ? 'app-shell with-running-bar' : 'app-shell'}>
      <Outlet />
      {showBar && <RunningBar habitId={running.habit.id} name={running.habit.name} colour={HABIT_COLOURS[running.habit.colour]} start={running.session.start} />}
    </div>
  )
}

function RunningBar({ habitId, name, colour, start }: { habitId: number; name: string; colour: string; start: Date }) {
  const now = useNow(true)
  return (
    <Link to={`/habit/${habitId}`} className="running-bar" aria-label={`${name} is running. Open it.`}>
      <span className="running-bar-dot" style={{ background: colour }} aria-hidden="true" />
      <span className="running-bar-name">{name}</span>
      <span className="running-bar-time" role="timer">
        {formatClock(sessionDurationMs({ start, end: null }, now))}
      </span>
      <span className="running-bar-chevron" aria-hidden="true">
        ›
      </span>
    </Link>
  )
}
