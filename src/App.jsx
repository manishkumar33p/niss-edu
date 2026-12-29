import { LuLayoutDashboard, LuSchool, LuUsers, LuClipboardCheck, LuUserCheck, LuBriefcase, LuBanknote, LuIndianRupee, LuReceipt, LuFileCheck, LuListChecks, LuNotebookPen, LuBookOpen, LuCalendarClock, LuUserPlus, LuLibrary, LuBus, LuMegaphone, LuCalendarDays, LuAward, LuChartColumn, LuSettings, LuBuilding2, LuSlidersHorizontal, LuClipboardList } from 'react-icons/lu'
import { useApp } from './store/AppStore.jsx'
import Layout from './components/Layout/Layout.jsx'
import { Btn, DocModal, Modal } from './components/ui.jsx'
import Login from './pages/Login/Login.jsx'
import Institutes from './pages/Institutes/Institutes.jsx'
import Dashboard from './pages/Dashboard/Dashboard.jsx'
import Classes from './pages/Classes/Classes.jsx'
import Students from './pages/Students/Students.jsx'
import Attendance from './pages/Attendance/Attendance.jsx'
import StaffAttendance from './pages/StaffAttendance/StaffAttendance.jsx'
import Staff from './pages/Staff/Staff.jsx'
import Payroll from './pages/Payroll/Payroll.jsx'
import Fees from './pages/Fees/Fees.jsx'
import Expenses from './pages/Expenses/Expenses.jsx'
import Exams from './pages/Exams/Exams.jsx'
import Tests from './pages/Tests/Tests.jsx'
import Homework from './pages/Homework/Homework.jsx'
import Notes from './pages/Notes/Notes.jsx'
import Timetable from './pages/Timetable/Timetable.jsx'
import Admissions from './pages/Admissions/Admissions.jsx'
import Library from './pages/Library/Library.jsx'
import Transport from './pages/Transport/Transport.jsx'
import Notices from './pages/Notices/Notices.jsx'
import Calendar from './pages/Calendar/Calendar.jsx'
import Certificates from './pages/Certificates/Certificates.jsx'
import Reports from './pages/Reports/Reports.jsx'
import Settings from './pages/Settings/Settings.jsx'
import Customise from './pages/Customise/Customise.jsx'
import OwnPage from './pages/OwnPage/OwnPage.jsx'
import { custom } from './data/custom.js'
import * as SP from './pages/StudentPortal/StudentPortal.jsx'

const A = 'admin', C = 'accountant', T = 'teacher', S = 'student', X = 'super'
// Who can open what is decided in this one table.
const NAV = [
  ['', [['institutes', 'Institutes', LuBuilding2, [X], Institutes], ['dashboard', 'Dashboard', LuLayoutDashboard, [A, C, T], Dashboard], ['dashboard', 'My home', LuLayoutDashboard, [S], SP.Home], ['classes', 'Classes', LuSchool, [A, T], Classes], ['students', 'Students', LuUsers, [A, C, T], Students]]],
  ['Attendance', [['attendance', 'Student attendance', LuClipboardCheck, [A, T], Attendance], ['staffatt', 'Staff attendance', LuUserCheck, [A, C, T], StaffAttendance], ['s-att', 'My attendance', LuClipboardCheck, [S], SP.MyAttendance]]],
  ['Academics', [['homework', 'Homework', LuNotebookPen, [A, T], Homework], ['homework', 'Homework', LuNotebookPen, [S], SP.MyHomework], ['notes', 'Notes', LuBookOpen, [A, T, S], Notes], ['exams', 'Exams and results', LuFileCheck, [A, T], Exams], ['exams', 'Exams and results', LuFileCheck, [S], SP.MyResults], ['tests', 'Online tests', LuListChecks, [A, T, S], Tests], ['timetable', 'Timetable', LuCalendarClock, [A, T, S], Timetable]]],
  ['Money', [['fees', 'Fees', LuIndianRupee, [A, C, 'feeTeacher'], Fees], ['fees', 'My fees', LuIndianRupee, [S], SP.MyFees], ['payroll', 'Payroll', LuBanknote, [A, C, T], Payroll], ['expenses', 'Expenses', LuReceipt, [A, C], Expenses]]],
  ['Office', [['staff', 'Staff', LuBriefcase, [A], Staff], ['admissions', 'Admissions', LuUserPlus, [A, C], Admissions], ['library', 'Library', LuLibrary, [A, C], Library], ['transport', 'Transport', LuBus, [A, C], Transport], ['certificates', 'Certificates', LuAward, [A], Certificates], ['notices', 'Notices', LuMegaphone, [A, C, T, S], Notices], ['calendar', 'Calendar', LuCalendarDays, [A, C, T, S], Calendar], ['reports', 'Reports', LuChartColumn, [A, C], Reports], ['customise', 'Customise', LuSlidersHorizontal, [A], Customise], ['settings', 'Settings', LuSettings, [A], Settings]]]
]
export default function App() {
  const app = useApp(), { ses, role, me, page, toastMsg, asking, setAsking } = app
  let body
  if (!ses) body = <Login />
  else {
    const plain = role === T && me && me.kind !== 'Teaching', ok = r => plain ? r.includes(T) : r.includes(role) || (r.includes('feeTeacher') && role === 'teacher' && me?.canFees)
    const cu = app.d ? custom(app.d) : null, own = !cu ? [] : Object.entries(cu.mods).filter(([, m]) => role === A || m.view.includes(role)).sort((a, b) => a[1].o - b[1].o).map(([id, m]) => ['m-' + id, m.name, LuClipboardList, [role], OwnPage])
    const keep = i => !plain || ['staffatt', 'payroll', 'notices', 'calendar'].includes(i[0]) || i[0].startsWith('m-'), nav = [...NAV.slice(0, 4), ['Our pages', own], NAV[4]].map(([g, l]) => [g, l.filter(i => keep(i) && ok(i[3]) && !cu?.menu[i[0]]?.hide).map(i => cu?.menu[i[0]]?.name && role !== S ? [i[0], cu.menu[i[0]].name, ...i.slice(2)] : i)]).filter(([, l]) => l.length), flat = nav.flatMap(n => n[1])
    const cur = flat.find(i => i[0] === page) || flat[0], View = cur[4]
    body = <Layout nav={nav} current={cur[0]}><View key={ses.inst + ses.ref + cur[0] + app.past} page={cur[0]} /></Layout>
  }
  return <>{body}<DocModal />
    {asking && <Modal title="Please confirm" onClose={() => setAsking(null)} foot={<><Btn onClick={() => setAsking(null)}>Cancel</Btn><Btn kind="main" onClick={() => { asking.yes(); setAsking(null) }}>{asking.label}</Btn></>}><p>{asking.text}</p></Modal>}
    {toastMsg && <div className={'toast ' + (toastMsg.bad ? 'bad' : '')} role="status">{toastMsg.text}</div>}</>
}
