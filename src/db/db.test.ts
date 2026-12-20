import 'fake-indexeddb/auto'
import { afterEach, describe, expect, it } from 'vitest'
import { HabbyDatabase, addHabit, addSession, archiveHabit, deleteHabit, deleteSession, finishSession, getHabit, getSession, listArchivedHabits, listHabits, restoreHabit, runningSession, sessionsForHabit, startSession, recordMilestones, updateHabit, updateSession } from './db'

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

describe('Archive and Delete', () => {
  const at = (h: number, min = 0) => new Date(2026, 11, 20, h, min)
  const run = { name: 'Run', targetMinutes: 60, frequency: 'weekly' as const, colour: 'green' as const }

  it('archives a Habit: it leaves the main list, keeping its Sessions', async () => {
    database = new HabbyDatabase('test-archive')
    const readId = await addHabit(database, read, at(8))
    const runId = await addHabit(database, run, at(9))
    await addSession(database, readId, at(10), at(10, 30))
    await archiveHabit(database, readId, at(12))

    expect((await listHabits(database)).map((h) => h.id)).toEqual([runId])
    expect((await listArchivedHabits(database)).map((h) => h.id)).toEqual([readId])
    expect(await getHabit(database, readId)).toMatchObject({ archivedAt: at(12) })
    expect(await sessionsForHabit(database, readId)).toHaveLength(1)
  })

  it('restores an archived Habit to the main list, in its original place, with its history', async () => {
    database = new HabbyDatabase('test-restore')
    const readId = await addHabit(database, read, at(8))
    const runId = await addHabit(database, run, at(9))
    await addSession(database, readId, at(10), at(10, 30))
    await archiveHabit(database, readId, at(12))
    await restoreHabit(database, readId)

    expect((await listHabits(database)).map((h) => h.id)).toEqual([readId, runId])
    expect(await listArchivedHabits(database)).toEqual([])
    expect(await sessionsForHabit(database, readId)).toHaveLength(1)
  })

  it('finishes the running Session, keeping its time, before archiving', async () => {
    database = new HabbyDatabase('test-archive-running')
    const readId = await addHabit(database, read, at(8))
    const sessionId = await startSession(database, readId, at(10))
    await archiveHabit(database, readId, at(10, 20))
    expect(await getSession(database, sessionId)).toMatchObject({ start: at(10), end: at(10, 20) })
    expect(await runningSession(database)).toBeUndefined()
  })

  it("leaves another Habit's running Session alone when archiving", async () => {
    database = new HabbyDatabase('test-archive-other-running')
    const readId = await addHabit(database, read, at(8))
    const runId = await addHabit(database, run, at(9))
    const sessionId = await startSession(database, runId, at(10))
    await archiveHabit(database, readId, at(10, 20))
    expect((await runningSession(database))?.id).toBe(sessionId)
  })

  it('deletes a Habit and all its Sessions for good, running or not', async () => {
    database = new HabbyDatabase('test-delete')
    const readId = await addHabit(database, read, at(8))
    const runId = await addHabit(database, run, at(9))
    await addSession(database, readId, at(9), at(9, 30))
    await startSession(database, readId, at(10))
    const kept = await addSession(database, runId, at(11), at(11, 30))
    await deleteHabit(database, readId)

    expect(await getHabit(database, readId)).toBeUndefined()
    expect(await sessionsForHabit(database, readId)).toEqual([])
    expect(await runningSession(database)).toBeUndefined()
    expect((await sessionsForHabit(database, runId)).map((s) => s.id)).toEqual([kept])
  })
})

describe('Editing a Habit', () => {
  const day = (d: number, h = 12) => new Date(2026, 11, d, h)

  it('changes the name and colour, keeping the Target history untouched', async () => {
    database = new HabbyDatabase('test-edit-name')
    const id = await addHabit(database, read, day(1))
    await updateHabit(database, id, { ...read, name: 'Read novels', colour: 'purple' }, day(10))
    const habit = await getHabit(database, id)
    expect(habit).toMatchObject({ name: 'Read novels', colour: 'purple', targetMinutes: 30 })
    expect(habit?.targets).toBeUndefined()
  })

  it('records the old Target when the Target changes', async () => {
    database = new HabbyDatabase('test-edit-target')
    const id = await addHabit(database, read, day(1))
    await updateHabit(database, id, { ...read, targetMinutes: 45 }, day(10))
    const habit = await getHabit(database, id)
    expect(habit).toMatchObject({ targetMinutes: 45, frequency: 'daily' })
    expect(habit?.targets).toEqual([
      { from: day(1), targetMinutes: 30, frequency: 'daily' },
      { from: day(10, 0), targetMinutes: 45, frequency: 'daily' },
    ])
  })

  it('keeps Sessions when the Frequency changes', async () => {
    database = new HabbyDatabase('test-edit-frequency')
    const id = await addHabit(database, read, day(1))
    await addSession(database, id, day(2, 9), day(2, 10))
    await updateHabit(database, id, { ...read, targetMinutes: 120, frequency: 'weekly' }, day(10))
    expect(await sessionsForHabit(database, id)).toHaveLength(1)
    expect((await getHabit(database, id))?.frequency).toBe('weekly')
  })
})

describe('Milestones', () => {
  const day = (d: number, h = 12) => new Date(2026, 11, d, h)

  it('stores each Milestone once it is earned, and names the new ones', async () => {
    database = new HabbyDatabase('test-milestones')
    const id = await addHabit(database, read, day(1, 8))
    for (let d = 1; d <= 6; d++) await addSession(database, id, day(d, 9), day(d, 10))
    expect(await recordMilestones(database, id, day(6, 20))).toEqual([])
    await addSession(database, id, day(7, 9), day(7, 10))
    expect(await recordMilestones(database, id, day(7, 20))).toEqual([{ kind: 'streak', periods: 7, count: 1 }])
    expect(await recordMilestones(database, id, day(7, 21))).toEqual([])
  })

  it('keeps earned Milestones when Sessions are deleted', async () => {
    database = new HabbyDatabase('test-milestones-kept')
    const id = await addHabit(database, read, day(1, 8))
    for (let d = 1; d <= 7; d++) await addSession(database, id, day(d, 9), day(d, 11))
    await addSession(database, id, day(7, 12), day(7, 16))
    await recordMilestones(database, id, day(7, 20))
    for (const s of await sessionsForHabit(database, id)) await deleteSession(database, s.id)
    await recordMilestones(database, id, day(7, 21))
    expect((await getHabit(database, id))?.milestones).toEqual({ streaks: [{ periods: 7, frequency: 'daily', from: day(1, 0), to: day(8, 0) }], hours: [10] })
  })
})
