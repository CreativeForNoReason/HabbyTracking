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
