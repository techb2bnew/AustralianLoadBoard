import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { Staff, StaffRole } from './types'
import { clearStore, refresh, setActor, startRealtime } from './store'
import { isDemo, supabase } from '../supabase/client'

export const STAFF_ROLE_LABEL: Record<StaffRole, string> = { super_admin: 'Super Admin', support: 'Support & Verification', finance: 'Finance' }

const DEMO_USERS: Record<string, Staff> = {
  'admin@loadboard.test': { id: 's1', name: 'Arun Sharma', email: 'admin@loadboard.test', role: 'super_admin' },
  'support@loadboard.test': { id: 's2', name: 'Maya Patel', email: 'support@loadboard.test', role: 'support' },
  'finance@loadboard.test': { id: 's3', name: 'Noah Reid', email: 'finance@loadboard.test', role: 'finance' },
}

interface Ctx { user: Staff | null; ready: boolean; signIn: (email: string, password: string) => Promise<string | null>; signOut: () => void }
const AuthCtx = createContext<Ctx>(null!)
export const useAuth = () => useContext(AuthCtx)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<Staff | null>(() => {
    if (!isDemo) return null
    try { const u = JSON.parse(sessionStorage.getItem('alb-staff') ?? 'null') as Staff | null; if (u) setActor(u.name); return u } catch { return null }
  })
  const [ready, setReady] = useState(isDemo)

  /** Looks the signed-in auth user up in the staff table. Not in the table = not an admin. */
  async function loadStaff(uid: string): Promise<boolean> {
    const { data } = await supabase!.from('staff').select('id,name,email,role').eq('id', uid).maybeSingle()
    if (!data) return false
    setActor(data.name); setUser(data as Staff); await refresh(); startRealtime()
    return true
  }

  useEffect(() => {
    if (!supabase) return
    supabase.auth.getSession().then(async ({ data }) => {
      if (data.session) { if (!(await loadStaff(data.session.user.id))) await supabase!.auth.signOut() }
      setReady(true)
    })
    const { data: sub } = supabase.auth.onAuthStateChange((event) => { if (event === 'SIGNED_OUT') { setUser(null); clearStore() } })
    return () => sub.subscription.unsubscribe()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function signIn(email: string, password: string) {
    if (supabase) {
      const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
      if (error || !data.user) return 'Wrong email or password.'
      if (!(await loadStaff(data.user.id))) { await supabase.auth.signOut(); return 'This account is not an admin staff account.' }
      return null
    }
    const u = DEMO_USERS[email.trim().toLowerCase()]
    if (!u || password !== 'demo1234') return 'Wrong email or password.'
    setActor(u.name); sessionStorage.setItem('alb-staff', JSON.stringify(u)); setUser(u); return null
  }
  function signOut() {
    if (supabase) { supabase.auth.signOut(); return }
    sessionStorage.removeItem('alb-staff'); setUser(null)
  }
  return <AuthCtx.Provider value={{ user, ready, signIn, signOut }}>{children}</AuthCtx.Provider>
}

/** Which modules each staff role may open. */
export const ACCESS: Record<StaffRole, string[]> = {
  super_admin: ['dashboard', 'verification', 'users', 'loads', 'bookings', 'categories', 'reports', 'staff', 'settings', 'audit'],
  support: ['dashboard', 'verification', 'users', 'loads', 'bookings', 'reports'],
  finance: ['dashboard'],
}
