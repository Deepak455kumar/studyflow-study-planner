import { useEffect, useState } from 'react'
import { BookOpen, Coffee, Pause, Play, RotateCcw, Settings, Timer as TimerIcon } from 'lucide-react'
import { MINUTE, MODES, remainingTime } from './model.js'
import { Field, IconButton, Panel, SubjectSelect } from './ui.jsx'

function readout(milliseconds) {
  const total = Math.ceil(milliseconds / 1000)
  return [Math.floor(total / 60), total % 60].map((part) => String(part).padStart(2, '0')).join(':')
}

export default function Timer({ timer, preferences, subjects, mode, setMode, subject, setSubject, action, openSettings, expanded }) {
  const [now, setNow] = useState(Date.now)
  const running = Boolean(timer && timer.endsAt !== null)
  const currentMode = timer?.mode ?? mode
  useEffect(() => {
    const update = () => setNow(Date.now())
    update()
    if (!running) return undefined
    const interval = window.setInterval(update, 250)
    document.addEventListener('visibilitychange', update)
    return () => {
      window.clearInterval(interval)
      document.removeEventListener('visibilitychange', update)
    }
  }, [running, timer?.id])
  const initial = timer ? timer.remaining + timer.segments.reduce((sum, [start, end]) => sum + end - start, 0) : preferences[currentMode] * MINUTE
  const remaining = timer ? remainingTime(timer, now) : initial
  const title = currentMode === 'focus' ? 'Focus Time' : currentMode === 'short' ? 'Short Break' : 'Long Break'
  const Symbol = currentMode === 'focus' ? BookOpen : Coffee
  const selectedSubject = subjects.find(({ id }) => id === (timer ? timer.subjectId : subject))
  return <Panel icon={TimerIcon} title="Focus Timer" detail="(Pomodoro)" className={`timer-panel ${expanded ? 'timer-expanded' : ''}`}
    actions={<IconButton icon={Settings} label="Timer settings" onClick={openSettings} />}>
    <div className="timer-content">
      <div className="timer-modes" aria-label="Timer mode">
        {Object.entries(MODES).map(([key, label]) => <button key={key} aria-pressed={currentMode === key} onClick={() => setMode(key)}>{label} <span>({preferences[key]} min)</span></button>)}
      </div>
      <div className="timer-stage">
        <div className="timer-wave" aria-hidden="true" />
        <div className="clock-ring" style={{ '--remaining': `${remaining / initial * 100}%` }}>
          <div className="clock-face"><Symbol aria-hidden="true" /><div className="timer-value" role="timer" aria-label={`${title} remaining`}>{readout(remaining)}</div><div>{title}</div></div>
        </div>
      </div>
      <div className="timer-controls">
        <button className="button primary" disabled={running} onClick={() => action(timer ? 'resume' : 'start')}>
          <Play aria-hidden="true" fill="currentColor" />{running ? 'Running' : timer ? 'Resume' : currentMode === 'focus' ? 'Start Focus' : 'Start Break'}
        </button>
        <button className="button subtle" disabled={!running} onClick={() => action('pause')}><Pause aria-hidden="true" fill="currentColor" />Pause</button>
        <IconButton icon={RotateCcw} label="Reset timer" disabled={!timer} onClick={() => action('reset')} />
      </div>
      {expanded && <Field className="timer-subject" label="Focus subject">
        <SubjectSelect subjects={subjects} value={timer ? timer.subjectId ?? '' : subject} disabled={Boolean(timer)} onChange={(event) => setSubject(event.target.value)} />
      </Field>}
      {!expanded && selectedSubject && <p className="timer-current-subject">{selectedSubject.name}</p>}
      <span className="sr-only" role="status">{running ? `${title} running` : timer ? `${title} paused with ${Math.ceil(remaining / 60000)} minutes remaining` : `${title} ready`}</span>
    </div>
  </Panel>
}
