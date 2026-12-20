/** A Session as typed in by hand: a date, a start time and a duration. */
export interface SessionDraft {
  /** YYYY-MM-DD, as an `<input type="date">` gives it. */
  date: string
  /** HH:MM, as an `<input type="time">` gives it. */
  startTime: string
  hours: number
  minutes: number
}

export type SessionDraftResult = { ok: true; start: Date; end: Date } | { ok: false; error: string }

const MS_PER_MINUTE = 60_000

/** Checks a hand-entered Session: a real date and time, at least 1 minute, and nothing in the future. */
export function validateSessionDraft(draft: SessionDraft, now: Date): SessionDraftResult {
  const start = localDateTime(draft.date, draft.startTime)
  if (!start) return { ok: false, error: 'Pick a date and a start time.' }

  const total = totalMinutes(draft)
  if (total === null || total < 1) return { ok: false, error: 'A Session lasts at least 1 minute.' }

  const end = new Date(start.getTime() + total * MS_PER_MINUTE)
  if (start > now) return { ok: false, error: "A Session can't be in the future." }
  if (end > now) return { ok: false, error: "A Session can't end in the future." }
  return { ok: true, start, end }
}

/** The draft for editing a finished Session. The duration is rounded to the nearest minute. */
export function draftFromSession(session: { start: Date; end: Date }): SessionDraft {
  const s = session.start
  const total = Math.round(Math.max(0, session.end.getTime() - s.getTime()) / MS_PER_MINUTE)
  return {
    date: `${s.getFullYear()}-${pad(s.getMonth() + 1)}-${pad(s.getDate())}`,
    startTime: `${pad(s.getHours())}:${pad(s.getMinutes())}`,
    hours: Math.floor(total / 60),
    minutes: total % 60,
  }
}

/** Whether two drafts describe the same Session (so an unchanged edit can keep the exact times). */
export function draftsEqual(a: SessionDraft, b: SessionDraft): boolean {
  return a.date === b.date && a.startTime === b.startTime && totalMinutes(a) === totalMinutes(b)
}

function totalMinutes(draft: SessionDraft): number | null {
  if (!Number.isInteger(draft.hours) || !Number.isInteger(draft.minutes)) return null
  return draft.hours * 60 + draft.minutes
}

/** A local date and time from form fields, or null if either is missing or impossible (such as 30 February). */
function localDateTime(date: string, time: string): Date | null {
  const d = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date)
  const t = /^(\d{2}):(\d{2})$/.exec(time)
  if (!d || !t) return null
  const [year, month, day, hour, minute] = [d[1], d[2], d[3], t[1], t[2]].map(Number)
  if (hour > 23 || minute > 59) return null
  const result = new Date(year, month - 1, day, hour, minute)
  if (result.getFullYear() !== year || result.getMonth() !== month - 1 || result.getDate() !== day) return null
  return result
}

function pad(n: number): string {
  return String(n).padStart(2, '0')
}
