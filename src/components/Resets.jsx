// Requests from people who forgot their password. The principal sees those of the school, the super admin those of principals.
import { useEffect, useState } from 'react'
import { useApp } from '../store/AppStore.jsx'
import { Btn, FormModal, Panel, Table } from './ui.jsx'
import { classOf } from '../utils/calc.js'
const clean = s => String(s).toLowerCase().replace(/[^a-z0-9]/g, '')
export default function Resets() {
  const { d, ses, inst, institutes, role, past, watchResets, clearReset, setLogin, toast, ask } = useApp(), [L, setL] = useState([]), [f, setF] = useState(null), top = role === 'super'
  useEffect(() => watchResets(top ? null : inst.id, setL, () => setL([])), [top, inst?.id])
  const who = r => {
    if (top) { const i = institutes.find(i => i.id === r.inst); return i && clean(i.adminId || 'admin') === r.login ? { inst: i.id, login: i.adminId || 'admin', role: 'admin', ref: i.adminId || 'admin', name: i.owner || 'Principal', phone: i.phone, at: `${i.name}, principal` } : null }
    const s = d.staff.find(x => clean(x.id) === r.login), t = d.students.find(x => clean(x.adm) === r.login), u = d.users.find(x => clean(x.id) === r.login)
    return u ? (u.id === ses.ref ? null : { login: u.id, role: u.role, ref: u.id, name: u.name, phone: '', at: u.role === 'admin' ? 'Principal / admin' : 'Accountant' }) : s ? { login: s.id, role: 'teacher', ref: s.id, name: s.name, phone: s.phone, at: s.desig } : t ? { login: t.adm, role: 'student', ref: t.id, name: t.name, phone: t.phone, at: classOf(d, t.cls).label } : null
  }
  const rows = past ? [] : L.map(r => ({ id: r.id, r, w: who(r) })).filter(x => x.w); if (!rows.length) return null
  const done = id => clearReset(id).catch(() => toast('Not removed. Please try again.', true))
  return <Panel title="Forgot password"><p style={{ marginTop: 0 }}>Call the person on the number saved here before you give a new password. Someone else may have sent the request.</p><Table rows={rows} cols={[{ h: 'Name', f: x => <><b>{x.w.name}</b><small>{x.w.at}</small></> }, { h: 'Login ID', f: x => x.w.login }, { h: 'Phone', f: x => x.w.phone || '–' }, { h: 'Asked', f: x => x.r.at ? new Date(x.r.at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : 'now' }, { h: '', act: 1, f: x => <><Btn kind="main" onClick={() => setF(x)}>New password</Btn><Btn onClick={() => ask(`Remove the request of ${x.w.name}? The old password stays.`, () => done(x.id))}>Remove</Btn></> }]} />
    {f && <FormModal title={`New password for ${f.w.name}`} note={`Login ID ${f.w.login}. The old password stops working.`} fields={[{ k: 'pass', label: 'New password', req: 1, full: 1, hint: 'At least 6 characters. It is not shown again, so tell the person now.' }]} onClose={() => setF(null)} onSave={async v => { const m = await setLogin(f.w, v.pass); if (m) return m; await done(f.id); setF(null); toast('New password saved') }} />}</Panel>
}
