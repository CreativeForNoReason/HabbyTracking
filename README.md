# HabbyTracking

A time tracker for recurring habits, built as a web app you add to your iPhone Home Screen.

Create a Habit with a Target (say, 30 minutes) and a Frequency (daily, weekly or monthly). Press Start while you're doing it and Finish when you stop. Your time fills a progress bar for the current Period, which turns gold when the Target is reached. Consistency is rewarded with Streaks, a History Calendar and collectable Milestones.

- **Works offline**, and all data stays on your device: no account and no sync.
- **Install on iPhone:** open https://creativefornoreason.github.io/HabbyTracking/ in Safari, then Share → Add to Home Screen. Android (Chrome → Install app) is supported on a best-effort basis.

## Status

Planning is done and nothing is built yet. Progress is tracked in [Issues](https://github.com/CreativeForNoReason/HabbyTracking/issues).

## Stack

React, Vite and TypeScript; Vitest; IndexedDB through Dexie; deployed to GitHub Pages with GitHub Actions.

## Docs

- [`CONTEXT.md`](CONTEXT.md): the glossary (Habit, Target, Period, Session, Streak…)
- [`docs/HANDOFF.md`](docs/HANDOFF.md): design decisions and the rules with their test cases
- [`docs/adr/`](docs/adr/): architecture decisions

## License

[MIT](LICENSE)
