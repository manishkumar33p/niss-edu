import { useMemo, useState } from 'react'
import { LuMenu, LuLogOut, LuBell, LuX, LuKeyRound } from 'react-icons/lu'
import { useApp } from '../../store/AppStore.jsx'
import { today, sessionLabel } from '../../utils/format.js'
import { active, classDay, isWorking, ledger, studentAttendance } from '../../utils/calc.js'
import { FormModal } from '../ui.jsx'
import './Layout.css'
const ROLE = { super: 'Super admin', admin: 'Principal / admin', accountant: 'Accountant', teacher: 'Teacher', student: 'Student / parent' }

export function useAlerts() {
  const { d, role, own, me } = useApp()
  return useMemo(() => {
    if (!d || role === 'student') return []
    const now = today(), out = [], ids = new Set(own.map(c => c.id)), st = active(d).filter(s => ids.has(s.cls))
    if (role !== 'accountant' && isWorking(d, now)) { const l = own.filter(c => !classDay(d, c.id, now).marked); if (l.length) out.push(['attendance', `Attendance not marked today: ${l.length > 3 ? l.length + ' classes' : l.map(c => c.label).join(', ')}`]) }
    if (role !== 'accountant') { const low = st.filter(s => studentAttendance(d, s).pct < d.settings.minAtt); if (low.length) out.push(['reports', `${low.length} ${low.length === 1 ? 'student is' : 'students are'} below ${d.settings.minAtt}% attendance`, 'students']) }
    if (role !== 'teacher' || me?.canFees) { const due = st.filter(s => ledger(d, s).overdue > 0).length; if (due) out.push(['fees', `${due} ${due === 1 ? 'student has' : 'students have'} overdue fees`]) }
    if (role === 'admin') { const l = d.leaves.filter(l => l.status === 'Pending').length; if (l) out.push(['staffatt', `${l} leave ${l === 1 ? 'request is' : 'requests are'} waiting`]) }
    if (role !== 'teacher') { const b = d.issues.filter(i => !i.ret && i.due < now).length; if (b) out.push(['library', `${b} library ${b === 1 ? 'book is' : 'books are'} late`]) }
    return out
  }, [d, role, own, me])
}
export default function Layout({ nav, current, children }) {
  const { inst, d, ses, role, go, logout, changePassword, toast, past, closeOld } = useApp(), [pw, setPw] = useState(false), [open, setOpen] = useState(false), [bell, setBell] = useState(false), alerts = useAlerts()
  const can = k => nav.some(n => n[1].some(i => i[0] === k))
  return <div className="shell">
    <aside className={'side ' + (open ? 'open' : '')}><div className="brand"><b>NISS Edu</b><button className="icon close" aria-label="Close menu" onClick={() => setOpen(false)}><LuX /></button></div>
      <nav>{nav.map(([g, l]) => <div key={g}>{g && <h3>{g}</h3>}{l.map(([k, label, I]) => <button key={k} aria-current={k === current ? 'page' : undefined} onClick={() => { go(k); setOpen(false) }}><I aria-hidden />{label}</button>)}</div>)}</nav></aside>
    {open && <div className="scrim" onClick={() => setOpen(false)} />}
    <div className="main"><header className="top"><button className="icon burger" aria-label="Open menu" onClick={() => setOpen(true)}><LuMenu /></button><div className="where"><b>{inst?.name || 'NISS Technology'}</b>{d && <small>Session {sessionLabel(d.session)}</small>}</div>
      {role !== 'student' && role !== 'super' && <div className="bell"><button className="icon" aria-label={`${alerts.length} alerts`} aria-expanded={bell} onClick={() => setBell(!bell)}><LuBell />{alerts.length > 0 && <i>{alerts.length}</i>}</button>{bell && <div className="pop"><h3>Needs attention</h3>{alerts.length ? alerts.map(([k, t, alt]) => <button key={t} onClick={() => { go(can(k) ? k : alt || 'dashboard'); setBell(false) }}>{t}</button>) : <p>Nothing is pending.</p>}</div>}</div>}
      <div className="me"><b>{ses.name}</b><small>{ROLE[role]}</small></div><button className="icon" aria-label="Change password" title="Change password" onClick={() => setPw(true)}><LuKeyRound /></button><button className="icon" aria-label="Log out" title="Log out" onClick={logout}><LuLogOut /></button></header>{past && <p className="past">You are looking at the old session {sessionLabel(d.session)}. Nothing can be changed here. <button className="btn small" onClick={closeOld}>Back to the current session</button></p>}<main>{children}</main></div>
    {pw && <FormModal title="Change password" onClose={() => setPw(false)} fields={[{ k: 'a', label: 'Current password', type: 'password', req: 1 }, { k: 'b', label: 'New password', type: 'password', req: 1 }]} onSave={async v => { const m = await changePassword(v.a, v.b); if (m) return m; setPw(false); toast('Password changed') }} />}
  </div>
}
