// Real logins and shared data on Firebase.
import * as sdk from './sdk.js'
import { blankData } from '../data/blank.js'
import { diff, join, split, stamp } from './mapping.js'
import { rollOver } from '../utils/session.js'
import { parse } from '../utils/format.js'
const clean = s => s.trim().toLowerCase().replace(/[^a-z0-9]/g, ''), key = (code, id) => `${code}_${clean(id)}`
const email = (code, id, v) => `${clean(id)}.${v}@${code.toLowerCase()}.edu.nisstechnology.com`
export const untilMs = day => parse(day).getTime() + 864e5 - 1
const say = e => ({ 'auth/invalid-credential': 'ID or password is wrong.', 'auth/wrong-password': 'ID or password is wrong.', 'auth/user-not-found': 'ID or password is wrong.', 'auth/invalid-email': 'ID or password is wrong.', 'auth/too-many-requests': 'Too many tries. Wait a few minutes and try again.', 'auth/network-request-failed': 'No internet connection.', 'auth/weak-password': 'The password needs at least 6 characters.', 'auth/operation-not-allowed': 'Email and password login is not switched on in Firebase.', 'permission-denied': 'You do not have permission for this, or the subscription has ended.', unavailable: 'No internet connection.' }[e?.code] || e?.message || 'Something went wrong.')
export { say }

export async function login(code, id, pass) {
  try { code = code.trim().toUpperCase()
    if (code === 'NISS') { await sdk.signIn(id.trim(), pass); return '' }
    if (!/^[A-Z0-9]{3,12}$/.test(code) || !clean(id)) return 'ID or password is wrong.'
    const l = await sdk.read('edu_logins/' + key(code, id)); if (!l) return `There is no login ID "${id.trim()}" in institute ${code}. Please check both.`
    await sdk.signIn(email(code, id, l.v), pass); return ''
  } catch (e) { return say(e) }
}
/** Creates a login, or resets its password by moving the same ID to a new account. */
export async function setLogin(code, { login: id, role, ref, name }, pass) {
  if (pass.length < 6) return 'The password needs at least 6 characters.'; if (!clean(id)) return 'The login ID needs letters or numbers.'
  try { const k = key(code, id), old = await sdk.read('edu_logins/' + k), v = (old?.v || 0) + 1 + (old ? 0 : Math.floor(Math.random() * 1e6)), uid = await sdk.createAccount(email(code, id, v), pass)
    await sdk.commit([{ op: 'set', path: 'edu_users/' + uid, data: { inst: code, role, ref, name, login: id, active: true } }, { op: 'set', path: 'edu_logins/' + k, data: { inst: code, v, uid } }, ...(old ? [{ op: 'update', path: 'edu_users/' + old.uid, fields: [[['active'], false]] }] : [])]); return ''
  } catch (e) { return e?.code === 'auth/too-many-requests' ? 'Google allows about 100 new logins an hour from one connection. Try the rest later.' : say(e) }
}
export const removeLogin = uid => sdk.commit([{ op: 'update', path: 'edu_users/' + uid, fields: [[['active'], false]] }])
export const changePassword = async (a, b) => { if (b.length < 6) return 'The new password needs at least 6 characters.'; try { await sdk.changePassword(a, b); return '' } catch (e) { return say(e) } }
/* ---------- forgot password ---------- */
/** Super admin: a reset email. Everyone else: a request that the principal (or NISS Technology) sees. */
export async function askReset(code, id) {
  code = code.trim().toUpperCase()
  try {
    if (code === 'NISS') { try { await sdk.resetMail(id.trim()) } catch (e) { if (e?.code !== 'auth/user-not-found') throw e } return { ok: 'If this email is the NISS Technology admin, a link to set a new password has been sent to it. Look in Spam too.' } }
    if (!/^[A-Z0-9]{3,12}$/.test(code) || !clean(id)) return { err: 'Fill in the institute code and your login ID.' }
    const k = key(code, id); if (!await sdk.read('edu_logins/' + k)) return { err: `There is no login ID "${id.trim()}" in institute ${code}. Please check both.` }
    try { await sdk.commit([{ op: 'put', path: 'edu_resets/' + k, data: { inst: code, login: clean(id), at: sdk.now() } }]) } catch (e) { if (e?.code !== 'permission-denied') throw e /* a request is already waiting */ }
    return { ok: 'Your request has been sent. Teachers, accountants and students: your school office will give you a new password. Principals: NISS Technology will call you.' }
  } catch (e) { return { err: say(e) } }
}
export const watchResets = (code, next, err) => sdk.watchCol('edu_resets', code ? [['inst', '==', code]] : [], r => next(r.map(([id, v]) => ({ id, ...v, at: sdk.ms(v.at) }))), err)
export const clearReset = id => sdk.commit([{ op: 'delete', path: 'edu_resets/' + id }])

/* ---------- staff check-in ---------- */
const P = (c, x) => `edu_inst/${c}/${x}`
/** kind 'in' or 'out'. The rules check the server time, the date and the distance again. */
export async function punch(ses, day, kind, pos, photo) {
  const n = +day.replace(/-/g, ''), id = `${n}_${ses.ref}_${kind}`
  if (!navigator.onLine) return 'No internet connection.'
  try { await sdk.commit([{ op: 'put', path: P(ses.inst, 'punch/' + id), data: { staff: ses.ref, day: n, m: Math.floor(n / 100), kind, at: sdk.now(), lat: pos.lat, lng: pos.lng, acc: Math.round(pos.acc), dist: Math.round(pos.dist) } }, { op: 'put', path: P(ses.inst, 'face/' + id), data: { staff: ses.ref, photo } }]); return '' }
  catch (e) { return e?.code === 'permission-denied' ? 'Not accepted. Check that the date on this phone is right and that you are inside the school.' : say(e) }
}
export const watchPunches = (code, ym, ref, next, err) => sdk.watchCol(P(code, 'punch'), [['m', '==', +ym.replace('-', '')], ...(ref ? [['staff', '==', ref]] : [])], r => next(r.map(([id, v]) => ({ id, ...v, at: sdk.ms(v.at) }))), err)
export const face = (code, id) => sdk.read(P(code, 'face/' + id)).then(x => x?.photo || '')
/** Photos are kept for this month and the one before. The times stay. */
export async function oldFaces(code, months) { for (const m of months) { const r = await sdk.readCol(P(code, 'punch'), [['m', '==', m]]); if (r.length) await sdk.commit(r.map(([id]) => ({ op: 'delete', path: P(code, 'face/' + id) }))) } }
export const logOut = sdk.logOut
export const getFile = (code, id) => sdk.read(`edu_inst/${code}/files/${id}`)

export async function saveInstitute(v, isNew) {
  const { code, name, type, plan, price, until, phone, status, admin } = v, adminId = v.adminId || 'admin', owner = v.owner || 'Principal', meta = { name, owner, city: v.city || '', adminId, backupEmail: v.backupEmail || '', plan, price: +price || 0, until, untilMs: untilMs(until), phone: phone || '', status: status || 'Active' }
  try {
    if (isNew) { const d = blankData(type); d.profile.phone = phone || ''; const { type: t, session, profile, settings, grades, feePlan } = d; await sdk.commit([{ op: 'set', path: 'edu_inst/' + code, data: { ...meta, type, created: new Date().toISOString().slice(0, 10), counts: { students: 0, staff: 0 } } }, { op: 'set', path: `edu_inst/${code}/main/config`, data: { type: t, session, profile, settings, grades, feePlan } }, { op: 'set', path: `edu_inst/${code}/main/counters`, data: d.counters }]) }
    else await sdk.commit([{ op: 'update', path: 'edu_inst/' + code, fields: Object.entries(meta).map(([k, x]) => [[k], x]) }])
    if (admin) { const m = await setLogin(code, { login: adminId, role: 'admin', ref: adminId, name: owner }, admin); if (m) return (isNew ? 'The institute was added, but its login was not: ' : '') + m }
    return ''
  } catch (e) { return say(e) }
}

/* which documents each role listens to: [collection, field, value], [collection] or [collection, '#', documentId] */
const STAFFCOMMON = ['main', 'classes', 'staff', 'routes', 'exams', 'events', 'timetable', 'substitutions']
function plan(role, ref, own, teach, canFees, cls, mods) {
  if (role === 'admin' || role === 'accountant') return [...STAFFCOMMON, 'staffPay', 'students', 'pay', 'attendance', 'staffAtt', 'payroll', 'adjustments', 'expenses', 'leaves', 'admissions', 'books', 'issues', 'notices', 'certificates', ...(role === 'admin' ? ['records', 'homework', 'notes', 'tests', 'subs', 'marks', 'cosch'] : [])].map(c => [c]).concat(role === 'admin' ? [] : mods.map(m => ['records', 'm', m]))
  if (role === 'teacher') return [...['classes', 'main', ...STAFFCOMMON.slice(2)].map(c => [c]), ['mine', '#', ref], ['slips', '#', ref], ['leaves', 'staff', ref], ['notices', 'to', 'All'], ['notices', 'to', 'Staff'], ...own.map(c => ['notices', 'to', c]), ...teach.flatMap(c => [['students', 'cls', c], ['attendance', 'cls', c], ['marks', 'cls', c], ['cosch', '#', c], ['homework', 'cid', c], ['notes', 'cid', c], ['tests', 'cid', c], ['subs', 'cid', c]]), ...(canFees ? own.map(c => ['pay', 'cls', c]) : []), ...mods.map(m => ['records', 'm', m])]
  return [...['main', 'classes', 'staff', 'routes', 'exams', 'events'].map(c => [c]), ['students', '#', ref], ['pay', '#', ref], ['results', 'sid', ref], ['subs', 'sid', ref], ['timetable', '#', cls], ['attendance', 'cls', cls], ['homework', 'cid', cls], ['notes', 'cid', cls], ['tests', 'cid', cls], ...['All', 'Students', cls].map(t => ['notices', 'to', t]), ...mods.map(m => ['records', 'm', m, 'sid', ref])]
}
/** Follows the signed-in person. emit({state:'out'|'loading'|'ready'|'error', ...}) */
export function follow(emit) {
  let stops = [], run = 0; const stopAll = () => { stops.forEach(f => f()); stops = [] }
  const off = sdk.watchAuth(async u => {
    stopAll(); const id = ++run, live = () => id === run; if (!u) return emit({ state: 'out' }); emit({ state: 'loading' })
    const fail = e => { if (live()) { stopAll(); emit({ state: 'error', text: say(e) }) } }
    try {
      const me = await sdk.read('edu_users/' + u.uid); if (!live()) return
      if (!me) { const p = await sdk.read('users/' + u.uid); if (!live()) return; if (p?.role !== 'Platform Admin') return fail({ message: 'This account has no access to NISS Edu.' })
        stops.push(sdk.watchCol('edu_inst', [], r => live() && emit({ state: 'ready', ses: { role: 'super', inst: null, ref: 'super', name: p.name || 'NISS Technology' }, institutes: r.map(([code, v]) => ({ id: code, ...v })) }), fail)); return }
      if (!me.active) return fail({ message: 'This login has been closed. Ask your office for a new password.' })
      const root = 'edu_inst/' + me.inst, meta = await sdk.read(root); if (!live()) return
      if (meta.status !== 'Active' || meta.untilMs < Date.now()) return fail({ message: 'This subscription is not active. Contact NISS Technology.' })
      let inst = meta, cls = '', access = { own: [], teach: [] }
      if (me.role === 'student') { const s = await sdk.read(`${root}/students/${me.ref}`); cls = s?.cls }
      if (me.role === 'teacher') access = await sdk.read(`${root}/access/${me.ref}`) || access
      const seen = c => Object.entries(c?.custom?.mods || {}).filter(([, m]) => m.view.includes(me.role)).map(([k]) => k).sort(), mods = me.role === 'admin' ? [] : seen(await sdk.read(`${root}/main/config`))
      if (!live()) return
      const ses = { role: me.role, inst: me.inst, ref: me.ref, name: me.name, login: me.login }, blank = blankData(meta.type), specs = plan(me.role, me.ref, access.own, access.teach, access.canFees, cls, mods), got = {}, wait = new Set(specs.map((_, i) => i)); let users = [], queued = false
      const push = () => { if (queued || wait.size) return; queued = true; queueMicrotask(() => { queued = false; if (!live()) return; if (me.role === 'student' && got[specs.findIndex(s => s[0] === 'students')]?.[0]?.[1].cls !== cls) return location.reload(); if (me.role !== 'admin') { const c = got[specs.findIndex(s => s[0] === 'main')].find(r => r[0] === 'config'); if (seen(c?.[1]).join() !== mods.join()) return location.reload() } const x = { users }; specs.forEach((s, i) => { x[s[0]] ||= {}; got[i].forEach(([k, v]) => { x[s[0]][k] = v }) }); emit({ state: 'ready', ses, inst: { id: me.inst, ...inst }, d: join(blank, x) }) }) }
      specs.forEach((s, i) => { const next = r => { if (!live()) return; got[i] = r; wait.delete(i); push() }; stops.push(s[1] === '#' ? sdk.watchDoc(`${root}/${s[0]}/${s[2]}`, next, fail) : sdk.watchCol(`${root}/${s[0]}`, s[1] ? [[s[1], '==', s[2]], ...(s[3] ? [[s[3], '==', s[4]]] : [])] : [], next, fail)) })
      stops.push(sdk.watchDoc(root, r => { if (r[0]) { inst = r[0][1]; push() } }, fail))
      if (me.role === 'admin') stops.push(sdk.watchCol('edu_users', [['inst', '==', me.inst], ['role', 'in', ['admin', 'accountant']]], r => { users = r.filter(([, v]) => v.active).map(([uid, v]) => ({ uid, id: v.login, name: v.name, role: v.role })); push() }, fail))
      // a teacher's classes changed: start again with the new list
      if (me.role === 'teacher') { let first = JSON.stringify([access.own, access.teach, access.canFees]); stops.push(sdk.watchDoc(`${root}/access/${me.ref}`, r => { const a = r[0]?.[1]; if (a && live() && JSON.stringify([a.own, a.teach, a.canFees]) !== first) location.reload() }, fail)) }
    } catch (e) { fail(e) }
  })
  return () => { run++; stopAll(); off() }
}
/** Applies fn to a copy and saves only the difference. */
export async function update(cur, fn) {
  const { d, inst, ses } = cur, n = structuredClone(d), i = { name: inst.name }, a = split(d, ses.role, inst.name); fn(n, i); stamp(n)
  const b = split(n, ses.role, i.name), root = 'edu_inst/' + ses.inst, ops = diff(a, b, root).sort((p, q) => p.path.startsWith(root + '/main/') - q.path.startsWith(root + '/main/')); if (!ops.length) return
  n.notes.forEach(x => { if (d.notes.some(y => y.id === x.id && y.file) && !x.file) ops.push({ op: 'delete', path: `${root}/files/${x.id}` }) }); d.notes.forEach(x => { if (x.file && !n.notes.some(y => y.id === x.id)) ops.push({ op: 'delete', path: `${root}/files/${x.id}` }) })
  const counts = ops.some(o => o.path === root + '/main/counters')
  // tells the Google Drive backup that something changed
  if (ses.role !== 'student') ops.push({ op: 'set', path: root + '/touch/now', data: { t: Date.now() } })
  await sdk.commit(ops, counts ? { path: root + '/main/counters', equals: d.counters } : null)
}
/** Keeps a full copy of the old session, then opens the new one. */
export async function startSession(cur, o) {
  const { d, inst, ses } = cur, y = d.session, root = 'edu_inst/' + ses.inst, skip = /^($|results|mine|slips|access|files)/
  try {
    if (!d.students.some(s => s.ses === y + 1)) await sdk.commit([...split(d, 'admin', inst.name)].filter(([p]) => !skip.test(p)).map(([p, v]) => { const [c, id] = p.split('/'); return { op: 'put', path: `${root}/old/${y}__${c}__${id}`, data: { y, c, id, v } } }))
    // old results and activity grades are in the copy now; clear them all, also after an interrupted run
    for (const c of ['results', 'cosch']) { const l = await sdk.readCol(`${root}/${c}`, []); await sdk.commit(l.map(([id]) => ({ op: 'delete', path: `${root}/${c}/${id}` }))) }
    await update(cur, n => rollOver(n, o)); return ''
  } catch (e) { return `${say(e)} Press the button again to finish.` }
}
export async function readOld(code, type, y) { const x = {}; (await sdk.readCol(`edu_inst/${code}/old`, [['y', '==', y]])).forEach(([, r]) => { (x[r.c] ||= {})[r.id] = r.v }); return join(blankData(type), x) }
