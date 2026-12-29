// Saves a file. Inside a Claude artifact it uses the host's download service; on your own domain it is a normal browser download.
export async function saveFile(filename, blob) {
  if (window.claude?.use) {
    const dl = await window.claude.use('downloads')
    if (!dl) throw new Error('Downloads are not available in this view')
    return dl.save({ filename, data: blob })
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename; a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 5000)
}
const cell = v => { v = String(v ?? ''); if (/^[=+@\t]/.test(v) || (/^-/.test(v) && isNaN(v))) v = "'" + v; return /[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v }
export const csvBlob = rows => new Blob(['\ufeff' + rows.map(r => r.map(cell).join(',')).join('\r\n')], { type: 'text/csv' })
export function parseCSV(t) {
  const out = []; let r = [], c = '', q = false; t = t.replace(/^\ufeff/, '')
  for (let i = 0; i < t.length; i++) { const x = t[i]
    if (q) { if (x === '"') { if (t[i + 1] === '"') { c += '"'; i++ } else q = false } else c += x }
    else if (x === '"') q = true
    else if (x === ',') { r.push(c); c = '' }
    else if (x === '\n') { r.push(c.replace(/\r$/, '')); out.push(r); r = []; c = '' } else c += x }
  if (c || r.length) { r.push(c); out.push(r) }
  return out.filter(x => x.some(y => y.trim()))
}
// Minimal PDF: one JPEG per A4 page. Keeps ₹ and Hindi names exactly as drawn.
export function pdfBlob(pages) {
  const enc = s => Uint8Array.from(s, c => c.charCodeAt(0)), parts = [], off = []; let len = 0
  const put = b => { if (typeof b === 'string') b = enc(b); parts.push(b); len += b.length }
  const n = pages.length, obj = (id, f) => { off[id] = len; put(`${id} 0 obj\n`); f(); put('\nendobj\n') }
  put('%PDF-1.4\n')
  obj(1, () => put('<</Type/Catalog/Pages 2 0 R>>'))
  obj(2, () => put(`<</Type/Pages/Count ${n}/Kids[${pages.map((_, i) => `${3 + i * 3} 0 R`).join(' ')}]>>`))
  pages.forEach((p, i) => {
    const id = 3 + i * 3, bin = enc(atob(p.src.split(',')[1])), cs = `q ${p.pw} 0 0 ${p.ph} 0 0 cm /I Do Q`
    obj(id, () => put(`<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${p.pw} ${p.ph}]/Resources<</XObject<</I ${id + 1} 0 R>>>>/Contents ${id + 2} 0 R>>`))
    obj(id + 1, () => { put(`<</Type/XObject/Subtype/Image/Width ${p.w}/Height ${p.h}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${bin.length}>>stream\n`); put(bin); put('\nendstream') })
    obj(id + 2, () => put(`<</Length ${cs.length}>>stream\n${cs}\nendstream`))
  })
  const x = len, tot = 3 + n * 3
  put(`xref\n0 ${tot}\n0000000000 65535 f \n` + Array.from({ length: tot - 1 }, (_, i) => String(off[i + 1]).padStart(10, '0') + ' 00000 n \n').join(''))
  put(`trailer\n<</Size ${tot}/Root 1 0 R>>\nstartxref\n${x}\n%%EOF`)
  return new Blob(parts, { type: 'application/pdf' })
}
