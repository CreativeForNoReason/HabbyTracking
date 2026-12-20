# Host on GitHub Pages without a custom domain

HabbyTracking is served from `https://creativefornoreason.github.io/HabbyTracking/`, built and deployed by GitHub Actions from a public repository, with no custom domain. All data lives in the browser's IndexedDB, and browsers keep that storage per origin (`creativefornoreason.github.io`). So the phone's Habits, Sessions and Milestones are tied to this address: moving to a custom domain later would leave the data behind, and the only way to bring it across is Export / Import. We accepted that in exchange for free hosting with HTTPS included, no DNS or renewals to manage, and an address that is invisible once the app is installed on the Home Screen.

## Considered options

- **Custom domain (`habbytracking.io` or `.com`)**: a nicer link, but it costs money every year and needs DNS set up. It wasn't worth it for an app used by one person from the Home Screen. If we ever switch, the data has to move over with Export / Import.

## Consequences

- The app is served from a subfolder, so Vite's `base` and the manifest's `start_url` and `scope` are `/HabbyTracking/`.
- Renaming the repository changes the path. The data survives (same origin), but the installed Home Screen app has to be reinstalled.
- Other GitHub Pages projects under the same account share this origin's storage. A named Dexie database keeps them apart.
- Hash routing is used because GitHub Pages has no fallback for single-page apps.
