import { useState } from 'react'
import { LuPlus, LuPaperclip } from 'react-icons/lu'
import { useApp } from '../../store/AppStore.jsx'
import { Btn, ClassSelect, Empty, Field, Modal, Page, useClass } from '../../components/ui.jsx'
import { mySubjects } from '../Homework/Homework.jsx'
import { classOf, staffName } from '../../utils/calc.js'
import { fdate, today, uid } from '../../utils/format.js'
import { saveFile } from '../../utils/files.js'
import './Notes.css'
const MAX = 650
export default function Notes() {
  const { d, teach, role, ses, update, toast, ask, noteFile } = useApp(), stu = role === 'student', list = stu ? d.classes.filter(c => c.id === d.students.find(s => s.id === ses.ref).cls) : teach, [cid, setCid] = useClass(list), c = classOf(d, cid), [sub, setSub] = useState(''), [open, setOpen] = useState(null), [f, setF] = useState(null)
  const rows = d.notes.filter(n => n.cid === cid && (!sub || n.sub === sub)).sort((a, b) => a.date < b.date ? 1 : -1)
  const get = async n => { try { const f = await noteFile(n); if (!f) throw new Error('The file was not found'); const [h, b] = f.data.split(','); await saveFile(f.name, new Blob([Uint8Array.from(atob(b), c => c.charCodeAt(0))], { type: h.slice(5).split(';')[0] })) } catch (e) { toast(e.message || 'The file was not saved', true) } }
  return <Page title="Notes" sub={stu ? `Study material for ${c.label}.` : 'Write notes or attach a file. Only the chosen class can see them.'} actions={!stu && <>{list.length > 0 && <ClassSelect list={list} value={cid} onChange={setCid} />}<Btn kind="main" icon={LuPlus} disabled={!cid} onClick={() => setF({ sub: mySubjects(c, role, ses.ref)[0]?.name || '', title: '', text: '', file: null })}>Add notes</Btn></>}>
    <div className="filters"><select id="nt-sub" aria-label="Subject" value={sub} onChange={e => setSub(e.target.value)}><option value="">All subjects</option>{c.subjects.map(s => <option key={s.name}>{s.name}</option>)}</select></div>
    {!rows.length && <Empty>No notes here yet.</Empty>}<div className="ngrid">{rows.map(n => <article key={n.id}><h2>{n.sub}</h2><button className="link" onClick={() => setOpen(n)}>{n.title}</button><p>{n.text}</p><footer><span>{staffName(d, n.by)}, {fdate(n.date)}</span>{n.file && <LuPaperclip aria-label="Has a file" />}</footer></article>)}</div>
    {open && <Modal wide title={open.title} onClose={() => setOpen(null)} foot={<>{open.file && <Btn kind="main" icon={LuPaperclip} onClick={() => get(open)}>Download {open.file.name}</Btn>}{!stu && (role === 'admin' || open.by === ses.ref || c.teacher === ses.ref) && <><Btn onClick={() => { setF(open); setOpen(null) }}>Edit</Btn><Btn kind="danger" onClick={() => ask(`Delete "${open.title}"?`, () => { update(x => { x.notes = x.notes.filter(k => k.id !== open.id) }); setOpen(null) })}>Delete</Btn></>}</>}><p className="ntext">{open.text}</p>{open.file?.data?.startsWith('data:image/') && <img src={open.file.data} alt={open.file.name} style={{ maxWidth: '100%' }} />}</Modal>}
    {f && <Form f={f} c={c} subs={mySubjects(c, role, ses.ref)} onClose={() => setF(null)} onSave={v => { update(n => { if (v.id) Object.assign(n.notes.find(x => x.id === v.id), v); else n.notes.push({ ...v, id: uid('n'), cid, date: today(), by: ses.ref }) }); setF(null); toast('Notes shared with ' + c.label) }} />}</Page>
}
function Form({ f, c, subs, onClose, onSave }) {
  const [v, setV] = useState(f), [err, setErr] = useState('')
  const pick = e => { const x = e.target.files[0]; if (!x) return; if (x.size > MAX * 1024) { e.target.value = ''; return setErr(`A file can be up to ${MAX} KB.`) } const r = new FileReader(); r.onload = () => { setErr(''); setV(p => ({ ...p, file: { name: x.name, data: r.result } })) }; r.readAsDataURL(x) }
  return <Modal title={f.id ? 'Edit notes' : `Notes for ${c.label}`} onClose={onClose} foot={<><Btn onClick={onClose}>Cancel</Btn><Btn kind="main" onClick={() => !v.title.trim() ? setErr('Enter a title.') : !v.text.trim() && !v.file ? setErr('Write something or attach a file.') : onSave(v)}>Share notes</Btn></>}><div className="form"><Field label="Subject"><select id="nf-s" value={v.sub} onChange={e => setV({ ...v, sub: e.target.value })}>{subs.map(s => <option key={s.name}>{s.name}</option>)}</select></Field><Field label="Title *"><input id="nf-t" value={v.title} onChange={e => setV({ ...v, title: e.target.value })} /></Field><label className="full"><span>Notes</span><textarea id="nf-x" rows="9" value={v.text} onChange={e => setV({ ...v, text: e.target.value })} /></label><label className="full"><span>Attach PDF, photo or document</span><input id="nf-f" type="file" onChange={pick} />{v.file && <small>Attached: {v.file.name}</small>}</label></div>{err && <p className="error" role="alert">{err}</p>}</Modal>
}
