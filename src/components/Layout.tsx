import { NavLink, Navigate, Outlet, useLocation } from 'react-router-dom'
import { LayoutDashboard, ShieldCheck, Users, PackageSearch, Truck, Tags, Flag, Settings, ScrollText, LogOut, Route, UserCog } from 'lucide-react'
import { ACCESS, STAFF_ROLE_LABEL, useAuth } from '../lib/auth'
import { useEffect, useState } from 'react'
import { setLiveListener, useStore } from '../lib/store'
import { isDemo } from '../supabase/client'
import { useFeedback } from './Feedback'

export const MODULES = [
  { key: 'dashboard', label: 'Dashboard', sub: 'Platform overview', icon: LayoutDashboard },
  { key: 'verification', label: 'Verification', sub: 'Approve or reject new sign-ups', icon: ShieldCheck },
  { key: 'users', label: 'Users & companies', sub: 'Every account on the platform', icon: Users },
  { key: 'loads', label: 'Loads', sub: 'All posted loads', icon: PackageSearch },
  { key: 'bookings', label: 'Bookings & jobs', sub: 'Jobs from booking to ePOD', icon: Truck },
  { key: 'categories', label: 'Load categories', sub: 'Types of freight', icon: Tags },
  { key: 'reports', label: 'Reports', sub: 'Complaints from users', icon: Flag },
  { key: 'staff', label: 'Staff', sub: 'Admin panel team and their roles', icon: UserCog },
  { key: 'settings', label: 'Settings', sub: 'Platform rules and switches', icon: Settings },
  { key: 'audit', label: 'Audit log', sub: 'Who did what, and when', icon: ScrollText },
] as const

export default function Layout() {
  const { user, ready, signOut } = useAuth()
  const { confirm, toast } = useFeedback()
  const loc = useLocation()
  const [live, setLive] = useState(false)
  useEffect(() => { setLiveListener(setLive); return () => setLiveListener(() => {}) }, [])
  const loaded = useStore((s) => s.loaded)
  const pending = useStore((s) => s.accounts.filter((a) => a.status === 'pending').length)
  if (!ready) return <div className="boot">Loading…</div>
  if (!user) return <Navigate to="/login" replace />
  const allowed = ACCESS[user.role]
  const key = loc.pathname.split('/')[1] || 'dashboard'
  const mod = MODULES.find((m) => m.key === key)
  if (mod && !allowed.includes(mod.key)) return <Navigate to="/dashboard" replace />

  return (
    <div className="shell">
      <nav className="side">
        <div className="brand"><i><Route size={18} /></i><span className="t">Load Board<small>Admin panel · Australia</small></span></div>
        {MODULES.filter((m) => allowed.includes(m.key)).map((m) => (
          <NavLink key={m.key} to={`/${m.key}`} className={({ isActive }) => `nav ${isActive ? 'on' : ''}`}>
            <m.icon size={18} /><span className="t">{m.label}</span>
            {m.key === 'verification' && pending > 0 && <span className="cnt">{pending}</span>}
          </NavLink>
        ))}
        <div className="sp" />
        <div className="me"><b>{user.name}</b><span className="t">{STAFF_ROLE_LABEL[user.role]}</span>
          <button onClick={async () => { if (await confirm({ title: 'Sign out?', message: 'You will need to sign in again to continue.', confirmLabel: 'Sign out', tone: 'primary' })) { signOut(); toast('Signed out', 'info') } }}><LogOut size={12} style={{ verticalAlign: -2 }} /> Sign out</button></div>
      </nav>
      <div className="main">
        <header className="top">
          <div><h1>{mod?.label}</h1><p>{mod?.sub}</p></div>
          {isDemo ? <span className="demo">Demo data · Supabase not connected</span> : <span className={`livep ${live ? 'on' : ''}`}><i />{live ? 'Live' : 'Connecting…'}</span>}
        </header>
        <main className="page">{loaded ? <Outlet /> : <div className="boot">Loading data…</div>}</main>
      </div>
    </div>
  )
}
