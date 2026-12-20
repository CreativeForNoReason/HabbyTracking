import type { CSSProperties } from 'react'
import { GOLD } from '../core/habit'
import type { Progress } from '../core/progress'

/** A Period's Progress in the Habit's colour, turning gold when Completed. */
export function ProgressBar({ progress, colour, label, large = false }: { progress: Progress; colour: string; label: string; large?: boolean }) {
  const barColour = progress.completed ? GOLD : colour
  return (
    <div
      className={large ? 'progress large' : 'progress'}
      style={{ '--habit-colour': barColour } as CSSProperties}
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(progress.fraction * 100)}
    >
      <div className="progress-fill" style={{ width: `${progress.fraction * 100}%` }} />
    </div>
  )
}
