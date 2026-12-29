import { useApp } from '../../store/AppStore.jsx'
import { ClassSelect, Empty, Page, useClass } from '../../components/ui.jsx'
import Register from '../../components/Register.jsx'
import { fdate, sessionStart } from '../../utils/format.js'
import { inClass, lastMarked, lastWorking } from '../../utils/calc.js'
const CODES = [['P', 'Present', 'good'], ['A', 'Absent', 'bad'], ['T', 'Late', 'warn'], ['L', 'Leave', 'calm']]
export default function Attendance() {
  const { d, past, own, update, toast, inst } = useApp(), [cid, setCid] = useClass(own), c = d.classes.find(c => c.id === cid)
  return <Page title="Student attendance" sub="Every class has its own register. A class teacher can open only their own class." actions={own.length > 0 && <ClassSelect list={own} value={cid} onChange={setCid} />}>
    {c ? <Register key={cid} name={c.label} people={inClass(d, cid)} reg={d.attendance[cid] || {}} codes={CODES} canEdit start={past ? lastMarked(d) : lastWorking(d) < sessionStart(d) ? sessionStart(d) : lastWorking(d)} onSave={(date, day) => { update(n => { (n.attendance[cid] ||= {})[date] = day }); toast(`${c.label}: attendance saved`) }} message={(s, date) => `Dear parent, ${s.name} (${c.label}) was absent on ${fdate(date)}. Please tell us the reason. ${inst.name}`} /> : <Empty>You are not a class teacher, so you have no class register.</Empty>}</Page>
}
