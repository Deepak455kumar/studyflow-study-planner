# StudyFlow design

## Dashboard

The supplied StudyFlow concept guides the persistent desktop navigation, welcome heading, four metrics, planner and timer, and the bottom row of tasks, recorded hours, and deadlines. The surface system uses deep brown and near-black gradients, translucent borders, saffron highlights, and a locally bundled Roboto variable font. CSS draws the lower sidebar curves, timer waveform, and countdown ring.

On smaller screens, a navigation drawer provides access to all study sections. The timer also has a dedicated shortcut. Cards stack vertically and the calendar scrolls inside its own labeled region. Dialogs use native keyboard handling and labeled controls with explicit validation messages. The countdown readout stays quiet during ticks and announces state changes and completion. Recharts views provide accessible text equivalents and support reduced-motion settings.

## Calendar and analytics

Dates use local calendar keys in `YYYY-MM-DD` format. Weeks start on Monday. Calendar sessions use local wall-clock time and must start and end on the same date. Adjacent slots may share a boundary. Overnight sessions require two entries, and the latest selectable time on the first date is 23:59. Times are displayed as entered across daylight-saving changes. Calendar entries and recorded focus are independent.

Today's Tasks includes tasks planned for, due on, or completed on the selected date. Completion metrics reflect current task records, so reopening or deleting a task updates the trend. Overdue, current-day, next-day, and future deadlines use calendar day differences. Pending tasks rank by deadline urgency, selected priority, and a small bonus when their estimate fits the configured daily study budget. The displayed reasons explain the order. The combined budget indicators never allocate more than the available time.

Daily focus sums finished focus intervals that overlap that local date. Weekly and per-subject goals use the current Monday-to-Sunday week. A streak uses consecutive dates with one minute or more of finished focus and can continue from yesterday while today is in progress. Goal percentages cap at 100%. Completed focus smaller than a displayed decimal unit can appear as 0.0 hours in the compact chart.

## Timer

A running countdown persists its deadline and remaining duration at the start of the current run. The display derives its remaining time from those wall-clock timestamps. Pausing stores the interval just worked and the remaining duration. Resuming begins a new interval. Once a countdown reaches its deadline, the active timer is cleared and its focus record is written in the same IndexedDB transaction. The timer ID keys that completion and prevents duplicate credit if tabs process the same deadline.

Opening the app after a refresh or restart restores an active countdown. A running timer whose deadline passed while StudyFlow was closed is credited at its original deadline when the app is opened again. Paused and reset timers never earn completion credit on their own. Breaks never contribute to focus totals. Recorded intervals that span midnight are split between the local dates for analytics.

Notification permission and sound playback are browser-dependent. With every tab closed, StudyFlow processes the elapsed timer only on reopening. Manual changes to the device clock can affect wall-clock timing.

## IndexedDB schema

Database `studyflow`, IndexedDB version 1, object store `state`, record key `profile`. The record has logical schema version `1`.

| Property | Shape |
| --- | --- |
| `schema` | Schema version as an integer |
| `subjects` | `id`, `name`, `color` as six-digit hex, `description`, `weekly` in minutes |
| `tasks` | `id`, `title`, nullable `subjectId`, `due` and optional `plannedOn` date keys or empty strings, `completedOn` as a date key or null, `priority`, `estimate` in minutes, `description` |
| `schedule` | `id`, `title`, nullable `subjectId`, local `day`, `start` and `end` as HH:mm, `description` |
| `history` | `id` matching the timer ID, nullable `subjectId`, `segments` as pairs of epoch millisecond timestamps |
| `timer` | Null, or `id`, `mode`, nullable `subjectId`, `remaining` in milliseconds, nullable `endsAt` epoch milliseconds, and elapsed `segments` |
| `goals` | `daily` and `weekly` in minutes |
| `preferences` | `focus`, `short`, `long`, and `available` in minutes, plus Boolean `sound` and `notifications` |

Example records carry `demo: true`. Example goals carry a top-level `demoGoals: true` flag until edited. Deleting a subject unassigns associated task, calendar, timer, and focus records. Removing demo data does the same for personal records linked to example subjects.

IndexedDB read-write transactions serialize mutations, and open tabs refresh their snapshots through BroadcastChannel when supported. With IndexedDB unavailable, the app provides a session-only profile and shows a storage notice. Unreadable stored data can be replaced by a validated backup or cleared after confirmation. The browser associates the database with the origin and profile.

## Backups

JSON backups include the complete schema-versioned profile. Restore validates record types, references, dates, intervals, time ranges, duplicate IDs, and planner conflicts before asking to replace the existing profile. The replacement runs in one transaction. CSV exports one row per recorded focus interval with UTC dates, elapsed minutes, subject, and demo status. Print supplies an on-demand weekly text summary and daily totals.
