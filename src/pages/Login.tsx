import { useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { ArrowRight, Eye, EyeOff, Lock, Mail, MapPin, PackageCheck, Route, ShieldCheck, Truck, BookOpen } from 'lucide-react'
import { useAuth } from '../lib/auth'
import { isDemo } from '../supabase/client'

const DEMO = [
  { label: 'Super Admin', email: 'admin@loadboard.test', color: 'teal' },
  { label: 'Support', email: 'support@loadboard.test', color: 'violet' },
  { label: 'Finance', email: 'finance@loadboard.test', color: 'amber' },
]

// Live mode: optional quick-fill buttons. Only emails are read from VITE_QUICKFILL (role:email,role:email).
// A password is never stored in the code or the build; the person types it (the browser can remember it).
const QUICK_LABEL: Record<string, { label: string; color: string }> = {
  super_admin: { label: 'Super Admin', color: 'teal' },
  support: { label: 'Support', color: 'violet' },
  finance: { label: 'Finance', color: 'amber' },
}
// TESTING ONLY. Passwords (VITE_QUICKFILL_PW, role:password) are bundled into the JavaScript of whichever build has this
// variable set, so anyone who opens the site can read them. Remove the variable (and redeploy) before real users arrive.
const QUICK_PW: Record<string, string> = {}
String(import.meta.env.VITE_QUICKFILL_PW ?? '').split(',').forEach((x) => { const i = x.indexOf(':'); if (i > 0) QUICK_PW[x.slice(0, i).trim()] = x.slice(i + 1) })
const QUICK = String(import.meta.env.VITE_QUICKFILL ?? '').split(',').map((x) => {
  const i = x.indexOf(':'); return i < 0 ? null : { role: x.slice(0, i).trim(), email: x.slice(i + 1).trim() }
}).filter((x): x is { role: string; email: string } => !!x && !!x.email && !!QUICK_LABEL[x.role])
  .map((x) => ({ label: QUICK_LABEL[x.role].label, color: QUICK_LABEL[x.role].color, email: x.email, pw: QUICK_PW[x.role] ?? '' }))

export default function Login() {
  const { user, ready, signIn } = useAuth()
  const nav = useNavigate()
  const [email, setEmail] = useState('')
  const [pw, setPw] = useState('')
  const [show, setShow] = useState(false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  if (!ready) return null
  if (user) return <Navigate to="/dashboard" replace />

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true); setErr(null)
    const m = await signIn(email, pw)
    setBusy(false)
    if (m) setErr(m); else nav('/dashboard')
  }

  return (
    <div className="login">
      <section className="hero">
        <div className="orb o1" /><div className="orb o2" />
        <div className="brand" style={{ padding: 0, fontSize: 20, position: 'relative' }}>
          <i style={{ background: 'rgba(255,255,255,.18)' }}><Route size={18} /></i>B2B LoadMate
        </div>

        <div className="hero-mid">
          <span className="pill"><span className="dot" /> Australia · Admin panel</span>
          <h1>Run the platform.<br /><em>Keep freight moving.</em></h1>
          <p>Verify new businesses and drivers, watch live loads and jobs, and keep every account safe and compliant.</p>

          <div className="route">
            <svg viewBox="0 0 420 120" fill="none">
              <path d="M20 90 C110 90 120 30 210 40 S330 100 400 30" stroke="rgba(255,255,255,.55)" strokeWidth="2.5" strokeDasharray="2 9" strokeLinecap="round" />
            </svg>
            <span className="pin p1"><MapPin size={16} />Sydney</span>
            <span className="truck"><Truck size={18} /></span>
            <span className="pin p2"><MapPin size={16} />Melbourne</span>
          </div>

          <div className="feats">
            <div><ShieldCheck size={18} /><b>Verification</b><span>Approve or reject sign-ups</span></div>
            <div><PackageCheck size={18} /><b>Loads &amp; jobs</b><span>From booking to ePOD</span></div>
            <div><Lock size={18} /><b>Audit log</b><span>Every action recorded</span></div>
          </div>
        </div>
        <small className="foot">© B2B LoadMate · Staff access only · <Link to="/privacy-policy">Privacy Policy</Link> · <Link to="/contact">Contact us</Link></small>
      </section>

      <section className="lf">
        <form onSubmit={submit} className="lcard">
          <div className="lmark"><Route size={22} /></div>
          <h2>Welcome back</h2>
          <p className="lsub">Sign in to the admin panel</p>

          <label className="f">Email
            <div className="inp"><Mail size={16} /><input type="email" required autoFocus placeholder="you@company.com" value={email} onChange={(e) => setEmail(e.target.value)} /></div>
          </label>
          <label className="f">Password
            <div className="inp"><Lock size={16} />
              <input type={show ? 'text' : 'password'} required placeholder="Enter your password" value={pw} onChange={(e) => setPw(e.target.value)} />
              <button type="button" className="eye" onClick={() => setShow(!show)} aria-label="Show or hide password">{show ? <EyeOff size={16} /> : <Eye size={16} />}</button>
            </div>
          </label>
          {err && <div className="alert bad">{err}</div>}
          <button className="btn p big" disabled={busy}>{busy ? 'Signing in…' : <>Sign in <ArrowRight size={16} /></>}</button>

          {isDemo && (
            <div className="demo-box">
              <div className="dh"><span className="dot" /> Demo mode · click a role to fill in</div>
              <div className="dchips">
                {DEMO.map((d) => (
                  <button type="button" key={d.email} className={`dc ${d.color}`} onClick={() => { setEmail(d.email); setPw('demo1234'); setErr(null) }}>{d.label}</button>
                ))}
              </div>
              <small>Password for all: <b>demo1234</b></small>
            </div>
          )}

          {!isDemo && QUICK.length > 0 && (
            <div className="demo-box">
              <div className="dh"><span className="dot" /> Quick fill · click a role to fill in</div>
              <div className="dchips">
                {QUICK.map((d) => (
                  <button type="button" key={d.email} className={`dc ${d.color}`} onClick={() => { setEmail(d.email); setPw(d.pw); setErr(null) }}>{d.label}</button>
                ))}
              </div>
              {!QUICK.some((d) => d.pw) && <small>Then type your password.</small>}
            </div>
          )}
        </form>
        <small className="foot-m">© B2B LoadMate · Staff access only · <Link to="/privacy-policy">Privacy Policy</Link> · <Link to="/contact">Contact us</Link></small>
      </section>

      <Link to="/help" className="help-fab"><i><BookOpen size={17} /></i>How to use</Link>
    </div>
  )
}
