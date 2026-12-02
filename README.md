# StudyFlow

StudyFlow is a browser-based study planner and productivity tracker for students. Project #009 of the daily GitHub portfolio challenge brings a weekly calendar, task manager, Pomodoro timer, and productivity analytics together in a saffron dashboard.

![StudyFlow dashboard with optional demo data](docs/screenshots/desktop.png)

## Run locally

Use Node.js 20.19+ on the 20.x release line, or Node.js 22.12 or later.

```bash
npm ci
npm run dev
```

Open the local address printed by Vite. New profiles start empty. Select **Load demo data** in the sidebar or **Data & privacy** to explore fictional examples. You can remove the demo records later.

## What you can do

- Plan study sessions in a weekly or monthly calendar. Sessions have local dates, validated times, and subject colors.
- Create subjects and assign them to tasks, calendar sessions, and focus time. Set daily, weekly, and per-subject study targets.
- Manage tasks with deadlines, planned study dates, estimates, priorities, and completion status.
- Use Today's Focus to review rule-based task priorities, see the reasons, and check which estimates fit your available time.
- Start, pause, resume, and reset focus, short-break, and long-break timers. Completed focus sessions feed recorded hours, goals, charts, and streaks.
- Export a JSON backup or focus-history CSV, restore a validated backup, print a weekly summary, or clear browser data with confirmation.

StudyFlow uses React, JavaScript, Vite, Tailwind CSS, Lucide icons, Recharts, and native IndexedDB. It runs without a server-side account. Data is scoped to the browser profile and website origin. Clearing browser storage can erase it, and the Vite development and production preview addresses have separate data. Use **Data & privacy → Export JSON backup** to retain a copy or move your profile.

## Build and verify

```bash
npm test
npm run build
npm run preview
```

To run the Chrome workflow and responsive checks, install Google Chrome and run `npm run test:browser` after building. See [Testing](TESTING.md), [Design and data model](DESIGN.md), and [Vercel deployment](DEPLOYMENT.md). [Mobile dashboard screenshot](docs/screenshots/mobile.png).
