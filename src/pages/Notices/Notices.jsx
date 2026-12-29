import { useState } from 'react'
import { LuPlus, LuCopy } from 'react-icons/lu'
import { useApp } from '../../store/AppStore.jsx'
import { Badge, Btn, Empty, FormModal, Page, Panel } from '../../components/ui.jsx'
import { classOf } from '../../utils/calc.js'
import { fdate, today, uid } from '../../utils/format.js'
export const visibleNotices = (d, role, cls, own) => d.notices.filter(n => role === 'admin' || role === 'accountant' || n.to === 'All' || (role === 'student' ? n.to === 'Students' || n.to === cls : n.to === 'Staff' || own.some(c => c.id === n.to))).slice().sort((a, b) => a.date < b.date ? 1 : -1)
export default function Notices() {
  const { d, role, ses, own, update, toast, ask, inst } = useApp(), [f, setF] = useState(false), cls = role === 'student' ? d.students.find(s => s.id === ses.ref).cls : '', L = visibleNotices(d, role, cls, own), to = n => ['All', 'Students', 'Staff'].includes(n.to) ? { All: 'Everyone' }[n.to] || n.to : classOf(d, n.to).label, can = role === 'admin' || (role === 'teacher' && own.length > 0)
  return <Page title="Notices" sub={can ? 'Shown in the login of the people you choose. Copy the text to post it in a WhatsApp group.' : ''} actions={can && <Btn kind="main" icon={LuPlus} onClick={() => setF(true)}>New notice</Btn>}>{!L.length && <Empty>No notices.</Empty>}
    {L.map(n => <Panel key={n.id} title={n.title} right={<Badge>{to(n)}</Badge>}><p style={{ margin: '0 0 8px', whiteSpace: 'pre-line', maxWidth: '70ch' }}>{n.body}</p><div className="actions"><span className="note" style={{ margin: 0, flex: 1 }}>{fdate(n.date)}, {n.by}</span><Btn icon={LuCopy} onClick={() => navigator.clipboard.writeText(`*${n.title}*\n${n.body}\n${inst.name}`).then(() => toast('Copied')).catch(() => toast('Could not copy', true))}>Copy</Btn>{(role === 'admin' || (role === 'teacher' && n.by === ses.name)) && <Btn kind="danger" onClick={() => ask(`Delete "${n.title}"?`, () => update(x => { x.notices = x.notices.filter(k => k.id !== n.id) }))}>Delete</Btn>}</div></Panel>)}
    {f && <FormModal title="New notice" onClose={() => setF(false)} save="Publish" fields={[{ k: 'to', label: 'For', opts: [...(role === 'admin' ? [['All', 'Everyone'], ['Students', 'All students'], ['Staff', 'Staff']] : []), ...own.map(c => [c.id, c.label])] }, { k: 'title', label: 'Title', req: 1 }, { k: 'body', label: 'Message', type: 'area', req: 1, full: 1 }]} onSave={v => { update(n => { n.notices.push({ ...v, id: uid('n'), date: today(), by: ses.name }) }); setF(false); toast('Notice published') }} />}</Page>
}
