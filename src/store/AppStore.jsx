import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import * as cloud from './cloud.js'
const Ctx = createContext(null)
export const useApp = () => useContext(Ctx)
const KEY = 'niss-edu-view' // remembers the open page on this device, never any school data
const last = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {} } catch { return {} } }

export function AppProvider({ children }) {
  const [net, setNet] = useState({ state: 'loading' }), [past, setPast] = useState(null), [view, setView] = useState(() => ({ page: 'dashboard', cid: '', ...last() }))
  const [toastMsg, setToast] = useState(null), [asking, setAsking] = useState(null), [docu, showDoc] = useState(null)
  const timer = useRef(), now = useRef(net); now.current = net
  const lastBad = useRef(0)
  // an error stays visible even if the page says "saved" right after it
  const toast = useCallback((text, bad) => { if (bad) lastBad.current = Date.now(); else if (Date.now() - lastBad.current < 1500) return; setToast({ text, bad }); clearTimeout(timer.current); timer.current = setTimeout(() => setToast(null), bad ? 7000 : 3500) }, [])
  useEffect(() => cloud.follow(setNet), [])
  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify(view)) } catch { /* storage blocked */ } }, [view])

  const value = useMemo(() => {
    const ready = net.state === 'ready', ses = ready ? net.ses : null, live = ready ? net.d : undefined, d = past && live ? past : live, inst = ready && net.inst ? { ...net.inst, data: d } : null
    // update(draft => {...}) saves a change to the open institute and resolves to true when it is saved
    const update = async fn => { if (past) { toast('This is an old session. It cannot be changed.', true); return false } try { await cloud.update(now.current, fn); return true } catch (e) { toast('Not saved. ' + cloud.say(e), true); return false } }
    const role = ses?.role, me = role === 'teacher' ? d.staff.find(x => x.id === ses.ref) : null
    const own = !d ? [] : role === 'teacher' ? d.classes.filter(c => c.teacher === ses.ref) : role === 'student' ? [] : d.classes
    const teach = !d ? [] : role === 'teacher' ? d.classes.filter(c => c.teacher === ses.ref || c.subjects.some(x => x.teacher === ses.ref)) : own
    return { net, institutes: net.institutes || [], ses, inst, d, role, me, own, teach, ...view, college: inst?.type === 'college', update,
      go: (page, cid) => { setView(p => ({ page, cid: cid ?? p.cid })); window.scrollTo(0, 0) }, setCid: cid => setView(p => ({ ...p, cid })),
      login: (...a) => { setView({ page: 'dashboard', cid: '' }); return cloud.login(...a) }, logout: cloud.logOut, past: !!past, closeOld: () => { setPast(null); setView({ page: 'dashboard', cid: '' }) },
      openOld: async y => { try { setPast(await cloud.readOld(ses.inst, inst.type, y)); setView({ page: 'dashboard', cid: '' }) } catch (e) { toast(cloud.say(e), true) } }, startSession: o => cloud.startSession(now.current, o), changePassword: cloud.changePassword,
      askReset: cloud.askReset, watchResets: cloud.watchResets, clearReset: cloud.clearReset, setLogin: async (who, pass) => past ? 'Go back to the current session first.' : cloud.setLogin(who.inst || ses.inst, who, pass), removeLogin: async u => { try { await cloud.removeLogin(u.uid) } catch (e) { toast(cloud.say(e), true) } },
      saveInstitute: cloud.saveInstitute, replaceData: data => update(n => { const { users, ...x } = data; Object.assign(n, x) }), noteFile: async n => n.file.data ? n.file : cloud.getFile(ses.inst, n.id),
      toast, ask: (text, yes, label = 'Yes, continue') => setAsking({ text, yes, label }), asking, setAsking, toastMsg, docu, showDoc }
  }, [net, past, view, toast, toastMsg, asking, docu])
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}
