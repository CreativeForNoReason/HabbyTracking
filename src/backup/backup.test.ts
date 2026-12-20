import { describe, expect, it } from 'vitest'
import { parseBackup, serializeBackup, type BackupData } from './backup'

const data: BackupData = {
  habits: [{ id: 1, name: 'Read', targetMinutes: 30, frequency: 'daily', colour: 'blue', createdAt: new Date(2026, 11, 20, 9) }],
  sessions: [
    { id: 1, habitId: 1, start: new Date(2026, 11, 20, 10), end: new Date(2026, 11, 20, 10, 25) },
    { id: 2, habitId: 1, start: new Date(2026, 11, 20, 18), end: null },
  ],
}
const exportedAt = new Date(2026, 11, 20, 19)

describe('Backup file', () => {
  it('round-trips every table, keeping dates as dates', () => {
    const text = serializeBackup(data, { schemaVersion: 2, exportedAt })
    const result = parseBackup(text, 2)
    expect(result).toEqual({ ok: true, data, exportedAt })
  })

  it('records the app, the format and the schema version', () => {
    const file = JSON.parse(serializeBackup(data, { schemaVersion: 2, exportedAt }))
    expect(file).toMatchObject({ app: 'HabbyTracking', format: 1, schemaVersion: 2 })
  })

  it('rejects text that is not JSON, or JSON from something else', () => {
    expect(parseBackup('not json', 2)).toMatchObject({ ok: false })
    expect(parseBackup('{"hello": "world"}', 2)).toMatchObject({ ok: false })
    expect(parseBackup('[]', 2)).toMatchObject({ ok: false })
  })

  it('rejects a backup made by a newer version of the app', () => {
    const text = serializeBackup(data, { schemaVersion: 3, exportedAt })
    expect(parseBackup(text, 2)).toMatchObject({ ok: false, error: expect.stringMatching(/newer/) })
  })

  it('accepts an older backup that lacks tables added later, treating them as empty', () => {
    const text = serializeBackup({ habits: data.habits } as BackupData, { schemaVersion: 1, exportedAt })
    expect(parseBackup(text, 2)).toMatchObject({ ok: true, data: { habits: data.habits, sessions: [] } })
  })

  it('rejects rows that are malformed', () => {
    const badHabit = { ...data, habits: [{ ...data.habits[0], frequency: 'yearly' }] } as unknown as BackupData
    expect(parseBackup(serializeBackup(badHabit, { schemaVersion: 2, exportedAt }), 2)).toMatchObject({ ok: false })

    const badSession = { ...data, sessions: [{ id: 1, habitId: 1, start: 'yesterday', end: null }] } as unknown as BackupData
    expect(parseBackup(serializeBackup(badSession, { schemaVersion: 2, exportedAt }), 2)).toMatchObject({ ok: false })
  })

  it('rejects Sessions that belong to no Habit', () => {
    const orphan = { ...data, sessions: [{ ...data.sessions[0], habitId: 99 }] }
    expect(parseBackup(serializeBackup(orphan, { schemaVersion: 2, exportedAt }), 2)).toMatchObject({ ok: false })
  })

  it('rejects more than one running Session', () => {
    const twoRunning = { ...data, sessions: [{ ...data.sessions[1], id: 3 }, data.sessions[1]] }
    expect(parseBackup(serializeBackup(twoRunning, { schemaVersion: 2, exportedAt }), 2)).toMatchObject({ ok: false })
  })
})

describe('Archived Habits in a backup', () => {
  it('keep their archive date through Export and Import', async () => {
    const { parseBackup, serializeBackup } = await import('./backup')
    const habit = { id: 1, name: 'Read', targetMinutes: 30, frequency: 'daily' as const, colour: 'blue' as const, createdAt: new Date(2026, 11, 1), archivedAt: new Date(2026, 11, 20, 12) }
    const text = serializeBackup({ habits: [habit], sessions: [] }, { schemaVersion: 2, exportedAt: new Date(2026, 11, 20, 13) })
    const parsed = parseBackup(text, 2)
    expect(parsed.ok && parsed.data.habits[0].archivedAt).toEqual(new Date(2026, 11, 20, 12))
  })

  it('rejects a damaged archive date', async () => {
    const { parseBackup, serializeBackup } = await import('./backup')
    const habit = { id: 1, name: 'Read', targetMinutes: 30, frequency: 'daily' as const, colour: 'blue' as const, createdAt: new Date(2026, 11, 1), archivedAt: 'yesterday' as unknown as Date }
    const text = serializeBackup({ habits: [habit], sessions: [] }, { schemaVersion: 2, exportedAt: new Date(2026, 11, 20, 13) })
    expect(parseBackup(text, 2).ok).toBe(false)
  })
})

describe('Target history in a backup', () => {
  const base = { id: 1, name: 'Read', targetMinutes: 45, frequency: 'daily' as const, colour: 'blue' as const, createdAt: new Date(2026, 11, 1) }
  const targets = [
    { from: new Date(2026, 11, 1), targetMinutes: 30, frequency: 'daily' as const },
    { from: new Date(2026, 11, 10), targetMinutes: 45, frequency: 'daily' as const },
  ]

  it('is kept through Export and Import', async () => {
    const { parseBackup, serializeBackup } = await import('./backup')
    const text = serializeBackup({ habits: [{ ...base, targets }], sessions: [] }, { schemaVersion: 2, exportedAt: new Date(2026, 11, 20) })
    const parsed = parseBackup(text, 2)
    expect(parsed.ok && parsed.data.habits[0].targets).toEqual(targets)
  })

  it('is rejected when damaged', async () => {
    const { parseBackup, serializeBackup } = await import('./backup')
    const damaged = [{ from: 'soon', targetMinutes: 0, frequency: 'hourly' }] as unknown as typeof targets
    const text = serializeBackup({ habits: [{ ...base, targets: damaged }], sessions: [] }, { schemaVersion: 2, exportedAt: new Date(2026, 11, 20) })
    expect(parseBackup(text, 2).ok).toBe(false)
  })
})

describe('Milestones in a backup', () => {
  const base = { id: 1, name: 'Read', targetMinutes: 30, frequency: 'daily' as const, colour: 'blue' as const, createdAt: new Date(2026, 11, 1) }
  const milestones = { streaks: [{ periods: 7, frequency: 'daily' as const, from: new Date(2026, 11, 1), to: new Date(2026, 11, 8) }], hours: [10, 50] }
  const file = (m: unknown) => serializeBackup({ habits: [{ ...base, milestones: m as typeof milestones }], sessions: [] }, { schemaVersion: 2, exportedAt: new Date(2026, 11, 20) })

  it('are kept through Export and Import', () => {
    const parsed = parseBackup(file(milestones), 2)
    expect(parsed.ok && parsed.data.habits[0].milestones).toEqual(milestones)
  })

  it('are rejected when damaged', () => {
    expect(parseBackup(file({ streaks: [{ periods: 8, frequency: 'daily', from: new Date(2026, 11, 1), to: new Date(2026, 11, 9) }], hours: [] }), 2).ok).toBe(false)
    expect(parseBackup(file({ streaks: [], hours: [11] }), 2).ok).toBe(false)
  })
})
