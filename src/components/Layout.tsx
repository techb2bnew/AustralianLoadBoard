import { NavLink, Navigate, Outlet, useLocation } from 'react-router-dom'
import { LayoutDashboard, ShieldCheck, Users, PackageSearch, Truck, Tags, Flag, Settings, ScrollText, LogOut, Route, UserCog, ChevronDown, Menu, BookOpen } from 'lucide-react'
import { ACCESS, STAFF_ROLE_LABEL, useAuth } from '../lib/auth'
import { useEffect, useRef, useState } from 'react'
import { useStore } from '../lib/store'
import { isDemo } from '../supabase/client'
import { useFeedback } from './Feedback'
import { Avatar } from './ui'
import Loader from './Loader'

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

export default function Layout({ children }: { children?: React.ReactNode }) {
  const { user, ready, signOut } = useAuth()
  const { confirm, toast } = useFeedback()
  const loc = useLocation()
  const [menu, setMenu] = useState(false)
  const [navOpen, setNavOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!menu) return
    const down = (e: MouseEvent) => { if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenu(false) }
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') setMenu(false) }
    document.addEventListener('mousedown', down); document.addEventListener('keydown', key)
    return () => { document.removeEventListener('mousedown', down); document.removeEventListener('keydown', key) }
  }, [menu])
  // the phone menu closes when you pick a page or press Escape
  useEffect(() => { setNavOpen(false) }, [loc.pathname])
  useEffect(() => {
    if (!navOpen) return
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') setNavOpen(false) }
    document.addEventListener('keydown', key)
    return () => document.removeEventListener('keydown', key)
  }, [navOpen])
  const loaded = useStore((s) => s.loaded)
  const pending = useStore((s) => s.accounts.filter((a) => a.status === 'pending').length)
  if (!ready) return <Loader full label="" />
  if (!user) return <Navigate to="/login" replace />
  const allowed = ACCESS[user.role]
  const key = loc.pathname.split('/')[1] || 'dashboard'
  const module = MODULES.find((m) => m.key === key)
  if (module && !allowed.includes(module.key)) return <Navigate to="/dashboard" replace />
  // the guide is open to every staff role, so it is not in MODULES
  const mod = key === 'help' ? { label: 'How to use', sub: 'A short guide to every page', icon: BookOpen } : module

  return (
    <div className="shell">
      <div className={`scrim ${navOpen ? 'open' : ''}`} onClick={() => setNavOpen(false)} aria-hidden="true" />
      <nav className={`side ${navOpen ? 'open' : ''}`} aria-label="Main menu">
        <div className="brand"><i><Route size={18} /></i><span className="t">B2B LoadMate<small>Admin panel · Australia</small></span></div>
        {MODULES.filter((m) => allowed.includes(m.key)).map((m) => (
          <NavLink key={m.key} to={`/${m.key}`} className={({ isActive }) => `nav ${isActive ? 'on' : ''}`}>
            <m.icon size={18} /><span className="t">{m.label}</span>
            {m.key === 'verification' && pending > 0 && <span className="cnt">{pending}</span>}
          </NavLink>
        ))}
        <NavLink to="/help" className={({ isActive }) => `nav ${isActive ? 'on' : ''}`}><BookOpen size={18} /><span className="t">How to use</span></NavLink>
        <div className="sp" />
        <div className="me"><b>{user.name}</b><span className="t">{STAFF_ROLE_LABEL[user.role]}</span>
          <button onClick={async () => { if (await confirm({ title: 'Sign out?', message: 'You will need to sign in again to continue.', confirmLabel: 'Sign out', tone: 'primary' })) { signOut(); toast('Signed out', 'info') } }}><LogOut size={12} style={{ verticalAlign: -2 }} /> Sign out</button></div>
      </nav>
      <div className="main">
        <header className="top">
          <div className="ttl"><button className="burger" onClick={() => setNavOpen(true)} aria-label="Open menu" aria-expanded={navOpen}><Menu size={20} /></button>{mod && <span className="ticon"><mod.icon size={20} /></span>}<div><h1>{mod?.label}</h1><p>{mod?.sub}</p></div></div>
          <div className="tright">
            {isDemo && <span className="demo">Demo data · Supabase not connected</span>}
            <div className="umenu" ref={menuRef}>
              <button title={user.name} className={`uchip ${menu ? 'open' : ''}`} onClick={() => setMenu((v) => !v)} aria-haspopup="menu" aria-expanded={menu}>
                <Avatar name={user.name} size={30} /><span><b>{user.name}</b><small>{STAFF_ROLE_LABEL[user.role]}</small></span><ChevronDown size={14} className="chev" />
              </button>
              {menu && (
                <div className="upop" role="menu">
                  <div className="uph"><Avatar name={user.name} size={36} /><div><b>{user.name}</b><small>{STAFF_ROLE_LABEL[user.role]}</small></div></div>
                  <button role="menuitem" className="uout" onClick={async () => { setMenu(false); if (await confirm({ title: 'Sign out?', message: 'You will need to sign in again to continue.', confirmLabel: 'Sign out', tone: 'primary' })) { signOut(); toast('Signed out', 'info') } }}><LogOut size={15} /> Sign out</button>
                </div>
              )}
            </div>
          </div>
        </header>
        <main className="page">{children ?? (loaded ? <Outlet /> : <Loader label="Loading your data" />)}</main>
      </div>
    </div>
  )
}
