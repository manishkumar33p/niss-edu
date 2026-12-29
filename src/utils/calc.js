// All business rules live here: attendance, fees, results and payroll.
import { today, addDays, weekday, monthDays, sessionYear, sessionStart, iso } from './format.js'

export const isHoliday = (d, date) => d.events.find(e => e.type === 'Holiday' && date >= e.date && date <= (e.to || e.date))
export const isWorking = (d, date) => weekday(date) !== 'Sun' && !isHoliday(d, date)
export const lastWorking = (d, date = today()) => { let x = date; for (let i = 0; i < 90 && !isWorking(d, x); i++) x = addDays(x, -1); return x }

/** Last day with a marked register, for looking at an old session. */
export const lastMarked = d => Object.values(d.attendance).flatMap(Object.keys).sort().at(-1) || lastWorking(d)

/* ---------- people ---------- */
export const active = d => d.students.filter(s => s.status === 'Active')
export const inClass = (d, cid) => active(d).filter(s => s.cls === cid).sort((a, b) => a.roll - b.roll)
export const classOf = (d, cid) => d.classes.find(c => c.id === cid) || { label: '–', subjects: [], fee: {} }
export const staffName = (d, id) => d.staff.find(s => s.id === id)?.name || '–'

/* ---------- attendance: only exceptions are stored, a marked day defaults to P ---------- */
export function studentAttendance(d, s, from = sessionStart(d), to = '9999') {
  const reg = d.attendance[s.cls] || {}, r = { days: 0, present: 0, P: 0, A: 0, T: 0, L: 0 }
  for (const date in reg) {
    if (date < from || date > to || date < s.joined) continue
    const c = reg[date][s.id] || 'P'; r.days++; r[c]++; if (c === 'P' || c === 'T') r.present++
  }
  r.pct = r.days ? r.present / r.days * 100 : 100
  return r
}
export function classDay(d, cid, date) {
  const reg = d.attendance[cid]?.[date], list = inClass(d, cid), r = { marked: !!reg, total: list.length, P: 0, A: 0, T: 0, L: 0 }
  if (reg) list.forEach(s => r[reg[s.id] || 'P']++)
  r.present = r.P + r.T
  return r
}
export function staffMonth(d, sid, ym) {
  const r = { days: 0, P: 0, A: 0, H: 0, L: 0 }
  for (const date in d.staffAttendance) if (date.startsWith(ym) && d.staffAttendance[date][sid]) { r.days++; r[d.staffAttendance[date][sid]]++ }
  r.lop = r.A + r.H * .5
  return r
}

/** Code for an approved leave on this date, before the day is marked. */
export function leaveCode(d, sid, date) { const l = d.leaves.find(l => l.staff === sid && l.status === 'Approved' && date >= l.from && date <= l.to); return !l ? '' : l.type === 'Leave without pay' ? 'A' : 'L' }

/* ---------- fees ---------- */
export function ledger(d, s, on = today()) {
  const f = classOf(d, s.cls).fee, y = d.session, route = d.routes.find(r => r.id === s.route)
  const gone = s.closed != null && s.closed < y, open = s.ses === y ? +s.opening || 0 : 0 // gone: left in an earlier session, owes only old dues
  const dueOf = p => { const [m, k] = p.due.split('-').map(Number); return iso(new Date(m >= 4 ? y : y + 1, m - 1, k)) }
  const rows = (gone ? [] : d.feePlan).map((p, i) => {
    const mm = +p.due.slice(0, 2), due = dueOf(p)
    const end = iso(new Date(+due.slice(0, 4), mm - 1 + p.months, 0))
    const tuition = s.rte ? 0 : f.tuition * p.months * (1 - (s.conc || 0) / 100)
    const heads = { Tuition: Math.round(tuition), Annual: p.annual && !s.rte ? f.annual : 0, Examination: p.exam && !s.rte ? f.exam : 0, Transport: route ? route.fare * p.months : 0 }
    if (!s.rte) for (const h of d.custom?.heads || []) { const a = +f.x?.[h.id] || 0, from = h.from || '', v = due < from ? 0 : h.per === 'month' ? a * p.months : h.per === 'each' ? a : d.feePlan.findIndex(q => dueOf(q) >= from) === i ? a : 0; if (a && v) heads[h.name] = v }
    const amount = end < s.joined ? 0 : Object.values(heads).reduce((a, b) => a + b, 0)
    return { i, name: p.name, due, heads, amount, paid: 0 }
  })
  if (open > 0) rows.unshift({ i: -1, name: 'Previous dues', due: sessionStart(d), heads: { 'Last session': open }, amount: open, paid: 0 })
  const pays = d.payments.filter(p => p.sid === s.id && !p.void && (p.s ?? y) === y)
  const paid = pays.reduce((a, p) => a + p.amount, 0) + Math.max(0, -open)
  let left = paid
  rows.forEach(r => { r.paid = Math.min(left, r.amount); left -= r.paid; r.balance = r.amount - r.paid; r.overdue = r.balance > 0 && (r.due < on || r.i < 0) })
  const total = rows.reduce((a, r) => a + r.amount, 0)
  const lateCount = rows.filter(r => r.overdue && r.i >= 0).length
  return { rows, pays, total, paid, balance: total - paid, advance: left, overdue: rows.reduce((a, r) => a + (r.overdue ? r.balance : 0), 0), fine: lateCount * d.settings.lateFee }
}

/* ---------- results ---------- */
export const num = v => v === 'AB' || v === '' || v == null ? 0 : +v
export function gradeOf(d, pct) { const p = Math.round(pct); return d.grades.find(g => p >= g.min) || d.grades[d.grades.length - 1] }
export function result(d, exam, s) {
  const c = classOf(d, s.cls), mk = d.marks[exam.id]?.[s.cls] || {}, max = exam.theory + exam.internal
  let got = 0, full = 0, fail = 0, cp = 0, cr = 0, entered = 0
  const rows = c.subjects.map(x => {
    const m = mk[x.name]?.[s.id]; const has = !!m && (m.t !== '' || m.i !== '')
    const total = has ? num(m.t) + num(m.i) : null, pct = has ? total / max * 100 : null, g = has ? gradeOf(d, pct) : null
    if (has) { entered++; got += total; full += max; if (pct < d.settings.passPct) fail++; cr += x.credits || 0; cp += (x.credits || 0) * (pct < d.settings.passPct ? 0 : g.point) }
    return { sub: x.name, credits: x.credits, t: m?.t ?? '', i: m?.i ?? '', total, max, pct, grade: g?.g }
  })
  const pct = full ? got / full * 100 : 0
  return { rows, got, full, pct, grade: full ? gradeOf(d, pct).g : '–', fail, sgpa: cr ? cp / cr : 0, credits: cr, entered, complete: entered === c.subjects.length, status: !entered ? 'Pending' : entered < c.subjects.length ? 'Incomplete' : fail ? (d.type === 'college' ? 'Backlog' : 'Needs improvement') : 'Pass' }
}
export function ranks(d, exam, cid) {
  const all = inClass(d, cid).map(s => ({ s, r: result(d, exam, s) })).sort((a, b) => b.r.got - a.r.got)
  let rk = 0; all.forEach((x, i) => { if (!i || x.r.got < all[i - 1].r.got) rk = i + 1; x.rank = x.r.entered ? rk : '–' })
  return all
}

/* ---------- payroll ---------- */
export function salary(d, st, ym, adj = {}) {
  const k = d.settings, md = monthDays(ym), a = staffMonth(d, st.id, ym)
  const share = st.join > `${ym}-31` ? 0 : st.join.startsWith(ym) ? (md - +st.join.slice(8) + 1) / md : 1
  const lop = Math.min(a.lop, md), ratio = Math.max(0, share - lop / md), r = Math.round
  const hraFull = st.basic * k.hra / 100
  const basic = r(st.basic * ratio), hra = r(hraFull * ratio), allow = r(st.allow * ratio), bonus = +adj.bonus || 0
  const full = r(st.basic + hraFull + st.allow), gross = basic + hra + allow + bonus
  const pf = st.pf ? r(Math.min(basic, k.pfCap) * k.pf / 100) : 0
  const esi = st.basic <= k.esiLimit && st.esi ? Math.ceil((basic + hra + allow) * k.esi / 100) : 0
  const pt = gross ? +k.pt : 0, tds = +(adj.tds ?? st.tds ?? 0), advance = +adj.advance || 0
  const ded = pf + esi + pt + tds + advance
  return { full, basic, hra, allow, bonus, gross, lop, lopAmt: r(full * lop / md), pf, esi, pt, tds, advance, ded, net: gross - ded, days: md, att: a }
}

/* ---------- timetable ---------- */
export function teacherBusy(d, tid, day, p, exceptCid) {
  return d.classes.find(c => c.id !== exceptCid && c.subjects.find(s => s.name === d.timetable[c.id]?.[day]?.[p])?.teacher === tid)
}
export const newSession = date => sessionYear(date)
