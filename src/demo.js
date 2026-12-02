import { COLORS, MINUTE, fromKey, id, shiftDay, weekDays, removeRecord } from './model.js'

export function addDemo(data, today, now = Date.now()) {
  if (data.subjects.some((subject) => subject.demo)) return data
  const names = ['DSA', 'Maths', 'Python', 'Revision', 'Project', 'Interview Prep', 'OS', 'DBMS', 'Mock Test', 'Notes', 'Planning']
  const colorIndices = [0, 1, 0, 3, 4, 2, 6, 4, 2, 1, 6]
  const examples = names.map((name, i) => ({
    id: id(), name: name === 'Interview Prep' ? 'Interview' : name, color: COLORS[colorIndices[i]],
    description: 'Example study subject.', weekly: i < 3 ? 300 : 0, demo: true,
  }))
  const subjects = Object.fromEntries(examples.map((subject, i) => [names[i], subject.id]))
  const next = { ...data, subjects: [...data.subjects, ...examples], schedule: [...data.schedule], tasks: [...data.tasks], history: [...data.history] }
  const week = weekDays(today)
  const grid = [
    ['DSA', 'DSA', 'DSA', 'DSA', 'Revision', 'DSA', 'Mock Test'],
    ['Maths', 'Maths', 'Maths', 'Maths', 'Maths', 'Maths', 'Revision'],
    ['Python', 'Python', 'Python', 'Python', 'Project', 'Python', 'Python'],
    ['OS', 'DBMS', 'Interview Prep', 'DBMS', 'OS', 'Project', 'Project'],
    ['Interview Prep', 'DSA', 'DSA', 'Interview Prep', 'DSA', 'Revision', 'DSA'],
    ['Revision', 'Notes', 'Revision', 'Notes', 'Python', 'Mock Test', 'Planning'],
  ]
  const slots = [['06:00', '08:00'], ['08:00', '10:00'], ['10:30', '12:30'], ['14:00', '16:00'], ['16:30', '18:30'], ['19:00', '21:00']]
  grid.forEach((row, i) => row.forEach((title, j) => {
    const [start, end] = slots[i]
    const day = week[j]
    if (next.schedule.some((entry) => day === entry.day && start < entry.end && end > entry.start)) return
    next.schedule.push({ id: id(), subjectId: subjects[title], title, day, start, end, description: 'Example study session.', demo: true })
  }))
  const tasks = [
    ['Solve 10 DSA problems (Arrays)', 'DSA', 0, true, 45, 'high'],
    ['Revise Calculus (Integration)', 'Maths', 0, true, 30, 'medium'],
    ['Practice Python (OOP + 5 questions)', 'Python', 0, false, 45, 'medium'],
    ['Update resume & do 1 mock interview', 'Interview Prep', 0, false, 60, 'high'],
    ['Read database normalization notes', 'DBMS', 0, true, 20, 'low'],
    ['Review sorting algorithms', 'DSA', 0, true, 30, 'medium'],
    ['Summarize operating systems notes', 'OS', 0, true, 25, 'medium'],
    ['Review error handling', 'Python', 0, true, 25, 'low'],
    ['Practice limits', 'Maths', 0, true, 20, 'medium'],
    ['Review class notes', 'Revision', 0, true, 25, 'low'],
    ['Create flash cards', 'Revision', 0, false, 20, 'low'],
    ['Review project milestones', 'Project', 0, false, 25, 'medium'],
    ['DBMS Assignment', 'DBMS', 2, false, 90, 'high'],
    ['OS Mini Project', 'OS', 4, false, 120, 'medium'],
    ['Aptitude Mock Test', 'Mock Test', 5, false, 60, 'low'],
  ]
  tasks.forEach(([title, subject, offset, done, estimate, priority]) => {
    next.tasks.push({ id: id(), title, subjectId: subjects[subject], due: offset ? shiftDay(today, offset) : '', plannedOn: offset ? '' : today,
      completedOn: done ? today : null, estimate, priority, description: '', demo: true })
  })
  for (let i = 11; i >= 0; i--) {
    const day = shiftDay(today, -i)
    const dayStart = +fromKey(day)
    let start = dayStart + 6 * 60 * MINUTE
    if (i === 0 && now - start < 4 * 60 * MINUTE) start = Math.max(dayStart, now - 4 * 60 * MINUTE)
    const lengths = [50, 45, 55, [75, 65, 40, 35][i % 4]]
    lengths.forEach((minutes, j) => {
      const end = start + minutes * MINUTE
      if (end <= now && !data.history.some((record) => record.segments.some(([a, b]) => start < b && end > a))) {
        next.history.push({ id: id(), subjectId: subjects[names[j]], segments: [[start, end]], demo: true })
      }
      start = end + 5 * MINUTE
    })
  }
  if (!data.goals.daily && !data.goals.weekly) {
    next.goals = { daily: 240, weekly: 1500 }
    next.demoGoals = true
  }
  return next
}

export function removeDemo(data) {
  let next = data
  for (const type of ['subjects', 'tasks', 'schedule', 'history']) {
    for (const entry of data[type]) {
      if (entry.demo) next = removeRecord(next, type, entry.id)
    }
  }
  if (next.demoGoals) {
    next = { ...next, goals: { daily: 0, weekly: 0 } }
    delete next.demoGoals
  }
  return next
}
