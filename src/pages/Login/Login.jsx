import { useState } from 'react'
import { useApp } from '../../store/AppStore.jsx'
import { Btn } from '../../components/ui.jsx'
import './Login.css'
const CELLS = Array.from({ length: 11 * 18 }, (_, i) => (i * 37 + (i % 7) * 11) % 53)
export default function Login() {
  const { login, net, logout, askReset } = useApp(), [lost, setLost] = useState(false), [sent, setSent] = useState(''), [busy, setBusy] = useState(false), [f, setF] = useState({ code: '', id: '', pass: '' }), [err, setErr] = useState('')
  const set = k => e => setF({ ...f, [k]: e.target.value })
  const form = <form className="lg-form" onSubmit={async e => { e.preventDefault(); if (busy) return; setErr(''); setBusy(true); setErr(await login(f.code, f.id, f.pass)); setBusy(false) }}><h2>Log in</h2><label>Institute code<input id="lg-code" value={f.code} onChange={set('code')} autoCapitalize="characters" /></label><label>Login ID<input id="lg-id" value={f.id} onChange={set('id')} autoComplete="username" autoCapitalize="none" /></label><label>Password<input id="lg-pass" type="password" value={f.pass} onChange={set('pass')} autoComplete="current-password" /></label>{err && <p className="error" role="alert">{err}</p>}<button className="btn main" disabled={busy}>{busy ? 'Checking…' : 'Log in'}</button><button type="button" className="link" onClick={() => { setErr(''); setLost(true) }}>Forgot password?</button></form>
  const ask = async e => { e.preventDefault(); if (busy) return; setErr(''); setBusy(true); const r = await askReset(f.code, f.id); setBusy(false); if (r.err) setErr(r.err); else setSent(r.ok) }
  const back = () => { setLost(false); setSent(''); setErr('') }
  const help = <form className="lg-form" onSubmit={ask}><h2>Forgot password</h2>{sent ? <p role="status">{sent}</p> : <><p className="note">Your request goes to the school office. They give you a new password after checking that it is you.</p><label>Institute code<input id="lg-code" value={f.code} onChange={set('code')} autoCapitalize="characters" /></label><label>{f.code.trim().toUpperCase() === 'NISS' ? 'Email' : 'Login ID'}<input id="lg-id" value={f.id} onChange={set('id')} autoCapitalize="none" /></label>{err && <p className="error" role="alert">{err}</p>}<button className="btn main" disabled={busy}>{busy ? 'Sending…' : 'Send request'}</button></>}<button type="button" className="link" onClick={back}>Back to login</button></form>
  return <div className="login"><div className="lg-art"><h1>NISS Edu</h1><p>One system for the whole school or college: attendance, fees, notes, exams and payroll.</p><div className="lg-grid" aria-hidden>{CELLS.map((n, i) => <i key={i} className={n < 3 ? 'a' : n < 6 ? 'l' : ''} />)}</div></div>
    <div className="lg-side">{net.state === 'loading' ? <h2>Opening your account…</h2> : net.state === 'error' ? <><h2>Could not open the account</h2><p className="error" role="alert">{net.text}</p><Btn kind="main" onClick={logout}>Back to login</Btn></> : lost ? help : form}</div></div>
}
