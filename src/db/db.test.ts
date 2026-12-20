import 'fake-indexeddb/auto'
import { afterEach, describe, expect, it } from 'vitest'
import { HabbyDatabase, addHabit, addSession, deleteSession, finishSession, getSession, listHabits, runningSession, sessionsForHabit, startSession, updateSession } from './db'

let database: HabbyDatabase

afterEach(async () => {
  await database.delete()
})

const read = { name: 'Read', targetMinutes: 30, frequency: 'daily' as const, colour: 'blue' as const }

describe('Habit storage', () => {
  it('keeps created Habits, oldest first, after the database is reopened', async () => {
    database = new HabbyDatabase('test-habits')
    await addHabit(database, read, new Date(2026, 11, 20, 9))
    await addHabit(database, { name: 'Run', targetMinutes: 180, frequency: 'weekly', colour: 'green' }, new Date(2026, 11, 20, 10))
    database.close()

    database = new HabbyDatabase('test-habits')
    const habits = await listHabits(database)
    expect(habits.map((h) => h.name)).toEqual(['Read', 'Run'])
    expect(habits[1]).toMatchObject({ targetMinutes: 180, frequency: 'weekly', colour: 'green' })
    expect(habits[0].createdAt).toEqual(new Date(2026, 11, 20, 9))
  })
})

describe('Session storage', () => {
  it('starts a Session, keeps it running across a reopen, and finishes it', async () => {
    database = new HabbyDatabase('test-sessions')
    const habitId = await addHabit(database, read, new Date(2026, 11, 20, 9))
    const sessionId = await startSession(database, habitId, new Date(2026, 11, 20, 10))
    database.close()

    database = new HabbyDatabase('test-sessions')
    expect(await sessionsForHabit(database, habitId)).toEqual([
      { id: sessionId, habitId, start: new Date(2026, 11, 20, 10), end: null },
    ])

    await finishSession(database, sessionId, new Date(2026, 11, 20, 10, 25))
    expect((await sessionsForHabit(database, habitId))[0].end).toEqual(new Date(2026, 11, 20, 10, 25))
  })

  it('does not start a second Session on a Habit that is already running', async () => {
    database = new HabbyDatabase('test-double-start')
    const habitId = await addHabit(database, read, new Date(2026, 11, 20, 9))
    const first = await startSession(database, habitId, new Date(2026, 11, 20, 10))
    const second = await startSession(database, habitId, new Date(2026, 11, 20, 10, 5))
    expect(second).toBe(first)
    expect(await sessionsForHabit(database, habitId)).toHaveLength(1)
  })

  it("starting another Habit finishes the running Session, keeping its time", async () => {
    database = new HabbyDatabase('test-one-at-a-time')
    const a = await addHabit(database, read, new Date(2026, 11, 20, 9))
    const b = await addHabit(database, { ...read, name: 'Write' }, new Date(2026, 11, 20, 9))
    await startSession(database, a, new Date(2026, 11, 20, 10))
    await startSession(database, b, new Date(2026, 11, 20, 10, 30))

    expect((await sessionsForHabit(database, a))[0]).toMatchObject({ start: new Date(2026, 11, 20, 10), end: new Date(2026, 11, 20, 10, 30) })
    expect((await sessionsForHabit(database, b))[0]).toMatchObject({ start: new Date(2026, 11, 20, 10, 30), end: null })
    expect(await runningSession(database)).toMatchObject({ habitId: b })
  })

  it('has no running Session when everything is finished', async () => {
    database = new HabbyDatabase('test-none-running')
    const a = await addHabit(database, read, new Date(2026, 11, 20, 9))
    const id = await startSession(database, a, new Date(2026, 11, 20, 10))
    await finishSession(database, id, new Date(2026, 11, 20, 10, 5))
    expect(await runningSession(database)).toBeUndefined()
  })

  it('finishing twice keeps the first end time', async () => {
    database = new HabbyDatabase('test-double-finish')
    const habitId = await addHabit(database, read, new Date(2026, 11, 20, 9))
    const id = await startSession(database, habitId, new Date(2026, 11, 20, 10))
    await finishSession(database, id, new Date(2026, 11, 20, 10, 20))
    await finishSession(database, id, new Date(2026, 11, 20, 11))
    expect((await sessionsForHabit(database, habitId))[0].end).toEqual(new Date(2026, 11, 20, 10, 20))
  })
})

describe('Fixing time by hand', () => {
  const at = (h: number, min = 0) => new Date(2026, 11, 20, h, min)

  it('adds a finished Session to a Habit', async () => {
    database = new HabbyDatabase('test-manual-add')
    const habitId = await addHabit(database, read, at(8))
    const id = await addSession(database, habitId, at(9), at(9, 30))
    expect(await getSession(database, id)).toEqual({ id, habitId, start: at(9), end: at(9, 30) })
    expect(await runningSession(database)).toBeUndefined()
  })

  it('adds a Session while another runs, leaving the running one alone', async () => {
    database = new HabbyDatabase('test-manual-add-running')
    const habitId = await addHabit(database, read, at(8))
    const runningId = await startSession(database, habitId, at(14))
    await addSession(database, habitId, at(9), at(9, 30))
    expect((await runningSession(database))?.id).toBe(runningId)
  })

  it('edits a finished Session', async () => {
    database = new HabbyDatabase('test-manual-edit')
    const habitId = await addHabit(database, read, at(8))
    const id = await addSession(database, habitId, at(9), at(9, 30))
    await updateSession(database, id, at(10), at(10, 45))
    expect(await getSession(database, id)).toMatchObject({ start: at(10), end: at(10, 45) })
  })

  it('deletes a finished Session', async () => {
    database = new HabbyDatabase('test-manual-delete')
    const habitId = await addHabit(database, read, at(8))
    const keep = await addSession(database, habitId, at(9), at(9, 30))
    const gone = await addSession(database, habitId, at(11), at(11, 30))
    await deleteSession(database, gone)
    expect((await sessionsForHabit(database, habitId)).map((s) => s.id)).toEqual([keep])
  })

  it("refuses to edit or delete the running Session", async () => {
    database = new HabbyDatabase('test-manual-running')
    const habitId = await addHabit(database, read, at(8))
    const id = await startSession(database, habitId, at(9))
    await expect(updateSession(database, id, at(8), at(8, 30))).rejects.toThrow('Finish the Session before changing it.')
    await expect(deleteSession(database, id)).rejects.toThrow('Finish the Session before changing it.')
    expect(await getSession(database, id)).toMatchObject({ start: at(9), end: null })
  })

  it('refuses a Session that ends before it starts', async () => {
    database = new HabbyDatabase('test-manual-backwards')
    const habitId = await addHabit(database, read, at(8))
    await expect(addSession(database, habitId, at(10), at(9))).rejects.toThrow()
    const id = await addSession(database, habitId, at(9), at(9, 30))
    await expect(updateSession(database, id, at(10), at(9))).rejects.toThrow()
  })
})
