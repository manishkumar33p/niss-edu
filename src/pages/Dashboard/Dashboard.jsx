import { useMemo } from 'react'
import { LuIndianRupee, LuUserPlus, LuClipboardCheck, LuMegaphone, LuCamera } from 'react-icons/lu'
import { useApp } from '../../store/AppStore.jsx'
import { useAlerts } from '../../components/Layout/Layout.jsx'
import Resets from '../../components/Resets.jsx'
import { Badge, Btn, Empty, Figures, Page, Panel } from '../../components/ui.jsx'
import { DAYS, fdate, inr, lakh, monthsOf, shortMonth, today, weekday } from '../../utils/format.js'
import { active, classDay, classOf, inClass, lastMarked, lastWorking, ledger, staffName } from '../../utils/calc.js'
import { PERIODS } from '../../data/blank.js'
import './Dashboard.css'

export function RegisterGrid({ classes, date }) {
  const { d, go } = useApp()
  return <div className="rgrid">{classes.map(c => { const r = classDay(d, c.id, date), reg = d.attendance[c.id]?.[date]; return <button key={c.id} onClick={() => go('attendance', c.id)} aria-label={`${c.label}: ${r.marked ? `${r.present} of ${r.total} present` : 'not marked'}`}><b>{c.label}</b><span className="cells">{inClass(d, c.id).map(s => { const k = reg ? reg[s.id] || 'P' : 'N'; return <i key={s.id} className={k} title={`${s.name}: ${{ P: 'present', T: 'late', A: 'absent', L: 'on leave', N: 'not marked' }[k]}`} /> })}</span><em>{r.marked ? `${r.present}/${r.total}` : 'Not marked'}</em></button> })}</div>
}
function FeeChart() {
  const { d } = useApp(), now = today().slice(0, 7)
  const rows = useMemo(() => monthsOf(d).filter(m => m <= now).map(m => ({ m, v: d.payments.filter(p => !p.void && p.date.startsWith(m)).reduce((a, p) => a + p.amount + (p.fine || 0), 0) })), [d.payments]), max = Math.max(1, ...rows.map(r => r.v))
  return <div className="cols" role="img" aria-label={rows.map(r => `${shortMonth(r.m)} ${inr(r.v)}`).join(', ')}>{rows.map(r => <div key={r.m} title={`${shortMonth(r.m)}: ${inr(r.v)}`}><span>{r.v ? lakh(r.v).replace('₹', '') : '0'}</span><i style={{ height: r.v / max * 150 + 2 }} /><b>{shortMonth(r.m)}</b></div>)}</div>
}
export default function Dashboard() {
  const { d, own, role, go, past } = useApp(), alerts = useAlerts(), now = today(), day = past ? lastMarked(d) : lastWorking(d)
  const m = useMemo(() => {
    const st = active(d), tot = own.map(c => classDay(d, c.id, day)).filter(r => r.marked), L = st.map(s => ledger(d, s)), sa = d.staffAttendance[day]
    return { st, present: tot.reduce((a, r) => a + r.present, 0), of: tot.reduce((a, r) => a + r.total, 0), today: d.payments.filter(p => p.date === now && !p.void).reduce((a, p) => a + p.amount + (p.fine || 0), 0), overdue: L.reduce((a, l) => a + l.overdue, 0), who: L.filter(l => l.overdue).length, got: L.reduce((a, l) => a + l.paid, 0), staff: sa ? d.staff.filter(s => s.status === 'Active' && ['P', 'H'].includes(sa[s.id])).length : null }
  }, [d, own])
  if (role === 'teacher') return <TeacherDash day={day} alerts={alerts} />
  const next = d.events.filter(e => (e.to || e.date) >= now).sort((a, b) => a.date < b.date ? -1 : 1).slice(0, 4), staffN = d.staff.filter(s => s.status === 'Active').length
  return <Page title={day === now ? "Today's register" : `Register of ${weekday(day)}, ${fdate(day)}`} sub={past ? 'The last day marked in this session.' : day === now ? fdate(now) : `Today, ${fdate(now)}, is closed, so this shows the last working day.`} actions={!past && <><Btn kind="main" icon={LuIndianRupee} onClick={() => go('fees')}>Collect fee</Btn>{role === 'admin' && <Btn icon={LuClipboardCheck} onClick={() => go('attendance')}>Mark attendance</Btn>}<Btn icon={LuUserPlus} onClick={() => go('admissions')}>New enquiry</Btn>{role === 'admin' && <Btn icon={LuMegaphone} onClick={() => go('notices')}>Send notice</Btn>}</>}>
    {role === 'admin' && <Resets />}
    {d.classes.length ? <div className="dash-top"><RegisterGrid classes={own} date={day} /><p className="note key"><i className="P" />present <i className="T" />late <i className="A" />absent <i className="L" />on leave <i className="N" />not marked</p></div> : <Panel><Empty>No classes yet. Open Settings, Import data to fill staff, classes and students from Excel.</Empty></Panel>}
    <Figures items={[['Students present', m.of ? `${Math.round(m.present / m.of * 100)}%` : '–', m.of ? `${m.present} of ${m.of} marked` : 'No register yet'], ['Staff present', m.staff == null ? '–' : `${m.staff}/${staffN}`, fdate(day)], ['Collected today', inr(m.today), `${lakh(m.got)} this session`], ['Overdue fees', lakh(m.overdue), `${m.who} students`, m.overdue ? 'bad' : '']]} />
    <div className="two"><Panel title="Fees collected each month" right={<Btn onClick={() => go('fees')}>Open fees</Btn>}><FeeChart /></Panel>
      <Panel title="Needs attention"><ul className="list">{alerts.map(([k, t]) => <li key={t}><span>{t}</span><Btn kind="small" onClick={() => go(k)}>Open</Btn></li>)}{!alerts.length && <li>Nothing is pending.</li>}</ul></Panel></div>
    <div className="two"><Panel title="Coming up"><ul className="list">{next.map(e => <li key={e.id}><span>{e.title}<small>{fdate(e.date)}{e.to ? ` to ${fdate(e.to)}` : ''}</small></span><Badge tone={e.type === 'Holiday' ? 'green' : 'blue'}>{e.type}</Badge></li>)}{!next.length && <li>No events added.</li>}</ul></Panel>
      <Panel title="Recent receipts"><ul className="list">{d.payments.filter(p => !p.void).slice(-4).reverse().map(p => { const s = d.students.find(s => s.id === p.sid); return <li key={p.id}><span>{s?.name}<small>{classOf(d, s?.cls).label}, {fdate(p.date)}, {p.mode}</small></span><b>{inr(p.amount + (p.fine || 0))}</b></li> })}{!d.payments.length && <li>No receipts yet.</li>}</ul></Panel></div></Page>
}
function TeacherDash({ day, alerts }) {
  const { d, own, teach, ses, go, me } = useApp(), now = today(), wd = weekday(now) === 'Sun' ? 'Mon' : weekday(now)
  const mine = PERIODS.map((t, p) => ({ t, p, c: d.classes.find(c => c.subjects.find(s => s.name === d.timetable[c.id]?.[wd]?.[p])?.teacher === ses.ref) }))
  return <Page title={`Hello, ${ses.name.split(' ')[0]}`} sub={own.length ? `You are the class teacher of ${own.map(c => c.label).join(', ')}.` : 'You are a subject teacher.'} actions={<>{d.gate?.on && <Btn icon={LuCamera} onClick={() => go('staffatt')}>Check in / out</Btn>}{own.length > 0 && <Btn kind="main" icon={LuClipboardCheck} onClick={() => go('attendance', own[0].id)}>Mark attendance</Btn>}{me.canFees && own.length > 0 && <Btn icon={LuIndianRupee} onClick={() => go('fees', own[0].id)}>Collect class fee</Btn>}</>}>
    {own.length > 0 && <Panel title={day === now ? "Today's register" : `Register of ${fdate(day)}`}><RegisterGrid classes={own} date={day} /></Panel>}
    <div className="two"><Panel title={wd === weekday(now) ? "Today's periods" : `${DAYS[0]}day's periods`}><ul className="list">{mine.map(x => <li key={x.p}><span>{x.t}<small>Period {x.p + 1}</small></span>{x.c ? <b>{x.c.label}, {d.timetable[x.c.id][wd][x.p]}</b> : <span className="note">Free</span>}</li>)}</ul></Panel>
      <div><Panel title="Needs attention"><ul className="list">{alerts.map(([k, t, alt]) => <li key={t}><span>{t}</span><Btn kind="small" onClick={() => go(k === 'reports' ? alt : k)}>Open</Btn></li>)}{!alerts.length && <li>Nothing is pending.</li>}</ul></Panel><Panel title="Classes you teach"><ul className="list">{teach.map(c => <li key={c.id}><span>{c.label}<small>{c.subjects.filter(s => s.teacher === ses.ref).map(s => s.name).join(', ') || 'Class teacher ' + staffName(d, c.teacher)}</small></span><Btn kind="small" onClick={() => go('homework', c.id)}>Homework</Btn></li>)}</ul></Panel></div></div></Page>
}
