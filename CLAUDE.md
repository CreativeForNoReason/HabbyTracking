# HabbyTracking

A habit time tracker built as a web app (PWA) that installs on an iPhone Home Screen, hosted on GitHub Pages at https://creativefornoreason.github.io/HabbyTracking/. The planned tickets (#1 to #11) are built.

Before starting any work, read:

- `CONTEXT.md`: the glossary. Use its terms in code, tests, issues and UI text.
- `docs/HANDOFF.md`: every design decision made so far, the rules and test cases to port, and the planned tickets.
- `docs/adr/`: decisions that are hard to reverse.

This project replaces an earlier SwiftUI version (CreativeForNoReason/SimpleTimer), which is kept only as a reference: don't change it.

Keep `README.md` and the GitHub repo's About section up to date with the project.

## Agent skills

### Issue tracker

Issues are tracked in GitHub Issues on CreativeForNoReason/HabbyTracking, via the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

Default labels: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `CONTEXT.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.
