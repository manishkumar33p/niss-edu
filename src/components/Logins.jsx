import { useState } from 'react'
import { LuKeyRound } from 'react-icons/lu'
import { useApp } from '../store/AppStore.jsx'
import { Btn, FormModal, Modal } from './ui.jsx'
import { classOf } from '../utils/calc.js'
import { csvBlob, saveFile } from '../utils/files.js'
/** Creates the login of one person, or gives them a new password. */
export function LoginBtn({ who }) {
  const { setLogin, inst, toast } = useApp(), [open, setOpen] = useState(false)
  return <><Btn icon={LuKeyRound} onClick={() => setOpen(true)}>Login</Btn>{open && <FormModal title={`Login of ${who.name}`} note={`Institute code ${inst.id}, login ID ${who.login}. Saving creates the login, or replaces the old password.`} fields={[{ k: 'pass', label: 'Password', req: 1, full: 1, hint: 'At least 6 characters. It is not shown again, so tell the person now.' }]} onClose={() => setOpen(false)} onSave={async v => { const m = await setLogin(who, v.pass); if (m) return m; setOpen(false); toast(`${who.login} can log in now`) }} />}</>
}
const make = () => Array.from(crypto.getRandomValues(new Uint32Array(8)), n => 'abcdefghjkmnpqrstuvwxyz23456789'[n % 31]).join('')
export function ClassLogins({ list, disabled }) {
  const { d, inst, setLogin, toast } = useApp(), [open, setOpen] = useState(false), [done, setDone] = useState([]), [busy, setBusy] = useState(false), [err, setErr] = useState('')
  const run = async () => { setBusy(true); setErr(''); const out = [...done]; for (const s of list.filter(s => !out.some(o => o[0] === s.adm))) { const p = make(), m = await setLogin({ login: s.adm, role: 'student', ref: s.id, name: s.name }, p); if (m) { setErr(m); break } out.push([s.adm, s.name, classOf(d, s.cls).label, s.phone, p]); setDone([...out]) } setBusy(false) }
  return <><Btn icon={LuKeyRound} disabled={disabled} title={disabled ? 'Choose a class first' : ''} onClick={() => { setDone([]); setErr(''); setOpen(true) }}>Class logins</Btn>{open && <Modal title="Logins for the whole class" onClose={() => !busy && setOpen(false)} foot={<>{done.length > 0 && !busy && <Btn onClick={() => saveFile('Class-logins.csv', csvBlob([['Institute code', 'Login ID', 'Name', 'Class', 'Phone', 'Password'], ...done.map(x => [inst.id, ...x])])).then(() => toast('File saved')).catch(e => toast(e.message || 'Not saved', true))}>Download passwords</Btn>}<Btn kind="main" disabled={busy || done.length === list.length} onClick={run}>{busy ? `Working, ${done.length} of ${list.length}` : done.length ? 'Continue' : `Create ${list.length} logins`}</Btn></>}><p style={{ margin: 0 }}>Each student gets a new password. Students who already have a login will need the new one.</p><p>Download the list before you close this window: the passwords are not kept anywhere.</p>{done.length > 0 && <p><b>{done.length} of {list.length} ready.</b></p>}{err && <p className="error" role="alert">{err}</p>}</Modal>}</>
}
