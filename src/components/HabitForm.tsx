import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { FREQUENCIES, type Frequency } from '../core/frequency'
import { HABIT_COLOURS, validateNewHabit, type HabitColour, type HabitDraftErrors, type NewHabit } from '../core/habit'

const FREQUENCY_LABELS: Record<Frequency, string> = { daily: 'Daily', weekly: 'Weekly', monthly: 'Monthly' }
const COLOURS = Object.keys(HABIT_COLOURS) as HabitColour[]

const PERIOD_NAMES: Record<Frequency, string> = { daily: 'day', weekly: 'week', monthly: 'month' }


interface HabitFormProps {
  title: string
  initial: NewHabit
  cancelTo: string
  /** Saves the checked Habit; the form stays disabled while it runs. */
  onSave: (habit: NewHabit, now: Date) => Promise<void>
  /** Shown under the Target and Frequency when editing. */
  editing?: boolean
}

/** The New Habit and Edit Habit form: name, Frequency, Target and colour, checked against the Target limits. */
export function HabitForm({ title, initial, cancelTo, onSave, editing = false }: HabitFormProps) {
  const [name, setName] = useState(initial.name)
  const [hours, setHours] = useState(String(Math.floor(initial.targetMinutes / 60)))
  const [minutes, setMinutes] = useState(String(initial.targetMinutes % 60))
  const [frequency, setFrequency] = useState<Frequency>(initial.frequency)
  const [colour, setColour] = useState<HabitColour>(initial.colour)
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
    try {
      await onSave(result.habit, now)
    } finally {
      setSaving(false)
    }
  }

  return (
    <form className="screen" onSubmit={save} noValidate>
      <header className="top-bar">
        <Link to={cancelTo} className="text-button">
          Cancel
        </Link>
        <h1>{title}</h1>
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
          autoFocus={!editing}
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
        <legend className="field-label">Target per {PERIOD_NAMES[frequency]}</legend>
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
        {editing && frequency !== initial.frequency && (
          <span className="field-note">Changing how often starts a new Streak from this {PERIOD_NAMES[frequency]}. Your Best Streak and Sessions are kept.</span>
        )}
        {editing && frequency === initial.frequency && toWholeNumber(hours) * 60 + toWholeNumber(minutes) !== initial.targetMinutes && (
          <span className="field-note">The new Target counts from this {PERIOD_NAMES[frequency]} on. Earlier {PERIOD_NAMES[frequency]}s keep their Target.</span>
        )}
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
