import { describe, expect, it } from 'vitest'
import { draftFromSession, draftsEqual, validateSessionDraft } from './sessionDraft'

const at = (y: number, m: number, d: number, h = 0, min = 0, s = 0) => new Date(y, m - 1, d, h, min, s)
const now = at(2026, 12, 20, 15, 0)

describe('Session draft', () => {
  it('turns a date, start time and duration into start and end', () => {
    const r = validateSessionDraft({ date: '2026-12-19', startTime: '23:40', hours: 0, minutes: 40 }, now)
    expect(r).toEqual({ ok: true, start: at(2026, 12, 19, 23, 40), end: at(2026, 12, 20, 0, 20) })
  })

  it('accepts hours and minutes together', () => {
    const r = validateSessionDraft({ date: '2026-12-20', startTime: '09:05', hours: 1, minutes: 30 }, now)
    expect(r).toEqual({ ok: true, start: at(2026, 12, 20, 9, 5), end: at(2026, 12, 20, 10, 35) })
  })

  it('needs at least 1 minute, so a Session never ends before it starts', () => {
    expect(validateSessionDraft({ date: '2026-12-20', startTime: '09:00', hours: 0, minutes: 0 }, now)).toEqual({
      ok: false,
      error: 'A Session lasts at least 1 minute.',
    })
    expect(validateSessionDraft({ date: '2026-12-20', startTime: '09:00', hours: 0, minutes: -5 }, now).ok).toBe(false)
  })

  it('rejects durations that are not whole numbers', () => {
    expect(validateSessionDraft({ date: '2026-12-20', startTime: '09:00', hours: 0.5, minutes: 0 }, now).ok).toBe(false)
    expect(validateSessionDraft({ date: '2026-12-20', startTime: '09:00', hours: Number.NaN, minutes: 10 }, now).ok).toBe(false)
  })

  it('rejects a Session that starts in the future', () => {
    expect(validateSessionDraft({ date: '2026-12-20', startTime: '15:01', hours: 0, minutes: 10 }, now)).toEqual({
      ok: false,
      error: "A Session can't be in the future.",
    })
  })

  it('rejects a Session that would end in the future', () => {
    expect(validateSessionDraft({ date: '2026-12-20', startTime: '14:30', hours: 0, minutes: 31 }, now)).toEqual({
      ok: false,
      error: "A Session can't end in the future.",
    })
    expect(validateSessionDraft({ date: '2026-12-20', startTime: '14:30', hours: 0, minutes: 30 }, now).ok).toBe(true)
  })

  it('rejects a missing or impossible date or time', () => {
    const error = { ok: false, error: 'Pick a date and a start time.' }
    expect(validateSessionDraft({ date: '', startTime: '09:00', hours: 0, minutes: 10 }, now)).toEqual(error)
    expect(validateSessionDraft({ date: '2026-12-20', startTime: '', hours: 0, minutes: 10 }, now)).toEqual(error)
    expect(validateSessionDraft({ date: '2026-02-30', startTime: '09:00', hours: 0, minutes: 10 }, now)).toEqual(error)
    expect(validateSessionDraft({ date: '2026-12-20', startTime: '25:00', hours: 0, minutes: 10 }, now)).toEqual(error)
  })

  it('fills a draft from a finished Session, rounding the duration to the nearest minute', () => {
    const draft = draftFromSession({ start: at(2026, 3, 5, 7, 4, 37), end: at(2026, 3, 5, 8, 40, 10) })
    expect(draft).toEqual({ date: '2026-03-05', startTime: '07:04', hours: 1, minutes: 36 })
  })

  it('tells when a draft was left unchanged, so saving keeps the exact seconds', () => {
    const draft = draftFromSession({ start: at(2026, 3, 5, 7, 4, 37), end: at(2026, 3, 5, 8, 40, 10) })
    expect(draftsEqual(draft, { ...draft })).toBe(true)
    expect(draftsEqual(draft, { ...draft, minutes: 37 })).toBe(false)
    expect(draftsEqual(draft, { ...draft, hours: 0, minutes: 96 })).toBe(true)
  })
})
