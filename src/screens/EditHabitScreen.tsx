import { useLiveQuery } from 'dexie-react-hooks'
import { Link, useNavigate, useParams } from 'react-router'
import { HabitForm } from '../components/HabitForm'
import { db, getHabit, updateHabit } from '../db/db'

export function EditHabitScreen() {
  const habitId = Number(useParams().habitId)
  const navigate = useNavigate()
  const habit = useLiveQuery(() => getHabit(db, habitId), [habitId], null)
  const back = `/habit/${habitId}`

  if (habit === null) return <div className="screen" />
  if (habit === undefined) {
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

  return (
    <HabitForm
      key={habit.id}
      title="Edit Habit"
      initial={{ name: habit.name, targetMinutes: habit.targetMinutes, frequency: habit.frequency, colour: habit.colour }}
      cancelTo={back}
      editing
      onSave={async (edited, now) => {
        await updateHabit(db, habitId, edited, now)
        navigate(back, { replace: true })
      }}
    />
  )
}
