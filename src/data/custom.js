// Everything an owner can add without code. Stored in the institute's config.
export const blankCustom = () => ({ mods: {}, fields: { student: [], staff: [], admission: [], expense: [] }, lists: {}, heads: [], menu: {} })
export const TYPES = [['text', 'Short text'], ['area', 'Long text'], ['number', 'Number'], ['money', 'Amount (₹)'], ['date', 'Date'], ['choice', 'Dropdown'], ['check', 'Yes / no'], ['student', 'Student'], ['staff', 'Staff member'], ['class', 'Class']]
export const FORMS = [['student', 'Student form'], ['staff', 'Staff form'], ['admission', 'Admission enquiry form'], ['expense', 'Expense form']]
export const LISTS = {
  expense: ['Expense categories', ['Electricity', 'Transport', 'Stationery', 'Maintenance', 'Rent', 'Events', 'Lab', 'Internet', 'Marketing', 'Other']],
  mode: ['Ways to pay fees', ['UPI', 'Cash', 'Card', 'Bank transfer', 'Cheque', 'DD']],
  source: ['Where an enquiry came from', ['Walk-in', 'WhatsApp', 'Facebook / Instagram', 'Google', 'Website', 'Reference']],
  leave: ['Leave types', ['Casual leave', 'Sick leave', 'Earned leave', 'Leave without pay']],
  category: ['Student categories', ['General', 'OBC', 'SC', 'ST', 'EWS']],
  event: ['Calendar types', ['Holiday', 'Event', 'Exam', 'Meeting']]
}
export const MUST = { leave: 'Leave without pay', event: 'Holiday' } // the software depends on these two
export const custom = d => { const b = blankCustom(), c = d.custom || {}; return { ...b, ...c, fields: { ...b.fields, ...c.fields } } }
export const listOf = (d, k) => custom(d).lists[k] || LISTS[k][1]
const label = s => `${s.name} (${s.adm || s.id})`
/** Turns an owner's box into a field of the shared form. */
export const toField = (d, f, k = f.id) => ({ k, label: f.label, req: f.req && f.type !== 'check' ? 1 : 0, full: f.type === 'area',
  ...(f.type === 'choice' ? { opts: f.opts, blank: 'Choose' } : f.type === 'class' ? { opts: d.classes.map(c => [c.id, c.label]), blank: 'Choose' }
    : f.type === 'student' ? { list: d.students.filter(s => s.status === 'Active').map(s => [s.id, label(s)]) } : f.type === 'staff' ? { list: d.staff.filter(s => s.status === 'Active').map(s => [s.id, label(s)]) }
      : { type: f.type === 'money' ? 'number' : f.type }) })
export function show(d, f, v) {
  if (f.type === 'check') return v ? 'Yes' : 'No'
  if (v === '' || v == null) return ''
  if (f.type === 'student') return d.students.find(s => s.id === v)?.name || 'Removed'
  if (f.type === 'staff') return d.staff.find(s => s.id === v)?.name || 'Removed'
  if (f.type === 'class') return d.classes.find(c => c.id === v)?.label || 'Removed'
  if (f.type === 'money') return '₹' + (+v).toLocaleString('en-IN')
  if (f.type === 'date') return v.split('-').reverse().join('/')
  return String(v)
}
/** Extra boxes of a built-in form: fields to add, starting values, and pack() to store them under x. */
export function extras(d, form, row = {}) {
  const l = custom(d).fields[form] || []
  return { list: l, fields: l.map(f => toField(d, f, 'x_' + f.id)), init: Object.fromEntries(l.map(f => ['x_' + f.id, row.x?.[f.id]]).filter(e => e[1] !== undefined)),
    pack: v => { const o = { ...v }, x = { ...row.x }; for (const f of l) { x[f.id] = v['x_' + f.id] ?? ''; delete o['x_' + f.id] } return l.length || row.x ? { ...o, x } : o } }
}
