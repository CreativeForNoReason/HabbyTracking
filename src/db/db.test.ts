import 'fake-indexeddb/auto'
import { afterEach, describe, expect, it } from 'vitest'
import { HabbyDatabase, addHabit, listHabits } from './db'

let database: HabbyDatabase

afterEach(async () => {
  await database.delete()
})

describe('Habit storage', () => {
  it('keeps created Habits, oldest first, after the database is reopened', async () => {
    database = new HabbyDatabase('test-habits')
    await addHabit(database, { name: 'Read', targetMinutes: 30, frequency: 'daily', colour: 'blue' }, new Date(2026, 11, 20, 9))
    await addHabit(database, { name: 'Run', targetMinutes: 180, frequency: 'weekly', colour: 'green' }, new Date(2026, 11, 20, 10))
    database.close()

    database = new HabbyDatabase('test-habits')
    const habits = await listHabits(database)
    expect(habits.map((h) => h.name)).toEqual(['Read', 'Run'])
    expect(habits[1]).toMatchObject({ targetMinutes: 180, frequency: 'weekly', colour: 'green' })
    expect(habits[0].createdAt).toEqual(new Date(2026, 11, 20, 9))
  })
})
