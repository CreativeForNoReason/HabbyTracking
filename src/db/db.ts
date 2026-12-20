import Dexie, { type EntityTable } from 'dexie'
import type { Habit, NewHabit } from '../core/habit'
import { earnMilestones, newlyEarned, NO_MILESTONES, sameMilestones, type EarnedMilestone } from '../core/milestones'
import { sessionDurationMs } from '../core/progress'
import { streaks } from '../core/streak'
import { changeTarget } from '../core/targetHistory'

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

/**
 * Saves an edited Habit. Name and colour change everywhere; a new Target or Frequency applies from the
 * current Period on, and the old one is kept for the Periods before it.
 */
export async function updateHabit(database: HabbyDatabase, id: number, edited: NewHabit, now: Date): Promise<void> {
  await database.transaction('rw', database.habits, async () => {
    const habit = await database.habits.get(id)
    if (!habit) throw new Error("This Habit doesn't exist.")
    const targetChanged = habit.targetMinutes !== edited.targetMinutes || habit.frequency !== edited.frequency
    await database.habits.update(id, {
      name: edited.name,
      colour: edited.colour,
      targetMinutes: edited.targetMinutes,
      frequency: edited.frequency,
      ...(targetChanged ? { targets: changeTarget(habit, edited, now) } : {}),
    })
  })
}

/**
 * Stores any Milestones the Habit has earned by `now` and returns the new ones. Earned Milestones are
 * never taken away, so editing or deleting Sessions later can't lower them.
 */
export async function recordMilestones(database: HabbyDatabase, id: number, now: Date): Promise<EarnedMilestone[]> {
  return database.transaction('rw', database.habits, database.sessions, async () => {
    const habit = await database.habits.get(id)
    if (!habit) return []
    const sessions = await database.sessions.where('habitId').equals(id).toArray()
    const before = habit.milestones ?? NO_MILESTONES
    const after = earnMilestones(before, {
      runs: streaks({ ...habit, sessions, now }).runs,
      totalMs: sessions.reduce((total, s) => total + sessionDurationMs(s, now), 0),
    })
    if (sameMilestones(before, after)) return []
    await database.habits.update(id, { milestones: after })
    return newlyEarned(before, after)
  })
}

/** The Habits on the main list (not Archived), oldest first. */
export async function listHabits(database: HabbyDatabase): Promise<Habit[]> {
  return database.habits.orderBy('createdAt').filter((h) => !h.archivedAt).toArray()
}

/** Archived Habits, most recently Archived first. */
export async function listArchivedHabits(database: HabbyDatabase): Promise<Habit[]> {
  const archived = await database.habits.filter((h) => !!h.archivedAt).toArray()
  return archived.sort((a, b) => b.archivedAt!.getTime() - a.archivedAt!.getTime())
}

/** Hides a Habit from the main list, keeping all its history. A Session running on it is finished first. */
export async function archiveHabit(database: HabbyDatabase, id: number, now: Date): Promise<void> {
  await database.transaction('rw', database.habits, database.sessions, async () => {
    await database.sessions.where('habitId').equals(id).and((s) => s.end === null).modify({ end: now })
    await database.habits.update(id, { archivedAt: now })
  })
}

/** Puts an Archived Habit back on the main list. */
export async function restoreHabit(database: HabbyDatabase, id: number): Promise<void> {
  await database.habits.update(id, { archivedAt: null })
}

/** Removes a Habit and all its Sessions for good, including one still running. */
export async function deleteHabit(database: HabbyDatabase, id: number): Promise<void> {
  await database.transaction('rw', database.habits, database.sessions, async () => {
    await database.sessions.where('habitId').equals(id).delete()
    await database.habits.delete(id)
  })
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

/** The one running Session across all Habits, if any. */
export async function runningSession(database: HabbyDatabase): Promise<Session | undefined> {
  return database.sessions.filter((s) => s.end === null).first()
}

/**
 * Starts a Session on a Habit. Only one Session runs at a time: a Session running on another Habit
 * is finished first, keeping its time. If this Habit is already running, nothing changes.
 * Returns the running Session's id.
 */
export async function startSession(database: HabbyDatabase, habitId: number, now: Date): Promise<number> {
  return database.transaction('rw', database.sessions, async () => {
    const running = await database.sessions.filter((s) => s.end === null).toArray()
    const alreadyRunning = running.find((s) => s.habitId === habitId)
    if (alreadyRunning) return alreadyRunning.id
    await database.sessions.bulkUpdate(running.map((s) => ({ key: s.id, changes: { end: now } })))
    return database.sessions.add({ habitId, start: now, end: null } as Session)
  })
}

/** One Session, or undefined if it no longer exists. */
export async function getSession(database: HabbyDatabase, id: number): Promise<Session | undefined> {
  return database.sessions.get(id)
}

const RUNNING_ERROR = 'Finish the Session before changing it.'

function assertInOrder(start: Date, end: Date): void {
  if (end <= start) throw new Error('A Session must end after it starts.')
}

/** Adds a finished Session by hand, for time that was not timed. Returns its id. */
export async function addSession(database: HabbyDatabase, habitId: number, start: Date, end: Date): Promise<number> {
  assertInOrder(start, end)
  return database.sessions.add({ habitId, start, end } as Session)
}

/** Changes a finished Session's times. The running Session can't be changed until it is finished. */
export async function updateSession(database: HabbyDatabase, id: number, start: Date, end: Date): Promise<void> {
  assertInOrder(start, end)
  await database.transaction('rw', database.sessions, async () => {
    const session = await database.sessions.get(id)
    if (session?.end === null) throw new Error(RUNNING_ERROR)
    await database.sessions.update(id, { start, end })
  })
}

/** Deletes a finished Session. The running Session can't be deleted until it is finished. */
export async function deleteSession(database: HabbyDatabase, id: number): Promise<void> {
  await database.transaction('rw', database.sessions, async () => {
    const session = await database.sessions.get(id)
    if (session?.end === null) throw new Error(RUNNING_ERROR)
    await database.sessions.delete(id)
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
