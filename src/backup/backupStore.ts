import type { HabbyDatabase } from '../db/db'
import { serializeBackup, type BackupData } from './backup'

/** Reads every table into a backup file's text. */
export async function exportBackup(database: HabbyDatabase, now: Date): Promise<string> {
  const data: BackupData = await database.transaction('r', database.habits, database.sessions, async () => ({
    habits: await database.habits.toArray(),
    sessions: await database.sessions.toArray(),
  }))
  return serializeBackup(data, { schemaVersion: database.verno, exportedAt: now })
}

export type ImportResult = { ok: true } | { ok: false; error: string }

/**
 * Replaces everything on the device with a parsed backup, in one transaction: either all of it
 * is replaced or nothing is. Refused while a Session is running, so no timing is lost by accident.
 */
export async function importBackup(database: HabbyDatabase, data: BackupData): Promise<ImportResult> {
  return database.transaction('rw', database.habits, database.sessions, async () => {
    const running = await database.sessions.filter((s) => s.end === null).first()
    if (running) return { ok: false, error: 'Finish the running Session before importing a backup.' }

    await Promise.all([database.habits.clear(), database.sessions.clear()])
    await database.habits.bulkAdd(data.habits)
    await database.sessions.bulkAdd(data.sessions)
    return { ok: true } as const
  })
}
