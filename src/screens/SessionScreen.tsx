import { useLiveQuery } from 'dexie-react-hooks'
import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { formatMinutes } from '../core/habit'
import { draftFromSession, draftsEqual, validateSessionDraft, type SessionDraft } from '../core/sessionDraft'
import { addSession, db, deleteSession, getHabit, getSession, updateSession, type Session } from '../db/db'
import { formatSessionDate, formatSessionTime } from './sessionFormat'

/** Add a Session by hand (`/habit/:habitId/session/new`) or fix a finished one (`/habit/:habitId/session/:sessionId`). */
export function SessionScreen() {
  const params = useParams()
  const habitId = Number(params.habitId)
  const isNew = params.sessionId === 'new'
  const sessionId = Number(params.sessionId)
  const habit = useLiveQuery(() => getHabit(db, habitId), [habitId], null)
  const session = useLiveQuery(() => (isNew ? undefined : getSession(db, sessionId)), [isNew, sessionId], null)
  const back = `/habit/${habitId}`

  if (habit === null || session === null) return <div className="screen" />

  const problem =
    habit === undefined
      ? "This Habit doesn't exist."
      : !isNew && (session === undefined || session.habitId !== habitId)
        ? "This Session doesn't exist."
        : session?.end === null
          ? 'Finish the Session before changing it.'
          : null

  if (problem) {
    return (
      <div className="screen">
        <header className="top-bar">
          <Link to={back} className="text-button">
            ‹ Back
          </Link>
        </header>
        <p className="empty-state">{problem}</p>
      </div>
    )
  }

  return <SessionForm key={session?.id ?? 'new'} habitId={habitId} session={session as Session | undefined} back={back} />
}

function SessionForm({ habitId, session, back }: { habitId: number; session: Session | undefined; back: string }) {
  const navigate = useNavigate()
  const [initial] = useState<SessionDraft>(() => (session?.end ? draftFromSession({ start: session.start, end: session.end }) : defaultDraft(new Date())))
  const [date, setDate] = useState(initial.date)
  const [startTime, setStartTime] = useState(initial.startTime)
  const [hours, setHours] = useState(String(initial.hours))
  const [minutes, setMinutes] = useState(String(initial.minutes))
  const [today] = useState(() => defaultDraft(new Date()).date)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  async function save(event: FormEvent) {
    event.preventDefault()
    if (saving) return
    const draft = { date, startTime, hours: toWholeNumber(hours), minutes: toWholeNumber(minutes) }
    if (session && draftsEqual(draft, initial)) {
      // Unchanged: keep the exact seconds the Session was timed with.
      navigate(back, { replace: true })
      return
    }
    const result = validateSessionDraft(draft, new Date())
    if (!result.ok) {
      setError(result.error)
      return
    }
    setSaving(true)
    try {
      if (session) await updateSession(db, session.id, result.start, result.end)
      else await addSession(db, habitId, result.start, result.end)
      navigate(back, { replace: true })
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Saving failed.')
      setSaving(false)
    }
  }

  async function remove() {
    if (!session?.end || saving) return
    const minutesLong = Math.round((session.end.getTime() - session.start.getTime()) / 60_000)
    const summary = `${formatSessionDate(session.start)}, ${formatSessionTime(session.start)}, ${formatMinutes(minutesLong)}`
    if (!window.confirm(`Delete this Session (${summary})? This can't be undone.`)) return
    setSaving(true)
    try {
      await deleteSession(db, session.id)
      navigate(back, { replace: true })
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Deleting failed.')
      setSaving(false)
    }
  }

  return (
    <form className="screen" onSubmit={save} noValidate>
      <header className="top-bar">
        <Link to={back} className="text-button">
          Cancel
        </Link>
        <h1>{session ? 'Edit Session' : 'Add Session'}</h1>
        <button type="submit" className="text-button strong" disabled={saving}>
          Save
        </button>
      </header>

      <label className="field">
        <span className="field-label">Date</span>
        <input type="date" value={date} max={today} onChange={(e) => setDate(e.target.value)} />
      </label>

      <label className="field">
        <span className="field-label">Start time</span>
        <input type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} />
      </label>

      <fieldset className="field">
        <legend className="field-label">Duration</legend>
        <div className="target-inputs">
          <label>
            <input type="number" inputMode="numeric" min={0} aria-label="Duration hours" value={hours} onChange={(e) => setHours(e.target.value)} />
            <span>h</span>
          </label>
          <label>
            <input
              type="number"
              inputMode="numeric"
              min={0}
              max={59}
              aria-label="Duration minutes"
              value={minutes}
              onChange={(e) => setMinutes(e.target.value)}
            />
            <span>min</span>
          </label>
        </div>
      </fieldset>

      {error && (
        <p className="field-error" role="alert">
          {error}
        </p>
      )}

      {session && (
        <button type="button" className="danger-button" onClick={remove} disabled={saving}>
          Delete Session
        </button>
      )}
    </form>
  )
}

/** A new Session defaults to the 30 minutes just past. */
function defaultDraft(now: Date): SessionDraft {
  const end = new Date(now)
  end.setSeconds(0, 0)
  return draftFromSession({ start: new Date(end.getTime() - 30 * 60_000), end })
}

/** An empty field counts as 0; anything that isn't a whole number fails validation. */
function toWholeNumber(text: string): number {
  return text.trim() === '' ? 0 : Number(text)
}
