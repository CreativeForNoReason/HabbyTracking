import Dexie, { type EntityTable } from 'dexie'
import type { Habit, NewHabit } from '../core/habit'

/** The app's only database. Named so it never clashes with other apps on the same origin. */
export class HabbyDatabase extends Dexie {
  habits!: EntityTable<Habit, 'id'>

  constructor(name = 'habbytracking') {
    super(name)
    this.version(1).stores({
      habits: '++id, createdAt',
    })
  }
}

export const db = new HabbyDatabase()

export async function addHabit(database: HabbyDatabase, habit: NewHabit, now: Date): Promise<number> {
  return database.habits.add({ ...habit, createdAt: now } as Habit)
}

export async function listHabits(database: HabbyDatabase): Promise<Habit[]> {
  return database.habits.orderBy('createdAt').toArray()
}

/** Asks the browser not to evict our storage when space runs low. Silent: refusal changes nothing. */
export async function requestPersistentStorage(): Promise<void> {
  try {
    if (navigator.storage?.persist && !(await navigator.storage.persisted())) {
      await navigator.storage.persist()
    }
  } catch {
    // Not supported or refused: data still works, just with normal eviction rules.
  }
}
