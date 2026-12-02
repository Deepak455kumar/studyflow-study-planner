import { useState } from 'react'
import { CalendarDays, Check, Goal, Layers3, Pencil, Plus, SquareCheckBig, Target, Trash2 } from 'lucide-react'
import { PRIORITIES, dueStatus, formatDate, rangeTotal, rankTasks, weekDays } from './model.js'
import { GoalProgress } from './Analytics.jsx'
import { Chip, Empty, Field, IconButton, Panel } from './ui.jsx'

export const briefDate = (key) => formatDate(key, { weekday: 'short', day: '2-digit', month: 'short' })
export const fullDate = (key) => formatDate(key, { day: 'numeric', month: 'short', year: 'numeric' })

function TaskCheck({ task, onToggle }) {
  return <button className="task-check" type="button" aria-pressed={Boolean(task.completedOn)}
    aria-label={`${task.completedOn ? 'Reopen' : 'Complete'} ${task.title}`} onClick={() => onToggle(task.id)}>
    {task.completedOn && <Check aria-hidden="true" />}
  </button>
}

export function TodayTasks({ tasks, subjects, day, today, onToggle, onAdd, onTasks, onEdit }) {
  const completed = tasks.filter(({ completedOn }) => completedOn).length
  return <Panel icon={SquareCheckBig} title={day === today ? 'Today’s Tasks' : 'Tasks'} detail={`(${briefDate(day)})`} className="today-tasks"
    actions={tasks.length ? <button className="chip green" title="View all tasks" onClick={onTasks}>{completed} / {tasks.length} completed</button> :
      <IconButton icon={Plus} label="Add task" onClick={onAdd} />}>
    {tasks.length ? <ul className="task-preview">
      {tasks.slice(0, 4).map((task) => <li key={task.id}>
        <TaskCheck task={task} onToggle={onToggle} />
        <button className="row-title" onClick={() => onEdit(task)} title={task.title}>{task.title}</button>
        {subjects.get(task.subjectId) && <Chip subject={subjects.get(task.subjectId)} />}
        <span className={`mini-status ${task.completedOn ? 'done' : ''}`} aria-label={task.completedOn ? 'Completed' : 'Pending'}>{task.completedOn ? <Check aria-hidden="true" /> : '0%'}</span>
      </li>)}
    </ul> : <Empty action="Add a task" onAction={onAdd}>No tasks for this day.</Empty>}
  </Panel>
}

export function Deadlines({ tasks, subjects, today, onEdit, onTasks }) {
  const upcoming = tasks.filter(({ due, completedOn }) => due && !completedOn).sort((a, b) => a.due.localeCompare(b.due))
  return <Panel icon={CalendarDays} title="Upcoming Deadlines" className="deadline-panel">
    {upcoming.length ? <ul className="deadline-list">{upcoming.slice(0, 3).map((task) => {
      const urgency = dueStatus(task.due, today)
      return <li key={task.id}><span className={`deadline-dot ${urgency.tone}`} aria-hidden="true" />
        <button className="deadline-task" onClick={() => onEdit(task)}><strong>{task.title}</strong><span>{subjects.get(task.subjectId)?.name ?? 'Unassigned'} · {fullDate(task.due)}</span></button>
        <Chip tone={urgency.tone}>{urgency.label}</Chip>
      </li>
    })}</ul> : <Empty action="View tasks" onAction={onTasks}>No pending deadlines.</Empty>}
  </Panel>
}

export function TaskManager({ tasks, subjects, today, onToggle, onAdd, onEdit, onDelete }) {
  const [filter, setFilter] = useState('all')
  const [sort, setSort] = useState('deadline')
  const visible = tasks.filter(({ completedOn }) => filter === 'all' || (filter === 'completed' ? completedOn : !completedOn)).sort((a, b) =>
    (sort === 'priority' ? PRIORITIES.indexOf(b.priority) - PRIORITIES.indexOf(a.priority) : 0) ||
    (a.due || '9999').localeCompare(b.due || '9999') || a.title.localeCompare(b.title))
  return <Panel icon={SquareCheckBig} title="Task list" actions={<button className="button primary" onClick={onAdd}><Plus aria-hidden="true" />Add task</button>} className="management-panel">
    <div className="list-controls">
      <Field label="Status"><select value={filter} onChange={(event) => setFilter(event.target.value)}><option value="all">All tasks</option><option value="pending">Pending</option><option value="completed">Completed</option></select></Field>
      <Field label="Sort by"><select value={sort} onChange={(event) => setSort(event.target.value)}><option value="deadline">Deadline</option><option value="priority">Priority</option></select></Field>
    </div>
    {visible.length ? <ul className="management-list">{visible.map((task) => {
      const subject = subjects.get(task.subjectId)
      const due = task.due && !task.completedOn ? dueStatus(task.due, today) : null
      return <li key={task.id} className={task.completedOn ? 'completed-row' : ''}>
        <TaskCheck task={task} onToggle={onToggle} />
        <div className="managed-record">
          <button className="row-title" onClick={() => onEdit(task)}>{task.title}</button>
          {task.description && <p>{task.description}</p>}
          <div className="record-status">
            {subject && <Chip subject={subject} />}
            <Chip tone={task.priority === 'high' ? 'orange' : undefined}>{task.priority} priority</Chip>
            {task.due && <span>Due {fullDate(task.due)}</span>}
            {due && <Chip tone={due.tone}>{due.label}</Chip>}
            {task.plannedOn && <span>Planned {fullDate(task.plannedOn)}</span>}
            {task.completedOn && <Chip tone="green">Completed</Chip>}
            {task.demo && <Chip>Demo</Chip>}
          </div>
        </div>
        <div className="row-actions">
          <IconButton icon={Pencil} label={`Edit ${task.title}`} onClick={() => onEdit(task)} />
          <IconButton icon={Trash2} label={`Delete ${task.title}`} onClick={() => onDelete(task)} />
        </div>
      </li>
    })}</ul> : <Empty action={filter === 'all' ? 'Add a task' : undefined} onAction={onAdd}>{filter === 'all' ? 'Your study tasks will appear here.' : `No ${filter} tasks.`}</Empty>}
  </Panel>
}

export function Subjects({ subjects, onAdd, onEdit, onDelete }) {
  return <Panel icon={Layers3} title="Your subjects" actions={<button className="button primary" onClick={onAdd}><Plus aria-hidden="true" />Add subject</button>} className="management-panel">
    {subjects.length ? <ul className="subject-grid">{subjects.map((subject) => <li key={subject.id}>
      <div><Chip subject={subject} />{subject.demo && <Chip>Demo</Chip>}</div>
      {subject.description && <p>{subject.description}</p>}
      <footer><span className="muted">{subject.weekly ? `${subject.weekly} min weekly goal` : 'No weekly goal'}</span><div className="row-actions">
        <IconButton icon={Pencil} label={`Edit ${subject.name}`} onClick={() => onEdit(subject)} />
        <IconButton icon={Trash2} label={`Delete ${subject.name}`} onClick={() => onDelete(subject)} />
      </div></footer>
    </li>)}</ul> : <Empty action="Add a subject" onAction={onAdd}>Group your tasks, schedule, and focus sessions by subject.</Empty>}
  </Panel>
}

export function Goals({ data, totals, today, onSettings, onSubject }) {
  const week = weekDays(today)
  return <div className="insights-grid">
    <Panel icon={Goal} title="Daily focus goal" actions={<button className="button subtle" onClick={onSettings}>Edit goals</button>}>
      <GoalProgress minutes={totals.daily[today] ?? 0} goal={data.goals.daily} label="Daily focus goal" />
    </Panel>
    <Panel icon={Target} title="Weekly focus goal" actions={<button className="button subtle" onClick={onSettings}>Edit goals</button>}>
      <GoalProgress minutes={rangeTotal(totals.daily, week)} goal={data.goals.weekly} label="Weekly focus goal" />
    </Panel>
    <Panel icon={Layers3} title="Subject goals" className="wide-panel">
      {data.subjects.length ? <div className="subject-goals">{data.subjects.map((subject) => <article key={subject.id}><div><Chip subject={subject} /><button className="text-button" onClick={() => onSubject(subject)}>Edit {subject.name} goal</button></div>
        <GoalProgress minutes={rangeTotal(totals.subjects[subject.id] ?? {}, week)} goal={subject.weekly} label={`${subject.name} weekly goal`} />
      </article>)}</div> : <Empty>Add a subject to set and track its weekly goal.</Empty>}
    </Panel>
  </div>
}

export function FocusPlan({ data, today, onSettings, onEdit, onAdd }) {
  const ranked = rankTasks(data.tasks, today, data.preferences.available)
  return <Panel icon={Target} title="Suggested study priorities" className="management-panel"
    actions={<button className="button subtle" onClick={onSettings}>Available study time</button>}>
    <p className="panel-copy">{data.preferences.available ? `${data.preferences.available} minutes available. Tasks marked “Fits” fit together within that budget.` : 'Tasks are ranked by deadline and priority. Set available study time to check which estimated tasks fit.'}</p>
    {ranked.length ? <ol className="priority-list">{ranked.map(({ task, reasons, fits }) => <li key={task.id}>
      <button className="row-title" onClick={() => onEdit(task)}>{task.title}</button>{fits && <Chip tone="green">Fits</Chip>}
      <p>{reasons.join(' · ')}</p>
    </li>)}</ol> : <Empty action="Add a task" onAction={onAdd}>Add an unfinished task to see a suggested study order.</Empty>}
  </Panel>
}
