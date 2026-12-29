import { useState } from 'react'
import { LuPlus, LuCopy } from 'react-icons/lu'
import { useApp } from '../../store/AppStore.jsx'
import { Badge, Btn, Figures, FormModal, Modal, Page, Panel, Table, Wa } from '../../components/ui.jsx'
import Resets from '../../components/Resets.jsx'
import { addDays, fdate, inr, today } from '../../utils/format.js'
const GMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
/** When the Google Drive copy was last made. Also shown to the principal in Settings. */
export function BackupState({ i }) {
  const b = i.backup, t = b?.at ? new Date(b.at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : ''
  if (!b) return <Badge tone="amber">Waiting for first backup</Badge>
  return <><Badge tone={b.ok ? 'green' : 'red'}>{b.ok ? 'Saved' : 'Problem'}</Badge><small>{b.ok ? t : b.error}{b.ok && b.tried < Date.now() - 6 * 36e5 ? '. Not running since then.' : ''}</small></>
}
export default function Institutes() {
  const { institutes: L, saveInstitute, toast } = useApp(), [f, setF] = useState(null), [done, setDone] = useState(null), now = today()
  const live = i => i.status === 'Active' && i.until >= now, year = i => i.plan === 'Monthly' ? i.price * 12 : i.price
  const save = async v => {
    const isNew = !f.id, code = f.id || v.code.trim().toUpperCase(), mail = v.backupEmail.trim().toLowerCase(), adminId = f.adminId || (isNew ? v.adminId.trim().toLowerCase() : 'admin')
    if (isNew) { if (!/^[A-Z0-9]{3,12}$/.test(code)) return 'The institute code needs 3 to 12 letters or numbers, without spaces.'; if (code === 'NISS' || L.some(i => i.id === code)) return 'This institute code is already in use.'; if (!/^[a-z0-9]{3,20}$/.test(adminId)) return 'The login ID needs 3 to 20 letters or numbers, without spaces.' }
    if ((isNew || v.admin) && v.admin.length < 6) return 'The password needs at least 6 characters.'
    if (mail && !GMAIL.test(mail)) return 'The backup Gmail is not a correct email address.'
    if (mail !== v.backupEmail2.trim().toLowerCase()) return 'The two backup Gmail addresses are not the same.'
    const m = await saveInstitute({ ...v, code, adminId, backupEmail: mail }, isNew); if (m) return m
    setF(null); if (v.admin) setDone({ name: v.name, code, adminId, pass: v.admin, phone: v.phone, mail }); else toast('Saved')
  }
  const fields = [{ k: 'name', label: 'Institute name', req: 1, full: 1 }, ...(f?.id ? [] : [{ k: 'type', label: 'Type', opts: [['school', 'School'], ['college', 'College']] }]), { k: 'owner', label: 'Principal / owner name', req: 1 }, { k: 'phone', label: 'Owner WhatsApp number', type: 'tel' }, { k: 'city', label: 'City' },
    ...(f?.id ? [] : [{ k: 'code', label: 'Institute code', req: 1, hint: 'For example DPS01. Everyone in this school types it to log in.' }, { k: 'adminId', label: 'Principal login ID', req: 1, hint: 'Letters and numbers, for example admin or rakesh.' }]), { k: 'admin', label: f?.id ? `New password for "${f.adminId || 'admin'}" (optional)` : 'Principal password', req: f?.id ? 0 : 1, hint: 'At least 6 characters.' },
    { k: 'plan', label: 'Plan', opts: ['Yearly', 'Monthly'] }, { k: 'price', label: 'Price (₹)', type: 'number' }, { k: 'until', label: 'Valid until', type: 'date', req: 1 },
    { k: 'backupEmail', label: 'Backup Gmail of the school', type: 'email', hint: 'Their Google Drive folder is shared with this Gmail by itself.' }, { k: 'backupEmail2', label: 'Backup Gmail again', type: 'email', hint: 'A wrong Gmail would show student records to a stranger.' }]
  const card = done && `${done.name}\nNISS Edu login\n\nWebsite: ${/localhost|127\.0/.test(location.host) ? "https://school.nisstechnology.com" : location.origin}\nInstitute code: ${done.code}\nLogin ID: ${done.adminId}\nPassword: ${done.pass}\n\nPlease change the password after the first login (key button, top right).${done.mail ? `\n\nBackup: a folder in Google Drive will be shared with ${done.mail}.` : ''}`
  return <Page title="Institutes" sub="Fill the form once. The login, the empty school and its Google Drive backup folder are made by themselves." actions={<Btn kind="main" icon={LuPlus} onClick={() => setF({ until: addDays(now, 365), plan: 'Yearly' })}>Add institute</Btn>}>
    <Figures items={[['Active institutes', L.filter(live).length], ['Students on the platform', L.reduce((a, i) => a + i.counts.students, 0)], ['Yearly subscription value', inr(L.filter(live).reduce((a, i) => a + year(i), 0))], ['Renewals in 30 days', L.filter(i => live(i) && i.until <= addDays(now, 30)).length]]} />
    <Resets /><Panel><Table rows={L} empty="No institute yet. Press Add institute to make the first one." cols={[{ h: 'Institute', f: i => <><b>{i.name}</b><small>{i.type === 'college' ? 'College' : 'School'}{i.city ? `, ${i.city}` : ''}</small></> }, { h: 'Login', f: i => <><b>{i.id}</b><small>ID {i.adminId || 'admin'}</small></> }, { h: 'Students', r: 1, f: i => i.counts.students }, { h: 'Plan', f: i => <>{inr(i.price)} {i.plan.toLowerCase()}<small>until {fdate(i.until)}</small></> }, { h: 'Drive backup', f: i => <><BackupState i={i} /><small>{i.backupEmail || 'No Gmail added'}</small></> }, { h: 'Status', f: i => <Badge tone={live(i) ? 'green' : 'red'}>{i.status !== 'Active' ? 'Suspended' : live(i) ? 'Active' : 'Expired'}</Badge> },
      { h: '', act: 1, f: i => <><Btn onClick={() => setF({ ...i, backupEmail2: i.backupEmail || '' })}>Edit</Btn><Btn onClick={() => saveInstitute({ ...i, code: i.id, status: i.status === 'Active' ? 'Suspended' : 'Active' }, false).then(m => toast(m || 'Saved', !!m))}>{i.status === 'Active' ? 'Suspend' : 'Activate'}</Btn></> }]} /></Panel>
    {f && <FormModal wide title={f.id ? 'Edit institute' : 'Add institute'} save={f.id ? 'Save' : 'Create institute'} fields={fields} init={{ ...f }} onSave={save} onClose={() => setF(null)} />}
    {done && <Modal title="Login is ready" onClose={() => setDone(null)} foot={<><Btn icon={LuCopy} onClick={() => navigator.clipboard.writeText(card).then(() => toast('Copied')).catch(() => toast('Could not copy', true))}>Copy</Btn>{done.phone && <Wa phone={done.phone} text={card} label="Send on WhatsApp" />}<Btn kind="main" onClick={() => setDone(null)}>Done</Btn></>}><p style={{ marginTop: 0 }}>Send this to the school now. The password is not shown again.</p><pre className="card">{card}</pre></Modal>}</Page>
}
