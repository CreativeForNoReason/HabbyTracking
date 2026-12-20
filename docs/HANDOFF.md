# Handoff: Habits Tracker PWA

Written on 2026-12-20, at the end of the session that designed this app and built a first Swift version of it.
It is for the next session (human or agent) to pick up from without the old conversation.

## Where this came from

The app was first designed and partly built as a native SwiftUI iPhone app:
**SimpleTimer**, on GitHub at [CreativeForNoReason/SimpleTimer](https://github.com/CreativeForNoReason/SimpleTimer) (private).
That project is **left as it is**: don't change it. It is a reference only.

We moved to a web app because:

- The user develops on **Windows** and has an **iPhone 15**, but **no Mac**. A Swift app can't be built,
  run or simulated without Xcode on macOS, so the Swift screens were never even compiled.
- A **PWA** (a web app added to the iPhone Home Screen from Safari) can be built and tried entirely
  from Windows, installs with no Apple Developer account, and suits this app: local data, a timer,
  progress bars and a calendar.

What was decided **is platform-independent and still holds**: the glossary in `CONTEXT.md` and every
design decision below. What does **not** carry over is the Swift code; only its rules and test cases do.

## The product in one paragraph

A time tracker for recurring **Habits**. You create a Habit with a **Target** (e.g. 30 min) and a
**Frequency** (daily, weekly or monthly). You open it, press **Start** while doing it and **Finish** when you
stop; the time is added to the current **Period** and a progress bar shows how much is left. Consistency is
rewarded with **Streaks**, a gold-and-colour **History Calendar** and collectable **Milestones**.

Read `CONTEXT.md` first: it is the glossary, and code, tests, issue titles and UI text should use its terms
(Habit, Target, Frequency, Period, First Period, Session, Progress, Completed, Partial, Overtime, Archived,
Streak, Best Streak, History Calendar, Milestone).

## Settled design decisions

All were agreed with the user in a grilling session. Don't reopen them without asking.

### Habits
- A Habit has a **name**, a **Target** (hours + minutes), a **Frequency** (daily / weekly / monthly) and a
  **colour** from a small palette. **Gold is never a Habit colour**: it only ever means Completed.
- **Target limits:** at least 1 minute; at most 24 h for each day in the Period (24 h daily, 7 × 24 h weekly,
  days-in-that-month × 24 h monthly). Counted in whole days, so a daylight-saving day still allows 24 h.
- **Editing:** a new Target applies from the **current Period onwards**; every past Period keeps being
  judged against the Target it had then (so you need Target history). Changing the Frequency **starts a new
  Streak** from the current Period; Sessions and Best Streak are kept.
- **Archive** hides a Habit but keeps everything, and it can be restored. **Delete** removes it for good,
  after a confirmation.
- **First Period:** a weekly or monthly Habit created partway through its Period gets its Target **scaled by
  the days left, counting the day of creation, rounded up to the whole minute**. Daily Habits always use the
  full Target. Examples: weekly 3 h created on Saturday → 2/7 → **52 min**; monthly 10 h created
  20 January → 12/31 → 232.3 → **3 h 53 min** (an earlier version of this example said 3 h 52 min, which rounded down).

### Periods and timing
- **Calendar Periods:** a day is midnight to midnight; a week is **Monday to Sunday** (regardless of locale);
  a month is the 1st to its last day.
- **Buttons are Start / Finish only.** No Pause; stopping early is just finishing early.
- **One Session at a time** across all Habits: starting another Habit finishes the running Session (keeping
  its time). A bar on every screen shows the running Session and links back to it.
- **A Session's whole time counts towards the Period in which it started**, even past midnight (or past the
  end of a week/month). The user was firm on this: starting late should never be discouraging.
- **While a Session is running, show Progress for the Period it started in**, not the Period containing
  "now". (This was a real bug found in review of the Swift version: after midnight the bar dropped to 0
  while the clock kept running.)
- **The progress bar fills live** while timing.
- Reaching the Target turns the bar **gold** with a small one-time celebration; the timer keeps going and
  extra time shows as **Overtime** ("+12 min"). Celebrate only when the Target is crossed while timing,
  not every time the screen is opened.
- The timer **keeps counting when the app is closed** (compute from the stored start time, never by counting
  ticks). No automatic cut-off.
- **Fixing time by hand:** add a Session manually, and edit or delete past Sessions. A running Session
  can't be edited until it is finished.

### Rewards
- **Streak:** Completed Periods in a row, in the Habit's own Periods. The current Period **doesn't break**
  the Streak until it ends uncompleted. **No hint text** like "complete today to keep your streak" (the user
  said no). Plus a **Best Streak**.
- Streaks and the History Calendar are **recalculated from Sessions**, so they stay true after edits.
- **History Calendar:** always a **grid of days**, for every Frequency. A day with time in a **Partial**
  Period is shaded in the Habit's colour; **every day of a Completed Period is gold** (a completed week turns
  all 7 days gold, even days with no Sessions).
- **Milestones are collectables** and are **never taken away**, even if Sessions are later edited.
  - Streak Milestones at **7, 30, 100, 365** Periods, earned again at **every multiple within a Streak**,
    with a **lifetime count** that never goes down. Example: a 60-day Streak earns "7 ×8" (at day 56) and
    "30 ×2" (at day 60); after it breaks, a new Streak reaching 7 makes it "7 ×9".
  - Total-time Milestones at **10, 50, 100, 500 hours**, earned once each.
  - A short celebration when one is earned.
- **Not wanted:** streak freezes, points / XP / levels, reminders or notifications.

### Screens
- **Main screen:** list of Habits; each row shows the name, a progress bar for the current Period (gold when
  Completed), the time left ("12 min to go", or "Completed +5 min") and the 🔥 Streak. A "+" creates a
  Habit. Empty state invites creating the first one.
- **Habit screen:** large timer, Start / Finish button, progress for the Period, History Calendar,
  Milestones, Sessions list, and Edit / Archive / Delete.

### Data
- **On the device only.** No account, no sync, no backend.

## Rules worth porting exactly (with their test cases)

The Swift version kept these rules in a small UI-free package (`HabitCore`) and tested them at three agreed
seams. Port them to TypeScript as pure functions with the same tests; expected values below are
hand-worked, not derived from code. Use a fixed time zone in tests (the Swift tests used `Europe/Vilnius`).

**1. Period containing a moment** (frequency + date → start, end-exclusive)
- 19 Dec 2026 15:30, daily → 19 Dec 00:00 to 20 Dec 00:00.
- Sun 20 Dec 2026 23:59, weekly → Mon 14 Dec to Mon 21 Dec; Mon 21 Dec 00:00 → 21 Dec to 28 Dec,
  even when the locale starts weeks on Sunday.
- Thu 31 Dec 2026 and Fri 1 Jan 2027, weekly → the same Period, Mon 28 Dec to Mon 4 Jan.
- 29 Feb 2028, monthly → 1 Feb to 1 Mar 2028; 31 Dec 2026 23:59 → 1 Dec 2026 to 1 Jan 2027.

**2. Target limits** (minutes + frequency + date → valid? and maximum)
- 0 min invalid, 1 min valid.
- Daily: 1440 valid, 1441 invalid. Weekly: 10080 valid, 10081 invalid.
- Monthly maximum: Feb 2027 → 28 × 1440; Feb 2028 → 29 × 1440; Dec 2026 → 31 × 1440.
- Daily maximum on 28 Mar 2027 (a 23-hour daylight-saving day in Vilnius) is still 1440.

**3. Progress** (target, frequency, Sessions incl. a running one, now → recorded, time left, completed,
fraction, overtime)
- Daily 30 min; Sessions yesterday 20 min, today 10 + 5 min; now 15:00 → recorded 15 min, 15 min left,
  not completed, fraction 0.5.
- A running Session started 14:50, now 15:02 → recorded 12 min.
- Session 18 Dec 23:40 to 19 Dec 00:20: at 18 Dec 23:59 recorded 40 min and Completed; at 19 Dec 08:00
  recorded 0.
- Running Session started 18 Dec 23:50 plus an earlier 10 min that day; now 19 Dec 00:20 → Period is
  18 Dec, recorded 40 min, Completed.
- 42 min against 30 → completed, fraction 1, time left 0, overtime 12 min.
- Weekly 120 min, 60 min on Sunday 20 Dec: at Sunday 22:00 recorded 60; at Monday 21 Dec 09:00 recorded 0.

Known small edge cases from the Swift code review, worth handling from the start: clamp negative Session
durations to 0 (clock changes); guard `fraction` against a 0 Target; refresh the screen at Period
boundaries (midnight) even when nothing is running.

Display conventions from the Swift version: "time left" rounds **up** to the minute ("1 min to go" never
hides seconds); Overtime rounds **down**; the clock shows `h:mm:ss`.

## The work, as planned tickets

These were first published for the Swift app as GitHub issues on SimpleTimer. They are recreated, adapted
to the web app, as issues on [CreativeForNoReason/HabbyTracking](https://github.com/CreativeForNoReason/HabbyTracking/issues).
Same slices and blocking, plus ticket 11:

1. Create Habits and list them on the main screen, including the project skeleton, the PWA setup and the
   deploy. Blocked by none.
2. Time a Session and see Progress for the current Period. Blocked by 1.
3. Only one Session at a time, with a running-session bar. Blocked by 2.
4. Fix time by hand. Blocked by 2.
5. Scaled Target for a First Period. Blocked by 2.
6. Streak and Best Streak. Blocked by 2.
7. Edit a Habit. Blocked by 6.
8. Archive and Delete Habits. Blocked by 1.
9. History Calendar. Blocked by 2.
10. Milestones. Blocked by 6.
11. Export and Import a backup. Blocked by 2.

In the Swift project, 1 and 2 were implemented but never run. Here, nothing is built yet.

## Decided for the PWA

Settled with the user in a second grilling session on 2026-12-20. Don't reopen them without asking.

- **Name:** HabbyTracking (repo, README, full app name). Home Screen label (`short_name`): **Habby**.
  "Habby" is only the brand: UI text still says Habit.
- **Stack:** React + Vite + TypeScript. The rules above become pure TypeScript functions tested with Vitest,
  in a fixed time zone.
- **Storage:** IndexedDB via Dexie, one named database. On first launch, silently call
  `navigator.storage.persist()`.
- **Backup:** Export / Import as a JSON file (ticket 11). Export dumps the whole database with a format
  version; Import replaces everything on the device after a confirmation (no merging).
- **Repository:** public, [CreativeForNoReason/HabbyTracking](https://github.com/CreativeForNoReason/HabbyTracking), MIT licence.
- **Hosting:** GitHub Pages at `https://creativefornoreason.github.io/HabbyTracking/`, **no custom domain**.
  The phone's data is tied to that address. See `docs/adr/0001-github-pages-without-custom-domain.md`.
- **Deploy:** GitHub Actions on every push to `main`; tests must pass before deploying.
- **Routing:** hash routing (GitHub Pages has no single-page-app fallback).
- **Updates:** the service worker auto-updates silently; no "update available" prompt.
- **Offline and install from ticket 1:** manifest, service worker (`vite-plugin-pwa`), icons, standalone
  display, iPhone safe areas, base path `/HabbyTracking/`.
- **Platforms:** iPhone is the device that must work. Android is supported best-effort (192/512 px and
  maskable icons, theme colour, checked in Chrome's mobile emulation); no Android-only features.
- **iPhone limits accepted:** no vibration, no Lock Screen timer, no widgets.

## First steps for the next session

1. Read `CONTEXT.md`, this file and `docs/adr/`.
2. Pick up the open issues on CreativeForNoReason/HabbyTracking, starting with #1 then #2, test-first for
   the rules above, and try the app on the iPhone over HTTPS early.
