// A page the owner made: a list with its own boxes, search, totals and Excel export.
import { useState } from 'react'
import { LuPlus } from 'react-icons/lu'
import { useApp } from '../../store/AppStore.jsx'
import { Btn, CsvBtn, Empty, FormModal, Modal, Page, Panel, Search, Table } from '../../components/ui.jsx'
import ImportBtn, { ownCol } from '../../components/Import.jsx'
import { custom, show, toField } from '../../data/custom.js'
import { inr, today, uid } from '../../utils/format.js'
export default function OwnPage({ page }) {
  const { d, role, ses, update, toast, ask, past } = useApp(), id = page.slice(2), m = custom(d).mods[id], [q, setQ] = useState(''), [f, setF] = useState(null), [see, setSee] = useState(null)
  if (!m) return <Page title="Page removed"><Empty>The principal has removed this page.</Empty></Page>
  const edit = !past && (role === 'admin' || (role !== 'student' && m.edit.includes(role))), text = (r, x) => show(d, x, r.v[x.id]), t = q.trim().toLowerCase()
  const rows = d.records.filter(r => r.m === id && (!t || m.fields.some(x => text(r, x).toLowerCase().includes(t)))).slice().reverse(), cols = m.fields.filter(x => x.type !== 'area').slice(0, 5), sums = m.fields.filter(x => x.type === 'money')
  const save = async v => {
    const val = {}, sf = m.fields.find(x => x.type === 'student'); for (const x of m.fields) val[x.id] = v[x.id] ?? ''
    const row = { m: id, v: val, sid: sf ? val[sf.id] : '' }
    if (!await update(n => { if (f.id) Object.assign(n.records.find(r => r.id === f.id), row); else n.records.push({ ...row, id: uid('r'), by: ses.ref, byName: ses.name, at: today() }) })) return 'Not saved. Please try again.'
    setF(null); toast('Saved')
  }
  return <Page title={m.name} sub={m.about} actions={<>{role !== 'student' && <CsvBtn name={m.name} rows={() => [[...m.fields.map(x => x.label), 'Added by', 'Added on'], ...rows.map(r => [...m.fields.map(x => ['money', 'number', 'date'].includes(x.type) ? r.v[x.id] : text(r, x)), r.byName, r.at])]} />}{edit && <ImportBtn name={m.name} cols={m.fields.map(x => ownCol(d, x))} here={v => d.records.some(r => r.m === id && m.fields.every(x => String(r.v[x.id] ?? '') === String(v[x.id] ?? '')))} save={l => { const sf = m.fields.find(x => x.type === 'student'); return update(n => l.forEach(v => n.records.push({ m: id, v: Object.fromEntries(m.fields.map(x => [x.id, v[x.id] ?? ''])), sid: sf ? v[sf.id] : '', id: uid('r'), by: ses.ref, byName: ses.name, at: today() }))) }} />}{edit && <Btn kind="main" icon={LuPlus} onClick={() => setF({ v: {} })}>Add entry</Btn>}</>}>
    <div className="filters"><Search value={q} onChange={setQ} placeholder="Search" />{sums.map(x => <b key={x.id}>{x.label}: {inr(rows.reduce((a, r) => a + (+r.v[x.id] || 0), 0))}</b>)}</div>
    <Panel><Table rows={rows} empty={edit ? 'No entries yet. Press Add entry.' : 'No entries yet.'} cols={[...cols.map((x, i) => ({ h: x.label, r: ['money', 'number'].includes(x.type), sort: r => ['money', 'number'].includes(x.type) ? +r.v[x.id] || 0 : x.type === 'date' ? r.v[x.id] || '' : text(r, x).toLowerCase(), f: r => i ? text(r, x) || '–' : <button className="link" onClick={() => setSee(r)}>{text(r, x) || 'Open'}</button> })), { h: '', act: 1, f: r => edit && <Btn onClick={() => setF(r)}>Edit</Btn> }]} /></Panel>
    {f && <FormModal wide={m.fields.length > 4} title={f.id ? 'Edit entry' : 'Add entry'} init={f.v} fields={m.fields.map(x => toField(d, x))} onSave={save} onClose={() => setF(null)} />}
    {see && <Modal title={m.name} onClose={() => setSee(null)} foot={edit && (role === 'admin' || see.by === ses.ref) && <Btn kind="danger" onClick={() => ask('Delete this entry?', () => { update(n => { n.records = n.records.filter(r => r.id !== see.id) }); setSee(null) })}>Delete</Btn>}><Table size={60} rows={[...m.fields.map(x => [x.label, text(see, x)]), ['Added by', `${see.byName}, ${see.at.split('-').reverse().join('/')}`]]} cols={[{ h: 'Detail', f: r => r[0] }, { h: 'Entry', f: r => <b style={{ whiteSpace: 'pre-line' }}>{r[1] || '–'}</b> }]} /></Modal>}</Page>
}
