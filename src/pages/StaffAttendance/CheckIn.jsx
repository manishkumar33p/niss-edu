// Staff mark themselves in and out with a live photo and their location. The office checks and puts it in the register.
import { useEffect, useRef, useState } from 'react'
import { LuCamera, LuMapPin, LuSave } from 'react-icons/lu'
import { useApp } from '../../store/AppStore.jsx'
import { Badge, Btn, CsvBtn, Empty, Field, Modal, Panel, Table } from '../../components/ui.jsx'
import * as cloud from '../../store/cloud.js'
import { isWorking, leaveCode } from '../../utils/calc.js'
import { fdate, fmonth, monthDays, today, weekday } from '../../utils/format.js'
import './CheckIn.css'
export const GATE = { on: false, lat: null, lng: null, radius: 150, start: '08:00', grace: 10, half: '10:00', end: '14:00' }
const IST = { timeZone: 'Asia/Kolkata' }, clock = t => t ? new Date(t).toLocaleTimeString('en-IN', { ...IST, hour: 'numeric', minute: '2-digit' }) : '…', hm = t => new Date(t).toLocaleTimeString('en-GB', { ...IST, hour: '2-digit', minute: '2-digit' })
const mins = s => +s.slice(0, 2) * 60 + +s.slice(3, 5), rad = x => x * Math.PI / 180
const metres = (a, b) => { const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2; return 12742000 * Math.asin(Math.sqrt(h)) }
const where = () => new Promise((ok, no) => navigator.geolocation ? navigator.geolocation.getCurrentPosition(p => ok({ lat: p.coords.latitude, lng: p.coords.longitude, acc: p.coords.accuracy }), e => no(new Error(e.code === 1 ? 'Location is blocked. Allow location for this website in the browser settings, then try again.' : 'Your location could not be found. Switch on GPS and stand near a window.')), { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 }) : no(new Error('This device cannot give its location.')))
const late = (g, t) => t && mins(hm(t)) > mins(g.start) + (+g.grace || 0), short = (g, i, o) => (i && g.half && mins(hm(i)) >= mins(g.half)) || (o && g.end && mins(hm(o)) < mins(g.end) - 60)
/** entries of one month: { '20261229': { E010: { in, out } } } */
function usePunches(ym, ref) {
  const { inst, toast } = useApp(), [L, setL] = useState(null)
  useEffect(() => { setL(null); return cloud.watchPunches(inst.id, ym, ref, setL, e => { setL([]); toast(cloud.say(e), true) }) }, [inst.id, ym, ref])
  const by = {}; for (const p of L || []) ((by[p.day] ||= {})[p.staff] ||= {})[p.kind] = p
  return [by, !L]
}
const num = date => +date.replace(/-/g, '')

/** The person's own page. */
export function MyCheckIn() {
  const { d, ses, past } = useApp(), g = { ...GATE, ...d.gate }, now = today(), [ym, setYm] = useState(now.slice(0, 7)), [by, wait] = usePunches(ym, ses.ref), [mine] = usePunches(now.slice(0, 7), ses.ref), [cam, setCam] = useState('')
  const t = mine[num(now)]?.[ses.ref] || {}, days = Object.keys(by).sort().reverse()
  if (past) return null
  return <>{g.on && <Panel title={`Today, ${fdate(now)}`}><div className="punch"><div><b>In</b><strong>{t.in ? clock(t.in.at) : '–'}</strong>{t.in && late(g, t.in.at) && <Badge tone="amber">Late</Badge>}</div><div><b>Out</b><strong>{t.out ? clock(t.out.at) : '–'}</strong></div>
    {!isWorking(d, now) ? <span className="note">Today is a holiday.</span> : !t.in ? <Btn kind="main" icon={LuCamera} onClick={() => setCam('in')}>Check in</Btn> : <Btn kind={t.out ? '' : 'main'} icon={LuCamera} onClick={() => setCam('out')}>{t.out ? 'Check out again' : 'Check out'}</Btn>}</div><p className="note">School time {g.start} to {g.end}. Your photo, place and time are saved with each check-in. Only the office can see them, and photos are deleted after about two months.</p></Panel>}
    {(g.on || days.length > 0) && <Panel title="My check-ins" right={<input id="ck-month" aria-label="Month" type="month" value={ym} max={now.slice(0, 7)} onChange={e => e.target.value && setYm(e.target.value)} />}>{wait ? <Empty>Loading…</Empty> : <Table size={31} rows={days} empty={`No check-in in ${fmonth(ym)}.`} cols={[{ h: 'Date', f: x => fdate(`${x.slice(0, 4)}-${x.slice(4, 6)}-${x.slice(6)}`) }, { h: 'In', f: x => <>{by[x][ses.ref].in ? clock(by[x][ses.ref].in.at) : '–'}{late(g, by[x][ses.ref].in?.at) && <> <Badge tone="amber">Late</Badge></>}</> }, { h: 'Out', f: x => by[x][ses.ref].out ? clock(by[x][ses.ref].out.at) : '–' }]} />}</Panel>}
    {cam && <Camera kind={cam} g={g} onClose={() => setCam('')} />}</>
}
function Camera({ kind, g, onClose }) {
  const { ses, toast } = useApp(), video = useRef(), [pic, setPic] = useState(''), [pos, setPos] = useState(null), [err, setErr] = useState(''), [busy, setBusy] = useState(false), [ready, setReady] = useState(false), [turn, setTurn] = useState(0)
  useEffect(() => {
    let s, live = true; setReady(false)
    if (!pic) (navigator.mediaDevices ? navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 640 } }, audio: false }) : Promise.reject(new Error())).then(x => { if (!live) return x.getTracks().forEach(t => t.stop()); s = x; video.current.srcObject = x; video.current.play?.().catch(() => {}) }).catch(() => live && setErr('The camera did not open. Allow the camera for this website in the browser settings, then try again.'))
    return () => { live = false; s?.getTracks().forEach(t => t.stop()) }
  }, [pic, turn])
  useEffect(() => { let live = true; setPos(null); where().then(p => live && setPos({ ...p, dist: metres(p, g) })).catch(e => live && setErr(e.message)); return () => { live = false } }, [turn])
  const shot = () => { const v = video.current, c = document.createElement('canvas'), k = Math.min(v.videoWidth, v.videoHeight); c.width = c.height = 280; c.getContext('2d').drawImage(v, (v.videoWidth - k) / 2, (v.videoHeight - k) / 2, k, k, 0, 0, 280, 280); setPic(c.toDataURL('image/jpeg', .62)) }
  const far = pos && pos.dist > g.radius
  const send = async () => { setBusy(true); const m = await cloud.punch(ses, today(), kind, pos, pic); setBusy(false); if (m) return setErr(m); toast(kind === 'in' ? 'You are checked in' : 'You are checked out'); onClose() }
  return <Modal title={kind === 'in' ? 'Check in' : 'Check out'} onClose={onClose} foot={<><Btn onClick={onClose}>Cancel</Btn>{pic ? <><Btn onClick={() => setPic('')}>Take again</Btn><Btn kind="main" disabled={busy || !pos || far} onClick={send}>{busy ? 'Saving…' : kind === 'in' ? 'Check in now' : 'Check out now'}</Btn></> : <Btn kind="main" icon={LuCamera} disabled={!ready} onClick={shot}>Take photo</Btn>}</>}>
    <div className="cam">{pic ? <img src={pic} alt="Your photo" /> : <video ref={video} muted playsInline onLoadedData={() => setReady(true)} aria-label="Camera" />}</div>
    <p className={'spot ' + (far ? 'red' : '')}><LuMapPin aria-hidden />{!pos ? (err ? 'Location not found' : 'Finding your location…') : far ? `You are about ${Math.round(pos.dist)} metres from the school. Check in from inside the school (within ${g.radius} metres).${pos.acc > 100 ? ` The location is not exact (about ${Math.round(pos.acc)} metres). Go outside for a moment and try again.` : ''}` : 'You are at the school.'}</p>
    {(err || far) && <Btn onClick={() => { setErr(''); setTurn(turn + 1) }}>Try again</Btn>}{err && <p className="error" role="alert">{err}</p>}</Modal>
}
function Face({ p, name, big }) {
  const { inst } = useApp(), [src, setSrc] = useState(null)
  useEffect(() => { let live = true; cloud.face(inst.id, p.id).then(x => live && setSrc(x)).catch(() => live && setSrc('')); return () => { live = false } }, [p.id, p.at])
  return src ? <button className="face" aria-label={`Photo of ${name}, ${p.kind}`} onClick={() => big({ src, name, p })}><img src={src} alt="" /></button> : <span className="face none">{src === null ? '…' : 'no photo'}</span>
}
/** The office view: who came, when, from where, and one button that fills the staff register. */
export function CheckIns() {
  const { d, inst, role, update, toast } = useApp(), g = { ...GATE, ...d.gate }, [date, setDate] = useState(today()), [by, wait] = usePunches(date.slice(0, 7)), [edit, setEdit] = useState({}), [set, setSet] = useState(false), [see, setSee] = useState(null)
  const day = by[num(date)] || {}, people = d.staff.filter(s => s.status === 'Active' && s.join <= date), saved = d.staffAttendance[date] || {}, open = isWorking(d, date)
  const guess = s => { const x = day[s.id]; return x?.in ? (short(g, x.in.at, x.out?.at) ? 'H' : 'P') : leaveCode(d, s.id, date) || 'A' }, code = s => edit[s.id] || saved[s.id] || guess(s)
  // photos older than last month are removed once a month
  useEffect(() => { const m = today().slice(0, 7); if (role !== 'admin' || !g.on || g.clean === m) return; const back = n => { const x = new Date(+m.slice(0, 4), +m.slice(5) - 1 - n, 1); return x.getFullYear() * 100 + x.getMonth() + 1 }; cloud.oldFaces(inst.id, [2, 3, 4].map(back)).then(() => update(n => { n.gate = { ...n.gate, clean: m } })).catch(() => {}) }, [])
  const save = async () => { if (await update(n => { n.staffAttendance[date] = { ...n.staffAttendance[date], ...Object.fromEntries(people.map(s => [s.id, code(s)])) } })) { setEdit({}); toast('Staff register saved') } }
  const month = () => { const ym = date.slice(0, 7), out = [['Date', 'Staff ID', 'Name', 'In', 'Out', 'Late', 'Metres from school']]; for (let i = 1; i <= monthDays(ym); i++) { const x = `${ym}-${String(i).padStart(2, '0')}`; for (const s of d.staff) { const p = by[num(x)]?.[s.id]; if (p) out.push([x, s.id, s.name, p.in ? hm(p.in.at) : '', p.out ? hm(p.out.at) : '', late(g, p.in?.at) ? 'Yes' : '', p.in?.dist ?? p.out?.dist]) } } return out }
  const came = people.filter(s => day[s.id]?.in)
  return <><Panel title={`Check-ins, ${weekday(date)} ${fdate(date)}`} right={<div className="actions"><input id="ck-date" aria-label="Date" type="date" value={date} max={today()} onChange={e => { if (e.target.value && e.target.value <= today()) { setDate(e.target.value); setEdit({}) } }} /><CsvBtn name={`Check-ins-${date.slice(0, 7)}`} rows={month} />{role === 'admin' && <Btn onClick={() => setSet(true)}>Check-in settings</Btn>}</div>}>
    {!g.on ? <Empty>Staff cannot check in by themselves yet.{role === 'admin' ? ' Press Check-in settings, save the place of the school, and switch it on.' : ' The principal can switch it on here.'}</Empty> : <>
      <p className={'state ' + (saved && Object.keys(saved).length ? 'ok' : 'wait')}>{!open ? 'This is a Sunday or holiday. The register is closed.' : `${came.length} of ${people.length} checked in, ${came.filter(s => late(g, day[s.id].in.at)).length} late. ${Object.keys(saved).length ? 'The register of this day is saved.' : 'Look at the photos, correct the last column if needed, then save.'}`}</p>
      {wait ? <Empty>Loading…</Empty> : <Table size={100} rows={people} cols={[{ h: 'Name', f: s => <><b>{s.name}</b><small>{s.id}, {s.desig}</small></> }, { h: 'In', f: s => { const p = day[s.id]?.in; return p ? <span className="pin"><Face p={p} name={s.name} big={setSee} /><span><b>{clock(p.at)}</b><small>{p.dist} m away</small>{late(g, p.at) && <Badge tone="amber">Late</Badge>}</span></span> : '–' } }, { h: 'Out', f: s => { const p = day[s.id]?.out; return p ? <span className="pin"><Face p={p} name={s.name} big={setSee} /><span><b>{clock(p.at)}</b><small>{p.dist} m away</small></span></span> : '–' } }, { h: 'In the register', f: s => <select id={'rg' + s.id} aria-label={`${s.name} in the register`} disabled={!open} className={code(s) === 'A' ? 'red' : ''} value={code(s)} onChange={e => setEdit({ ...edit, [s.id]: e.target.value })}><option value="P">Present</option><option value="H">Half day</option><option value="L">Paid leave</option><option value="A">Absent (no pay)</option></select> }]} />}
      {open && !wait && <div className="bar"><span>Staff without a check-in are shown as absent. Change them if they were present.</span><Btn kind="main" icon={LuSave} onClick={save}>Save to register</Btn></div>}</>}</Panel>
    {set && <Setup g={g} onClose={() => setSet(false)} />}{see && <Modal title={see.name} onClose={() => setSee(null)}><div className="cam"><img src={see.src} alt={see.name} /></div><p className="spot"><LuMapPin aria-hidden />{see.p.kind === 'in' ? 'In' : 'Out'} at {clock(see.p.at)}, {see.p.dist} metres from the school. <a href={`https://www.google.com/maps?q=${see.p.lat},${see.p.lng}`} target="_blank" rel="noopener noreferrer">Open map</a></p></Modal>}</>
}
function Setup({ g, onClose }) {
  const { update, toast } = useApp(), [v, setV] = useState(g), [err, setErr] = useState(''), [busy, setBusy] = useState(false), set = k => e => setV({ ...v, [k]: e.target.value })
  const here = async () => { setBusy(true); setErr(''); try { const p = await where(); setV(x => ({ ...x, lat: p.lat, lng: p.lng, acc: Math.round(p.acc) })) } catch (e) { setErr(e.message) } setBusy(false) }
  const save = async () => { const lat = +v.lat, lng = +v.lng, radius = +v.radius; if (v.on && (v.lat === null || v.lat === '' || v.lng === null || v.lng === '' || Math.abs(lat) > 90 || Math.abs(lng) > 180 || isNaN(lat) || isNaN(lng))) return setErr('Save the place of the school first.'); if (!(radius >= 50 && radius <= 2000)) return setErr('The distance must be between 50 and 2,000 metres.'); if (!v.start || !v.end || v.end <= v.start) return setErr('The closing time must be after the opening time.'); const { acc, ...x } = v; if (await update(n => { n.gate = { ...x, lat: v.lat === null || v.lat === '' ? null : lat, lng: v.lng === null || v.lng === '' ? null : lng, radius, grace: +v.grace || 0 } })) { toast('Check-in settings saved'); onClose() } }
  return <Modal wide title="Check-in settings" onClose={onClose} foot={<><Btn onClick={onClose}>Cancel</Btn><Btn kind="main" onClick={save}>Save</Btn></>}><label className="inline"><input id="gt-on" type="checkbox" checked={v.on} onChange={e => setV({ ...v, on: e.target.checked })} />Staff check in with their own phone</label>
    <h3 className="bh">Place of the school</h3><p className="note">Stand in the middle of the school with a phone and press the button. A computer often gives a wrong place. You can also copy the two numbers from Google Maps.</p><Btn icon={LuMapPin} disabled={busy} onClick={here}>{busy ? 'Finding…' : 'Use the place where I am now'}</Btn>{v.acc > 0 && <p className={v.acc > 100 ? 'red' : 'note'}>Exact to about {v.acc} metres.{v.acc > 100 ? ' This is not exact enough. Do this on a phone, outside.' : ''}</p>}
    <div className="form" style={{ marginTop: 12 }}><Field label="Latitude"><input id="gt-lat" inputMode="decimal" value={v.lat ?? ''} onChange={set('lat')} /></Field><Field label="Longitude"><input id="gt-lng" inputMode="decimal" value={v.lng ?? ''} onChange={set('lng')} /></Field><Field label="Allowed distance (metres)"><input id="gt-rad" type="number" min="50" max="2000" value={v.radius} onChange={set('radius')} /></Field><Field label="Late after (minutes)"><input id="gt-grace" type="number" min="0" value={v.grace} onChange={set('grace')} /></Field><Field label="School opens"><input id="gt-start" type="time" value={v.start} onChange={set('start')} /></Field><Field label="School closes"><input id="gt-end" type="time" value={v.end} onChange={set('end')} /></Field><Field label="Half day if they come after"><input id="gt-half" type="time" value={v.half} onChange={set('half')} /></Field></div>{err && <p className="error" role="alert">{err}</p>}</Modal>
}
