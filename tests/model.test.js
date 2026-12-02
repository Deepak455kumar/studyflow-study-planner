import test from 'node:test'
import assert from 'node:assert/strict'
import {
  MINUTE, dateKey, dueStatus, emptyData, finishTimer, focusCsv, focusTotals, newTimer, pauseTimer, progress,
  rangeTotal, rankTasks, remainingTime, removeRecord, resumeTimer, shiftDay, studyStreak, toggleTask, upsert, validateBackup, weekDays,
} from '../src/model.js'
import { addDemo, removeDemo } from '../src/demo.js'

const day = '2026-12-02'
const clock = (date, hour = 0, minute = 0) => +new Date(`${date}T00:00:00`) + (hour * 60 + minute) * MINUTE
const subject = { id: 'subject', name: 'Maths', color: '#c68eba', weekly: 120, description: '' }
const task = { id: 'task', title: 'Practice limits', due: day, completedOn: null, subjectId: null, estimate: 30, priority: 'high', description: '' }
const entry = { id: 'entry', title: 'Revision', day, start: '07:00', end: '08:00', subjectId: null, description: '' }

test('create task', () => {
  const base = emptyData()
  const saved = upsert(base, 'tasks', task)
  assert.deepEqual(saved.tasks, [task])
  assert.equal(base.tasks.length, 0)
})

test('edit task without duplicating the ID', () => {
  const saved = upsert(upsert(emptyData(), 'tasks', task), 'tasks', { ...task, due: '', priority: 'low' })
  assert.equal(saved.tasks.length, 1)
  assert.equal(saved.tasks[0].due, '')
  assert.equal(saved.tasks[0].priority, 'low')
})

test('delete a completed task from totals', () => {
  const complete = toggleTask(upsert(emptyData(), 'tasks', task), task.id, day)
  assert.deepEqual(removeRecord(complete, 'tasks', task.id).tasks, [])
})

test('complete and reopen a task', () => {
  const complete = toggleTask(upsert(emptyData(), 'tasks', task), task.id, day)
  assert.equal(complete.tasks[0].completedOn, day)
  assert.equal(toggleTask(complete, task.id, day).tasks[0].completedOn, null)
})

test('create, edit and delete a subject while retaining linked records', () => {
  let data = upsert(emptyData(), 'subjects', subject)
  data = upsert(data, 'subjects', { ...subject, name: 'Calculus' })
  data = upsert(data, 'tasks', { ...task, subjectId: subject.id })
  data = upsert(data, 'schedule', { ...entry, subjectId: subject.id })
  data.timer = newTimer('focus', 25, subject.id, clock(day), 'timer')
  assert.equal(data.subjects[0].name, 'Calculus')
  data = finishTimer(data, clock(day, 1), 'timer')
  const deleted = removeRecord(data, 'subjects', subject.id)
  assert.deepEqual(deleted.subjects, [])
  for (const key of ['tasks', 'schedule', 'history']) assert.equal(deleted[key][0].subjectId, null)
})

test('local calendar uses Monday, handles leap day and crosses month/year boundaries', () => {
  assert.deepEqual(weekDays(day), ['2026-11-30', '2026-12-01', day, '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06'])
  assert.equal(shiftDay('2028-02-28', 1), '2028-02-29')
  assert.equal(shiftDay('2026-12-31', 1), '2027-01-01')
  assert.equal(dateKey(new Date(2026, 11, 2, 23, 59)), day)
})

test('reject overlapping study sessions and accept touching boundaries', () => {
  const data = upsert(emptyData(), 'schedule', entry)
  assert.throws(() => upsert(data, 'schedule', { ...entry, id: 'another', start: '07:30', end: '08:30' }), /overlaps/)
  assert.equal(upsert(data, 'schedule', { ...entry, id: 'another', start: '08:00', end: '09:00' }).schedule.length, 2)
  assert.doesNotThrow(() => upsert(data, 'schedule', { ...entry, title: 'Updated' }))
})

test('deadline status is based on calendar days, including daylight-saving weekends', () => {
  const localDay = '2026-03-08'
  assert.equal(dueStatus('2026-03-07', localDay).label, '1d overdue')
  assert.equal(dueStatus(localDay, localDay).label, 'Due today')
  assert.equal(dueStatus('2026-03-09', localDay).label, 'Tomorrow')
  assert.equal(dueStatus('2026-03-11', localDay).label, '3 days')
})

test('Pomodoro starts, pauses, and resumes with no credit for the paused gap', () => {
  const now = clock(day)
  const running = newTimer('focus', 25, null, now, 'session')
  const paused = pauseTimer(running, now + 5 * MINUTE)
  assert.equal(remainingTime(paused, now + 30 * MINUTE), 20 * MINUTE)
  const resumed = resumeTimer(paused, now + 30 * MINUTE)
  assert.equal(remainingTime(resumed, now + 31 * MINUTE), 19 * MINUTE)
  const completed = finishTimer({ ...emptyData(), timer: resumed }, now + 50 * MINUTE, resumed.id)
  assert.equal(focusTotals(completed.history).daily[day], 25)
  assert.equal(completed.history[0].segments.length, 2)
})

test('inactive or reloaded timer completes at its original deadline', () => {
  const now = clock(day)
  const timer = newTimer('focus', 25, null, now, 'session')
  const profile = JSON.parse(JSON.stringify({ ...emptyData(), timer }))
  assert.equal(remainingTime(profile.timer, now + 65 * MINUTE), 0)
  assert.deepEqual(finishTimer(profile, now + 65 * MINUTE, timer.id).history[0].segments, [[now, now + 25 * MINUTE]])
})

test('stale events, duplicate completions and break completions never inflate focus history', () => {
  const now = clock(day)
  const timer = newTimer('focus', 25, null, now, 'session')
  const data = { ...emptyData(), timer }
  assert.equal(finishTimer(data, now + 30 * MINUTE, 'older id'), data)
  assert.equal(finishTimer(data, now + MINUTE, timer.id), data)
  const done = finishTimer(data, now + 30 * MINUTE, timer.id)
  assert.equal(finishTimer(done, now + 40 * MINUTE, timer.id), done)
  assert.equal(finishTimer({ ...done, timer }, now + 30 * MINUTE, timer.id).history.length, 1)
  assert.equal(finishTimer({ ...done, timer: { ...timer, id: 'break', mode: 'short' } }, now + 30 * MINUTE, 'break').history.length, 1)
})

test('streak can continue from yesterday and ends at the first missing day', () => {
  const daily = { '2026-11-28': 25, '2026-11-30': 25, '2026-12-01': 25, [day]: 0.5 }
  assert.equal(studyStreak(daily, day), 2)
  assert.equal(studyStreak({ ...daily, [day]: 1 }, day), 3)
  assert.equal(studyStreak(daily, shiftDay(day, 1)), 0)
})

test('weekly progress includes in-week focus minutes only', () => {
  const daily = { '2026-11-29': 40, '2026-11-30': 50, [day]: 50, '2026-12-07': 55 }
  assert.equal(rangeTotal(daily, weekDays(day)), 100)
  assert.equal(progress(rangeTotal(daily, weekDays(day)), 200), 50)
})

test('goals cap at 100% and disabled goals have no percentage', () => {
  assert.equal(progress(200, 150), 100)
  assert.equal(progress(150, 150), 100)
  assert.equal(progress(149.9, 150), 99)
  assert.equal(progress(20, 0), null)
})

test('CSV escapes text and formulas and JSON round-trips with schema validation', () => {
  const data = upsert(emptyData(), 'subjects', { ...subject, name: '=1+"x", test' })
  const start = clock(day)
  data.history.push({ id: 'focus', subjectId: subject.id, segments: [[start, start + MINUTE]] })
  assert.match(focusCsv(data), /"'=1\+""x"", test",1.00,no/)
  assert.deepEqual(validateBackup(JSON.parse(JSON.stringify(data))), data)
})

test('imports reject unsupported schemas, overlap, malformed intervals, duplicate IDs and orphaned references', () => {
  const data = emptyData()
  assert.throws(() => validateBackup({ ...data, schema: 2 }), /supported/)
  assert.throws(() => validateBackup({ ...data, schedule: [entry, { ...entry, id: '2' }] }), /overlaps/)
  assert.throws(() => validateBackup({ ...data, tasks: [task, task] }), /Duplicate/)
  assert.throws(() => validateBackup({ ...data, tasks: [{ ...task, subjectId: 'x' }] }), /existing subject/)
  assert.throws(() => validateBackup({ ...data, history: [{ id: '1', subjectId: null, segments: [[30, 20]] }] }), /history/)
})

test('empty profiles have zero activity and no demo records', () => {
  const data = emptyData()
  const totals = focusTotals(data.history)
  assert.equal(rangeTotal(totals.daily, weekDays(day)), 0)
  assert.equal(studyStreak(totals.daily, day), 0)
  assert.equal(progress(0, data.tasks.length), null)
  assert.deepEqual(rankTasks(data.tasks, day, 60), [])
})

test('invalid times, midnight crossings, titles, dates and goals are rejected', () => {
  assert.throws(() => upsert(emptyData(), 'schedule', { ...entry, start: '23:00', end: '02:00' }), /same day/)
  assert.throws(() => upsert(emptyData(), 'schedule', { ...entry, start: '07:70' }), /same day/)
  assert.throws(() => upsert(emptyData(), 'tasks', { ...task, title: '  ' }), /task name/)
  assert.throws(() => upsert(emptyData(), 'tasks', { ...task, due: '2026-02-30' }), /valid deadline/)
  assert.throws(() => validateBackup({ ...emptyData(), goals: { weekly: 10081, daily: 0 } }), /available hours/)
})

test('focus analytics split at local midnight and attribute time by subject', () => {
  const next = shiftDay(day, 1)
  const records = [
    { id: 'a', subjectId: '__proto__', segments: [[clock(day, 23, 55), clock(next, 0, 10)]] },
    { id: 'b', subjectId: null, segments: [[clock(next, 10), clock(next, 10, 25)]] },
  ]
  const totals = focusTotals(records)
  assert.deepEqual(totals.daily, { [day]: 5, [next]: 35 })
  assert.deepEqual(totals.subjects.__proto__, { [day]: 5, [next]: 10 })
  assert.equal(totals.subjects[''][next], 25)
  assert.equal(Object.prototype[day], undefined)
})

test('priority ranking explains urgency and keeps suggested estimates within the budget', () => {
  const list = [task, { ...task, id: '2', due: shiftDay(day, 1), estimate: 45 }, { ...task, id: '3', due: '', estimate: 0 }, { ...task, id: '4', completedOn: day }]
  const ranked = rankTasks(list, day, 50)
  assert.deepEqual(ranked.map((item) => item.task.id), ['task', '2', '3'])
  assert.deepEqual(ranked.map((item) => item.fits), [true, false, false])
  assert.match(ranked[0].reasons.join(), /Due today/)
  assert.match(ranked[2].reasons.join(), /Estimate needed/)
})

test('demo data validates, skips overlapping personal sessions and can be removed without deleting personal records', () => {
  const original = upsert(emptyData(), 'schedule', entry)
  const demo = addDemo(original, day, clock(day, 22))
  assert.doesNotThrow(() => validateBackup(demo))
  assert.equal(demo.tasks.filter(({ completedOn }) => completedOn === day).length, 8)
  assert.equal(demo.history.every(({ demo }) => demo), true)
  assert.deepEqual(removeDemo(demo), original)
})
