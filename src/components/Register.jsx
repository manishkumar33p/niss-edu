// One attendance register, used separately for each class and for staff.
import { useState } from 'react'
import { LuCheckCheck, LuSave } from 'react-icons/lu'
import { Btn, Panel, Tabs, CsvBtn, Empty, Wa } from './ui.jsx'
import { useApp } from '../store/AppStore.jsx'
import { today, fdate, weekday, monthDays, fmonth, monthsOf, sessionStart } from '../utils/format.js'
import { isHoliday, isWorking } from '../utils/calc.js'
import './Register.css'

export default function Register({ defaults = () => ({}), name, people, reg, codes, onSave, canEdit, start, message }) {
  const { d } = useApp(), [tab, setTab] = useState('day'), [date, setDate] = useState(start || today())
  return <><Tabs tabs={[['day', 'Mark for a day'], ['month', 'Monthly register']]} value={tab} onChange={setTab} />
    {tab === 'day' ? <Day key={date + name} {...{ defaults, name, people: people.filter(p => (p.joined || p.join) <= date), reg, codes, onSave, canEdit, date, setDate, d, message }} /> : <Month {...{ name, people, reg, codes, d }} />}</>
}
function Day({ defaults, name, people, reg, codes, onSave, canEdit, date, setDate, d, message }) {
  const saved = reg[date], [draft, setDraft] = useState(() => ({ ...(saved || defaults(date)) })), hol = isHoliday(d, date), off = !isWorking(d, date)
  const of = id => draft[id] || 'P', count = c => people.filter(p => of(p.id) === c).length
  const locked = !canEdit || off
  const away = saved ? people.filter(p => saved[p.id] === 'A') : []
  return <Panel title={name} right={<label className="inline">Date <input id="att-date" type="date" value={date} min={people.some(p => p.desig) ? undefined : sessionStart(d)} max={today()} onChange={e => e.target.value && e.target.value <= today() && (people.some(p => p.desig) || e.target.value >= sessionStart(d)) && setDate(e.target.value)} /></label>}>
    <p className={'state ' + (saved ? 'ok' : 'wait')}>{off ? `${fdate(date)} is ${hol ? hol.title : 'a Sunday'}. The register is closed.` : saved ? `${weekday(date)}, ${fdate(date)}: saved. You can correct it and save again.` : `${weekday(date)}, ${fdate(date)}: not marked yet. Everyone starts as present.`}</p>
    {people.length ? <ol className="roll">{people.map(p => <li key={p.id}><span className="rn">{p.roll ?? p.id}</span><span className="nm">{p.name}{p.desig && <small>{p.desig}</small>}</span><span className="seg" role="radiogroup" aria-label={p.name}>{codes.map(([c, l, tone]) => <button key={c} role="radio" aria-checked={of(p.id) === c} aria-label={l} title={l} disabled={locked} className={of(p.id) === c ? 'on ' + tone : ''} onClick={() => setDraft(x => ({ ...x, [p.id]: c }))}>{c}</button>)}</span></li>)}</ol> : <Empty>No one is in this register yet.</Empty>}
    <div className="bar"><span>{codes.map(([c, l]) => `${l} ${count(c)}`).join(', ')}</span>{!locked && <><Btn icon={LuCheckCheck} onClick={() => setDraft({})}>All present</Btn><Btn kind="main" icon={LuSave} onClick={() => onSave(date, Object.fromEntries(Object.entries(draft).filter(([, v]) => v !== 'P')))}>Save attendance</Btn></>}</div>
    {message && away.length > 0 && <div className="away"><h3>Tell parents of absent students</h3>{away.map(p => <span key={p.id}>{p.name}<Wa phone={p.phone} text={message(p, date)} /></span>)}</div>}
  </Panel>
}
function Month({ name, people, reg, codes, d }) {
  const months = monthsOf(d, people.some(p => p.desig)).filter(m => m <= today().slice(0, 7)), [ym, setYm] = useState(months.at(-1) || today().slice(0, 7))
  const days = Array.from({ length: monthDays(ym) }, (_, i) => `${ym}-${String(i + 1).padStart(2, '0')}`), marked = days.filter(x => reg[x])
  const code = (p, x) => !reg[x] || (p.joined || p.join) > x ? '' : reg[x][p.id] || 'P', sum = (p, c) => marked.filter(x => code(p, x) === c).length
  return <Panel title={`${name}, ${fmonth(ym)}`} right={<div className="actions"><select id="att-month" aria-label="Month" value={ym} onChange={e => setYm(e.target.value)}>{months.map(m => <option key={m} value={m}>{fmonth(m)}</option>)}</select><CsvBtn name={`Attendance-${name}-${ym}`} rows={() => [['Roll', 'Name', ...days.map(x => +x.slice(8)), ...codes.map(c => c[1])], ...people.map(p => [p.roll ?? p.id, p.name, ...days.map(x => code(p, x)), ...codes.map(c => sum(p, c[0]))])]} /></div>}>
    {!marked.length ? <Empty>No attendance was marked in this month.</Empty> : <div className="table-wrap"><table className="reg"><thead><tr><th className="who">Name</th>{days.map(x => <th key={x} className={isWorking(d, x) ? '' : 'off'}>{+x.slice(8)}</th>)}{codes.map(c => <th key={c[0]} title={c[1]}>{c[0]}</th>)}</tr></thead><tbody>{people.map(p => <tr key={p.id}><th className="who" scope="row">{p.name}</th>{days.map(x => { const c = code(p, x); return <td key={x} className={isWorking(d, x) ? c : 'off'}>{c === 'P' ? '·' : c}</td> })}{codes.map(c => <td key={c[0]} className="sum">{sum(p, c[0])}</td>)}</tr>)}</tbody></table></div>}
    <p className="note">{codes.map(([c, l]) => `${c === 'P' ? '·' : c} ${l.toLowerCase()}`).join(', ')}. Shaded days are Sundays and holidays.</p></Panel>
}
