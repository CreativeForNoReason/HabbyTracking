/** "Sun 20 Dec", with the year added when it isn't this year. */
export function formatSessionDate(date: Date, now = new Date()): string {
  return date.toLocaleDateString(undefined, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: date.getFullYear() === now.getFullYear() ? undefined : 'numeric',
  })
}

/** "09:05", in the phone's own clock style. */
export function formatSessionTime(date: Date): string {
  return date.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })
}
