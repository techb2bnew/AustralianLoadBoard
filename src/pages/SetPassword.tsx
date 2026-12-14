import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { KeyRound } from 'lucide-react'
import { supabase, isDemo } from '../supabase/client'

/** Opened from the password link a Super Admin shares. Supabase signs the person in from the link; here they choose a password. */
export default function SetPassword() {
  const nav = useNavigate()
  const [ready, setReady] = useState(false)
  const [pw, setPw] = useState(''); const [pw2, setPw2] = useState('')
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!supabase) return
    let alive = true
    const check = () => supabase!.auth.getSession().then(({ data }) => { if (alive && data.session) setReady(true) })
    check()
    const { data: sub } = supabase.auth.onAuthStateChange((ev) => { if (ev === 'PASSWORD_RECOVERY' || ev === 'SIGNED_IN') check() })
    const t = setTimeout(check, 1200)
    return () => { alive = false; clearTimeout(t); sub.subscription.unsubscribe() }
  }, [])

  async function save(e: React.FormEvent) {
    e.preventDefault(); setErr('')
    if (pw.length < 8) return setErr('Use at least 8 characters.')
    if (pw !== pw2) return setErr('The two passwords do not match.')
    setBusy(true)
    const { error } = await supabase!.auth.updateUser({ password: pw })
    setBusy(false)
    if (error) return setErr(error.message)
    await supabase!.auth.signOut()
    nav('/login', { replace: true })
  }

  return (
    <div className="boot" style={{ background: 'var(--soft)' }}>
      <form className="card" style={{ width: 'min(400px,92vw)', display: 'flex', flexDirection: 'column', gap: 14 }} onSubmit={save}>
        <div className="tic teal" style={{ width: 44, height: 44 }}><KeyRound size={20} /></div>
        <h2 style={{ margin: 0 }}>Choose your password</h2>
        {isDemo ? <div className="alert warn">Demo mode: this page works only with a real Supabase project.</div>
          : !ready ? <div className="alert warn">Checking your link… If this stays here, the link has expired. Ask your Super Admin for a new one.</div> : (
          <>
            <label className="f">New password<input type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} /></label>
            <label className="f">Repeat password<input type="password" autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} /></label>
            {err && <div className="alert bad">{err}</div>}
            <button className="btn p" disabled={busy} style={{ justifyContent: 'center' }}>{busy ? 'Saving…' : 'Save and go to sign in'}</button>
          </>)}
      </form>
    </div>
  )
}
