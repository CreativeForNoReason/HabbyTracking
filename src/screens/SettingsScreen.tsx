import { useRef, useState, type ChangeEvent } from 'react'
import { Link } from 'react-router'
import { parseBackup } from '../backup/backup'
import { exportBackup, importBackup } from '../backup/backupStore'
import { db, runningSession } from '../db/db'

type Message = { kind: 'info' | 'error'; text: string } | null

export function SettingsScreen() {
  const fileInput = useRef<HTMLInputElement>(null)
  const [message, setMessage] = useState<Message>(null)
  const [busy, setBusy] = useState(false)

  async function exportData() {
    setBusy(true)
    setMessage(null)
    try {
      const now = new Date()
      const text = await exportBackup(db, now)
      const file = new File([text], `habbytracking-backup-${dateStamp(now)}.json`, { type: 'application/json' })
      if (navigator.canShare?.({ files: [file] })) {
        // On iPhone this opens the share sheet: "Save to Files", AirDrop, Mail…
        await navigator.share({ files: [file], title: 'HabbyTracking backup' })
      } else {
        download(file)
      }
    } catch (error) {
      if (!(error instanceof DOMException && error.name === 'AbortError')) {
        setMessage({ kind: 'error', text: "The backup couldn't be exported. Please try again." })
      }
    } finally {
      setBusy(false)
    }
  }

  async function importData(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = '' // Allow picking the same file again.
    if (!file) return
    setBusy(true)
    setMessage(null)
    try {
      if (await runningSession(db)) {
        setMessage({ kind: 'error', text: 'Finish the running Session before importing a backup.' })
        return
      }
      const parsed = parseBackup(await file.text(), db.verno)
      if (!parsed.ok) {
        setMessage({ kind: 'error', text: parsed.error })
        return
      }
      const { habits, sessions } = parsed.data
      const from = Number.isNaN(parsed.exportedAt.getTime()) ? '' : ` from ${parsed.exportedAt.toLocaleString()}`
      const confirmed = window.confirm(
        `Replace everything on this device with the backup${from}?\n\n` +
          `It has ${count(habits.length, 'Habit')} and ${count(sessions.length, 'Session')}. ` +
          `All Habits and Sessions on this device now will be removed. This can't be undone.`,
      )
      if (!confirmed) return
      const result = await importBackup(db, parsed.data)
      setMessage(
        result.ok
          ? { kind: 'info', text: `Imported ${count(habits.length, 'Habit')} and ${count(sessions.length, 'Session')}.` }
          : { kind: 'error', text: result.error },
      )
    } catch {
      setMessage({ kind: 'error', text: "The backup couldn't be read. Nothing was changed." })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="screen">
      <header className="top-bar">
        <Link to="/" className="text-button">
          ‹ Habits
        </Link>
        <h1 className="small-title">Settings</h1>
        <span className="top-bar-spacer" />
      </header>

      <section className="card">
        <h2>Backup</h2>
        <p className="muted">
          Your Habits and Sessions are kept only on this device. Export a backup now and then, and keep it somewhere safe,
          such as Files or iCloud Drive.
        </p>
        <div className="button-row">
          <button type="button" className="secondary-button" onClick={exportData} disabled={busy}>
            Export backup
          </button>
          <button type="button" className="secondary-button" onClick={() => fileInput.current?.click()} disabled={busy}>
            Import backup…
          </button>
        </div>
        <p className="muted small">Importing replaces everything on this device with the backup.</p>
        <input ref={fileInput} type="file" accept="application/json,.json" onChange={importData} hidden />
        {message && (
          <p className={message.kind === 'error' ? 'field-error' : 'success'} role="status">
            {message.text}
          </p>
        )}
      </section>
    </div>
  )
}

function download(file: File) {
  const url = URL.createObjectURL(file)
  const link = document.createElement('a')
  link.href = url
  link.download = file.name
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function dateStamp(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

function count(n: number, noun: string): string {
  return `${n} ${noun}${n === 1 ? '' : 's'}`
}
