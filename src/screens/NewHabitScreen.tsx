import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { FREQUENCIES, type Frequency } from '../core/frequency'
import { HABIT_COLOURS, validateNewHabit, type HabitColour, type HabitDraftErrors } from '../core/habit'
import { addHabit, db } from '../db/db'

const FREQUENCY_LABELS: Record<Frequency, string> = { daily: 'Daily', weekly: 'Weekly', monthly: 'Monthly' }
const COLOURS = Object.keys(HABIT_COLOURS) as HabitColour[]

export function NewHabitScreen() {
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [hours, setHours] = useState('0')
  const [minutes, setMinutes] = useState('30')
  const [frequency, setFrequency] = useState<Frequency>('daily')
  const [colour, setColour] = useState<HabitColour>('blue')
  const [errors, setErrors] = useState<HabitDraftErrors>({})
  const [saving, setSaving] = useState(false)

  async function save(event: FormEvent) {
    event.preventDefault()
    if (saving) return
    const now = new Date()
    const result = validateNewHabit(
      { name, hours: toWholeNumber(hours), minutes: toWholeNumber(minutes), frequency, colour },
      now,
    )
    if (!result.ok) {
      setErrors(result.errors)
      return
    }
    setSaving(true)
    await addHabit(db, result.habit, now)
    navigate('/', { replace: true })
  }

  return (
    <form className="screen" onSubmit={save} noValidate>
      <header className="top-bar">
        <Link to="/" className="text-button">
          Cancel
        </Link>
        <h1>New Habit</h1>
        <button type="submit" className="text-button strong" disabled={saving}>
          Save
        </button>
      </header>

      <label className="field">
        <span className="field-label">Name</span>
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Practice guitar"
          autoFocus
          enterKeyHint="done"
          aria-invalid={errors.name ? true : undefined}
        />
        {errors.name && <span className="field-error">{errors.name}</span>}
      </label>

      <fieldset className="field">
        <legend className="field-label">Frequency</legend>
        <div className="segmented">
          {FREQUENCIES.map((f) => (
            <button
              key={f}
              type="button"
              className={f === frequency ? 'selected' : undefined}
              aria-pressed={f === frequency}
              onClick={() => setFrequency(f)}
            >
              {FREQUENCY_LABELS[f]}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset className="field">
        <legend className="field-label">Target per {frequency === 'daily' ? 'day' : frequency === 'weekly' ? 'week' : 'month'}</legend>
        <div className="target-inputs">
          <label>
            <input
              type="number"
              inputMode="numeric"
              min={0}
              aria-label="Target hours"
              value={hours}
              onChange={(e) => setHours(e.target.value)}
              aria-invalid={errors.target ? true : undefined}
            />
            <span>h</span>
          </label>
          <label>
            <input
              type="number"
              inputMode="numeric"
              min={0}
              max={59}
              aria-label="Target minutes"
              value={minutes}
              onChange={(e) => setMinutes(e.target.value)}
              aria-invalid={errors.target ? true : undefined}
            />
            <span>min</span>
          </label>
        </div>
        {errors.target && <span className="field-error">{errors.target}</span>}
      </fieldset>

      <fieldset className="field">
        <legend className="field-label">Colour</legend>
        <div className="swatches">
          {COLOURS.map((c) => (
            <button
              key={c}
              type="button"
              className={c === colour ? 'swatch selected' : 'swatch'}
              style={{ background: HABIT_COLOURS[c] }}
              aria-label={c}
              aria-pressed={c === colour}
              onClick={() => setColour(c)}
            />
          ))}
        </div>
      </fieldset>
    </form>
  )
}

/** An empty field counts as 0; anything that isn't a whole number fails validation. */
function toWholeNumber(text: string): number {
  return text.trim() === '' ? 0 : Number(text)
}
