// Closing one session and opening the next.
import { addDays, sessionLabel } from './format.js'
import { inClass, ledger } from './calc.js'

/** Best guess for the class after this one. '' means the principal has to choose. */
export function nextClass(d, c) {
  const L = d.classes, tail = /^(.*?)(\d+)$/.exec(c.name.trim())
  if (tail) {
    const want = tail[1] + (+tail[2] + 1), l = L.filter(x => x.name.trim() === want)
    if (l.length) return (l.find(x => x.section === c.section) || l[0]).id
    const top = Math.max(...L.map(x => /^(.*?)(\d+)$/.exec(x.name.trim())).filter(m => m && m[1] === tail[1]).map(m => +m[2]))
    return d.type === 'school' && +tail[2] === top ? 'out' : ''
  }
  return L[L.indexOf(c) + 1]?.id || 'out'
}
/** What the principal sees before pressing the button. */
export function preview(d, o) {
  let up = 0, stay = 0, out = 0, dues = 0, owe = 0
  for (const s of d.students) { if (s.status === 'Active') { if (o.stay[s.id]) stay++; else if (o.next[s.cls] === 'out') out++; else up++ } const b = ledger(d, s).balance; if (b > 0) { dues += b; owe++ } }
  return { up, stay, out, dues, owe }
}
/** Changes a draft of the data into the new session. Safe to run again if the internet stopped half way. */
export function rollOver(n, o) {
  const y = n.session, ny = y + 1, keep = addDays(o.start, -92), old = structuredClone(n), order = Object.fromEntries(old.classes.map(c => [c.id, inClass(old, c.id).map(s => s.id)]))
  for (const s of n.students) {
    if (s.ses === ny) continue
    const b = ledger(old, old.students.find(x => x.id === s.id)).balance
    s.opening = o.carry ? b : 0; s.ses = ny
    if (s.status !== 'Active') { s.closed ??= y; continue }
    if (o.stay[s.id]) { s.back = 1; continue }
    if (o.next[s.cls] === 'out') { s.status = 'Passed out'; s.closed = y } else s.cls = o.next[s.cls]
  }
  for (const c of n.classes) {
    const l = n.students.filter(s => s.status === 'Active' && s.cls === c.id), from = s => old.students.find(x => x.id === s.id)
    l.sort((a, b) => (a.back || 0) - (b.back || 0) || old.classes.findIndex(k => k.id === from(a).cls) - old.classes.findIndex(k => k.id === from(b).cls) || (order[from(a).cls] || []).indexOf(a.id) - (order[from(b).cls] || []).indexOf(b.id)).forEach((s, i) => { s.roll = i + 1 })
    if (o.raise && c.ses !== ny) c.fee = { ...c.fee, tuition: Math.round(c.fee.tuition * (1 + o.raise / 100) / 10) * 10 }
    c.ses = ny
  }
  n.students.forEach(s => { delete s.back }); n.payments.forEach(p => { p.s ??= y })
  Object.assign(n, { attendance: {}, exams: [], marks: {}, coscholastic: {}, homework: [], tests: [], substitutions: [], notices: [], session: ny, start: o.start, old: [...new Set([...(n.old || []), y])] })
  for (const x in n.staffAttendance) if (x < keep) delete n.staffAttendance[x] // last months stay for the pending salary
  n.expenses = n.expenses.filter(e => e.date >= keep); n.events = n.events.filter(e => (e.to || e.date) >= o.start); n.leaves = n.leaves.filter(l => l.to >= keep); n.admissions = n.admissions.filter(a => !['Admitted', 'Lost'].includes(a.stage))
  n.records = n.records.filter(r => !n.custom?.mods?.[r.m]?.yearly)
  n.counters = { receipt: 1, adm: 1, cert: 1 }
}
export const label = sessionLabel
