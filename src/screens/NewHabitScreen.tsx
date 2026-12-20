import { useNavigate } from 'react-router'
import { HabitForm } from '../components/HabitForm'
import { BLANK_HABIT } from '../core/habit'
import { addHabit, db } from '../db/db'

export function NewHabitScreen() {
  const navigate = useNavigate()
  return (
    <HabitForm
      title="New Habit"
      initial={BLANK_HABIT}
      cancelTo="/"
      onSave={async (habit, now) => {
        await addHabit(db, habit, now)
        navigate('/', { replace: true })
      }}
    />
  )
}
