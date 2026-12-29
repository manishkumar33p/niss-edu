import { useState } from 'react'
import { LuPlus } from 'react-icons/lu'
import { listOf } from '../../data/custom.js'
import { useApp } from '../../store/AppStore.jsx'
import { Badge, Btn, Figures, FormModal, Page, Panel, Table, Tabs } from '../../components/ui.jsx'
import { CheckIns, MyCheckIn } from './CheckIn.jsx'
import Register from '../../components/Register.jsx'
import { addDays, fdate, fmonth, monthsOf, today, uid } from '../../utils/format.js'
import { lastWorking, leaveCode, staffMonth, staffName } from '../../utils/calc.js'
const CODES = [['P', 'Present', 'good'], ['A', 'Absent (no pay)', 'bad'], ['H', 'Half day', 'warn'], ['L', 'Paid leave', 'calm']]
export default function StaffAttendance() {
  const { d, role, ses, update, toast } = useApp(), teacher = role === 'teacher', [kind, setKind] = useState('Teaching'), [f, setF] = useState(false)
  const people = d.staff.filter(s => s.status === 'Active' && s.kind === kind), leaves = d.leaves.filter(l => !teacher || l.staff === ses.ref).slice().reverse()
  const decide = (l, ok) => { update(n => { const x = n.leaves.find(x => x.id === l.id); x.status = ok ? 'Approved' : 'Rejected'; if (ok) for (let t = l.from; t <= l.to; t = addDays(t, 1)) if (n.staffAttendance[t]?.[l.staff]) n.staffAttendance[t][l.staff] = leaveCode(n, l.staff, t) }); toast(ok ? 'Leave approved' : 'Leave rejected') }
  // each staff group has its own register; approved leave is filled in before the day is marked
  const reg = Object.fromEntries(Object.entries(d.staffAttendance).filter(([, x]) => people.some(p => x[p.id])))
  const defaults = date => Object.fromEntries(people.map(p => [p.id, leaveCode(d, p.id, date)]).filter(x => x[1]))
  const save = (date, day) => { update(n => { n.staffAttendance[date] = { ...n.staffAttendance[date], ...Object.fromEntries(people.filter(p => p.join <= date).map(p => [p.id, day[p.id] || 'P'])) } }); toast('Staff attendance saved') }
  const mine = d.staff.find(s => s.id === ses.ref)
  return <Page title={teacher ? 'My attendance and leave' : 'Staff attendance'} sub={teacher ? 'The office checks your attendance and saves it in the register.' : 'Separate from student attendance. Absent and half days go straight into payroll.'} actions={<Btn kind="main" icon={LuPlus} onClick={() => setF(true)}>Apply for leave</Btn>}>
    {teacher ? <><MyCheckIn /><Figures items={[['This month', staffMonth(d, ses.ref, today().slice(0, 7)).days, 'days marked'], ...[['Absent', 'A'], ['Half days', 'H'], ['Paid leave', 'L']].map(([l, k]) => [l, staffMonth(d, ses.ref, today().slice(0, 7))[k]])]} /><Panel title="Month by month"><Table rows={monthsOf(d, true).filter(m => m <= today().slice(0, 7)).reverse()} cols={[{ h: 'Month', f: m => fmonth(m) }, ...[['Marked days', 'days'], ['Absent', 'A'], ['Half days', 'H'], ['Paid leave', 'L']].map(([h, k]) => ({ h, r: 1, f: m => staffMonth(d, mine.id, m)[k] }))]} /></Panel></>
      : <><Tabs tabs={[['Teaching', 'Teachers'], ['Office', 'Office staff'], ['Support', 'Support staff'], ['checkin', 'Check-ins']]} value={kind} onChange={setKind} />{kind === 'checkin' ? <CheckIns /> : <Register key={kind} name={{ Teaching: 'Teachers', Office: 'Office staff', Support: 'Support staff' }[kind]} people={people} reg={reg} defaults={defaults} codes={CODES} canEdit onSave={save} start={lastWorking(d)} />}</>}
    <Panel title="Leave requests"><Table rows={leaves} empty="No leave requests." cols={[{ h: 'Name', f: l => <b>{staffName(d, l.staff)}</b> }, { h: 'Dates', f: l => l.from === l.to ? fdate(l.from) : `${fdate(l.from)} to ${fdate(l.to)}` }, { h: 'Type', f: l => <>{l.type}<small>{l.reason}</small></> }, { h: 'Status', f: l => <Badge tone={{ Pending: 'amber', Approved: 'green', Rejected: 'red' }[l.status]}>{l.status}</Badge> }, { h: '', act: 1, f: l => role === 'admin' && l.status === 'Pending' && <><Btn onClick={() => decide(l, true)}>Approve</Btn><Btn kind="danger" onClick={() => decide(l, false)}>Reject</Btn></> }]} /></Panel>
    {f && <FormModal title="Apply for leave" onClose={() => setF(false)} init={{ from: today(), to: today(), staff: teacher ? ses.ref : d.staff[0]?.id }} fields={[...(teacher ? [] : [{ k: 'staff', label: 'Staff member', opts: d.staff.map(s => [s.id, s.name]), full: 1 }]), { k: 'from', label: 'From', type: 'date', req: 1 }, { k: 'to', label: 'To', type: 'date', req: 1 }, { k: 'type', label: 'Leave type', opts: listOf(d, 'leave') }, { k: 'reason', label: 'Reason', req: 1 }]} onSave={v => { if (v.to < v.from) return 'The last day is before the first day.'; update(n => { n.leaves.push({ ...v, id: uid('l'), status: 'Pending' }) }); setF(false); toast('Leave request sent') }} />}</Page>
}
