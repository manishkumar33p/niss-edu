import { useState } from 'react'
import { LuPlus } from 'react-icons/lu'
import { useApp } from '../../store/AppStore.jsx'
import { Btn, CsvBtn, FormModal, Page, Panel, Table } from '../../components/ui.jsx'
import { certificate } from '../../utils/docs.js'
import { ledger, classOf } from '../../utils/calc.js'
import { fdate, inr, today, uid } from '../../utils/format.js'
export default function Certificates() {
  const { d, inst, update, showDoc, toast } = useApp(), [f, setF] = useState(false), stu = id => d.students.find(s => s.id === id)
  const save = async v => { const s = d.students.find(s => s.adm.toLowerCase() === v.adm.trim().toLowerCase()); if (!s) return 'No student has this admission number.'; const tc = v.type === 'Transfer certificate', L = ledger(d, s); if (tc && L.overdue > 0 && !v.force) return `${s.name} still owes ${inr(L.overdue)}. Collect it, or tick the box to issue the TC anyway.`
    const c = { id: uid('ct'), no: `${v.type[0]}C/${String(d.session).slice(2)}/${String(d.counters.cert).padStart(3, '0')}`, sid: s.id, type: v.type, date: today(), reason: v.reason }; if (!await update(n => { n.certificates.push(c); n.counters.cert++; if (tc) n.students.find(x => x.id === s.id).status = 'Left' })) return 'Not saved. Please try again.'; setF(false); showDoc(certificate(inst, c)); toast('Certificate issued') }
  return <Page title="Certificates" sub="Transfer, bonafide and character certificates with a running number." actions={<><CsvBtn name="Certificates" rows={() => [['Number', 'Type', 'Admission no', 'Student', 'Class', 'Date', 'Reason'], ...d.certificates.map(c => [c.no, c.type, stu(c.sid).adm, stu(c.sid).name, classOf(d, stu(c.sid).cls).label, c.date, c.reason])]} /><Btn kind="main" icon={LuPlus} onClick={() => setF(true)}>Issue certificate</Btn></>}><Panel><Table rows={d.certificates.slice().reverse()} empty="No certificate issued yet." cols={[{ h: 'Number', f: c => <b>{c.no}</b> }, { h: 'Type', f: c => c.type }, { h: 'Student', f: c => <>{stu(c.sid).name}<small>{classOf(d, stu(c.sid).cls).label}</small></> }, { h: 'Date', f: c => fdate(c.date) }, { h: '', act: 1, f: c => <Btn onClick={() => showDoc(certificate(inst, c))}>Open</Btn> }]} /></Panel>
    {f && <FormModal title="Issue certificate" save="Issue" note="A transfer certificate also moves the student to the left list." onClose={() => setF(false)} fields={[{ k: 'type', label: 'Certificate', opts: ['Bonafide certificate', 'Character certificate', 'Transfer certificate'] }, { k: 'adm', label: 'Admission no.', req: 1, hint: d.students[0] && `For example ${d.students[0].adm}` }, { k: 'reason', label: 'Purpose or reason', full: 1 }, { k: 'force', label: 'Issue TC even if fees are due', type: 'check', full: 1 }]} onSave={save} />}</Page>
}
