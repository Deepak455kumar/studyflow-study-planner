import { cloneElement, useEffect, useId, useRef, useState } from 'react'
import { X } from 'lucide-react'
import { COLORS, PRIORITIES, id, upsert } from './model.js'

export function Panel({ icon: Icon, title, detail, actions, children, className = '' }) {
  return <section className={`panel ${className}`}>
    <div className="panel-header">
      <h2>{Icon && <Icon className="section-icon" aria-hidden="true" />}<span>{title}{detail && <small> {detail}</small>}</span></h2>
      {actions && <div className="panel-actions">{actions}</div>}
    </div>
    {children}
  </section>
}

export function IconButton({ icon: Icon, label, className = '', ...props }) {
  return <button type="button" className={`icon-button ${className}`} aria-label={label} title={label} {...props}><Icon aria-hidden="true" /></button>
}

export function Empty({ children, action, onAction }) {
  return <div className="empty"><p>{children}</p>{action && <button className="text-button" onClick={onAction}>{action}</button>}</div>
}

export function Meter({ percent, label }) {
  return <div className="meter" role={percent === null ? undefined : 'progressbar'} aria-label={percent === null ? undefined : label}
    aria-valuenow={percent ?? undefined} aria-valuemin={percent === null ? undefined : 0} aria-valuemax={percent === null ? undefined : 100}>
    <span style={{ width: `${percent ?? 0}%` }} />
  </div>
}

export function Chip({ subject, children, tone, className = '' }) {
  return <span className={`chip ${tone ?? ''} ${className}`} style={subject ? { '--subject': subject.color } : undefined}>{children ?? subject?.name}</span>
}

export function Modal({ title, onClose, children }) {
  const ref = useRef(null)
  useEffect(() => {
    const dialog = ref.current
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return <dialog ref={ref} className="dialog" aria-labelledby="dialog-title" onCancel={(event) => { event.preventDefault(); onClose() }}
    onClick={(event) => { if (event.target === event.currentTarget) {
      const bounds = event.currentTarget.getBoundingClientRect()
      if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) onClose()
    } }}>
    <div className="dialog-header"><h2 id="dialog-title">{title}</h2><IconButton icon={X} label="Close dialog" onClick={onClose} /></div>
    {children}
  </dialog>
}

export function Field({ label, children, className = '' }) {
  const fieldId = useId()
  return <div className={`field ${className}`}><label htmlFor={fieldId}>{label}</label>{cloneElement(children, { id: fieldId })}</div>
}

export function SubjectSelect({ subjects, ...props }) {
  return <select {...props}><option value="">Unassigned</option>
    {subjects.map((subject) => <option key={subject.id} value={subject.id}>{subject.name}{subject.demo ? ' (example)' : ''}</option>)}
  </select>
}

export function FormActions({ onClose, pending = false, label = 'Save changes' }) {
  return <div className="form-actions">
    <button type="button" className="button subtle" onClick={onClose}>Cancel</button>
    <button className="button primary" disabled={pending}>{label}</button>
  </div>
}

export function RecordEditor({ type, record, data, save, onClose, today, preset }) {
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  const isSubject = type === 'subjects'
  const isTask = type === 'tasks'
  const typeLabel = isSubject ? 'subject' : isTask ? 'task' : 'study session'
  async function submit(event) {
    event.preventDefault()
    setPending(true)
    setError('')
    const fields = Object.fromEntries(new FormData(event.currentTarget))
    const description = fields.description.trim()
    const base = { ...record, id: record?.id ?? id(), description }
    const next = isSubject ? { ...base, name: fields.name.trim(), color: fields.color, weekly: +fields.weekly }
      : isTask ? { ...base, title: fields.title.trim(), subjectId: fields.subjectId || null, due: fields.due, priority: fields.priority,
        plannedOn: fields.plannedOn, estimate: +fields.estimate, completedOn: record?.completedOn ?? null }
        : { ...base, title: fields.title.trim(), subjectId: fields.subjectId || null, day: fields.day, start: fields.start, end: fields.end }
    try {
      await save((previous) => upsert(previous, type, next))
      onClose()
    } catch (fault) {
      setError(fault.message)
      setPending(false)
    }
  }
  return <Modal title={`${record ? 'Edit' : 'Add'} ${typeLabel}`} onClose={onClose}><form className="dialog-form" onSubmit={submit}>
    {isSubject ? <>
      <Field label="Subject name"><input autoFocus required name="name" maxLength="60" defaultValue={record?.name} placeholder="e.g. Data Structures" /></Field>
      <div className="form-grid">
        <Field label="Subject color"><input required name="color" type="color" defaultValue={record?.color ?? COLORS[0]} /></Field>
        <Field label="Weekly goal (minutes)"><input name="weekly" type="number" min="0" max="10080" defaultValue={record?.weekly ?? 0} /></Field>
      </div>
    </> : <>
      <Field label={isTask ? 'Task name' : 'Session title'}><input autoFocus required name="title" maxLength="120" defaultValue={record?.title} placeholder={isTask ? 'e.g. Revise integration' : 'e.g. Python practice'} /></Field>
      <Field label="Subject"><SubjectSelect name="subjectId" subjects={data.subjects} defaultValue={record?.subjectId ?? ''} /></Field>
      {isTask ? <>
        <div className="form-grid">
          <Field label="Deadline"><input name="due" type="date" defaultValue={record?.due ?? ''} /></Field>
          <Field label="Plan to work on"><input name="plannedOn" type="date" defaultValue={record?.plannedOn ?? preset?.day ?? ''} /></Field>
          <Field label="Priority"><select name="priority" defaultValue={record?.priority ?? 'medium'}>{PRIORITIES.map((priority) => <option key={priority} value={priority}>{priority[0].toUpperCase() + priority.slice(1)}</option>)}</select></Field>
        </div>
        <Field label="Estimated duration (minutes)"><input name="estimate" type="number" min="0" max="1440" defaultValue={record?.estimate ?? ''} placeholder="Optional" /></Field>
      </> : <>
        <Field label="Date"><input required name="day" type="date" defaultValue={record?.day ?? preset?.day ?? today} /></Field>
        <div className="form-grid">
          <Field label="Start time"><input required name="start" type="time" defaultValue={record?.start ?? preset?.start ?? '06:00'} /></Field>
          <Field label="End time"><input required name="end" type="time" defaultValue={record?.end ?? preset?.end ?? '08:00'} /></Field>
        </div>
        <p className="muted form-note">Use local time. Split overnight study into separate sessions on each date.</p>
      </>}
    </>}
    <Field label="Description"><textarea name="description" rows="3" maxLength="2000" defaultValue={record?.description} placeholder="Optional" /></Field>
    {error && <p className="form-error" role="alert">{error}</p>}
    <FormActions onClose={onClose} pending={pending} label={record ? 'Save changes' : `Add ${typeLabel}`} />
  </form></Modal>
}
