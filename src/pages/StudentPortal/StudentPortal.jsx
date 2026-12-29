// Everything a student or parent sees. They can read their own record only.
import { useState } from 'react'
import { useApp } from '../../store/AppStore.jsx'
import { Badge, Btn, Empty, Figures, Page, Panel, Table, Tabs } from '../../components/ui.jsx'
import { classOf, ledger, result, staffName, studentAttendance } from '../../utils/calc.js'
import { fdate, fmonth, inr, monthsOf, today } from '../../utils/format.js'
import { admitCards, receipt, reportCards } from '../../utils/docs.js'
import { visibleNotices } from '../Notices/Notices.jsx'
import './StudentPortal.css'
const useMe = () => { const x = useApp(); const s = x.d.students.find(s => s.id === x.ses.ref); return { ...x, st: s, c: classOf(x.d, s.cls) } }
export function Home() {
  const { d, st, c, go } = useMe(), a = studentAttendance(d, st), L = ledger(d, st), next = L.rows.find(r => r.balance > 0), hw = d.homework.filter(h => h.cid === st.cls && !h.done.includes(st.id) && h.due >= today()), ex = d.exams.filter(e => e.published && d.marks[e.id]).at(-1), r = ex && result(d, ex, st), soon = d.exams.find(e => e.sheet[st.cls]?.[0]?.date >= today())
  return <Page title={st.name} sub={`${c.label}, roll ${st.roll}. Class teacher: ${staffName(d, c.teacher)}.`}><Figures items={[['Attendance', a.pct.toFixed(0) + '%', `${a.present} of ${a.days} days`, a.pct < d.settings.minAtt ? 'bad' : ''], ['Fee due now', inr(L.overdue), next ? `${next.name}: ${fdate(next.due)}` : 'All paid', L.overdue ? 'bad' : ''], ...(r?.entered ? [[ex.name, r.pct.toFixed(1) + '%', d.type === 'college' ? `SGPA ${r.sgpa.toFixed(2)}` : `Grade ${r.grade}`]] : []), ['Homework left', hw.length]]} />
    <Panel title="Attendance this session" right={<Btn onClick={() => go('s-att')}>Details</Btn>}><Strip /></Panel>
    <div className="two"><Panel title="Homework" right={<Btn onClick={() => go('homework')}>Open</Btn>}><ul className="list">{hw.slice(0, 4).map(h => <li key={h.id}><span>{h.title}<small>{h.sub}</small></span><Badge>{fdate(h.due)}</Badge></li>)}{!hw.length && <li>All done.</li>}</ul></Panel><Panel title="Notices" right={<Btn onClick={() => go('notices')}>Open</Btn>}><ul className="list">{visibleNotices(d, 'student', st.cls, []).slice(0, 4).map(n => <li key={n.id}><span>{n.title}<small>{n.body}</small></span></li>)}</ul></Panel></div>
    {soon && <Panel title={`Next exam: ${soon.name}`} right={<Btn onClick={() => go('exams')}>Date sheet</Btn>}><p style={{ margin: 0 }}>First paper is {soon.sheet[st.cls][0].sub} on {fdate(soon.sheet[st.cls][0].date)}.</p></Panel>}</Page>
}
function Strip() {
  const { d, st } = useMe(), reg = d.attendance[st.cls] || {}
  return <div className="strip">{monthsOf(d).filter(m => m <= today().slice(0, 7)).map(m => { const l = Object.keys(reg).filter(x => x.startsWith(m) && x >= st.joined).sort(); return l.length > 0 && <div key={m}><b>{fmonth(m).slice(0, 3)}</b><span>{l.map(x => { const k = reg[x][st.id] || 'P'; return <i key={x} className={k} title={`${fdate(x)}: ${{ P: 'present', A: 'absent', T: 'late', L: 'leave' }[k]}`} /> })}</span></div> })}<p className="note">Blue is present, red is absent, yellow is late, white is leave.</p></div>
}
export function MyAttendance() {
  const { d, st } = useMe(), a = studentAttendance(d, st), reg = d.attendance[st.cls] || {}, away = Object.keys(reg).filter(x => x >= st.joined && reg[x][st.id]).sort().reverse()
  return <Page title="My attendance"><Figures items={[['Attendance', a.pct.toFixed(1) + '%', `${d.settings.minAtt}% is needed for exams`, a.pct < d.settings.minAtt ? 'bad' : ''], ['Present', a.present], ['Absent', a.A], ['Leave', a.L], ['Late', a.T]]} /><Panel><Strip /></Panel><Panel title="Days not marked present"><Table rows={away} empty="Present on every day." cols={[{ h: 'Date', f: x => fdate(x) }, { h: 'Marked', f: x => <Badge tone={{ A: 'red', T: 'amber', L: 'grey' }[reg[x][st.id]]}>{{ A: 'Absent', T: 'Late', L: 'Leave' }[reg[x][st.id]]}</Badge> }]} /></Panel></Page>
}
export function MyFees() {
  const { d, st, inst, showDoc } = useMe(), L = ledger(d, st)
  return <Page title="My fees"><Figures items={[['Session fee', inr(L.total)], ['Paid', inr(L.paid)], ['Due now', inr(L.overdue), '', L.overdue ? 'bad' : ''], ['Balance', inr(L.balance)]]} /><Panel title="Instalments"><Table rows={L.rows} cols={[{ h: 'Instalment', f: r => <><b>{r.name}</b><small>{Object.entries(r.heads).filter(h => h[1] && r.amount).map(h => `${h[0]} ${inr(h[1])}`).join(', ')}</small></> }, { h: 'Due date', f: r => fdate(r.due) }, { h: 'Amount', r: 1, f: r => inr(r.amount) }, { h: 'Status', f: r => <Badge tone={!r.balance ? 'green' : r.overdue ? 'red' : 'blue'}>{!r.balance ? 'Paid' : r.overdue ? `${inr(r.balance)} overdue` : `${inr(r.balance)} to pay`}</Badge> }]} /></Panel><Panel title="Receipts"><Table rows={d.payments.filter(p => p.sid === st.id && !p.void).reverse()} empty="No payment yet." cols={[{ h: 'Receipt', f: p => <b>{p.no}</b> }, { h: 'Date', f: p => fdate(p.date) }, { h: 'Amount', r: 1, f: p => inr(p.amount + p.fine) }, { h: '', act: 1, f: p => <Btn onClick={() => showDoc(receipt(inst, p))}>Receipt</Btn> }]} /></Panel></Page>
}
export function MyHomework() {
  const { d, st } = useMe(), l = d.homework.filter(h => h.cid === st.cls).sort((a, b) => a.due < b.due ? 1 : -1)
  return <Page title="Homework" sub="Your teacher marks the work as done after checking it."><Panel><Table rows={l} empty="No homework yet." cols={[{ h: 'Work', f: h => <><b>{h.title}</b><small>{h.desc}</small></> }, { h: 'Subject', f: h => h.sub }, { h: 'Submit by', f: h => fdate(h.due) }, { h: 'Status', f: h => <Badge tone={h.done.includes(st.id) ? 'green' : h.due < today() ? 'red' : 'amber'}>{h.done.includes(st.id) ? 'Done' : h.due < today() ? 'Late' : 'To do'}</Badge> }]} /></Panel></Page>
}
export function MyResults() {
  const { d, st, inst, showDoc, college } = useMe(), [tab, setTab] = useState('res'), pub = d.exams.filter(e => e.published && d.marks[e.id]?.[st.cls]).reverse(), up = d.exams.filter(e => e.sheet[st.cls]?.some(r => r.date >= today()))
  return <Page title="Exams and results"><Tabs tabs={[['res', 'Results'], ['up', 'Upcoming exams']]} value={tab} onChange={setTab} />{tab === 'res' ? pub.length ? pub.map(e => { const r = result(d, e, st); return <Panel key={e.id} title={`${e.name}: ${r.pct.toFixed(1)}%${college ? `, SGPA ${r.sgpa.toFixed(2)}` : `, grade ${r.grade}`}`} right={<Btn onClick={() => showDoc(reportCards(inst, e, [st]))}>{college ? 'Grade card' : 'Report card'}</Btn>}><Table rows={r.rows} cols={[{ h: 'Subject', f: x => <b>{x.sub}</b> }, { h: 'Theory', r: 1, f: x => x.t }, ...(e.internal ? [{ h: 'Internal', r: 1, f: x => x.i }] : []), { h: 'Total', r: 1, f: x => x.total == null ? '–' : `${x.total} / ${x.max}` }, { h: 'Grade', f: x => x.grade || '–' }]} /></Panel> }) : <Empty>No result is published yet.</Empty> : up.length ? up.map(e => <Panel key={e.id} title={e.name} right={<Btn onClick={() => showDoc(admitCards(inst, e, [st]))}>Admit card</Btn>}><Table rows={e.sheet[st.cls]} cols={[{ h: 'Date', f: r => fdate(r.date) }, { h: 'Subject', f: r => <b>{r.sub}</b> }, { h: 'Time', f: r => r.time }]} /></Panel>) : <Empty>No exam is scheduled.</Empty>}</Page>
}
