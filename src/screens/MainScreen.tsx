import { useLiveQuery } from 'dexie-react-hooks'
import type { CSSProperties } from 'react'
import { Link } from 'react-router'
import { formatMinutes, HABIT_COLOURS, type Habit } from '../core/habit'
import { db, listHabits } from '../db/db'

export function MainScreen() {
  const habits = useLiveQuery(() => listHabits(db), [])

  return (
    <div className="screen">
      <header className="top-bar">
        <h1>Habits</h1>
        <Link to="/new" className="icon-button" aria-label="New Habit">
          +
        </Link>
      </header>

      {habits === undefined ? null : habits.length === 0 ? (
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
            <HabitRow key={habit.id} habit={habit} />
          ))}
        </ul>
      )}
    </div>
  )
}

function HabitRow({ habit }: { habit: Habit }) {
  const colour = HABIT_COLOURS[habit.colour]
  // No Sessions exist yet (issue #2), so Progress is always zero.
  const progressFraction = 0
  return (
    <li className="habit-row">
      <div className="habit-row-top">
        <span className="habit-name">{habit.name}</span>
        <span className="habit-left">{formatMinutes(habit.targetMinutes)} to go</span>
      </div>
      <div
        className="progress"
        style={{ '--habit-colour': colour } as CSSProperties}
        role="progressbar"
        aria-label={`${habit.name} Progress`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(progressFraction * 100)}
      >
        <div className="progress-fill" style={{ width: `${progressFraction * 100}%` }} />
      </div>
    </li>
  )
}
