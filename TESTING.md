# StudyFlow testing

## Automated tests

```bash
npm ci
npm test
npm run build
npm run test:browser
```

The browser script uses locally installed Google Chrome through Playwright Core. It serves the production build on loopback port 4319, uses a temporary browser context, and closes the browser and server on exit.

The Node.js suite passed 25 of 25 tests. It covers task and subject operations, date and deadline boundaries, overlap validation, pause and resume, inactivity, duplicate completion, focus allocation, streaks, goals, ranking, empty profiles, invalid input, backup validation, CSV escaping, demo data, and IndexedDB transactions. Timer tests use controlled timestamps. Storage unit tests use `fake-indexeddb`.

The lockfile installed successfully from a clean dependency state using a project-local npm cache. The Vite production build generated `dist/index.html` and its assets.

## Chrome verification

Verified in Google Chrome 158.0.8127.91 on Windows, using the Asia/Kolkata timezone. The suite exercised each navigation section, task and subject operations, calendar editing and overlap feedback, Pomodoro pause/reload/resume and long breaks, analytics and goals, native IndexedDB persistence, JSON restore, CSV and JSON downloads, demo loading and removal, and print styles. The test clock advanced across inactive periods without waiting in real time.

| Viewport | Check |
| --- | --- |
| 1920 × 1080 | Desktop dashboard without horizontal page overflow |
| 1600 × 900 | Desktop dashboard without horizontal page overflow |
| 1366 × 768 | Compact desktop dashboard without horizontal page overflow |
| 390 × 844 | Stacked dashboard, scrollable calendar, keyboard-accessible menu |
| 320 × 700 | Stacked dashboard, scrollable calendar, keyboard-accessible menu and timer shortcut |

The [desktop capture](docs/screenshots/desktop.png) and [full-page mobile capture](docs/screenshots/mobile.png) use optional demo data and a fixed date for reproducibility. The other viewport captures are written to `test-results/`. The dashboard follows the reference's card arrangement, orange highlights, outlined cards, ring timer, and schedule grid. Calendar labels follow the real Monday-to-Sunday week, and the demos use completed intervals up to the simulated date. Additional controls support editing, timer resets, and demo management.

OS-level notification delivery, sound output, physical printing, other browser engines, and live Vercel hosting were outside the verification run.
