import { useState, type CSSProperties } from 'react'
import { calendarMonth, firstCalendarMonth, type CalendarInput } from '../core/historyCalendar'

const WEEKDAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S']

/**
 * The History Calendar: a Monday-first grid of one month's days, starting at the current month,
 * with arrows back to the month the Habit began. Gold days belong to Completed Periods; days in
 * the Habit's colour have time in a Partial one.
 */
export function HistoryCalendar({ input, colour }: { input: CalendarInput; colour: string }) {
  const { now } = input
  const latest = { year: now.getFullYear(), month: now.getMonth() + 1 }
  const earliest = firstCalendarMonth(input)
  const [shown, setShown] = useState(latest)
  // Never show past the current month, e.g. after midnight on the last day of a month.
  const { year, month } = monthIndex(shown) > monthIndex(latest) ? latest : shown

  const days = calendarMonth(input, year, month)
  const leadingBlanks = (days[0].date.getDay() + 6) % 7
  const title = new Date(year, month - 1, 1).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })
  const canGoBack = monthIndex({ year, month }) > monthIndex(earliest)
  const canGoForward = monthIndex({ year, month }) < monthIndex(latest)

  const step = (delta: number) => {
    const d = new Date(year, month - 1 + delta, 1)
    setShown({ year: d.getFullYear(), month: d.getMonth() + 1 })
  }

  return (
    <section className="history" aria-label="History Calendar" style={{ '--habit-colour': colour } as CSSProperties}>
      <div className="history-header">
        <button type="button" className="icon-button plain" onClick={() => step(-1)} disabled={!canGoBack} aria-label="Previous month">
          ‹
        </button>
        <h2>{title}</h2>
        <button type="button" className="icon-button plain" onClick={() => step(1)} disabled={!canGoForward} aria-label="Next month">
          ›
        </button>
      </div>

      <div className="history-grid" role="grid">
        {WEEKDAYS.map((w, i) => (
          <div key={`w${i}`} className="history-weekday" aria-hidden="true">
            {w}
          </div>
        ))}
        {Array.from({ length: leadingBlanks }, (_, i) => (
          <div key={`b${i}`} />
        ))}
        {days.map((day) => (
          <div
            key={day.date.getDate()}
            role="gridcell"
            className={['history-day', day.state, day.isToday ? 'today' : '', day.isFuture ? 'future' : ''].join(' ').trim()}
            aria-label={`${day.date.toLocaleDateString(undefined, { day: 'numeric', month: 'long' })}: ${LABELS[day.state]}`}
          >
            {day.date.getDate()}
          </div>
        ))}
      </div>
    </section>
  )
}

const LABELS = { completed: 'Completed', partial: 'Partial', empty: 'no time' } as const

function monthIndex({ year, month }: { year: number; month: number }): number {
  return year * 12 + month
}
