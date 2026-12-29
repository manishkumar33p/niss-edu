// "Import Excel" button used on every page that can take many entries at once.
import { useRef, useState } from 'react'
import { LuDownload, LuUpload } from 'react-icons/lu'
import { useApp } from '../store/AppStore.jsx'
import { Btn, Modal, Table } from './ui.jsx'
import { saveFile } from '../utils/files.js'
import { readSheet, toDate, xlsxBlob } from '../utils/sheet.js'
import { fdate } from '../utils/format.js'
import { classOf } from '../utils/calc.js'
const plain = s => String(s).toLowerCase().replace(/\([^)]*\)/g, '').replace(/[^\p{L}\p{M}\p{N}]/gu, '')
const same = (a, b) => String(a).trim().toLowerCase() === String(b).trim().toLowerCase()
const find = (l, v) => l.find(o => same(o[0], v) || same(o[1], v) || (o[2] && same(o[2], v)))
/* ready lists for the "opts" of a column: [value, name, other name] */
export const classList = d => d.classes.map(c => [c.id, c.label, c.name + (c.section ? '-' + c.section : '')])
export const staffList = d => d.staff.filter(s => s.status === 'Active').map(s => [s.id, s.name, s.id])
export const studentList = d => d.students.filter(s => s.status === 'Active').map(s => [s.id, s.adm, `${s.name}, ${classOf(d, s.cls).label}`])
/** Turns an owner's own box (Customise) into an import column. */
export const ownCol = (d, x, k = x.id) => ({ h: x.label, k, req: x.req && x.type !== 'check', type: { number: 'number', money: 'number', date: 'date', check: 'check' }[x.type], ...(x.type === 'choice' ? { opts: x.opts } : x.type === 'class' ? { opts: classList(d) } : x.type === 'staff' ? { opts: staffList(d), hint: 'Staff ID or name' } : x.type === 'student' ? { opts: studentList(d), hint: 'Admission number' } : {}) })
/** cols: {h heading, k key, req, type 'number'|'date'|'phone'|'check', opts, def, also other headings, hint, eg example}
 *  check(row, good) returns the problem as text, here(row, good) is true when the entry is already in the software. */
export default function ImportBtn({ name, cols, fill, note, check, here, save, disabled, title }) {
  const { toast } = useApp(), [open, setOpen] = useState(false), [r, setR] = useState(null), [err, setErr] = useState(''), [busy, setBusy] = useState(false), file = useRef()
  const how = c => [c.hint, c.type === 'date' ? 'Date, for example 25/04/2015' : c.type === 'check' ? 'Yes or No' : c.type === 'number' ? 'Only a number' : '', !c.hint && c.opts?.length ? 'One of: ' + c.opts.slice(0, 40).map(o => Array.isArray(o) ? o[1] : o).join(', ') : ''].filter(Boolean).join('. ')
  const sample = () => saveFile(`${name.replace(/[^\w.-]+/g, '-')}-format.xlsx`, xlsxBlob([[name, [cols.map(c => c.h), ...(fill || [])]], ['How to fill', [['Column', 'Must fill', 'What to write', 'Example'], ...cols.map(c => [c.h, c.req ? 'Yes' : '', how(c), String(c.eg ?? '')])]]])).then(() => toast('File saved')).catch(e => toast(e.message || 'Not saved', true))
  const read = async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return; setErr(''); setR(null)
    try {
      const rows = await readSheet(f); if (rows.length < 2) throw new Error('There are no entries below the headings.'); if (rows.length > 3001) throw new Error('Please import at most 3,000 rows at a time.')
      const head = rows[0].map(plain), at = cols.map(c => { const w = [c.h, ...(c.also || [])].map(plain); return head.findIndex(h => w.includes(h)) }), miss = cols.filter((c, i) => c.req && at[i] < 0)
      if (miss.length) throw new Error(`This column is missing in the first row: ${miss.map(c => c.h).join(', ')}. Download the empty format and use its headings.`)
      const good = [], bad = [], old = []
      for (const row of rows.slice(1)) {
        const v = {}; let why = ''
        cols.forEach((c, i) => { let x = at[i] < 0 ? '' : row[at[i]] || ''; if (why) return
          if (!x) { if (c.req) why = `${c.h} is empty`; v[c.k] = c.def ?? (c.type === 'check' ? false : ''); return }
          if (c.opts) { const o = find(c.opts.map(o => Array.isArray(o) ? o : [o, o]), x); if (!o) why = `${c.h}: "${x}" is not in the software`; else x = o[0] }
          else if (c.type === 'number') { const n = +x.replace(/[₹,\s]/g, ''); if (!isFinite(n) || n < 0) why = `${c.h}: "${x}" is not a proper number`; x = n }
          else if (c.type === 'date') { const t = toDate(x); if (!t) why = `${c.h}: "${x}" is not a proper date`; x = t }
          else if (c.type === 'phone') { const n = x.replace(/\.0$/, '').replace(/\D/g, '').slice(-10); if (n.length < 10) why = `${c.h}: "${x}" does not have 10 digits`; x = n }
          else if (c.type === 'check') x = /^(y|yes|true|1|haan|ha|हाँ|हां)$/i.test(x)
          v[c.k] = x })
        if (!why && here?.(v, good)) { old.push(row.no); continue }
        why ||= check?.(v, good) || ''; if (why) bad.push([row.no, why]); else good.push(v)
      }
      setR({ good, bad, old, file: f.name })
    } catch (x) { setErr(x.message || 'This file could not be read.') }
  }
  const go = async () => { if (busy) return; setBusy(true); const ok = await save(r.good); setBusy(false); if (!ok) return setErr('Not saved. Please check the internet and try again. Entries already saved are skipped the next time.'); toast(`${r.good.length} added`); setOpen(false) }
  const say = v => v === true ? 'Yes' : v === false ? 'No' : v
  const show = cols.filter(c => r?.good.some(v => v[c.k] !== '' && v[c.k] !== false)).slice(0, 5)
  return <><Btn icon={LuUpload} disabled={disabled} title={title} onClick={() => { setOpen(true); setR(null); setErr('') }}>Import Excel</Btn>{open && <Modal wide title={`Import: ${name}`} onClose={() => !busy && setOpen(false)} foot={<><Btn disabled={busy} onClick={() => setOpen(false)}>Cancel</Btn><Btn kind="main" disabled={busy || !r?.good.length} onClick={go}>{busy ? 'Saving…' : r ? `Add ${r.good.length}` : 'Add'}</Btn></>}>
    <ol className="steps"><li><b>Download the format</b><span>An Excel file with the right headings. Its second sheet explains each column.</span><Btn icon={LuDownload} onClick={sample}>Download format</Btn></li><li><b>Fill it in Excel and save</b><span>{note || 'One entry in each row. Do not change the headings.'}</span></li><li><b>Choose the filled file</b><span>Excel (.xlsx) or CSV. You see everything before it is saved.</span><input ref={file} type="file" accept=".xlsx,.csv,.xls" hidden onChange={read} /><Btn icon={LuUpload} onClick={() => file.current.click()}>Choose file</Btn></li></ol>
    {err && <p className="error" role="alert">{err}</p>}
    {r && <div className="found"><p><b>{r.file}</b>: {r.good.length} ready to add{r.old.length ? `, ${r.old.length} already in the software (skipped)` : ''}{r.bad.length ? `, ${r.bad.length} with a problem` : ''}.</p>
      {r.bad.length > 0 && <><h3 className="red">These rows will not be added</h3><Table size={8} rows={r.bad} cols={[{ h: 'Row in the file', f: x => x[0] }, { h: 'Problem', f: x => <b>{x[1]}</b> }]} /></>}
      {r.good.length > 0 && <><h3>Ready to add</h3><Table size={5} rows={r.good} cols={show.map(c => ({ h: c.h, f: v => { const x = v[c.k], o = c.opts && find(c.opts.map(o => Array.isArray(o) ? o : [o, o]), x); return c.type === 'date' ? fdate(x) : String(say(o ? o[1] : x)) } }))} /></>}</div>}</Modal>}</>
}
