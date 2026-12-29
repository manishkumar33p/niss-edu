// Turns the app's data object into Firestore documents and back.
// Large lists are grouped (one attendance document per class and month) to keep daily reads low.
import { active, ranks } from '../utils/calc.js'
const LISTS = ['classes', 'routes', 'expenses', 'exams', 'homework', 'admissions', 'books', 'issues', 'notices', 'events', 'certificates', 'leaves', 'substitutions', 'records']
const PUBLIC = ['name', 'desig', 'dept', 'kind', 'status', 'canFees', '_o'], PAY = ['phone', 'join', 'basic', 'allow', 'pf', 'esi', 'tds', 'x']
const pick = (o, k) => Object.fromEntries(k.filter(x => o[x] !== undefined).map(x => [x, o[x]])), drop = (o, ...k) => Object.fromEntries(Object.entries(o).filter(([x]) => !k.includes(x)))
const CONFIG = ['type', 'session', 'profile', 'settings', 'grades', 'feePlan', 'start', 'old', 'custom', 'gate']

export function stamp(d) { // stable order for lists
  let t = Date.now() * 1000
  for (const k of [...LISTS, 'staff', 'students', 'payments', 'notes', 'tests']) d[k].forEach(x => { if (x._o == null) x._o = t++ })
  d.substitutions.forEach(s => { s.id ||= `${s.date}_${s.p}_${s.absent}` })
  return d
}
export function split(d, role, name) {
  const m = new Map(), put = (p, v) => m.set(p, v), clsOf = Object.fromEntries(d.students.map(s => [s.id, s.cls])), office = role === 'admin' || role === 'accountant'
  if (role === 'admin') put('', { name, counts: { students: active(d).length, staff: d.staff.filter(s => s.status === 'Active').length } })
  put('main/config', pick(d, CONFIG)); put('main/counters', d.counters)
  for (const k of LISTS) d[k].forEach(x => put(`${k}/${x.id}`, drop(x, 'id')))
  d.staff.forEach(s => { put('staff/' + s.id, pick(s, PUBLIC)); if (s.basic !== undefined) put('staffPay/' + s.id, pick(s, PAY)); if (role === 'admin') put('access/' + s.id, { active: s.status === 'Active', canFees: !!s.canFees, own: d.classes.filter(c => c.teacher === s.id).map(c => c.id), teach: d.classes.filter(c => c.teacher === s.id || c.subjects.some(x => x.teacher === s.id)).map(c => c.id) }) })
  d.students.forEach(s => put('students/' + s.id, drop(s, 'id', 'pass')))
  const pay = {}; d.payments.forEach(p => { (pay[p.sid] ||= { sid: p.sid, cls: clsOf[p.sid] || '', p: {} }).p[p.id] = drop(p, 'id', 'sid') }); for (const k in pay) put('pay/' + k, pay[k])
  for (const c in d.attendance) { const by = {}; for (const x in d.attendance[c]) (by[x.slice(0, 7)] ||= {})[x] = d.attendance[c][x]; for (const ym in by) put(`attendance/${c}_${ym}`, { cls: c, days: by[ym] }) }
  if (office) {
    const by = {}, mine = {}; for (const x in d.staffAttendance) { (by[x.slice(0, 7)] ||= {})[x] = d.staffAttendance[x]; for (const s in d.staffAttendance[x]) (mine[s] ||= {})[x] = d.staffAttendance[x][s] }
    for (const ym in by) put('staffAtt/' + ym, { days: by[ym] }); for (const s in mine) put('mine/' + s, { days: mine[s] })
    const slip = {}; for (const ym in d.payroll) { put('payroll/' + ym, { s: d.payroll[ym] }); for (const s in d.payroll[ym]) if (d.payroll[ym][s].paid) (slip[s] ||= {})[ym] = d.payroll[ym][s] } for (const s in slip) put('slips/' + s, { m: slip[s] })
    for (const ym in d.adjustments) put('adjustments/' + ym, { s: d.adjustments[ym] })
  }
  if (role === 'admin' || role === 'teacher') {
    for (const e in d.marks) for (const c in d.marks[e]) put(`marks/${e}_${c}`, { exam: e, cls: c, m: d.marks[e][c] })
    const co = {}; for (const s in d.coscholastic) if (clsOf[s]) (co[clsOf[s]] ||= {})[s] = d.coscholastic[s]; for (const c in co) put('cosch/' + c, { cls: c, s: co[c] })
    // what a student may see: only their own marks, only after publishing
    d.exams.filter(e => e.published).forEach(e => { for (const c in d.marks[e.id] || {}) if (d.classes.some(k => k.id === c)) ranks(d, e, c).forEach(({ s, r, rank }) => { if (r.entered) put(`results/${e.id}_${s.id}`, { exam: e.id, sid: s.id, cls: c, rank, co: d.coscholastic[s.id] || {}, m: Object.fromEntries(Object.entries(d.marks[e.id][c]).filter(([, v]) => v[s.id]).map(([k, v]) => [k, v[s.id]])) }) }) })
  }
  for (const c in d.timetable) put('timetable/' + c, { d: d.timetable[c] })
  d.notes.forEach(n => { if (n.file?.data) put('files/' + n.id, { cid: n.cid, name: n.file.name, data: n.file.data }); put('notes/' + n.id, { ...drop(n, 'id', 'file'), file: n.file ? { name: n.file.name } : null }) })
  d.tests.forEach(t => { put('tests/' + t.id, drop(t, 'id', 'subs')); for (const s in t.subs) put(`subs/${t.id}_${s}`, { test: t.id, sid: s, cid: t.cid, score: t.subs[s] }) })
  return m
}
const isMap = v => v && typeof v === 'object' && !Array.isArray(v), same = (a, b) => { if (a === b) return true; if (!a || !b || typeof a !== 'object' || typeof b !== 'object' || Array.isArray(a) !== Array.isArray(b)) return false; const k = Object.keys(a).filter(x => a[x] !== undefined), j = Object.keys(b).filter(x => b[x] !== undefined); return k.length === j.length && k.every(x => same(a[x], b[x])) }
function fields(a, b, at = []) { const out = []; for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) { if (same(a[k], b[k])) continue; if (b[k] === undefined) out.push([[...at, k], undefined]); else if (at.length < 2 && isMap(a[k]) && isMap(b[k]) && Object.keys(a[k]).length) out.push(...fields(a[k], b[k], [...at, k])); else out.push([[...at, k], b[k]]) } return out }
/** Only what changed is written, field by field, so two people can work on one register. */
export function diff(a, b, root) {
  const ops = [], path = p => p ? root + '/' + p : root
  for (const [p, v] of b) { const o = a.get(p); if (!o) ops.push({ op: 'set', path: path(p), data: v }); else if (!same(o, v)) ops.push({ op: 'update', path: path(p), fields: fields(o, v) }) }
  for (const p of a.keys()) if (!b.has(p) && !p.startsWith('files/')) { ops.push({ op: 'delete', path: path(p) }) }
  return ops
}
/** Reads a file made by Download backup, or one from the Google Drive folder. */
export const readBackup = (x, blank) => x?.v === 2 && x.docs ? { ...x, data: join(blank(x.type), x.docs) } : x
export function join(blank, x) {
  const d = { ...blank }, L = k => Object.entries(x[k] || {}), list = k => L(k).map(([id, v]) => ({ id, ...v })).sort((a, b) => (a._o || 0) - (b._o || 0))
  Object.assign(d, x.main?.config); d.counters = { ...d.counters, ...x.main?.counters }
  for (const k of LISTS) d[k] = list(k)
  d.staff = list('staff').map(s => ({ ...s, ...x.staffPay?.[s.id] })); d.students = list('students')
  d.payments = L('pay').flatMap(([sid, v]) => Object.entries(v.p || {}).map(([id, p]) => ({ id, sid, ...p }))).sort((a, b) => a._o - b._o)
  d.attendance = {}; for (const [, v] of L('attendance')) Object.assign(d.attendance[v.cls] ||= {}, v.days)
  d.staffAttendance = {}; for (const [, v] of L('staffAtt')) Object.assign(d.staffAttendance, v.days); for (const [s, v] of x.staffAtt ? [] : L('mine')) for (const k in v.days) (d.staffAttendance[k] ||= {})[s] = v.days[k]
  d.payroll = {}; for (const [ym, v] of L('payroll')) d.payroll[ym] = v.s; for (const [s, v] of x.payroll ? [] : L('slips')) for (const ym in v.m) (d.payroll[ym] ||= {})[s] = v.m[ym]
  d.adjustments = Object.fromEntries(L('adjustments').map(([k, v]) => [k, v.s]))
  d.marks = {}; for (const [, v] of L('marks')) (d.marks[v.exam] ||= {})[v.cls] = v.m
  d.coscholastic = Object.assign({}, ...L('cosch').map(([, v]) => v.s)); d.ranks = {}
  for (const [, v] of L('results')) { const c = (d.marks[v.exam] ||= {})[v.cls] ||= {}; for (const s in v.m) (c[s] ||= {})[v.sid] = v.m[s]; d.coscholastic[v.sid] = v.co; (d.ranks[v.exam] ||= {})[v.sid] = v.rank }
  d.timetable = Object.fromEntries(L('timetable').map(([k, v]) => [k, v.d])); d.notes = list('notes')
  d.tests = list('tests').map(t => ({ ...t, subs: Object.fromEntries(L('subs').filter(([, s]) => s.test === t.id).map(([, s]) => [s.sid, s.score])) }))
  d.users = x.users || []
  return d
}
