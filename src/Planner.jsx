import { useState } from 'react'
import { CalendarDays, ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import { dateKey, formatDate, fromKey, shiftDay, weekDays, weekStart } from './model.js'
import { IconButton, Panel } from './ui.jsx'

const SLOTS = {
  '06:00': '08:00', '08:00': '10:00', '10:30': '12:30', '14:00': '16:00', '16:30': '18:30', '19:00': '21:00',
}
const short = (day) => formatDate(day, { month: 'short', day: 'numeric' })

function endAfter(start) {
  const hour = Number(start.slice(0, 2))
  return hour >= 23 ? '23:59' : `${String(hour + 1).padStart(2, '0')}${start.slice(2)}`
}

export default function Planner({ today, anchor, setAnchor, entries, subjects, onAdd, onView, expanded }) {
  const [view, setView] = useState('week')
  const week = weekDays(anchor)
  const monthStart = dateKey(new Date(fromKey(anchor).getFullYear(), fromKey(anchor).getMonth(), 1))
  const monthDays = Array.from({ length: 42 }, (_, i) => shiftDay(weekStart(monthStart), i))
  const rangeLabel = view === 'week'
    ? `${short(week[0])} – ${formatDate(week[6], { month: 'short', day: 'numeric', year: 'numeric' })}`
    : formatDate(anchor, { month: 'long', year: 'numeric' })
  const currentEntries = entries.filter((entry) => week.includes(entry.day))
  const rows = [...new Set([...Object.keys(SLOTS), ...currentEntries.map(({ start }) => start)])].sort()
  const bySlot = new Map(currentEntries.map((entry) => [`${entry.day} ${entry.start}`, entry]))
  const byDay = new Map()
  if (view === 'month') {
    for (const entry of entries) {
      if (!byDay.has(entry.day)) byDay.set(entry.day, [])
      byDay.get(entry.day).push(entry)
    }
    for (const list of byDay.values()) list.sort((a, b) => a.start.localeCompare(b.start))
  }
  function move(direction) {
    const date = fromKey(anchor)
    setAnchor(view === 'week' ? shiftDay(anchor, 7 * direction) : dateKey(new Date(date.getFullYear(), date.getMonth() + direction, 1)))
  }
  function entryButton(entry, showTime = false) {
    const subject = subjects.get(entry.subjectId)
    return <button key={entry.id} className="study-block" style={subject ? { '--subject': subject.color } : undefined}
      title={`${entry.title} · ${entry.start}–${entry.end}${entry.demo ? ' · Demo' : ''}`}
      aria-label={`${entry.title}, ${short(entry.day)}, ${entry.start} to ${entry.end}${entry.demo ? ', demo' : ''}`}
      onClick={() => onView(entry)}>{showTime && <small>{entry.start} </small>}{entry.title}</button>
  }
  return <Panel icon={CalendarDays} title="Weekly Study Planner" className={`planner-panel ${expanded ? 'expanded' : ''}`} actions={<>
    <div className="date-navigation">
      <IconButton icon={ChevronLeft} label={`Previous ${view}`} onClick={() => move(-1)} />
      <button className="planner-range" title={`Go to current ${view}`} aria-label={`Go to current ${view}, showing ${rangeLabel}`} onClick={() => setAnchor(today)}>{rangeLabel}</button>
      <IconButton icon={ChevronRight} label={`Next ${view}`} onClick={() => move(1)} />
    </div>
    <div className="segmented" aria-label="Calendar view">
      <button aria-pressed={view === 'week'} onClick={() => setView('week')}>Week</button>
      <button aria-pressed={view === 'month'} onClick={() => setView('month')}>Month</button>
    </div>
    <IconButton icon={Plus} label="Add study session" onClick={() => onAdd({ day: week.includes(today) ? today : anchor })} />
  </>}>
    <div className="planner-scroll" tabIndex="0" role="region" aria-label={`${view === 'week' ? 'Weekly' : 'Monthly'} calendar grid, scroll horizontally if needed`}>
      {view === 'week' ? <table className="planner-table">
        <thead><tr><th scope="col">Time</th>{week.map((day) => <th scope="col" key={day} className={day === today ? 'current-day day-top' : ''} aria-current={day === today ? 'date' : undefined}>
          <strong>{formatDate(day, { weekday: 'short' })}</strong><span>{short(day)}</span></th>)}</tr></thead>
        <tbody>{rows.map((start, i) => <tr key={start}><th scope="row">{start}{SLOTS[start] && <> <span aria-hidden="true">–</span> {SLOTS[start]}</>}</th>
          {week.map((day) => {
            const entry = bySlot.get(`${day} ${start}`)
            const occupied = !entry && (byDay.get(day) ?? currentEntries).some((other) => other.day === day && other.start < start && start < other.end)
            return <td key={day} className={day === today ? `current-day ${i === rows.length - 1 ? 'day-bottom' : ''}` : ''}>
              {entry ? entryButton(entry) : occupied ? <span className="continued" aria-label="Session continues">·</span> :
                <button className="empty-slot" aria-label={`Add session on ${short(day)} at ${start}`} onClick={() => onAdd({ day, start, end: SLOTS[start] ?? endAfter(start) })}><Plus aria-hidden="true" /></button>}
            </td>
          })}
        </tr>)}</tbody>
      </table> : <div className="month-grid">
        {week.map((day) => <strong key={day}>{formatDate(day, { weekday: 'short' })}</strong>)}
        {monthDays.map((day) => <div className={`month-cell ${day.slice(0, 7) !== monthStart.slice(0, 7) ? 'outside-month' : ''} ${day === today ? 'month-today' : ''}`} key={day}>
          <button className="month-day" aria-label={`Add session on ${short(day)}`} onClick={() => onAdd({ day })}>{Number(day.slice(-2))}<Plus aria-hidden="true" /></button>
          {(byDay.get(day) ?? []).map((entry) => entryButton(entry, true))}
        </div>)}
      </div>}
    </div>
    {expanded && view === 'week' && !currentEntries.length && <p className="calendar-note">No sessions this week. Select a time on the grid to plan your first session.</p>}
  </Panel>
}
