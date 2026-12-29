// Printable documents: receipt, payslip, report card, admit card, certificates, ID card, date sheet.
import { fdate, fmonth, inr, words, sessionLabel, today } from './format.js'
import { classOf, ledger, result, ranks, studentAttendance, staffName } from './calc.js'
const BLUE = '#1b3fc4', INK = '#101936', MUTE = '#55607f', LINE = '#c9d1e6', F = '"Anek Latin","Anek Devanagari",system-ui,sans-serif'

function page(draw, W = 794, H = 1123) {
  const K = 1.8, c = document.createElement('canvas'); c.width = W * K; c.height = H * K
  const g = c.getContext('2d'); g.scale(K, K); g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.textBaseline = 'alphabetic'
  const p = {
    g, y: 0, W, H,
    t(s, x, y, o = {}) { g.font = `${o.w || 400} ${o.s || 15}px ${F}`; g.fillStyle = o.c || INK; g.textAlign = o.a || 'left'; let str = String(s ?? ''); if (o.max) while (str.length > 2 && g.measureText(str).width > o.max) str = str.slice(0, -2).trimEnd() + '…'; g.fillText(str, x, y) },
    wrap(s, x, y, w, o = {}) { g.font = `${o.w || 400} ${o.s || 15}px ${F}`; let l = ''; for (const wd of String(s).split(' ')) { if (g.measureText(l + wd).width > w) { p.t(l, x, y, o); y += (o.s || 15) * 1.55; l = '' } g.font = `${o.w || 400} ${o.s || 15}px ${F}`; l += wd + ' ' } p.t(l, x, y, o); return y + (o.s || 15) * 1.55 },
    r(x, y, w, h, f, st) { if (f) { g.fillStyle = f; g.fillRect(x, y, w, h) } if (st) { g.strokeStyle = st; g.lineWidth = 1; g.strokeRect(x, y, w, h) } },
    l(x1, y1, x2, y2, c = LINE) { g.strokeStyle = c; g.lineWidth = 1; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke() },
    kv(list, y, cols = 2) { const w = (W - 96) / cols; list.forEach(([k, v], i) => { const x = 48 + (i % cols) * w, yy = y + Math.floor(i / cols) * 26; p.t(k, x, yy, { s: 14, c: MUTE }); p.t(v, x + 118, yy, { s: 15, w: 600, max: w - 124 }) }); return y + Math.ceil(list.length / cols) * 26 + 6 },
    table(cols, rows, y, foot) {
      const x0 = 48, tw = W - 96, sum = cols.reduce((a, c) => a + c.w, 0), xs = []; let x = x0; cols.forEach(c => { xs.push(x); x += c.w / sum * tw })
      const line = (cells, yy, o) => cells.forEach((v, i) => { const w = cols[i].w / sum * tw; p.t(v, cols[i].r ? xs[i] + w - 10 : xs[i] + 10, yy, { ...o, a: cols[i].r ? 'right' : 'left', max: w - 16 }) })
      p.r(x0, y, tw, 30, BLUE); line(cols.map(c => c.h), y + 20, { s: 14, w: 600, c: '#fff' }); y += 30
      rows.forEach((r, i) => { if (i % 2) p.r(x0, y, tw, 28, '#f3f6ff'); line(r, y + 19, { s: 15 }); y += 28 })
      if (foot) { p.l(x0, y, x0 + tw, y, INK); line(foot, y + 21, { s: 15, w: 700 }); y += 32 }
      p.r(x0, y, tw, 0, null, LINE); return y
    }
  }
  draw(p)
  return { src: c.toDataURL('image/jpeg', .9), w: c.width, h: c.height, pw: +(W * .75).toFixed(2), ph: +(H * .75).toFixed(2) }
}
function head(p, inst, title) {
  const d = inst.data, q = d.profile
  p.r(0, 0, p.W, 10, BLUE); p.r(48, 36, 56, 56, BLUE); p.t(inst.name[0], 76, 76, { s: 34, w: 800, c: '#fff', a: 'center' })
  p.t(inst.name, 120, 62, { s: 27, w: 800, max: p.W - 170 }); p.t(q.address, 120, 82, { s: 14, c: MUTE, max: p.W - 170 })
  p.t([q.affiliation, q.phone, q.email].filter(Boolean).join('  |  '), 120, 100, { s: 14, c: MUTE, max: p.W - 170 })
  p.l(48, 116, p.W - 48, 116); p.t(title, 48, 148, { s: 21, w: 700, c: BLUE }); p.t(`Session ${sessionLabel(d.session)}`, p.W - 48, 148, { s: 15, w: 600, a: 'right' })
  return 182
}
const sign = (p, y, list) => list.forEach((s, i) => { const w = (p.W - 96) / list.length, x = 48 + w * i; p.l(x + 10, y, x + w - 30, y, INK); p.t(s, x + 10, y + 20, { s: 14, c: MUTE }) })
const who = (d, s) => [['Name', s.name], [d.type === 'college' ? 'Enrol. no.' : 'Admission no.', s.adm], ['Class', classOf(d, s.cls).label], ['Roll no.', s.roll], ["Father's name", s.father], ["Mother's name", s.mother]]
const doc = (title, file, pages, share) => ({ title, file: file.replace(/[^\w.-]+/g, '-'), pages, share })

export function receipt(inst, pay) {
  const d = inst.data, s = d.students.find(x => x.id === pay.sid), L = ledger(d, s)
  return doc(`Receipt ${pay.no}`, `Receipt-${pay.no}.pdf`, [page(p => {
    let y = head(p, inst, pay.void ? 'Fee receipt (CANCELLED)' : 'Fee receipt')
    y = p.kv([['Receipt no.', pay.no], ['Date', fdate(pay.date)], ...who(d, s).slice(0, 5), ['Paid by', pay.mode + (pay.ref ? ` (${pay.ref})` : '')]], y) + 8
    y = p.table([{ h: 'Particulars', w: 5 }, { h: 'Amount', w: 2, r: 1 }], [[pay.note || 'School fee', inr(pay.amount)], ...(pay.fine ? [['Late fee', inr(pay.fine)]] : [])], y, ['Total received', inr(pay.amount + (pay.fine || 0))]) + 34
    y = p.wrap(`Rupees ${words(pay.amount + (pay.fine || 0))} only`, 48, y, 690, { w: 600 }) + 6
    p.t(`Balance for the session after all payments: ${inr(L.balance)}`, 48, y, { c: MUTE }); sign(p, y + 90, ['Received by: ' + pay.by, 'Authorised signatory'])
  }, 794, 620)], { phone: s.phone, text: `Dear parent, we received ${inr(pay.amount + (pay.fine || 0))} for ${s.name} (${classOf(d, s.cls).label}). Receipt ${pay.no}, ${fdate(pay.date)}. ${inst.name}` })
}
export function payslip(inst, st, ym, x) {
  return doc(`Payslip ${fmonth(ym)}`, `Payslip-${st.id}-${ym}.pdf`, [page(p => {
    let y = head(p, inst, `Salary slip, ${fmonth(ym)}`)
    y = p.kv([['Employee', st.name], ['Employee ID', st.id], ['Designation', st.desig], ['Department', st.dept], ['Joined', fdate(st.join)], ['Days in month', x.days], ['Loss of pay days', x.lop], ['Paid leave days', x.att.L]], y) + 8
    const e = [['Basic', x.basic], ['HRA', x.hra], ['Allowances', x.allow], ['Bonus / arrears', x.bonus]], z = [['Provident fund', x.pf], ['ESI', x.esi], ['Professional tax', x.pt], ['TDS + advance', x.tds + x.advance]]
    y = p.table([{ h: 'Earnings', w: 3 }, { h: 'Amount', w: 2, r: 1 }, { h: 'Deductions', w: 3 }, { h: 'Amount', w: 2, r: 1 }], e.map((r, i) => [r[0], inr(r[1]), z[i][0], inr(z[i][1])]), y, ['Gross earnings', inr(x.gross), 'Total deductions', inr(x.ded)]) + 14
    p.r(48, y, 698, 54, '#eaf0ff'); p.t('Net pay', 62, y + 34, { s: 18, w: 600 }); p.t(inr(x.net), 732, y + 36, { s: 24, w: 800, a: 'right', c: BLUE }); y += 82
    p.wrap(`Rupees ${words(x.net)} only`, 48, y, 690, { w: 600 }); sign(p, y + 100, ['Employee signature', 'Accountant', d_head(inst)])
  }, 794, 700)], { phone: st.phone, text: `${st.name}, your salary for ${fmonth(ym)} is ${inr(x.net)} (net). ${inst.name}` })
}
const d_head = inst => inst.type === 'college' ? 'Principal / Director' : 'Principal'
export function reportCards(inst, exam, students) {
  const d = inst.data, college = inst.type === 'college', cache = {}
  const pages = students.map(s => page(p => {
    const rk = (cache[s.cls] ||= ranks(d, exam, s.cls)).find(x => x.s.id === s.id)?.rank, r = result(d, exam, s), a = studentAttendance(d, s), c = classOf(d, s.cls), co = d.coscholastic[s.id] || {}
    let y = head(p, inst, `${college ? 'Grade card' : 'Report card'}, ${exam.name}`)
    y = p.kv([...who(d, s), ['Date of birth', fdate(s.dob)], ['Attendance', `${a.present} / ${a.days} (${a.pct.toFixed(0)}%)`]], y) + 8
    const cols = [{ h: 'Subject', w: 4 }, ...(college ? [{ h: 'Credits', w: 1.3, r: 1 }] : []), { h: `Theory (${exam.theory})`, w: 2, r: 1 }, ...(exam.internal ? [{ h: `Internal (${exam.internal})`, w: 2, r: 1 }] : []), { h: 'Total', w: 1.4, r: 1 }, { h: 'Grade', w: 1.3, r: 1 }]
    y = p.table(cols, r.rows.map(x => [x.sub, ...(college ? [x.credits] : []), x.t, ...(exam.internal ? [x.i] : []), x.total ?? '–', x.grade ?? '–']), y) + 14
    const box = college ? [['SGPA', r.sgpa.toFixed(2)], ['Credits', r.credits], ['Percentage', r.pct.toFixed(1) + '%'], ['Result', r.status]] : [['Total', `${r.got} / ${r.full}`], ['Percentage', r.pct.toFixed(1) + '%'], ['Overall grade', r.grade], ['Class rank', d.ranks?.[exam.id]?.[s.id] ?? rk]]
    box.forEach(([k, v], i) => { p.r(48 + i * 176, y, 168, 62, '#eaf0ff'); p.t(k, 60 + i * 176, y + 22, { s: 14, c: MUTE }); p.t(v, 60 + i * 176, y + 48, { s: 21, w: 800, max: 150 }) }); y += 92
    if (!college) { p.t('Co-scholastic areas (3-point scale, A to C)', 48, y, { w: 700, s: 16 }); y = p.kv([['Art education', co.art || '–'], ['Health and PE', co.pe || '–'], ['Work education', co.work || '–'], ['Discipline', co.disc || '–']], y + 26) + 8 }
    p.t("Class teacher's remark", 48, y, { w: 700, s: 16 }); y = p.wrap(co.remark || '–', 48, y + 24, 690) + 14
    p.t('Grading scale', 48, y, { w: 700, s: 16 }); y = p.wrap(d.grades.map((g, i) => `${g.g}: ${g.min}${i ? ' to ' + (d.grades[i - 1].min - 1) : ' and above'}`).join('   '), 48, y + 24, 690, { s: 14, c: MUTE })
    sign(p, Math.max(y + 90, 1040), ['Class teacher: ' + staffName(d, c.teacher), d_head(inst), 'Parent / guardian'])
  }))
  return doc(`${exam.name} report`, `Report-${students.length === 1 ? students[0].adm : classOf(d, students[0].cls).label}.pdf`, pages, students.length === 1 ? { phone: students[0].phone, text: `${students[0].name}: ${exam.name} result is ready. ${result(d, exam, students[0]).pct.toFixed(1)}%. ${inst.name}` } : null)
}
export function admitCards(inst, exam, students) {
  const d = inst.data
  return doc('Admit card', `Admit-${students.length === 1 ? students[0].adm : classOf(d, students[0].cls).label}.pdf`, students.map(s => page(p => {
    let y = head(p, inst, `Admit card, ${exam.name}`); p.r(646, y - 14, 100, 120, null, LINE); p.t('Photo', 696, y + 50, { a: 'center', c: MUTE })
    who(d, s).forEach(([k, v], i) => { p.t(k, 48, y + i * 22, { s: 14, c: MUTE }); p.t(v, 180, y + i * 22, { w: 600, max: 440 }) }); y += 150
    y = p.table([{ h: 'Date', w: 2 }, { h: 'Subject', w: 4 }, { h: 'Time', w: 3 }], (exam.sheet[s.cls] || []).map(r => [fdate(r.date), r.sub, r.time]), y) + 30
    y = p.wrap('Bring this card to every paper. Reach 20 minutes early. Mobile phones, smart watches and notes are not allowed in the exam hall.', 48, y, 690, { s: 14, c: MUTE }); sign(p, y + 70, ['Student', 'Controller of examinations', d_head(inst)])
  }, 794, 760)))
}
export function dateSheet(inst, exam, cid) {
  const d = inst.data
  return doc('Date sheet', `Datesheet-${classOf(d, cid).label}.pdf`, [page(p => { const y = head(p, inst, `Date sheet, ${exam.name}, ${classOf(d, cid).label}`); p.table([{ h: 'Date', w: 2 }, { h: 'Subject', w: 4 }, { h: 'Time', w: 3 }], (exam.sheet[cid] || []).map(r => [fdate(r.date), r.sub, r.time]), y) }, 794, 620)])
}
export function certificate(inst, cert) {
  const d = inst.data, s = d.students.find(x => x.id === cert.sid), c = classOf(d, s.cls), him = s.gender === 'Girl' ? ['She', 'her', 'daughter'] : ['He', 'his', 'son'], a = studentAttendance(d, s)
  if (cert.type === 'Transfer certificate') return doc(cert.type, `TC-${s.adm}.pdf`, [page(p => {
    let y = head(p, inst, 'Transfer certificate'); p.t(`TC no. ${cert.no}`, 48, y, { w: 600 }); p.t(`Date ${fdate(cert.date)}`, 746, y, { a: 'right', w: 600 }); y += 38
    const L = ledger(d, s), rows = [['Name of student', s.name], ["Mother's name", s.mother], ["Father's name", s.father], ['Date of birth', fdate(s.dob)], ['Admission number', s.adm], ['PEN / APAAR ID', [s.pen, s.apaar].filter(Boolean).join(' / ') || '–'], ['Date of admission', fdate(s.joined)], ['Class last studied', c.label], ['Subjects studied', c.subjects.map(x => x.name).join(', ')], ['Working days / days present', `${a.days} / ${a.present}`], ['Fees status', L.overdue > 0 ? `Due ${inr(L.overdue)}` : 'All dues paid'], ['General conduct', 'Good'], ['Reason for leaving', cert.reason || "Parent's request"], ['Remarks', '–']]
    rows.forEach(([k, v], i) => { p.t(`${i + 1}.`, 48, y); p.t(k, 78, y, { c: MUTE }); p.t(v, 330, y, { w: 600, max: 416 }); p.l(330, y + 6, 746, y + 6); y += 38 }); sign(p, 1000, ['Class teacher', 'Checked by', d_head(inst)])
  })])
  const text = cert.type === 'Bonafide certificate'
    ? `This is to certify that ${s.name}, ${him[2]} of ${s.father} and ${s.mother}, admission number ${s.adm}, is a bonafide student of this institution, studying in ${c.label} in the session ${sessionLabel(d.session)}. As per our records, ${him[1]} date of birth is ${fdate(s.dob)}. This certificate is issued on request for the purpose of ${cert.reason || 'official use'}.`
    : `This is to certify that ${s.name}, ${him[2]} of ${s.father}, admission number ${s.adm}, has been a student of this institution since ${fdate(s.joined)} and studies in ${c.label}. To the best of our knowledge ${him[1]} conduct and character have been good. We wish ${s.name.split(' ')[0]} success in the future.`
  return doc(cert.type, `${cert.type.split(' ')[0]}-${s.adm}.pdf`, [page(p => { let y = head(p, inst, cert.type); p.t(`No. ${cert.no}`, 48, y, { w: 600 }); p.t(`Date ${fdate(cert.date)}`, 746, y, { a: 'right', w: 600 }); y = p.wrap(text, 48, y + 56, 690, { s: 19 }); sign(p, y + 110, ['Prepared by', d_head(inst)]) }, 794, 640)])
}
export function idCards(inst, people, kind = 'student') {
  const d = inst.data, chunks = []; for (let i = 0; i < people.length; i += 8) chunks.push(people.slice(i, i + 8))
  return doc('ID cards', `ID-cards-${kind}.pdf`, chunks.map(ch => page(p => ch.forEach((s, i) => {
    const x = 48 + (i % 2) * 358, y = 40 + Math.floor(i / 2) * 262, st = kind === 'staff'
    p.r(x, y, 340, 226, '#fff', LINE); p.r(x, y, 340, 48, BLUE); p.t(inst.name, x + 14, y + 31, { s: 19, w: 800, c: '#fff', max: 312 })
    p.r(x + 14, y + 62, 82, 100, '#eaf0ff', LINE); p.t(s.name[0], x + 55, y + 124, { s: 40, w: 800, c: BLUE, a: 'center' })
    p.t(s.name, x + 110, y + 80, { s: 19, w: 700, max: 218 })
    ;(st ? [['ID', s.id], ['Role', s.desig], ['Dept', s.dept], ['Phone', s.phone]] : [['Class', `${classOf(d, s.cls).label}, roll ${s.roll}`], ['Adm no.', s.adm], ['Father', s.father], ['Phone', s.phone], ['Blood', s.blood || '–']]).forEach(([k, v], j) => { p.t(k, x + 110, y + 102 + j * 19, { s: 13, c: MUTE }); p.t(v, x + 168, y + 102 + j * 19, { s: 14, w: 600, max: 160 }) })
    p.t(`Session ${sessionLabel(d.session)}`, x + 14, y + 212, { s: 13, c: MUTE }); p.t(d_head(inst), x + 326, y + 212, { s: 13, c: MUTE, a: 'right' })
  }))))
}
export const issuedOn = today
