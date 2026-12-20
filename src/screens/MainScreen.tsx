import { useLiveQuery } from 'dexie-react-hooks'
import { Link } from 'react-router'
import { ProgressBar } from '../components/ProgressBar'
import { GOLD, HABIT_COLOURS, type Habit } from '../core/habit'
import { formatStatus, progress } from '../core/progress'
import { streaks } from '../core/streak'
import { allSessions, db, listArchivedHabits, listHabits, type Session } from '../db/db'
import { useNow } from '../hooks/useNow'

export function MainScreen() {
  const habits = useLiveQuery(() => listHabits(db), [])
  const sessions = useLiveQuery(() => allSessions(db), [])
  const archivedCount = useLiveQuery(async () => (await listArchivedHabits(db)).length, [], 0)
  const now = useNow(sessions?.some((s) => s.end === null) ?? false)

  return (
    <div className="screen">
      <header className="top-bar">
        <h1>Habits</h1>
        <div className="top-bar-actions">
          <Link to="/settings" className="icon-button plain" aria-label="Settings">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="12" cy="12" r="3" />
              <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1.08-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1.08 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h0a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51h0a1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v0a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
            </svg>
          </Link>
          <Link to="/new" className="icon-button" aria-label="New Habit">
            +
          </Link>
        </div>
      </header>

      {habits === undefined || sessions === undefined ? null : habits.length === 0 ? (
        <div className="empty-state">
          <p className="empty-title">No Habits yet</p>
          <p>Create your first Habit: pick something you want to spend time on, and how much.</p>
          <Link to="/new" className="primary-button">
            Create a Habit
          </Link>
        </div>
      ) : (
        <ul className="habit-list">
          {habits.map((habit) => (
            <HabitRow key={habit.id} habit={habit} sessions={sessions.filter((s) => s.habitId === habit.id)} now={now} />
          ))}
        </ul>
      )}

      {archivedCount > 0 && (
        <Link to="/archived" className="text-button archived-link-main">
          Archived ({archivedCount})
        </Link>
      )}
    </div>
  )
}

function HabitRow({ habit, sessions, now }: { habit: Habit; sessions: Session[]; now: Date }) {
  const p = progress({ targetMinutes: habit.targetMinutes, frequency: habit.frequency, createdAt: habit.createdAt, targets: habit.targets, sessions, now })
  const isRunning = sessions.some((s) => s.end === null)
  const { streak } = streaks({ targetMinutes: habit.targetMinutes, frequency: habit.frequency, createdAt: habit.createdAt, targets: habit.targets, sessions, now })
  return (
    <li>
      <Link to={`/habit/${habit.id}`} className="habit-row">
        <div className="habit-row-top">
          <span className="habit-name">
            {isRunning && <span className="running-dot" aria-label="Running" />}
            {habit.name}
          </span>
          <span className="habit-row-right">
            <span className="habit-left" style={p.completed ? { color: GOLD } : undefined}>
              {formatStatus(p)}
            </span>
            <span className="streak-badge" aria-label={`Streak ${streak}`}>
              🔥 {streak}
            </span>
          </span>
        </div>
        <ProgressBar progress={p} colour={HABIT_COLOURS[habit.colour]} label={`${habit.name} Progress`} />
      </Link>
    </li>
  )
}
