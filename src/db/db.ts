import Dexie, { type EntityTable } from 'dexie'
import type { Habit, NewHabit } from '../core/habit'

/** One stretch of timed work on a Habit. `end` is null while it is running. */
export interface Session {
  id: number
  habitId: number
  start: Date
  end: Date | null
}

/** The app's only database. Named so it never clashes with other apps on the same origin. */
export class HabbyDatabase extends Dexie {
  habits!: EntityTable<Habit, 'id'>
  sessions!: EntityTable<Session, 'id'>

  constructor(name = 'habbytracking') {
    super(name)
    this.version(1).stores({
      habits: '++id, createdAt',
    })
    this.version(2).stores({
      sessions: '++id, habitId, start',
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

export async function getHabit(database: HabbyDatabase, id: number): Promise<Habit | undefined> {
  return database.habits.get(id)
}

export async function sessionsForHabit(database: HabbyDatabase, habitId: number): Promise<Session[]> {
  return database.sessions.where('habitId').equals(habitId).sortBy('start')
}

export async function allSessions(database: HabbyDatabase): Promise<Session[]> {
  return database.sessions.orderBy('start').toArray()
}

/** Starts a Session on a Habit, unless one is already running on it. Returns the running Session's id. */
export async function startSession(database: HabbyDatabase, habitId: number, now: Date): Promise<number> {
  return database.transaction('rw', database.sessions, async () => {
    const running = (await sessionsForHabit(database, habitId)).find((s) => s.end === null)
    if (running) return running.id
    return database.sessions.add({ habitId, start: now, end: null } as Session)
  })
}

/** Finishes a running Session, keeping its time. Does nothing if it has already finished. */
export async function finishSession(database: HabbyDatabase, sessionId: number, now: Date): Promise<void> {
  await database.sessions.where('id').equals(sessionId).and((s) => s.end === null).modify({ end: now })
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
