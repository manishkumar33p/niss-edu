// Starting settings of a new institute.
import { today, sessionYear } from '../utils/format.js'
import { blankCustom } from './custom.js'

const SCHOOL_GRADES = [['A1', 91, 10], ['A2', 81, 9], ['B1', 71, 8], ['B2', 61, 7], ['C1', 51, 6], ['C2', 41, 5], ['D', 33, 4], ['E', 0, 0]]
const COLLEGE_GRADES = [['O', 90, 10], ['A+', 80, 9], ['A', 70, 8], ['B+', 60, 7], ['B', 50, 6], ['P', 40, 4], ['F', 0, 0]]
const G = a => a.map(([g, min, point]) => ({ g, min, point }))
export const PERIODS = ['8:00', '8:40', '9:20', '10:00', '11:00', '11:40', '12:20', '1:00']

export function blankData(type) {
  const y = sessionYear(today()), college = type === 'college'
  return {
    type, session: y, profile: { address: '', phone: '', email: '', affiliation: '', udise: '' },
    settings: { lateFee: 200, passPct: college ? 40 : 33, minAtt: 75, hra: 20, pf: 12, pfCap: 25000, esi: .75, esiLimit: 21000, pt: 0 },
    grades: G(college ? COLLEGE_GRADES : SCHOOL_GRADES),
    feePlan: college
      ? [{ name: 'Odd semester', due: '07-31', months: 6, annual: true, exam: true }, { name: 'Even semester', due: '01-31', months: 6, annual: false, exam: true }]
      : [{ name: 'Quarter 1', due: '04-10', months: 3, annual: true, exam: false }, { name: 'Quarter 2', due: '07-10', months: 3, annual: false, exam: true }, { name: 'Quarter 3', due: '10-10', months: 3, annual: false, exam: false }, { name: 'Quarter 4', due: '01-10', months: 3, annual: false, exam: true }],
    users: [], staff: [], classes: [], students: [], attendance: {}, staffAttendance: {}, leaves: [], payments: [], payroll: {}, adjustments: {}, expenses: [],
    exams: [], marks: {}, coscholastic: {}, tests: [], homework: [], notes: [], timetable: {}, substitutions: [], admissions: [], books: [], issues: [], routes: [], notices: [], events: [], records: [], custom: blankCustom(), certificates: [], counters: { receipt: 1, adm: 1, cert: 1 }
  }
}
