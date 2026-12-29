// Reads and writes Excel files (.xlsx) without a library. CSV files are read too.
import { parseCSV } from './files.js'
const enc = new TextEncoder(), dec = new TextDecoder()
const esc = s => String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const col = i => { let s = ''; for (i++; i; i = (i - 1) / 26 | 0) s = String.fromCharCode(65 + (i - 1) % 26) + s; return s }
const TABLE = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0 })
const crc = b => { let c = ~0; for (const x of b) c = TABLE[(c ^ x) & 255] ^ (c >>> 8); return ~c >>> 0 }
function zip(files) {
  const out = [], dir = []; let at = 0
  for (const [name, text] of files) {
    const n = enc.encode(name), b = enc.encode(text), h = new DataView(new ArrayBuffer(30)), d = new DataView(new ArrayBuffer(46)), sum = crc(b)
    h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(12, 33, true); h.setUint32(14, sum, true); h.setUint32(18, b.length, true); h.setUint32(22, b.length, true); h.setUint16(26, n.length, true)
    d.setUint32(0, 0x02014b50, true); d.setUint16(4, 20, true); d.setUint16(6, 20, true); d.setUint16(14, 33, true); d.setUint32(16, sum, true); d.setUint32(20, b.length, true); d.setUint32(24, b.length, true); d.setUint16(28, n.length, true); d.setUint32(42, at, true)
    out.push(h, n, b); dir.push(d, n); at += 30 + n.length + b.length
  }
  const size = dir.reduce((a, x) => a + x.byteLength, 0), e = new DataView(new ArrayBuffer(22)); e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, size, true); e.setUint32(16, at, true)
  return [...out, ...dir, e]
}
const cell = (v, r, c) => { if (v === '' || v == null) return ''; const ref = col(c) + (r + 1), st = r ? '' : ' s="1"'; return typeof v === 'number' && isFinite(v) ? `<c r="${ref}"${st}><v>${v}</v></c>` : `<c r="${ref}"${st} t="inlineStr"><is><t xml:space="preserve">${esc(v)}</t></is></c>` }
const HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n', NS = 'http://schemas.openxmlformats.org/', M = `xmlns="${NS}spreadsheetml/2006/main"`, R = NS + 'officeDocument/2006/relationships'
/** sheets: [[name, rows]]. The first row of each sheet is the heading. */
export function xlsxBlob(sheets) {
  const name = (s, i) => esc((s.replace(/[\\/?*[\]:]/g, ' ').trim() || 'Sheet' + (i + 1)).slice(0, 31))
  const page = rows => { const n = Math.max(1, ...rows.map(r => r.length)), w = Array.from({ length: n }, (_, c) => Math.min(48, Math.max(10, ...rows.slice(0, 200).map(r => String(r[c] ?? '').length + 2)))); return `${HEAD}<worksheet ${M}><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${w.map((x, i) => `<col min="${i + 1}" max="${i + 1}" width="${x}" style="2" customWidth="1"/>`).join('')}</cols><sheetData>${rows.map((r, i) => `<row r="${i + 1}">${r.map((v, c) => cell(v, i, c)).join('')}</row>`).join('')}</sheetData></worksheet>` }
  const files = [
    ['[Content_Types].xml', `${HEAD}<Types xmlns="${NS}package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`],
    ['_rels/.rels', `${HEAD}<Relationships xmlns="${NS}package/2006/relationships"><Relationship Id="rId1" Type="${R}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ['xl/workbook.xml', `${HEAD}<workbook ${M} xmlns:r="${R}"><sheets>${sheets.map((s, i) => `<sheet name="${name(s[0], i)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`],
    ['xl/_rels/workbook.xml.rels', `${HEAD}<Relationships xmlns="${NS}package/2006/relationships">${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${R}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${sheets.length + 1}" Type="${R}/styles" Target="styles.xml"/></Relationships>`],
    // style 2 is text, so Excel keeps dates, phone numbers and "9-10" exactly as typed
    ['xl/styles.xml', `${HEAD}<styleSheet ${M}><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF1B3FC4"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="3"><xf xfId="0"/><xf xfId="0" fontId="1" fillId="2" applyFont="1" applyFill="1"/><xf xfId="0" numFmtId="49" applyNumberFormat="1"/></cellXfs></styleSheet>`],
    ...sheets.map((s, i) => [`xl/worksheets/sheet${i + 1}.xml`, page(s[1])])]
  return new Blob(zip(files), { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
}
async function unzip(buf) {
  const v = new DataView(buf); let e = buf.byteLength - 22; while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--
  if (e < 0) throw new Error('This is not a proper Excel file.')
  const out = {}; let p = v.getUint32(e + 16, true)
  for (let i = v.getUint16(e + 10, true); i > 0; i--) {
    const how = v.getUint16(p + 10, true), size = v.getUint32(p + 20, true), n = v.getUint16(p + 28, true), at = v.getUint32(p + 42, true), name = dec.decode(new Uint8Array(buf, p + 46, n))
    p += 46 + n + v.getUint16(p + 30, true) + v.getUint16(p + 32, true)
    if (!/^xl\/(workbook\.xml|sharedStrings\.xml|_rels\/|worksheets\/)/.test(name)) continue
    const raw = new Uint8Array(buf, at + 30 + v.getUint16(at + 26, true) + v.getUint16(at + 28, true), size)
    out[name] = async () => new DOMParser().parseFromString(how ? await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text() : dec.decode(raw), 'application/xml')
  }
  return out
}
const all = (x, t) => [...x.getElementsByTagNameNS('*', t)], said = x => all(x, 't').filter(t => t.parentNode.localName !== 'rPh').map(t => t.textContent).join('')
/** First sheet of an Excel or CSV file, as rows of text. The row number in the file is kept in row.no */
export async function readSheet(file) {
  if (/\.xls$/i.test(file.name)) throw new Error('This is an old Excel file. Open it, choose Save as, and pick "Excel Workbook (.xlsx)".')
  if (!/\.xlsx$/i.test(file.name)) { if (!/\.(csv|txt)$/i.test(file.name)) throw new Error('Choose an Excel (.xlsx) or CSV file.'); return parseCSV(await file.text()).map((r, i) => Object.assign(r.map(x => x.trim()), { no: i + 1 })) }
  const z = await unzip(await file.arrayBuffer()), book = await z['xl/workbook.xml'](), rid = all(book, 'sheet')[0]?.getAttribute('r:id'), rel = all(await z['xl/_rels/workbook.xml.rels'](), 'Relationship').find(r => r.getAttribute('Id') === rid)?.getAttribute('Target') || 'worksheets/sheet1.xml', page = z[rel.startsWith('/') ? rel.slice(1) : 'xl/' + rel]
  if (!page) throw new Error('The first sheet of this Excel file could not be read.')
  const shared = z['xl/sharedStrings.xml'] ? all(await z['xl/sharedStrings.xml'](), 'si').map(said) : []
  return all(await page(), 'row').map((r, i) => { const row = []; let at = -1
    for (const c of all(r, 'c')) { const ref = /^[A-Z]+/.exec(c.getAttribute('r') || ''); at = ref ? [...ref[0]].reduce((a, x) => a * 26 + x.charCodeAt(0) - 64, 0) - 1 : at + 1; const t = c.getAttribute('t'), v = all(c, 'v')[0]?.textContent ?? ''; row[at] = (t === 's' ? shared[+v] ?? '' : t === 'inlineStr' ? said(c) : t === 'b' ? (v === '1' ? 'Yes' : 'No') : t === 'e' ? '' : v).trim() }
    return Object.assign(Array.from(row, x => x ?? ''), { no: +r.getAttribute('r') || i + 1 }) }).filter(r => r.some(Boolean))
}
const p2 = n => String(n).padStart(2, '0'), MON = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ')
/** Understands 2026-04-05, 05/04/2026, 5-4-26, 5 Apr 2026 and Excel's own date numbers. Returns '' when it is not a date. */
export function toDate(s) {
  s = String(s).trim(); let y, m, d, x
  if (/^\d{5}(\.\d+)?$/.test(s)) { const t = new Date(Date.UTC(1899, 11, 30) + Math.floor(+s) * 864e5); return t.toISOString().slice(0, 10) }
  if ((x = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:[T ].*)?$/.exec(s))) [, y, m, d] = x
  else if ((x = /^(\d{1,2})[-/. ](\d{1,2})[-/. ](\d{4}|\d{2})$/.exec(s))) [, d, m, y] = x
  else if ((x = /^(\d{1,2})[-/. ]*([a-z]{3})[a-z]*[-/., ]*(\d{4}|\d{2})$/i.exec(s))) { d = x[1]; m = MON.indexOf(x[2].toLowerCase()) + 1; y = x[3] }
  else return ''
  y = +y; if (y < 100) y += y > 50 ? 1900 : 2000; const t = new Date(Date.UTC(y, m - 1, d)); return t.getUTCMonth() === m - 1 && t.getUTCDate() === +d ? `${y}-${p2(m)}-${p2(d)}` : ''
}
