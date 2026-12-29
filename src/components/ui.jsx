import { useEffect, useMemo, useRef, useState } from 'react'
import { LuX, LuSearch, LuChevronLeft, LuChevronRight, LuDownload, LuMessageCircle } from 'react-icons/lu'
import { useApp } from '../store/AppStore.jsx'
import { saveFile, pdfBlob } from '../utils/files.js'
import { xlsxBlob } from '../utils/sheet.js'
import { wa } from '../utils/format.js'

export const Page = ({ title, sub, actions, children }) => <div className="page"><header className="page-head"><div><h1>{title}</h1>{sub && <p>{sub}</p>}</div>{actions && <div className="actions">{actions}</div>}</header>{children}</div>
export const Btn = ({ kind = '', icon: I, children, ...p }) => <button type="button" className={'btn ' + kind} {...p}>{I && <I aria-hidden />}{children}</button>
export const Badge = ({ tone = 'blue', children }) => <span className={'badge ' + tone}>{children}</span>
export const Panel = ({ title, right, children, className = '' }) => <section className={'panel ' + className}>{(title || right) && <div className="panel-head"><h2>{title}</h2>{right}</div>}{children}</section>
export const Figures = ({ items }) => <dl className="figures">{items.map(([k, v, note, tone]) => <div key={k} className={tone || ''}><dt>{k}</dt><dd>{v}</dd>{note && <small>{note}</small>}</div>)}</dl>
export const Tabs = ({ tabs, value, onChange }) => <div className="tabs" role="tablist">{tabs.map(([k, l]) => <button key={k} role="tab" aria-selected={k === value} onClick={() => onChange(k)}>{l}</button>)}</div>
export const Search = ({ value, onChange, placeholder }) => <label className="search"><LuSearch aria-hidden /><input id="search" value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder} aria-label={placeholder} /></label>
export const Empty = ({ children }) => <p className="empty">{children}</p>
export const Meter = ({ pct, bad }) => <span className={'meter ' + (bad ? 'bad' : '')}><i style={{ width: Math.min(100, Math.max(0, pct)) + '%' }} /></span>

export function ClassSelect({ list, value, onChange, all }) {
  return <select id="class-select" aria-label="Class" value={value} onChange={e => onChange(e.target.value)}>{all && <option value="">All classes</option>}{list.map(c => <option key={c.id} value={c.id}>{c.label}</option>)}</select>
}
/** Remembers the class chosen on any page, so moving between modules keeps the same class open. */
export function useClass(list, allowAll) { const { cid, setCid } = useApp(); const ok = list.some(c => c.id === cid); return [ok ? cid : allowAll ? '' : list[0]?.id || '', setCid] }

export function Modal({ title, onClose, children, foot, wide }) {
  const ref = useRef()
  useEffect(() => { const old = document.activeElement; ref.current?.querySelector('input,select,textarea,button')?.focus(); return () => old?.focus?.() }, [])
  return <div className="overlay" onMouseDown={e => e.target === e.currentTarget && onClose()} onKeyDown={e => e.key === 'Escape' && onClose()}><div ref={ref} className={'modal ' + (wide ? 'wide' : '')} role="dialog" aria-modal="true" aria-label={title}><header><h2>{title}</h2><button className="icon" aria-label="Close" onClick={onClose}><LuX /></button></header><div className="modal-body">{children}</div>{foot && <footer>{foot}</footer>}</div></div>
}
/** Type a few letters and pick a person. Gives '' when empty and null when the text matches nobody. */
function Pick({ f, value, onChange }) {
  const [t, setT] = useState(() => f.list.find(x => x[0] === value)?.[1] || '')
  return <><input id={'f-' + f.k} list={'l-' + f.k} value={t} placeholder="Type a name" autoComplete="off" onChange={e => { const x = e.target.value; setT(x); onChange(!x.trim() ? '' : f.list.find(o => o[1].toLowerCase() === x.trim().toLowerCase())?.[0] ?? null) }} /><datalist id={'l-' + f.k}>{f.list.map(o => <option key={o[0]} value={o[1]} />)}</datalist></>
}
/** One form for every add / edit screen. fields: {k,label,type,opts,req,full,hint,min} */
export function FormModal({ title, fields, init = {}, onSave, onClose, save = 'Save', wide, note }) {
  const [v, setV] = useState(() => Object.fromEntries(fields.map(f => [f.k, init[f.k] ?? (f.type === 'check' ? false : f.opts && !f.blank ? ([f.opts[0]].flat()[0] ?? '') : '')]))), [err, setErr] = useState(''), [busy, setBusy] = useState(false), alive = useRef(true)
  useEffect(() => { alive.current = true; return () => { alive.current = false } }, [])
  const set = (k, x) => setV(p => ({ ...p, [k]: x }))
  const submit = async e => { e.preventDefault(); if (busy) return; const lost = fields.find(f => f.list && v[f.k] === null); if (lost) return setErr(`Choose "${lost.label}" from the list.`); const miss = fields.find(f => f.req && String(v[f.k]).trim() === ''); if (miss) return setErr(`Fill in "${miss.label}".`); setErr(''); setBusy(true); const m = await onSave({ ...init, ...v }); if (!alive.current) return; setBusy(false); if (typeof m === 'string') setErr(m) }
  return <Modal title={title} onClose={onClose} wide={wide}><form className="form" onSubmit={submit} noValidate>{note && <p className="note full">{note}</p>}{fields.map(f => <label key={f.k} className={(f.full ? 'full ' : '') + (f.type === 'check' ? 'check' : '')}>{f.type !== 'check' && <span>{f.label}{f.req ? ' *' : ''}</span>}
    {f.list ? <Pick f={f} value={v[f.k]} onChange={x => set(f.k, x)} /> : f.opts ? <select id={'f-' + f.k} value={v[f.k]} onChange={e => set(f.k, e.target.value)}>{f.blank && <option value="">{f.blank}</option>}{f.opts.map(o => { const [a, b] = Array.isArray(o) ? o : [o, o]; return <option key={a} value={a}>{b}</option> })}</select>
      : f.type === 'area' ? <textarea id={'f-' + f.k} rows={f.rows || 4} value={v[f.k]} onChange={e => set(f.k, e.target.value)} />
        : f.type === 'check' ? <><input id={'f-' + f.k} type="checkbox" checked={!!v[f.k]} onChange={e => set(f.k, e.target.checked)} /><span>{f.label}</span></>
          : <input id={'f-' + f.k} type={f.type || 'text'} min={f.min ?? (f.type === 'number' ? 0 : undefined)} step="any" value={v[f.k]} onChange={e => set(f.k, f.type === 'number' ? (e.target.value === '' ? '' : +e.target.value) : e.target.value)} autoComplete="off" />}
    {f.hint && <small>{f.hint}</small>}</label>)}{err && <p className="error full" role="alert">{err}</p>}<div className="full form-foot"><Btn onClick={onClose}>Cancel</Btn><button className="btn main" type="submit" disabled={busy}>{busy ? 'Saving…' : save}</button></div></form></Modal>
}
/** cols: {h, f(row), r (right align), sort(row)} */
export function Table({ cols, rows, empty = 'Nothing here yet.', size = 25, foot }) {
  const [pg, setPg] = useState(0), pages = Math.max(1, Math.ceil(rows.length / size)), cur = Math.min(pg, pages - 1), [so, setSo] = useState(null)
  const list = useMemo(() => { if (!so) return rows; const g = cols[so.i]?.sort; return g ? [...rows].sort((a, b) => { const x = g(a), y = g(b); return (x < y ? -1 : x > y ? 1 : 0) * so.dir }) : rows }, [rows, so, cols])
  if (!rows.length) return <Empty>{empty}</Empty>
  return <><div className="table-wrap"><table className="table"><thead><tr>{cols.map((c, i) => <th key={i} className={c.r ? 'r' : ''} aria-sort={so?.i === i ? (so.dir > 0 ? 'ascending' : 'descending') : undefined}>{c.sort ? <button onClick={() => setSo(p => ({ i, dir: p?.i === i ? -p.dir : 1 }))}>{c.h}{so?.i === i ? (so.dir > 0 ? ' ↑' : ' ↓') : ''}</button> : c.h}</th>)}</tr></thead>
    <tbody>{list.slice(cur * size, (cur + 1) * size).map((r, j) => <tr key={r.id || j}>{cols.map((c, i) => <td key={i} data-l={c.h} className={(c.r ? 'r ' : '') + (c.act ? 'act' : '')}>{c.f(r)}</td>)}</tr>)}</tbody>{foot && <tfoot><tr>{foot.map((f, i) => <td key={i} data-l={cols[i].h} className={cols[i].r ? 'r' : ''}>{f}</td>)}</tr></tfoot>}</table></div>
    {pages > 1 && <div className="pager"><span>{cur * size + 1} to {Math.min(rows.length, (cur + 1) * size)} of {rows.length}</span><button className="icon" aria-label="Previous page" disabled={!cur} onClick={() => setPg(cur - 1)}><LuChevronLeft /></button><button className="icon" aria-label="Next page" disabled={cur >= pages - 1} onClick={() => setPg(cur + 1)}><LuChevronRight /></button></div>}</>
}
export function CsvBtn({ name, rows, label = 'Export Excel', ...p }) { const { toast } = useApp(); return <Btn icon={LuDownload} {...p} onClick={() => saveFile(name.replace(/[^\w.-]+/g, '-') + '.xlsx', xlsxBlob([[name, rows()]])).then(() => toast('File saved')).catch(e => toast(e.message || 'The file was not saved', true))}>{label}</Btn> }
export const Wa = ({ phone, text, label = 'WhatsApp' }) => <a className="btn wa" href={wa(phone, text)} target="_blank" rel="noopener noreferrer"><LuMessageCircle aria-hidden />{label}</a>
export function DocModal() {
  const { docu: x, showDoc, toast } = useApp(); if (!x) return null
  return <Modal wide title={x.title} onClose={() => showDoc(null)} foot={<>{x.share && <Wa phone={x.share.phone} text={x.share.text} label="Send message" />}<Btn kind="main" icon={LuDownload} onClick={() => saveFile(x.file, pdfBlob(x.pages)).then(() => toast('PDF saved')).catch(e => toast(e.message || 'The PDF was not saved', true))}>Download PDF</Btn></>}><div className="doc">{x.pages.map((p, i) => <img key={i} src={p.src} alt={`${x.title}, page ${i + 1}`} />)}</div></Modal>
}
export const Field = ({ label, children }) => <label><span>{label}</span>{children}</label>
