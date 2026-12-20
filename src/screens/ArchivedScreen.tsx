import { useLiveQuery } from 'dexie-react-hooks'
import { Link } from 'react-router'
import { HABIT_COLOURS } from '../core/habit'
import { db, listArchivedHabits, restoreHabit } from '../db/db'
import { formatSessionDate } from './sessionFormat'

/** Archived Habits: open one to see its history, or restore it to the main list. */
export function ArchivedScreen() {
  const habits = useLiveQuery(() => listArchivedHabits(db), [])

  return (
    <div className="screen">
      <header className="top-bar">
        <Link to="/" className="text-button">
          ‹ Habits
        </Link>
        <h1>Archived</h1>
        <span className="top-bar-spacer" />
      </header>

      {habits === undefined ? null : habits.length === 0 ? (
        <p className="empty-state">No Archived Habits.</p>
      ) : (
        <ul className="session-list">
          {habits.map((habit) => (
            <li key={habit.id} className="archived-row">
              <Link to={`/habit/${habit.id}`} className="archived-link">
                <span className="archived-dot" style={{ background: HABIT_COLOURS[habit.colour] }} aria-hidden="true" />
                <span>
                  <span className="habit-name">{habit.name}</span>
                  <span className="muted small archived-date">Archived {formatSessionDate(habit.archivedAt!)}</span>
                </span>
              </Link>
              <button type="button" className="text-button" onClick={() => restoreHabit(db, habit.id)}>
                Restore
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
