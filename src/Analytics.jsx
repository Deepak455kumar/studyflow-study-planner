import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { ChartNoAxesCombined, Flame, Goal } from 'lucide-react'
import { useId } from 'react'
import { formatDate, rangeTotal, shiftDay, studyStreak, weekDays, durationText, progress } from './model.js'
import { Chip, Empty, Meter, Panel } from './ui.jsx'

const weekday = (day) => formatDate(day, { weekday: 'short' })
const shortDate = (day) => formatDate(day, { month: 'short', day: 'numeric' })
const tooltip = { background: '#24140e', border: '1px solid #764316', borderRadius: 10, color: '#fff' }

function DailyChart({ items, today, compact }) {
  const gradientId = useId()
  const activeIndex = items.findIndex(({ day }) => day === today)
  return <div className={`plot ${compact ? 'compact-plot' : ''}`} role="img"
    aria-label={`Daily focus hours. ${items.map(({ label, hours }) => `${label}: ${hours.toFixed(1)} hours`).join(', ')}`}>
    <ResponsiveContainer width="100%" height="100%" minWidth={0} initialDimension={{ width: 400, height: 160 }}>
      <AreaChart data={items} margin={{ top: 9, right: 14, left: -20, bottom: 3 }} accessibilityLayer={false}>
        <defs><linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#ff9500" stopOpacity=".78" /><stop offset="100%" stopColor="#ff9500" stopOpacity=".08" /></linearGradient></defs>
        <CartesianGrid vertical={false} stroke="#49342a" />
        <XAxis dataKey="label" stroke="#dac8bd" axisLine={false} tickLine={false} tickMargin={7} interval={0} fontSize={13} padding={{ left: 8, right: 5 }}
          tick={({ x, y, payload, index }) => <g transform={`translate(${x},${y + 4})`} fill={index === activeIndex ? '#ffad21' : '#eee2da'} textAnchor="middle" fontSize={compact ? 12 : 14}>
            <text fontWeight={index === activeIndex ? 750 : 450}>{payload.value}</text>
            {compact && <text y={18}>({items[index]?.hours.toFixed(1)}h)</text>}
          </g>} />
        <YAxis stroke="#dac8bd" axisLine={false} tickLine={false} domain={[0, (max) => Math.max(5, Math.ceil(max))]} tickCount={6} tickFormatter={(value) => value + 'h'} fontSize={13} />
        <Tooltip contentStyle={tooltip} labelStyle={{ color: '#fff' }} formatter={(value) => [`${value.toFixed(2)} hours`, 'Focus']} />
        <Area isAnimationActive={false} type="monotone" dataKey="hours" stroke="#ffac1b" strokeWidth={3} fill={`url(#${gradientId})`}
          dot={({ cx, cy, index }) => <circle key={index} cx={cx} cy={cy} r={index === activeIndex ? 5 : 3.4} fill={index === activeIndex ? '#ffe3a4' : '#ffbf40'} stroke="#ffe3a4" strokeWidth="1.5" />} />
      </AreaChart>
    </ResponsiveContainer>
  </div>
}

export function FocusChart({ daily, day, today, compact = false, onTimer }) {
  const days = weekDays(day)
  const total = rangeTotal(daily, days)
  const items = days.map((date) => ({ day: date, label: weekday(date), hours: (daily[date] ?? 0) / 60 }))
  return <Panel icon={ChartNoAxesCombined} title={compact ? 'Weekly Focus Hours' : 'Daily focus hours'} className="focus-chart"
    actions={<Chip tone="orange">{(total / 60).toFixed(1)} hrs</Chip>}>
    {total > 0 ? <DailyChart items={items} today={today} compact={compact} />
      : <Empty action={onTimer ? 'Open focus timer' : undefined} onAction={onTimer}>No completed focus time this week.</Empty>}
  </Panel>
}

function Bars({ items, name, unit, empty }) {
  if (!items.some(({ value }) => value > 0)) return <Empty>{empty}</Empty>
  return <div className="plot" role="img" aria-label={`${name}. ${items.map(({ label, value }) => `${label}: ${value} ${unit}`).join(', ')}`}>
    <ResponsiveContainer width="100%" height="100%" minWidth={0} initialDimension={{ width: 400, height: 160 }}>
      <BarChart data={items} margin={{ top: 10, right: 10, bottom: 5, left: -18 }} accessibilityLayer={false}>
        <CartesianGrid vertical={false} stroke="#49342a" />
        <XAxis dataKey="label" tick={{ fill: '#e7d8ce', fontSize: 12 }} axisLine={false} tickLine={false} />
        <YAxis tick={{ fill: '#e7d8ce', fontSize: 12 }} axisLine={false} tickLine={false} allowDecimals={unit === 'hours'} />
        <Tooltip contentStyle={tooltip} labelStyle={{ color: '#fff' }} cursor={{ fill: '#ffffff08' }} formatter={(value) => [`${value} ${unit}`, name]} />
        <Bar isAnimationActive={false} dataKey="value" fill="#ff9d13" radius={[5, 5, 0, 0]} maxBarSize={54} />
      </BarChart>
    </ResponsiveContainer>
  </div>
}

export function Insights({ data, totals, today, onTimer }) {
  const days = weekDays(today)
  const byWeek = Array.from({ length: 4 }, (_, i) => {
    const week = weekDays(shiftDay(today, (i - 3) * 7))
    return { label: shortDate(week[0]), value: Number((rangeTotal(totals.daily, week) / 60).toFixed(2)) }
  })
  const tasks = days.map((day) => ({ label: weekday(day), value: data.tasks.filter(({ completedOn }) => completedOn === day).length }))
  const subjectTimes = [...data.subjects, { id: '', name: 'Unassigned' }].map((subject) => ({
    ...subject, minutes: rangeTotal(totals.subjects[subject.id] ?? {}, days),
  })).filter(({ minutes }) => minutes > 0).sort((a, b) => b.minutes - a.minutes)
  const weekly = rangeTotal(totals.daily, days)
  const streak = studyStreak(totals.daily, today)
  return <div className="insights-grid">
    <FocusChart daily={totals.daily} day={today} today={today} onTimer={onTimer} />
    <Panel icon={ChartNoAxesCombined} title="Weekly focus hours" detail="· Last 4 weeks"><Bars items={byWeek} unit="hours" name="Focus" empty="Complete a focus session to see your weekly totals." /></Panel>
    <Panel icon={ChartNoAxesCombined} title="Task completion trends" detail="· This week"><Bars items={tasks} unit="tasks" name="Completed" empty="Complete a task to see your activity here." /></Panel>
    <Panel icon={ChartNoAxesCombined} title="Study time by subject" detail="· This week">
      {subjectTimes.length ? <ul className="subject-totals">{subjectTimes.map((subject) => <li key={subject.id}><Chip subject={subject.color ? subject : undefined}>{subject.name}</Chip><Meter percent={progress(subject.minutes, weekly)} label={`${subject.name} share of total focus`} /><strong>{durationText(subject.minutes)}</strong></li>)}</ul>
        : <Empty>No recorded study time by subject yet.</Empty>}
    </Panel>
    <Panel icon={Goal} title="Weekly goal progress"><GoalProgress minutes={weekly} goal={data.goals.weekly} label="Weekly focus goal" /></Panel>
    <Panel icon={Flame} title="Study streak"><div className="streak-detail"><strong>{streak} {streak === 1 ? 'day' : 'days'}</strong><p>Each day with at least one minute of completed focus counts.</p></div></Panel>
  </div>
}

export function GoalProgress({ minutes, goal, label }) {
  const percent = progress(minutes, goal)
  return <div className="goal-progress">
    <div><strong>{durationText(minutes)}</strong> <span>{goal ? `of ${durationText(goal)}` : 'recorded · No goal set'}</span>{percent !== null && <Chip tone={percent >= 100 ? 'green' : 'orange'}>{percent}%</Chip>}</div>
    <Meter percent={percent} label={label} />
  </div>
}
