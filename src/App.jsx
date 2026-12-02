import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Bell, CalendarDays, ChartNoAxesCombined, Check, ChevronDown, ChevronLeft, ChevronRight,
  Flame, GraduationCap, House, Layers3, Menu, Pencil, Power, ShieldCheck, SquareCheckBig, Target, Timer as TimerIcon, Trash2,
} from 'lucide-react'
import {
  dateKey, dueStatus, durationText, emptyData, finishTimer, focusCsv, focusTotals, formatDate, newTimer, pauseTimer,
  progress, rangeTotal, removeRecord, resumeTimer, shiftDay, studyStreak, toggleTask, validateBackup, validateSettings, weekDays,
} from './model.js'
import { addDemo, removeDemo } from './demo.js'
import { useProfile } from './useProfile.js'
import { Chip, Empty, Field, FormActions, IconButton, Meter, Modal, RecordEditor } from './ui.jsx'
import { Deadlines, FocusPlan, Goals, Subjects, TaskManager, TodayTasks, fullDate } from './Sections.jsx'
import { FocusChart, Insights } from './Analytics.jsx'
import Planner from './Planner.jsx'
import Timer from './Timer.jsx'

const SECTIONS = [
  ['dashboard', 'Dashboard', House], ['today', 'Today’s Focus', Target], ['calendar', 'Weekly Calendar', CalendarDays],
  ['tasks', 'Tasks', SquareCheckBig], ['subjects', 'Subjects', Layers3], ['goals', 'Goals', Target], ['insights', 'Insights', ChartNoAxesCombined],
  ['timer', 'Focus Timer', TimerIcon],
]
const TOP = [SECTIONS[0], ['calendar', 'Study Planner', CalendarDays], SECTIONS[7], ['insights', 'Analytics', ChartNoAxesCombined], SECTIONS[5]]
const SECTION_IDS = new Set(SECTIONS.map(([key]) => key))
const route = () => SECTION_IDS.has(location.hash.slice(1)) ? location.hash.slice(1) : 'dashboard'
const SUBTITLES = {
  today: 'Choose what to work on and start a focus session.',
  calendar: 'Plan your study sessions in local time.',
  tasks: 'Organize assignments, revisions, and deadlines.',
  subjects: 'Give each area of study a color and a weekly target.',
  goals: 'Track recorded focus time against your targets.',
  insights: 'Explore your completed focus sessions and task activity.',
  timer: 'Time a focused study session or take a break.',
}

function NavLinks({ items, section, pending, onNavigate }) {
  return items.map(([key, label, Icon]) => <a key={key} href={`#${key}`} aria-current={key === section ? 'page' : undefined} onClick={() => onNavigate(key)}>
    <Icon aria-hidden="true" /><span>{label}</span>{key === 'tasks' && pending > 0 && <span className="nav-count" aria-hidden="true">{pending}</span>}
  </a>)
}

function Kpi({ icon: Icon, tone, title, value, note, badge, badgeTone, percent }) {
  return <section className="kpi">
    <div className={`kpi-icon ${tone}`}><Icon aria-hidden="true" /></div>
    <div className="kpi-content">
      <h2>{title}</h2>
      <div className="kpi-value"><strong>{value}</strong>{badge && <Chip tone={badgeTone}>{badge}</Chip>}</div>
      {note && <p>{note}</p>}
      {percent !== undefined && <Meter percent={percent} label={title} />}
    </div>
  </section>
}

function DashboardMetrics({ focus, prior, taskCount, taskDone, weekly, goal, streak, priorStreak, isToday }) {
  const taskPercent = progress(taskDone, taskCount)
  const goalPercent = progress(weekly, goal)
  const change = prior ? Math.round((focus - prior) / prior * 100) : null
  const streakGrowth = streak - priorStreak
  return <div className="kpi-grid">
    <Kpi icon={Power} tone="amber" title="Focus Time" value={durationText(focus)} note={`vs. ${isToday ? 'yesterday' : 'previous day'} (${durationText(prior)})`}
      badge={change === null || change === 0 ? undefined : `${change > 0 ? '↑ +' : '↓ '}${change}%`} badgeTone={change > 0 ? 'green' : 'orange'} />
    <Kpi icon={Check} tone="lime" title="Tasks Completed" value={`${taskDone} / ${taskCount}`} note={taskCount ? undefined : 'No tasks for this day'}
      badge={taskPercent === null ? undefined : `${taskPercent}%`} badgeTone="orange" percent={taskCount ? taskPercent : undefined} />
    <Kpi icon={Flame} tone="flame" title="Study Streak" value={`${streak} ${streak === 1 ? 'day' : 'days'}`} note={streak ? 'Keep it up!' : 'Complete a focus session'}
      badge={streakGrowth > 0 ? `↑ +${streakGrowth} ${streakGrowth === 1 ? 'day' : 'days'}` : undefined} badgeTone="green" />
    <Kpi icon={Target} tone="sun" title="Weekly Goal" value={goal ? `${Number((weekly / 60).toFixed(1))} / ${Number((goal / 60).toFixed(1))} hrs` : durationText(weekly)}
      note={goal ? undefined : 'No weekly target set'} badge={goalPercent === null ? undefined : `${goalPercent}%`} badgeTone="orange" percent={goal ? goalPercent : undefined} />
  </div>
}

function download(name, type, payload) {
  const url = URL.createObjectURL(new Blob([payload], { type }))
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function DataSettings({ data, status, today, onClose, onImport, onClear, onDemo, demo }) {
  const [error, setError] = useState('')
  async function inspectFile(event) {
    const file = event.currentTarget.files[0]
    event.currentTarget.value = ''
    if (!file) return
    try {
      if (file.size > 16 * 1024 * 1024) throw new Error('Choose a backup smaller than 16 MB.')
      let parsed
      try {
        parsed = JSON.parse(await file.text())
      } catch {
        throw new Error('This file does not contain valid JSON.')
      }
      onImport(validateBackup(parsed))
    } catch (fault) {
      setError(fault.message)
    }
  }
  return <Modal title="Data & privacy" onClose={onClose}><div className="dialog-body data-options">
    <p className="muted">StudyFlow keeps your data in this browser. Clearing browser storage may remove it. Export a JSON backup to keep a copy.</p>
    <div className="data-buttons">
      <button className="button subtle" disabled={status === 'invalid'} onClick={() => download(`studyflow-backup-${today}.json`, 'application/json', JSON.stringify(data, null, 2))}>Export JSON backup</button>
      <button className="button subtle" disabled={status === 'invalid'} onClick={() => download(`studyflow-focus-${today}.csv`, 'text/csv;charset=utf-8', focusCsv(data))}>Export focus CSV</button>
      <label className="file-button button subtle">Import JSON backup<input type="file" accept=".json,application/json" aria-label="Import JSON backup" onChange={inspectFile} /></label>
      <button className="button subtle" onClick={() => window.print()}>Print summary</button>
    </div>
    {error && <p className="form-error" role="alert">{error}</p>}
    <div className="data-divider">
      <button className="button subtle" disabled={status === 'invalid'} onClick={onDemo}>{demo ? 'Remove demo data' : 'Load demo data'}</button>
      <button className="button danger" onClick={onClear}>Delete stored data</button>
    </div>
  </div></Modal>
}

function SettingsDialog({ type, data, save, onClose, prepareAudio }) {
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  const timer = type === 'timerSettings'
  const budget = type === 'budget'
  async function submit(event) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    const value = (key) => Number(fields.get(key))
    setPending(true)
    setError('')
    try {
      let notifications = fields.has('notifications')
      if (timer && notifications) {
        if (!('Notification' in window)) throw new Error('This browser does not support browser notifications.')
        notifications = await Notification.requestPermission() === 'granted'
        if (!notifications) throw new Error('Browser notifications are blocked. Allow them in browser settings or untick the option.')
      }
      if (timer && fields.has('sound')) prepareAudio()
      await save((previous) => {
        const next = { ...previous }
        if (timer) next.preferences = { ...previous.preferences, focus: value('focus'), short: value('short'), long: value('long'), sound: fields.has('sound'), notifications }
        else if (budget) next.preferences = { ...previous.preferences, available: value('available') }
        else {
          next.goals = { daily: value('daily'), weekly: value('weekly') }
          delete next.demoGoals
        }
        validateSettings(next)
        return next
      })
      onClose()
    } catch (fault) {
      setError(fault.message)
      setPending(false)
    }
  }
  return <Modal title={timer ? 'Timer settings' : budget ? 'Available study time' : 'Edit focus goals'} onClose={onClose}><form className="dialog-form" onSubmit={submit}>
    {timer ? <>
      <div className="form-grid timer-settings-fields">{[['focus', 'Focus'], ['short', 'Short break'], ['long', 'Long break']].map(([key, label]) =>
        <Field key={key} label={`${label} (minutes)`}><input name={key} type="number" required min="1" max="180" defaultValue={data.preferences[key]} /></Field>)}</div>
      <label className="check-field"><input name="sound" type="checkbox" defaultChecked={data.preferences.sound} />Play a sound on completion</label>
      <label className="check-field"><input name="notifications" type="checkbox" defaultChecked={data.preferences.notifications} />Show browser notifications</label>
      {data.timer && <p className="muted">Updated durations apply to the next timer.</p>}
    </> : budget ? <>
      <Field label="Study time available today (minutes)"><input name="available" type="number" min="0" max="1440" defaultValue={data.preferences.available} /></Field>
      <p className="muted">Set this to zero to view ranked tasks without a time budget.</p>
    </> : <>
      <div className="form-grid">
        <Field label="Daily focus goal (minutes)"><input name="daily" type="number" min="0" max="1440" defaultValue={data.goals.daily} /></Field>
        <Field label="Weekly focus goal (minutes)"><input name="weekly" type="number" min="0" max="10080" defaultValue={data.goals.weekly} /></Field>
      </div><p className="muted">Set a goal to zero to disable it.</p>
    </>}
    {error && <p className="form-error" role="alert">{error}</p>}
    <FormActions onClose={onClose} pending={pending} />
  </form></Modal>
}

let audio
function prepareAudio() {
  try {
    audio ??= new AudioContext()
    if (audio.state === 'suspended') audio.resume().catch(() => {})
  } catch {
    // Some browsers restrict sound to an active user gesture.
  }
}

function chime() {
  if (audio?.state !== 'running') return
  const tone = audio.createOscillator()
  const volume = audio.createGain()
  tone.frequency.setValueAtTime(740, audio.currentTime)
  volume.gain.setValueAtTime(0.15, audio.currentTime)
  volume.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.45)
  tone.connect(volume).connect(audio.destination)
  tone.start()
  tone.stop(audio.currentTime + 0.48)
}

export default function App() {
  const { data, status, save } = useProfile()
  const [section, setSection] = useState(route)
  const [today, setToday] = useState(() => dateKey())
  const [pickedDay, setPickedDay] = useState(null)
  const [plannerDay, setPlannerDay] = useState(null)
  const [drawer, setDrawer] = useState(false)
  const [modal, setModal] = useState(null)
  const [message, setMessage] = useState('')
  const [mode, setMode] = useState('focus')
  const [subject, setSubject] = useState('')
  const [confirmPending, setConfirmPending] = useState(false)
  const [confirmError, setConfirmError] = useState('')
  const subjects = useMemo(() => new Map(data.subjects.map((item) => [item.id, item])), [data.subjects])
  const totals = useMemo(() => focusTotals(data.history), [data.history])
  const demo = Boolean(data.demoGoals || ['subjects', 'tasks', 'schedule', 'history'].some((key) => data[key].some((item) => item.demo)))
  const todayPending = data.tasks.filter((task) => !task.completedOn && (task.plannedOn === today || task.due === today)).length
  const deadlineCount = data.tasks.filter((task) => task.due && !task.completedOn).length
  const day = pickedDay ?? today
  const dayTasks = data.tasks.filter((task) => task.plannedOn === day || task.due === day || task.completedOn === day)
  const weekMinutes = rangeTotal(totals.daily, weekDays(day))
  const close = () => setModal(null)

  useEffect(() => {
    const handleRoute = () => { setSection(route()); setDrawer(false); window.scrollTo(0, 0) }
    const refreshDate = () => setToday(dateKey())
    const interval = window.setInterval(refreshDate, 15000)
    window.addEventListener('hashchange', handleRoute)
    document.addEventListener('visibilitychange', refreshDate)
    return () => {
      window.removeEventListener('hashchange', handleRoute)
      document.removeEventListener('visibilitychange', refreshDate)
      window.clearInterval(interval)
    }
  }, [])

  useEffect(() => {
    if (!drawer) return undefined
    const breakpoint = window.matchMedia('(min-width: 721px)')
    const menu = document.querySelector('.mobile-menu')
    const closeOnDesktop = () => { if (breakpoint.matches) setDrawer(false) }
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') {
        setDrawer(false)
        menu.focus()
      }
    }
    const firstLink = document.querySelector('.side-nav a[aria-current]') ?? document.querySelector('.side-nav a')
    firstLink.focus()
    window.addEventListener('keydown', closeOnEscape)
    breakpoint.addEventListener('change', closeOnDesktop)
    return () => {
      window.removeEventListener('keydown', closeOnEscape)
      breakpoint.removeEventListener('change', closeOnDesktop)
    }
  }, [drawer])

  useEffect(() => {
    if (!message) return undefined
    const timer = window.setTimeout(() => setMessage(''), 5500)
    return () => window.clearTimeout(timer)
  }, [message])

  const complete = useCallback(async (expectedId) => {
    let finished
    let preferences
    await save((previous) => {
      const next = finishTimer(previous, Date.now(), expectedId)
      if (next !== previous) {
        finished = previous.timer.mode
        preferences = previous.preferences
      }
      return next
    })
    if (finished) {
      const text = finished === 'focus' ? 'Focus session complete. Study time recorded.' : 'Break complete.'
      setMessage(text)
      if (preferences.sound) chime()
      if (preferences.notifications && window.Notification?.permission === 'granted') {
        try { new Notification('StudyFlow', { body: text }) } catch { /* In-app completion remains visible. */ }
      }
    }
  }, [save])

  useEffect(() => {
    const timer = data.timer
    if (!timer || timer.endsAt === null) return undefined
    let timeout
    let checking = false
    const check = async () => {
      window.clearTimeout(timeout)
      const remaining = timer.endsAt - Date.now()
      if (remaining > 0) {
        timeout = window.setTimeout(check, Math.min(remaining, 60000))
      } else if (!checking) {
        checking = true
        try { await complete(timer.id) } catch (fault) { setMessage(fault.message) }
        checking = false
      }
    }
    check()
    window.addEventListener('focus', check)
    document.addEventListener('visibilitychange', check)
    return () => {
      window.clearTimeout(timeout)
      window.removeEventListener('focus', check)
      document.removeEventListener('visibilitychange', check)
    }
  }, [data.timer?.endsAt, data.timer?.id, complete])

  function go(key) {
    if (location.hash !== `#${key}`) location.hash = key
    setSection(key)
    setDrawer(false)
  }
  async function commit(update) {
    try { await save(update) } catch (fault) { setMessage(fault.message) }
  }
  function edit(type, record, preset) { setModal({ type: 'edit', collection: type, record, preset }) }
  function confirm(title, text, label, perform, { danger = true, back = null } = {}) {
    setConfirmError('')
    setConfirmPending(false)
    setModal({ type: 'confirm', title, text, label, perform, danger, back })
  }
  function deleteRecord(type, record) {
    const description = type === 'subjects'
      ? 'The associated tasks, scheduled sessions, and focus history will be kept and become unassigned. This subject’s goal will be deleted.'
      : type === 'tasks' ? 'This task will be removed from your list and completion totals.'
        : 'This session will be removed from your calendar.'
    confirm(`Delete ${record.name ?? record.title}?`, description, 'Delete', () => save((previous) => removeRecord(previous, type, record.id)))
  }
  function toggleDemo() {
    if (demo) {
      confirm('Remove demo data?', 'Example subjects, tasks, sessions, and focus history will be removed. Your own records will be kept.', 'Remove demo data', () => save(removeDemo))
    } else {
      commit((previous) => addDemo(previous, today))
    }
  }
  function changeMode(next) {
    if (next === (data.timer?.mode ?? mode)) return
    if (data.timer) confirm('Switch timer mode?', 'The current countdown will be discarded. Unfinished focus time is not recorded.', 'Switch mode', async () => {
      await save((previous) => previous.timer?.id === data.timer.id ? { ...finishTimer(previous, Date.now(), data.timer.id), timer: null } : previous)
      setMode(next)
    }, { danger: false })
    else setMode(next)
  }
  function timerAction(action) {
    const now = Date.now()
    if (data.preferences.sound) prepareAudio()
    if (action === 'reset' && data.timer) setMode(data.timer.mode)
    commit((previous) => {
      const { timer } = previous
      if (action === 'start' && !timer) return { ...previous, timer: newTimer(mode, previous.preferences[mode], mode === 'focus' && previous.subjects.some(({ id }) => id === subject) ? subject : null, now) }
      if (!timer || timer.id !== data.timer?.id) return previous
      if (timer.endsAt !== null && timer.endsAt <= now) return finishTimer(previous, now, timer.id)
      if (action === 'reset') return { ...previous, timer: null }
      if (action === 'pause') return { ...previous, timer: pauseTimer(timer, now) }
      if (action === 'resume') return { ...previous, timer: resumeTimer(timer, now) }
      return previous
    })
  }
  const addTask = () => edit('tasks')
  const editTask = (record) => edit('tasks', record)
  const onToggle = (target) => commit((previous) => toggleTask(previous, target, dateKey()))
  const calendarProps = {
    today, anchor: plannerDay ?? day, setAnchor: setPlannerDay, entries: data.schedule, subjects,
    onAdd: (preset) => edit('schedule', undefined, preset), onView: (record) => setModal({ type: 'session', record }),
  }
  const timerProps = {
    timer: data.timer, preferences: data.preferences, subjects: data.subjects, mode, setMode: changeMode, subject: subjects.has(subject) ? subject : '',
    setSubject, action: timerAction, openSettings: () => setModal({ type: 'timerSettings' }),
  }
  const onTimer = () => go('timer')
  const dateLabel = `${formatDate(day, { weekday: 'long' })}, ${day.slice(-2)} ${formatDate(day, { month: 'short' })}, ${day.slice(0, 4)}`
  const currentTitle = SECTIONS.find(([key]) => key === section)?.[1]

  return <>
    <a className="skip-link" href="#main-content" onClick={(event) => { event.preventDefault(); document.getElementById('main-content').focus() }}>Skip to content</a>
    <header className="topbar">
      <a className="brand" href="#dashboard" onClick={() => go('dashboard')}><GraduationCap aria-hidden="true" /><span>Study<strong>Flow</strong></span></a>
      <nav className="top-nav" aria-label="Main navigation"><NavLinks items={TOP} section={section} onNavigate={go} /></nav>
      <div className="top-tools">
        <IconButton icon={TimerIcon} label="Open focus timer" className="mobile-timer" onClick={onTimer} />
        <div className="bell-wrap"><IconButton icon={Bell} label="View upcoming deadlines" className="bell" onClick={() => setModal({ type: 'deadlines' })} />
          {deadlineCount > 0 && <span className="bell-dot" aria-hidden="true" />}</div>
        <button className="profile-button" type="button" aria-label="Data & privacy" onClick={() => setModal({ type: 'data' })}><span className="avatar">SF</span><ChevronDown aria-hidden="true" /></button>
        <IconButton icon={Menu} label={drawer ? 'Close navigation' : 'Open navigation'} className="mobile-menu" aria-expanded={drawer} onClick={() => setDrawer(!drawer)} />
      </div>
    </header>
    {drawer && <button className="drawer-scrim" aria-label="Close mobile navigation" onClick={() => setDrawer(false)} />}
    <aside className={`sidebar ${drawer ? 'sidebar-open' : ''}`}>
      <div className="sidebar-decoration" aria-hidden="true" />
      <nav className="side-nav" aria-label="Study sections"><NavLinks items={SECTIONS.slice(0, 7)} section={section} pending={todayPending} onNavigate={go} /></nav>
      <div className="privacy-card">
        <ShieldCheck aria-hidden="true" /><div>
          <button className="text-button privacy-title" onClick={() => setModal({ type: 'data' })}>Local-First & Private</button>
          <p>Your data stays in your browser. No account required.</p>
          <button className="text-button demo-side" disabled={status === 'loading' || status === 'invalid'} onClick={toggleDemo}>{demo ? 'Remove demo data' : 'Load demo data'}</button>
        </div>
      </div>
    </aside>
    <main id="main-content" className="main" tabIndex="-1" inert={drawer}>
      <div className="page-heading">
        <div>
          <h1>{section === 'dashboard' ? <>Make every <em>study hour</em> count.</> : currentTitle}</h1>
          <p>{section === 'dashboard' ? 'Plan smart  ·  Focus better  ·  Track your progress' : SUBTITLES[section]}</p>
        </div>
        <div className="heading-actions">
          {demo && <Chip tone="orange" className="demo-badge">Demo data</Chip>}
          {section === 'dashboard' && <div className="dashboard-dates">
            <button className="button date-button" title="Return to today" onClick={() => { setPickedDay(null); setPlannerDay(null) }}><CalendarDays aria-hidden="true" />{dateLabel}</button>
            <IconButton icon={ChevronLeft} label="Previous day" onClick={() => { setPickedDay(shiftDay(day, -1)); setPlannerDay(null) }} />
            <IconButton icon={ChevronRight} label="Next day" onClick={() => { setPickedDay(shiftDay(day, 1)); setPlannerDay(null) }} />
          </div>}
        </div>
      </div>
      {status === 'loading' && <p role="status" className="notice">Loading your StudyFlow data…</p>}
      {status === 'temporary' && <p role="alert" className="notice">Browser storage is unavailable. Changes are temporary. You can export them in Data & privacy.</p>}
      {status === 'invalid' && <p role="alert" className="notice">Stored data could not be read. Restore a backup or clear the stored profile in Data & privacy.</p>}
      {section === 'dashboard' && <div className="dashboard">
        <DashboardMetrics focus={totals.daily[day] ?? 0} prior={totals.daily[shiftDay(day, -1)] ?? 0}
          taskCount={dayTasks.length} taskDone={dayTasks.filter((task) => task.completedOn).length} weekly={weekMinutes} goal={data.goals.weekly}
          streak={studyStreak(totals.daily, day)} priorStreak={studyStreak(totals.daily, shiftDay(day, -1))} isToday={day === today} />
        <div className="workspace-grid"><Planner {...calendarProps} /><Timer {...timerProps} /></div>
        <div className="summary-grid">
          <TodayTasks tasks={dayTasks} subjects={subjects} day={day} today={today} onToggle={onToggle} onEdit={editTask}
            onAdd={() => edit('tasks', undefined, { day })} onTasks={() => go('tasks')} />
          <FocusChart daily={totals.daily} day={day} today={today} compact onTimer={onTimer} />
          <Deadlines tasks={data.tasks} subjects={subjects} today={today} onEdit={editTask} onTasks={() => go('tasks')} />
        </div>
        {!demo && <button className="text-button mobile-demo" disabled={status === 'loading' || status === 'invalid'} onClick={toggleDemo}>Load demo data</button>}
      </div>}
      {section === 'today' && <div className="workspace-grid standalone">
        <FocusPlan data={data} today={today} onSettings={() => setModal({ type: 'budget' })} onEdit={editTask} onAdd={addTask} />
        <Timer {...timerProps} expanded />
      </div>}
      {section === 'calendar' && <Planner {...calendarProps} expanded />}
      {section === 'tasks' && <TaskManager tasks={data.tasks} subjects={subjects} today={today} onToggle={onToggle} onAdd={addTask} onEdit={editTask} onDelete={(task) => deleteRecord('tasks', task)} />}
      {section === 'subjects' && <Subjects subjects={data.subjects} onAdd={() => edit('subjects')} onEdit={(record) => edit('subjects', record)} onDelete={(record) => deleteRecord('subjects', record)} />}
      {section === 'goals' && <Goals data={data} totals={totals} today={today} onSettings={() => setModal({ type: 'goalSettings' })} onSubject={(record) => edit('subjects', record)} />}
      {section === 'insights' && <Insights data={data} totals={totals} today={today} onTimer={onTimer} />}
      {section === 'timer' && <div className="timer-page"><Timer {...timerProps} expanded /></div>}
    </main>
    <section className="print-summary">
      <h1>StudyFlow productivity summary</h1><p>Week of {fullDate(weekDays(today)[0])}{demo ? ' · Includes demo data' : ''}</p>
      <p>Recorded focus: {durationText(rangeTotal(totals.daily, weekDays(today)))}</p>
      <p>Weekly goal: {data.goals.weekly ? durationText(data.goals.weekly) : 'No goal set'}</p>
      <p>Study streak: {studyStreak(totals.daily, today)} days</p>
      <p>Tasks completed this week: {data.tasks.filter(({ completedOn }) => weekDays(today).includes(completedOn)).length}</p>
      <h2>Daily recorded focus</h2>
      <table><thead><tr><th>Date</th><th>Focus</th></tr></thead><tbody>{weekDays(today).map((date) => <tr key={date}><td>{fullDate(date)}</td><td>{durationText(totals.daily[date] ?? 0)}</td></tr>)}</tbody></table>
      <h2>Pending deadlines</h2>
      {deadlineCount ? <ul>{data.tasks.filter((task) => task.due && !task.completedOn).sort((a, b) => a.due.localeCompare(b.due)).map((task) => <li key={task.id}>{task.title} · {fullDate(task.due)} · {dueStatus(task.due, today).label}</li>)}</ul> : <p>No pending deadlines.</p>}
    </section>
    {message && <p className="toast" role="status">{message}</p>}
    {modal?.type === 'edit' && <RecordEditor type={modal.collection} record={modal.record} data={data} save={save} today={today} preset={modal.preset} onClose={close} />}
    {modal?.type === 'session' && <Modal title={modal.record.title} onClose={close}><div className="dialog-body session-detail">
      <p>{fullDate(modal.record.day)} · {modal.record.start}–{modal.record.end}</p>
      <p className="muted">{subjects.get(modal.record.subjectId)?.name ?? 'Unassigned'}{modal.record.demo ? ' · Demo' : ''}</p>
      {modal.record.description && <p>{modal.record.description}</p>}
      <div className="form-actions">
        <button className="button danger" onClick={() => deleteRecord('schedule', modal.record)}><Trash2 aria-hidden="true" />Delete session</button>
        <button className="button primary" onClick={() => edit('schedule', modal.record)}><Pencil aria-hidden="true" />Edit session</button>
      </div>
    </div></Modal>}
    {modal?.type === 'deadlines' && <Modal title="Pending deadlines" onClose={close}><div className="dialog-body">
      {deadlineCount ? <ul className="deadline-list">{data.tasks.filter((task) => task.due && !task.completedOn).sort((a, b) => a.due.localeCompare(b.due)).map((task) => {
        const urgency = dueStatus(task.due, today)
        return <li key={task.id}><span className={`deadline-dot ${urgency.tone}`} aria-hidden="true" />
          <button className="deadline-task" onClick={() => editTask(task)}><strong>{task.title}</strong><span>{subjects.get(task.subjectId)?.name ?? 'Unassigned'} · {fullDate(task.due)}</span></button>
          <Chip tone={urgency.tone}>{urgency.label}</Chip></li>
      })}</ul> : <Empty>No pending deadlines.</Empty>}
    </div></Modal>}
    {modal?.type === 'data' && <DataSettings data={data} status={status} today={today} onClose={close} demo={demo}
      onDemo={() => { close(); toggleDemo() }}
      onImport={(backup) => confirm('Replace your StudyFlow data?', 'This backup will replace the current profile, including any active timer. Export a copy of the current profile first if you need it.',
        'Replace with backup', async () => { await save(() => backup, { replace: true }); setMessage('StudyFlow backup restored.') }, { back: 'data' })}
      onClear={() => confirm('Delete all stored data?', 'Your tasks, subjects, schedule, goals, preferences, and focus history will be cleared from this browser.',
        'Delete all data', async () => { await save(emptyData, { replace: true }); setMode('focus'); setSubject(''); setMessage('StudyFlow data cleared.') }, { back: 'data' })} />}
    {['timerSettings', 'goalSettings', 'budget'].includes(modal?.type) && <SettingsDialog type={modal.type} data={data} save={save} onClose={close} prepareAudio={prepareAudio} />}
    {modal?.type === 'confirm' && <Modal title={modal.title} onClose={() => { if (!confirmPending) setModal(modal.back ? { type: modal.back } : null) }}>
      <div className="dialog-body"><p>{modal.text}</p>{confirmError && <p className="form-error" role="alert">{confirmError}</p>}
        <div className="form-actions"><button className="button subtle" disabled={confirmPending} onClick={() => setModal(modal.back ? { type: modal.back } : null)}>Cancel</button>
          <button className={`button ${modal.danger ? 'danger' : 'primary'}`} disabled={confirmPending} onClick={async () => {
            setConfirmPending(true)
            try { await modal.perform(); close() } catch (fault) { setConfirmError(fault.message) } finally { setConfirmPending(false) }
          }}>{modal.label}</button></div></div>
    </Modal>}
  </>
}
