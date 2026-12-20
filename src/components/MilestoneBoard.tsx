import type { CSSProperties } from 'react'
import type { Frequency } from '../core/frequency'
import { milestoneBoard, NO_MILESTONES, PERIODS, type Milestones } from '../core/milestones'

/** Every Milestone of a Habit: earned ones in its colour with their lifetime count, the rest greyed out. */
export function MilestoneBoard({ milestones, frequency, colour }: { milestones?: Milestones; frequency: Frequency; colour: string }) {
  const board = milestoneBoard(milestones ?? NO_MILESTONES)
  return (
    <section className="milestones" aria-labelledby="milestones-title" style={{ '--habit-colour': colour } as CSSProperties}>
      <h2 id="milestones-title">Milestones</h2>
      <ul className="badge-grid">
        {board.streak.map((b) => (
          <li
            key={`s${b.periods}`}
            className={b.count > 0 ? 'badge earned' : 'badge'}
            aria-label={`${b.periods}-${PERIODS[frequency].slice(0, -1)} Streak: ${b.count > 0 ? `earned ${b.count} ${b.count === 1 ? 'time' : 'times'}` : 'not earned yet'}`}
          >
            <span className="badge-icon" aria-hidden="true">
              🔥
            </span>
            <span className="badge-value">{b.periods}</span>
            <span className="badge-unit">{PERIODS[frequency]}</span>
            {b.count > 0 && <span className="badge-count">×{b.count}</span>}
          </li>
        ))}
        {board.time.map((b) => (
          <li key={`t${b.hours}`} className={b.earned ? 'badge earned' : 'badge'} aria-label={`${b.hours} hours in total: ${b.earned ? 'earned' : 'not earned yet'}`}>
            <span className="badge-icon" aria-hidden="true">
              ⏱
            </span>
            <span className="badge-value">{b.hours} h</span>
            <span className="badge-unit">in total</span>
          </li>
        ))}
      </ul>
    </section>
  )
}

