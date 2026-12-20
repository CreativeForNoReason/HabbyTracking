# HabbyTracking

A time tracker for recurring habits, built as a web app you add to your iPhone Home Screen.

Create a Habit with a Target (say, 30 minutes) and a Frequency (daily, weekly or monthly). Press Start while you're doing it and Finish when you stop. Your time fills a progress bar for the current Period, which turns gold when the Target is reached. Consistency is rewarded with Streaks, a History Calendar and collectable Milestones.

- **Works offline**, and all data stays on your device: no account and no sync.
- **Install on iPhone:** open https://creativefornoreason.github.io/HabbyTracking/ in Safari, then Share → Add to Home Screen. Android (Chrome → Install app) is supported on a best-effort basis.

## Status

You can create Habits, time Sessions with Start / Finish, and watch Progress fill up for the current Period. It turns gold when the Target is reached. A weekly or monthly Habit started partway through its first week or month gets a Target scaled to the days left. Each Habit shows its 🔥 Streak and Best Streak, and a list of its Sessions where you can add time you forgot to track, or fix and delete past Sessions. Habits can be edited (a new Target counts from the current Period on, so past ones keep theirs), Archived (and restored) or deleted. A History Calendar shows each month day by day: gold for days of Completed Periods, the Habit's colour for days with time in Partial ones. Milestones reward consistency: Streak badges at 7, 30, 100 and 365 Periods in a row (earned again at every multiple, with a lifetime count) and total-time badges at 10, 50, 100 and 500 hours. Earned Milestones are never taken away. Settings has Export / Import for a backup file. Progress is tracked in [Issues](https://github.com/CreativeForNoReason/HabbyTracking/issues).

## Develop

Needs Node.js (LTS).

```sh
npm install
npm run dev      # local dev server
npm test         # unit tests (Vitest, in the Europe/Vilnius time zone)
npm run build    # production build into dist/
npm run preview  # serve the build, with the service worker
npm run icons    # regenerate app icons from public/logo.svg
```

Every push to `main` runs lint, tests and the build, and then deploys to GitHub Pages.

## Stack

React, Vite and TypeScript; Vitest; IndexedDB through Dexie; deployed to GitHub Pages with GitHub Actions.

## Docs

- [`CONTEXT.md`](CONTEXT.md): the glossary (Habit, Target, Period, Session, Streak…)
- [`docs/HANDOFF.md`](docs/HANDOFF.md): design decisions and the rules with their test cases
- [`docs/adr/`](docs/adr/): architecture decisions

## License

[MIT](LICENSE)
