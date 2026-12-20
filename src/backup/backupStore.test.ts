import 'fake-indexeddb/auto'
import { afterEach, describe, expect, it } from 'vitest'
import { addHabit, finishSession, HabbyDatabase, listHabits, startSession } from '../db/db'
import { parseBackup } from './backup'
import { exportBackup, importBackup } from './backupStore'

const databases: HabbyDatabase[] = []
const open = (name: string) => {
  const database = new HabbyDatabase(name)
  databases.push(database)
  return database
}

afterEach(async () => {
  await Promise.all(databases.splice(0).map((d) => d.delete()))
})

const read = { name: 'Read', targetMinutes: 30, frequency: 'daily' as const, colour: 'blue' as const }

async function seed(database: HabbyDatabase) {
  const habitId = await addHabit(database, read, new Date(2026, 11, 20, 9))
  const sessionId = await startSession(database, habitId, new Date(2026, 11, 20, 10))
  await finishSession(database, sessionId, new Date(2026, 11, 20, 10, 25))
  return habitId
}

describe('Export and Import', () => {
  it('restores the same Habits and Sessions on a fresh install', async () => {
    const phone = open('test-export-source')
    await seed(phone)
    const text = await exportBackup(phone, new Date(2026, 11, 20, 19))

    const freshInstall = open('test-export-target')
    const parsed = parseBackup(text, freshInstall.verno)
    if (!parsed.ok) throw new Error(parsed.error)
    expect(await importBackup(freshInstall, parsed.data)).toEqual({ ok: true })

    expect(await freshInstall.habits.toArray()).toEqual(await phone.habits.toArray())
    expect(await freshInstall.sessions.toArray()).toEqual(await phone.sessions.toArray())
  })

  it('replaces everything on the device instead of merging', async () => {
    const source = open('test-replace-source')
    await seed(source)
    const parsed = parseBackup(await exportBackup(source, new Date()), source.verno)
    if (!parsed.ok) throw new Error(parsed.error)

    const target = open('test-replace-target')
    await addHabit(target, { ...read, name: 'Old Habit' }, new Date(2026, 11, 1))
    await addHabit(target, { ...read, name: 'Another old Habit' }, new Date(2026, 11, 2))
    await importBackup(target, parsed.data)

    expect((await listHabits(target)).map((h) => h.name)).toEqual(['Read'])
  })

  it('refuses to import while a Session is running, changing nothing', async () => {
    const source = open('test-running-source')
    await seed(source)
    const parsed = parseBackup(await exportBackup(source, new Date()), source.verno)
    if (!parsed.ok) throw new Error(parsed.error)

    const target = open('test-running-target')
    const habitId = await addHabit(target, { ...read, name: 'Busy' }, new Date(2026, 11, 1))
    await startSession(target, habitId, new Date(2026, 11, 20, 12))

    expect(await importBackup(target, parsed.data)).toMatchObject({ ok: false })
    expect((await listHabits(target)).map((h) => h.name)).toEqual(['Busy'])
  })

  it('keeps ids, so new Habits added after an Import never clash', async () => {
    const source = open('test-ids-source')
    await seed(source)
    await addHabit(source, { ...read, name: 'Second' }, new Date(2026, 11, 20, 11))
    const parsed = parseBackup(await exportBackup(source, new Date()), source.verno)
    if (!parsed.ok) throw new Error(parsed.error)

    const target = open('test-ids-target')
    await importBackup(target, parsed.data)
    const newId = await addHabit(target, { ...read, name: 'Third' }, new Date(2026, 11, 21))
    expect(newId).toBeGreaterThan(Math.max(...parsed.data.habits.map((h) => h.id)))
  })
})
