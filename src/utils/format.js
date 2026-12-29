const p2 = n => String(n).padStart(2, '0')
export const iso = d => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`
export const today = () => iso(new Date())
export const parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d || 1) }
export const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return iso(d) }
const M = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
export const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
export const weekday = s => ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][parse(s).getDay()]
export const fdate = s => s ? `${+s.slice(8, 10)} ${M[+s.slice(5, 7) - 1]} ${s.slice(0, 4)}` : '–'
export const fmonth = ym => `${M[+ym.slice(5, 7) - 1]} ${ym.slice(0, 4)}`
export const shortMonth = ym => M[+ym.slice(5, 7) - 1]
export const monthDays = ym => new Date(+ym.slice(0, 4), +ym.slice(5, 7), 0).getDate()
export const inr = n => '₹' + Math.round(n || 0).toLocaleString('en-IN')
export const lakh = n => n >= 1e7 ? `₹${(n / 1e7).toFixed(2)} Cr` : n >= 1e5 ? `₹${(n / 1e5).toFixed(2)} L` : inr(n)
let seq = Math.floor(Math.random() * 46656)
// the running number keeps ids apart when many entries are added in the same moment
export const uid = p => p + Date.now().toString(36) + (seq = (seq + 1) % 46656).toString(36).padStart(3, '0') + Math.random().toString(36).slice(2, 5)
export const sessionYear = s => +s.slice(5, 7) >= 4 ? +s.slice(0, 4) : +s.slice(0, 4) - 1
export const sessionLabel = y => `${y}-${String(y + 1).slice(2)}`
export const sessionMonths = y => Array.from({ length: 12 }, (_, i) => iso(new Date(y, 3 + i, 1)).slice(0, 7))
/** First day of the open session. A school may start in March. */
export const sessionStart = d => d.start || `${d.session}-04-01`
/** Months of the open session. With staff=true also earlier months that still have salary records. */
export function monthsOf(d, staff) {
  const l = new Set(sessionMonths(d.session)), first = parse(sessionStart(d).slice(0, 7) + '-01')
  while (iso(first).slice(0, 7) < `${d.session}-04`) { l.add(iso(first).slice(0, 7)); first.setMonth(first.getMonth() + 1) }
  if (staff) { Object.keys(d.staffAttendance).forEach(x => l.add(x.slice(0, 7))); Object.keys(d.payroll).forEach(x => l.add(x)) }
  return [...l].sort()
}
export const wa = (phone, text) => `https://wa.me/91${String(phone).replace(/\D/g, '').slice(-10)}?text=${encodeURIComponent(text)}`
const ONE = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen']
const TEN = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety']
const two = n => n < 20 ? ONE[n] : TEN[Math.floor(n / 10)] + (n % 10 ? ' ' + ONE[n % 10] : '')
export function words(n) {
  n = Math.round(n); if (!n) return 'Zero'
  let o = []
  for (const [v, w] of [[1e7, 'Crore'], [1e5, 'Lakh'], [1e3, 'Thousand'], [100, 'Hundred']]) { const q = Math.floor(n / v); if (q) { o.push((q > 99 ? words(q) : two(q)) + ' ' + w); n %= v } }
  if (n) o.push(two(n))
  return o.join(' ')
}
