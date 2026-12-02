const DAY = 86400000
export const MINUTE = 60000
export const PRIORITIES = ['low', 'medium', 'high']
export const MODES = { focus: 'Focus', short: 'Break', long: 'Long break' }
export const COLORS = ['#55a938', '#b571bf', '#ff9b12', '#ed414a', '#b95c77', '#5cafb5', '#9f918a']
export const id = () => globalThis.crypto.randomUUID()
const pad = (n) => String(n).padStart(2, '0')

export function dateKey(date = new Date()) {
  return `${String(date.getFullYear()).padStart(4, '0')}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

export function fromKey(key) {
  return new Date(`${key}T00:00:00`)
}

export function shiftDay(key, days) {
  const date = fromKey(key)
  date.setDate(date.getDate() + days)
  return dateKey(date)
}

export function daysBetween(from, to) {
  return Math.round((Date.parse(to) - Date.parse(from)) / DAY)
}

export function weekStart(key) {
  return shiftDay(key, -((fromKey(key).getDay() + 6) % 7))
}

export const weekDays = (key) => Array.from({ length: 7 }, (_, i) => shiftDay(weekStart(key), i))
export const formatDate = (key, options) => fromKey(key).toLocaleDateString('en-US', options)
export const validDate = (value) => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && dateKey(fromKey(value)) === value
export const validTime = (value) => typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value)
export const validColor = (value) => typeof value === 'string' && /^#[\da-f]{6}$/i.test(value)
const numberIn = (n, min, max) => Number.isInteger(n) && n >= min && n <= max
const label = (value, max) => typeof value === 'string' && value.trim().length > 0 && value.length <= max
const note = (value) => typeof value === 'string' && value.length <= 2000
const fail = (message) => { throw new Error(message) }

export function emptyData() {
  return {
    schema: 1, subjects: [], tasks: [], schedule: [], history: [], timer: null,
    goals: { daily: 0, weekly: 0 },
    preferences: { focus: 25, short: 5, long: 15, available: 0, sound: false, notifications: false },
  }
}

export function validateRecord(data, type, record) {
  if (!label(record.id, 100)) fail('A record is missing its identifier.')
  if (record.demo !== undefined && record.demo !== true) fail('Invalid example record.')
  if (type === 'subjects') {
    if (!label(record.name, 60) || !validColor(record.color) || !note(record.description) || !numberIn(record.weekly, 0, 10080))
      fail('Enter a subject name, a valid color, and a weekly goal between 0 and 168 hours.')
    return
  }
  if (record.subjectId !== null && !data.subjects.some(({ id }) => id === record.subjectId)) fail('Choose an existing subject.')
  if (type === 'tasks') {
    if (!label(record.title, 120) || !note(record.description)) fail('Enter a task name and keep the description under 2,000 characters.')
    if (record.due !== '' && !validDate(record.due)) fail('Enter a valid deadline.')
    if (record.plannedOn !== undefined && record.plannedOn !== '' && !validDate(record.plannedOn)) fail('Enter a valid study date.')
    if (!PRIORITIES.includes(record.priority) || !numberIn(record.estimate, 0, 1440)) fail('Choose a priority and an estimate between 0 and 1,440 minutes.')
    if (record.completedOn !== null && !validDate(record.completedOn)) fail('Invalid task completion date.')
  }
  if (type === 'schedule') {
    if (!label(record.title, 120) || !note(record.description) || !validDate(record.day)) fail('Enter a session title and valid date.')
    if (!validTime(record.start) || !validTime(record.end) || record.end <= record.start)
      fail('End time must be later than start time on the same day. Split overnight study into two sessions.')
    if (data.schedule.some((other) => other.id !== record.id && other.day === record.day && record.start < other.end && record.end > other.start))
      fail('This session overlaps another session on the same day.')
  }
  if (type === 'history') {
    if (!validSegments(record.segments) || !record.segments.length) fail('Invalid focus history.')
  }
}

export function upsert(data, type, record) {
  validateRecord(data, type, record)
  const exists = data[type].some((item) => item.id === record.id)
  return { ...data, [type]: exists ? data[type].map((item) => item.id === record.id ? record : item) : [...data[type], record] }
}

export function removeRecord(data, type, target) {
  const next = { ...data, [type]: data[type].filter((item) => item.id !== target) }
  if (type === 'subjects') {
    for (const key of ['tasks', 'schedule', 'history']) {
      next[key] = next[key].map((item) => item.subjectId === target ? { ...item, subjectId: null } : item)
    }
    if (next.timer?.subjectId === target) next.timer = { ...next.timer, subjectId: null }
  }
  return next
}

export function toggleTask(data, target, today) {
  const task = data.tasks.find((item) => item.id === target)
  return task ? upsert(data, 'tasks', { ...task, completedOn: task.completedOn ? null : today }) : data
}

export function dueStatus(due, today) {
  const days = daysBetween(today, due)
  if (days < 0) return { tone: 'red', label: `${-days}d overdue` }
  if (days === 0) return { tone: 'red', label: 'Due today' }
  if (days === 1) return { tone: 'orange', label: 'Tomorrow' }
  return { tone: days < 5 ? 'orange' : 'green', label: `${days} days` }
}

export function rankTasks(tasks, today, available) {
  let remaining = available
  return tasks.filter((task) => !task.completedOn).map((task) => {
    const days = task.due ? daysBetween(today, task.due) : Infinity
    const urgency = days < 0 ? 60 : days === 0 ? 50 : days === 1 ? 35 : days <= 7 ? 20 : 0
    const reasons = [task.due ? dueStatus(task.due, today).label : 'No deadline', `${task.priority} priority`]
    if (task.estimate) reasons.push(`${task.estimate} min estimated`)
    if (available && !task.estimate) reasons.push('Estimate needed to check fit')
    const fitBonus = available && task.estimate && task.estimate <= available ? 5 : 0
    return { task, reasons, score: urgency + PRIORITIES.indexOf(task.priority) * 10 + fitBonus }
  }).sort((a, b) => b.score - a.score || (a.task.due || '9999').localeCompare(b.task.due || '9999'))
    .map((result) => {
      const fits = Boolean(available && result.task.estimate && result.task.estimate <= remaining)
      if (fits) remaining -= result.task.estimate
      if (available && result.task.estimate) result.reasons.push(fits ? 'Fits the remaining study budget' : 'Exceeds the remaining study budget')
      return { ...result, fits }
    })
}

export function focusTotals(history) {
  const daily = {}
  const subjects = Object.create(null)
  for (const { subjectId, segments } of history) {
    for (const [start, end] of segments) {
      let cursor = start
      while (cursor < end) {
        const key = dateKey(new Date(cursor))
        const boundary = Math.min(end, +fromKey(shiftDay(key, 1)))
        const minutes = (boundary - cursor) / MINUTE
        daily[key] = (daily[key] ?? 0) + minutes
        const bucket = subjectId ?? ''
        subjects[bucket] ??= {}
        subjects[bucket][key] = (subjects[bucket][key] ?? 0) + minutes
        cursor = boundary
      }
    }
  }
  return { daily, subjects }
}

export function studyStreak(daily, today) {
  let day = daily[today] >= 1 ? today : shiftDay(today, -1)
  let count = 0
  while (daily[day] >= 1) {
    count++
    day = shiftDay(day, -1)
  }
  return count
}

export const rangeTotal = (daily, days) => days.reduce((sum, day) => sum + (daily[day] ?? 0), 0)
export const progress = (amount, goal) => goal > 0 ? Math.min(amount >= goal ? 100 : 99, Math.round(amount / goal * 100)) : null

export function durationText(minutes) {
  const whole = Math.floor(minutes + 1e-8)
  return whole >= 60 ? `${Math.floor(whole / 60)}h ${whole % 60}m` : `${whole}m`
}

export function remainingTime(timer, now) {
  return timer.endsAt === null ? timer.remaining : Math.max(0, Math.min(timer.remaining, timer.endsAt - now))
}

export function newTimer(mode, minutes, subjectId, now, identifier = id()) {
  const remaining = minutes * MINUTE
  return { id: identifier, mode, subjectId, remaining, endsAt: now + remaining, segments: [] }
}

export function pauseTimer(timer, now) {
  if (timer.endsAt === null || now >= timer.endsAt) return timer
  const remaining = remainingTime(timer, now)
  const startedAt = timer.endsAt - timer.remaining
  const segments = now > startedAt ? [...timer.segments, [startedAt, now]] : timer.segments
  return { ...timer, remaining, endsAt: null, segments }
}

export function resumeTimer(timer, now) {
  if (timer.endsAt !== null) return timer
  const previousEnd = timer.segments.at(-1)?.[1] ?? now
  return { ...timer, endsAt: Math.max(previousEnd, now) + timer.remaining }
}

export function finishTimer(data, now, expectedId) {
  const timer = data.timer
  if (!timer || timer.id !== expectedId || timer.endsAt === null || now < timer.endsAt) return data
  if (timer.mode !== 'focus' || data.history.some(({ id }) => id === timer.id)) return { ...data, timer: null }
  const segments = [...timer.segments, [timer.endsAt - timer.remaining, timer.endsAt]]
  return { ...data, timer: null, history: [...data.history, { id: timer.id, subjectId: timer.subjectId, segments }] }
}

const validTimestamp = (n) => Number.isSafeInteger(n) && n >= 0 && n < Date.UTC(9999, 0, 1)
const validSegments = (segments) => Array.isArray(segments) && segments.length <= 10000 && segments.every((segment, i) =>
  Array.isArray(segment) && segment.length === 2 && segment.every(validTimestamp) && segment[1] > segment[0] &&
  segment[1] - segment[0] <= DAY && (i === 0 || segment[0] >= segments[i - 1][1]))

export function validateSettings(data) {
  const { goals, preferences } = data
  if (!numberIn(goals?.daily, 0, 1440) || !numberIn(goals?.weekly, 0, 10080)) fail('Enter daily and weekly goals within the available hours.')
  if (!Object.keys(MODES).every((mode) => numberIn(preferences?.[mode], 1, 180)) ||
    !numberIn(preferences.available, 0, 1440) || typeof preferences.sound !== 'boolean' || typeof preferences.notifications !== 'boolean')
    fail('Timer durations must be 1–180 minutes. Available study time must be 0–1,440 minutes.')
}

export function validateBackup(data) {
  if (data?.schema !== 1) fail('This file is not a supported StudyFlow backup.')
  validateSettings(data)
  if (data.demoGoals !== undefined && data.demoGoals !== true) fail('Invalid example goal.')
  for (const key of ['subjects', 'tasks', 'schedule', 'history']) {
    if (!Array.isArray(data[key]) || data[key].length > 10000) fail(`Invalid ${key} collection.`)
    const seen = new Set()
    for (const record of data[key]) {
      if (!record || seen.has(record.id)) fail(`Duplicate or missing ${key} record.`)
      seen.add(record.id)
      validateRecord(data, key, record)
    }
  }
  const { timer } = data
  if (timer !== null && (!timer || !label(timer.id, 100) || !Object.hasOwn(MODES, timer.mode) ||
    !numberIn(timer.remaining, 1, 180 * MINUTE) || !validSegments(timer.segments) ||
    timer.segments.reduce((total, [start, end]) => total + end - start, timer.remaining) > 180 * MINUTE ||
    (timer.endsAt !== null && (!validTimestamp(timer.endsAt) || timer.endsAt - timer.remaining < (timer.segments.at(-1)?.[1] ?? 0))) ||
    (timer.subjectId !== null && !data.subjects.some(({ id }) => id === timer.subjectId)) ||
    data.history.some(({ id }) => id === timer.id))) fail('Invalid active timer.')
  return data
}

export function focusCsv(data) {
  const names = new Map(data.subjects.map((subject) => [subject.id, subject.name]))
  const safeCell = (value) => {
    const text = /^\s*[=+@-]|^[\t\r\n]/.test(value) ? "'" + value : value
    return '"' + text.replaceAll('"', '""') + '"'
  }
  return ['Started (UTC),Ended (UTC),Subject,Minutes,Demo', ...data.history.flatMap((entry) =>
    entry.segments.map(([start, end]) =>
      [new Date(start).toISOString(), new Date(end).toISOString(), safeCell(names.get(entry.subjectId) ?? 'Unassigned'), ((end - start) / MINUTE).toFixed(2), entry.demo ? 'yes' : 'no'].join(',')))].join('\r\n') + '\r\n'
}
