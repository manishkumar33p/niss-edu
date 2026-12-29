// NISS Edu: automatic Google Drive backup.
// Runs in the Google account that owns the Firebase project. No password is stored here.
// Run start() once. After that it works by itself every 2 hours.
const PROJECT = 'schoolcrm-856fa';
const ROOT = 'NISS Edu Backup';
const DB = 'https://firestore.googleapis.com/v1/projects/' + PROJECT + '/databases/(default)/documents';

function start() {
  ScriptApp.getProjectTriggers().forEach(function (t) { ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('backup').timeBased().everyHours(2).create();
  backup();
}

function backup() {
  const lock = LockService.getScriptLock(); if (!lock.tryLock(1000)) return;
  const began = Date.now(), root = child(DriveApp.getRootFolder(), ROOT);
  const list = readAll('edu_inst').sort(function (a, b) { return ((a.data.backup || {}).tried || 0) - ((b.data.backup || {}).tried || 0); });
  list.forEach(function (x) {
    if (Date.now() - began > 270000) return; // the rest go first next time
    const old = x.data.backup || {}, email = String(x.data.backupEmail || '').trim().toLowerCase(), now = Date.now();
    try {
      const touched = (readOne('edu_inst/' + x.id + '/touch/now') || {}).t || 0;
      const dir = folderOf(root, x, old.folder);
      if (old.shared !== email || !old.ok) share(dir, email);
      const same = old.ok && old.at && touched < (old.from || 0) && old.day === day();
      if (!same) saveOne(dir, x);
      status(x.id, { ok: true, tried: now, at: same ? old.at : now, from: same ? old.from : now, day: day(), shared: email, folder: dir.getId(), error: '' });
    } catch (e) {
      status(x.id, { ok: false, tried: now, at: old.at || 0, from: old.from || 0, day: old.day || '', shared: old.shared || '', folder: old.folder || '', error: String(e.message || e).slice(0, 200) });
    }
  });
  lock.releaseLock();
}

function saveOne(dir, x) {
  const docs = {}, path = 'edu_inst/' + x.id;
  collections(path).forEach(function (c) { if (c === 'touch' || c === 'old') return; docs[c] = {}; readAll(path + '/' + c, c === 'files' ? ['cid', 'name'] : null).forEach(function (d) { docs[c][d.id] = d.data; }); });
  const text = JSON.stringify({ app: 'niss-edu', v: 2, name: x.data.name, code: x.id, type: x.data.type, date: day(), docs: docs }), stamp = Utilities.formatDate(new Date(), 'Asia/Kolkata', 'HH');
  put(child(dir, 'Every 2 hours'), 'backup-' + stamp + '00.json', text, 'application/json');
  const daily = child(dir, 'Daily'); put(daily, day() + '.json', text, 'application/json');
  const limit = Utilities.formatDate(new Date(Date.now() - 90 * 864e5), 'Asia/Kolkata', 'yyyy-MM-dd'), it = daily.getFiles();
  while (it.hasNext()) { const f = it.next(), n = f.getName().slice(0, 10); if (n < limit && n.slice(8) !== '01') f.setTrashed(true); } // the 1st of each month is kept
  const past = ((docs.main || {}).config || {}).old || [], shelf = past.length ? child(dir, 'Old sessions') : null; // each closed session is saved once
  if (past.some(function (y) { return !shelf.getFilesByName(y + '.json').hasNext(); })) { const by = {}; readAll(path + '/old').forEach(function (r) { const o = by[r.data.y] = by[r.data.y] || {}; (o[r.data.c] = o[r.data.c] || {})[r.data.id] = r.data.v; });
    past.forEach(function (y) { if (by[y]) put(shelf, y + '.json', JSON.stringify({ app: 'niss-edu', v: 2, name: x.data.name, code: x.id, type: x.data.type, date: day(), docs: by[y] }), 'application/json'); }); }
  sheets(child(dir, 'Open in Excel'), docs);
  if (docs.files) { const box = child(dir, 'Notes files'), have = {}, f = box.getFiles(); while (f.hasNext()) have[f.next().getName()] = 1;
    Object.keys(docs.files).forEach(function (id) { const n = id + '-' + docs.files[id].name; if (have[n]) return; const d = readOne(path + '/files/' + id), m = /^data:([^;,]*)[^,]*,(.*)$/.exec(d.data); if (m) box.createFile(Utilities.newBlob(Utilities.base64Decode(m[2]), m[1] || 'application/octet-stream', n)); }); }
}

function sheets(dir, d) {
  const cls = function (id) { return ((d.classes || {})[id] || {}).label || ''; }, st = d.students || {}, rows = function (o, f) { return Object.keys(o || {}).map(function (k) { return f(o[k], k); }); };
  csv(dir, 'Students', [['Admission no', 'Name', 'Class', 'Roll', 'Father', 'Mother', 'Phone', 'Date of birth', 'Gender', 'Address', 'Status']].concat(rows(st, function (s) { return [s.adm, s.name, cls(s.cls), s.roll, s.father, s.mother, s.phone, s.dob, s.gender, s.address, s.status]; })));
  const pay = [['Receipt', 'Date', 'Admission no', 'Student', 'Class', 'Amount', 'Late fee', 'Mode', 'Reference', 'Received by', 'Cancelled']];
  rows(d.pay, function (x, sid) { const s = st[sid] || {}; rows(x.p, function (p) { pay.push([p.no, p.date, s.adm, s.name, cls(s.cls), p.amount, p.fine, p.mode, p.ref, p.by, p.void || '']); }); });
  csv(dir, 'Fee receipts', pay);
  csv(dir, 'Staff', [['ID', 'Name', 'Designation', 'Department', 'Type', 'Phone', 'Joined', 'Basic', 'Status']].concat(rows(d.staff, function (s, id) { const p = (d.staffPay || {})[id] || {}; return [id, s.name, s.desig, s.dept, s.kind, p.phone, p.join, p.basic, s.status]; })));
  const sal = [['Month', 'Staff ID', 'Name', 'Gross', 'Deductions', 'Net', 'No-pay days', 'Paid on']];
  rows(d.payroll, function (m, ym) { rows(m.s, function (p, id) { sal.push([ym, id, ((d.staff || {})[id] || {}).name, p.gross, p.ded, p.net, p.lop, p.paid]); }); });
  csv(dir, 'Salaries', sal);
  const abs = [['Date', 'Class', 'Admission no', 'Student', 'Mark']], word = { A: 'Absent', T: 'Late', L: 'Leave' };
  rows(d.attendance, function (m) { rows(m.days, function (x, date) { rows(x, function (k, sid) { if (word[k]) abs.push([date, cls(m.cls), (st[sid] || {}).adm, (st[sid] || {}).name, word[k]]); }); }); });
  csv(dir, 'Students not present', abs);
  const mods = (((d.main || {}).config || {}).custom || {}).mods || {}; // pages the owner made
  Object.keys(mods).forEach(function (id) {
    const m = mods[id], look = function (f, v) { return f.type === 'student' ? (st[v] || {}).name : f.type === 'staff' ? ((d.staff || {})[v] || {}).name : f.type === 'class' ? cls(v) : f.type === 'check' ? (v ? 'Yes' : 'No') : v; }, out = [m.fields.map(function (f) { return f.label; }).concat(['Added by', 'Added on'])];
    rows(d.records, function (r) { if (r.m === id) out.push(m.fields.map(function (f) { return look(f, r.v[f.id]); }).concat([r.byName, r.at])); });
    csv(dir, m.name.replace(/[\\/:*?"<>|]/g, ' '), out);
  });
}
function csv(dir, name, rows) { const q = function (v) { v = String(v === undefined || v === null ? '' : v); if (/^[=+@\t]/.test(v) || (/^-/.test(v) && isNaN(v))) v = "'" + v; return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }; put(dir, name + '.csv', '\ufeff' + rows.map(function (r) { return r.map(q).join(','); }).join('\r\n'), 'text/csv'); }

/* ---- Drive ---- */
function child(p, name) { const it = p.getFoldersByName(name); return it.hasNext() ? it.next() : p.createFolder(name); }
function folderOf(root, x, id) { if (id) { try { const f = DriveApp.getFolderById(id); if (!f.isTrashed()) return f; } catch (e) { /* removed: make it again */ } } return child(root, x.id + ' - ' + x.data.name); }
function put(dir, name, text, mime) { const it = dir.getFilesByName(name); if (it.hasNext()) it.next().setContent(text); else dir.createFile(name, text, mime); }
// The institute's Gmail can view and download its own folder, not change or delete it.
function share(dir, email) { let has = false; dir.getViewers().forEach(function (u) { if (u.getEmail().toLowerCase() === email) has = true; else dir.removeViewer(u); }); if (email && !has) dir.addViewer(email); }

/* ---- Firestore ---- */
function day() { return Utilities.formatDate(new Date(), 'Asia/Kolkata', 'yyyy-MM-dd'); }
function call(url, method, body, okMissing) {
  const r = UrlFetchApp.fetch(url, { method: method || 'get', contentType: 'application/json', payload: body ? JSON.stringify(body) : undefined, muteHttpExceptions: true, headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken(), 'X-Goog-User-Project': PROJECT } }), c = r.getResponseCode();
  if (c === 404 && okMissing) return null; if (c >= 300) throw new Error('Firestore ' + c + ': ' + r.getContentText().replace(/\s+/g, ' ').slice(0, 160)); return JSON.parse(r.getContentText());
}
function collections(path) { let out = [], t = ''; do { const r = call(DB + '/' + path + ':listCollectionIds', 'post', { pageSize: 100, pageToken: t }); out = out.concat(r.collectionIds || []); t = r.nextPageToken || ''; } while (t); return out; }
function readAll(path, only) { let out = [], t = ''; do { const r = call(DB + '/' + path + '?pageSize=300' + (only ? only.map(function (f) { return '&mask.fieldPaths=' + f; }).join('') : '') + (t ? '&pageToken=' + encodeURIComponent(t) : '')); (r.documents || []).forEach(function (d) { out.push({ id: d.name.split('/').pop(), data: fields(d.fields) }); }); t = r.nextPageToken || ''; } while (t); return out; }
function readOne(path) { const r = call(DB + '/' + path, 'get', null, true); return r ? fields(r.fields) : null; }
function fields(f) { const o = {}; Object.keys(f || {}).forEach(function (k) { o[k] = val(f[k]); }); return o; }
function val(v) { if ('mapValue' in v) return fields(v.mapValue.fields); if ('arrayValue' in v) return (v.arrayValue.values || []).map(val); if ('integerValue' in v) return Number(v.integerValue); if ('nullValue' in v) return null; return v[Object.keys(v)[0]]; }
function enc(v) { return typeof v === 'boolean' ? { booleanValue: v } : typeof v === 'number' ? { integerValue: String(v) } : { stringValue: v }; }
function status(id, s) { const f = {}; Object.keys(s).forEach(function (k) { f[k] = enc(s[k]); }); call(DB + '/edu_inst/' + id + '?updateMask.fieldPaths=backup&currentDocument.exists=true', 'patch', { fields: { backup: { mapValue: { fields: f } } } }); }
