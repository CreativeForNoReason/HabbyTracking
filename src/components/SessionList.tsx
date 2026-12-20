import { useState } from 'react'
import { Link } from 'react-router'
import { formatMinutes } from '../core/habit'
import { sessionDurationMs } from '../core/progress'
import type { Session } from '../db/db'
import { formatSessionDate, formatSessionTime } from '../screens/sessionFormat'

const SHOWN_AT_FIRST = 10

/** A Habit's Sessions, most recent first. Finished ones open for editing; the running one can't be changed. */
export function SessionList({ habitId, sessions, now }: { habitId: number; sessions: Session[]; now: Date }) {
  const [showAll, setShowAll] = useState(false)
  const newestFirst = [...sessions].sort((a, b) => b.start.getTime() - a.start.getTime())
  const shown = showAll ? newestFirst : newestFirst.slice(0, SHOWN_AT_FIRST)

  return (
    <section className="session-section" aria-labelledby="sessions-title">
      <div className="section-header">
        <h2 id="sessions-title">Sessions</h2>
        <Link to={`/habit/${habitId}/session/new`} className="text-button">
          + Add
        </Link>
      </div>

      {newestFirst.length === 0 ? (
        <p className="muted small">No Sessions yet. Press Start, or add time you forgot to track.</p>
      ) : (
        <ul className="session-list">
          {shown.map((s) => {
            const when = (
              <span>
                {formatSessionDate(s.start, now)} <span className="muted">· {formatSessionTime(s.start)}</span>
              </span>
            )
            const ms = sessionDurationMs(s, now)
            const length = ms < 60_000 ? '<1 min' : formatMinutes(Math.floor(ms / 60_000))
            return (
              <li key={s.id}>
                {s.end === null ? (
                  <div className="session-row running">
                    {when}
                    <span>
                      <span className="running-dot" aria-hidden="true" /> Running
                    </span>
                  </div>
                ) : (
                  <Link to={`/habit/${habitId}/session/${s.id}`} className="session-row" aria-label={`Edit Session, ${formatSessionDate(s.start, now)} ${formatSessionTime(s.start)}, ${length}`}>
                    {when}
                    <span>
                      {length} <span className="chevron">›</span>
                    </span>
                  </Link>
                )}
              </li>
            )
          })}
        </ul>
      )}

      {!showAll && newestFirst.length > SHOWN_AT_FIRST && (
        <button type="button" className="text-button show-all" onClick={() => setShowAll(true)}>
          Show all {newestFirst.length} Sessions
        </button>
      )}
    </section>
  )
}
