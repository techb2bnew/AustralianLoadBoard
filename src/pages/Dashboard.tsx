import { Link } from 'react-router-dom'
import { ArrowRight, Wallet, Clock, BadgeCheck, PackageSearch, Truck, Check, X, Ban, Trash2, Settings2, Tags, Flag, ShieldCheck } from 'lucide-react'
import { useAuth } from '../lib/auth'
import { ROLE_LABEL, useStore } from '../lib/store'
import { ago, d as fmtDate } from '../lib/format'
import { expiringSoon } from '../lib/expiry'
import { Avatar, Badge, Donut, Stat, roleTone } from '../components/ui'

const ROLE_COLOR = { sender: '#0E7490', broker: '#6D28D9', carrier: '#D97706', driver: '#15803D' }
const actIcon = (a: string) => a.startsWith('Approved') ? [Check, 'good'] : a.startsWith('Rejected') ? [X, 'bad'] : a.startsWith('Suspended') ? [Ban, 'grey'] : a.includes('load') ? [Trash2, 'bad'] : a.includes('ategory') ? [Tags, 'amber'] : a.includes('report') ? [Flag, 'good'] : [Settings2, 'teal']

export default function Dashboard() {
  const { user } = useAuth()
  const accounts = useStore((s) => s.accounts)
  const loads = useStore((s) => s.loads)
  const bookings = useStore((s) => s.bookings)
  const reports = useStore((s) => s.reports)
  const audit = useStore((s) => s.audit)
  const warnDays = useStore((s) => s.settings.expiry_warning_days)
  const expiring = expiringSoon(accounts, warnDays)
  const by = (st: string) => accounts.filter((a) => a.status === st).length
  const queue = accounts.filter((a) => a.status === 'pending')
  const roles = (Object.keys(ROLE_LABEL) as (keyof typeof ROLE_LABEL)[]).map((r) => ({ r, n: accounts.filter((a) => a.role === r).length }))
  const max = Math.max(...roles.map((x) => x.n), 1)
  const hr = new Date().getHours()
  const hello = hr < 12 ? 'Good morning' : hr < 17 ? 'Good afternoon' : 'Good evening'

  if (user?.role === 'finance') return (
    <div className="card ph"><div className="ic"><Wallet size={30} /></div><h3>Finance is coming later</h3>
      <p style={{ color: 'var(--muted)', maxWidth: 420 }}>Payments, invoices and commission are not part of this version. This area will be planned once the project starts.</p></div>
  )

  return (
    <>
      <div className="welcome">
        <div><h2>{hello}, {user?.name.split(' ')[0]} 👋</h2>
          <p>{by('pending') > 0 ? `${by('pending')} accounts are waiting for your review.` : 'Everything is up to date.'}</p></div>
        {by('pending') > 0 && <Link to="/verification" className="btn p">Review queue <ArrowRight size={16} /></Link>}
      </div>

      <div className="grid4">
        <Stat tone="amber" icon={<Clock size={20} />} n={by('pending')} l="Waiting for review" s="New sign-ups in the queue" />
        <Stat tone="good" icon={<BadgeCheck size={20} />} n={by('verified')} l="Verified accounts" s="Can post and book" />
        <Stat tone="teal" icon={<PackageSearch size={20} />} n={loads.filter((l) => l.status === 'open').length} l="Open loads" s="Available to book" />
        <Stat tone="violet" icon={<Truck size={20} />} n={bookings.filter((b) => b.step < 5).length} l="Active jobs" s="Not yet delivered" />
      </div>

      <div className="grid2">
        <div className="card">
          <div className="ch"><h3>Verification queue</h3><Link to="/verification" className="lnk">View all <ArrowRight size={14} /></Link></div>
          {queue.length === 0 ? <div className="empty">No one is waiting.</div> : queue.slice(0, 4).map((a) => (
            <div className="qrow" key={a.id}><Avatar id={a.id} name={a.name} />
              <div className="qm"><b>{a.name}</b><small>{a.business}</small></div>
              <Badge tone={roleTone[a.role]}>{ROLE_LABEL[a.role]}</Badge><span className="qt">{ago(a.submitted)}</span></div>))}
        </div>
        <div className="card"><h3>Accounts</h3>
          <Donut parts={[{ n: by('verified'), color: '#15803D', label: 'Verified' }, { n: by('pending'), color: '#D97706', label: 'Pending' }, { n: by('rejected'), color: '#B91C1C', label: 'Rejected' }, { n: by('suspended'), color: '#9aa4b6', label: 'Suspended' }]} />
        </div>
      </div>

      <div className="grid2">
        <div className="card"><h3>Recent activity</h3>
          <div className="tl">{audit.slice(0, 5).map((e) => { const [I, t] = actIcon(e.action) as [typeof Check, string]; return (
            <div className="tli" key={e.id}><span className={`tlic ${t}`}><I size={14} /></span>
              <div><b>{e.action}</b> {e.target}<small>{e.actor} · {ago(e.at)}</small></div></div>) })}</div>
        </div>
        <div className="card"><h3>Accounts by role</h3>
          {roles.map(({ r, n }) => <div className="bar" key={r}><span>{ROLE_LABEL[r]}</span><div><em style={{ width: `${(n / max) * 100}%`, background: ROLE_COLOR[r] }} /></div><b>{n}</b></div>)}
          <h3 style={{ margin: '18px 0 10px' }}>Needs attention</h3>
          <Link to="/verification" className="alert warn att"><ShieldCheck size={16} /> {by('pending')} accounts waiting for verification</Link>
          {expiring.length > 0 && <Link to="/dashboard#expiring" className="alert warn att"><Clock size={16} /> {expiring.length} licences or documents expiring soon</Link>}
          <Link to="/reports" className="alert bad att"><Flag size={16} /> {reports.filter((r) => r.status === 'open').length} open reports from users</Link>
        </div>
      </div>

      {expiring.length > 0 && (
        <div className="card" id="expiring"><h3>Expiring soon ({expiring.length})</h3>
          <div className="exl">{expiring.slice(0, 8).map((e) => (
            <Link to={`/users?id=${e.accountId}`} className="exr" key={e.key}>
              <Avatar name={e.name} size={32} />
              <div className="qm"><b>{e.name}</b><small>{e.what} · {fmtDate(e.date)}</small></div>
              <Badge tone={e.days < 0 ? 'bad' : e.days <= 7 ? 'amber' : 'grey'}>{e.days < 0 ? `Expired ${-e.days} d ago` : e.days === 0 ? 'Today' : `${e.days} d left`}</Badge>
            </Link>))}</div>
          {expiring.length > 8 && <p style={{ color: 'var(--muted)', fontSize: 13, margin: '10px 0 0' }}>and {expiring.length - 8} more. Users get an in-app notification {warnDays} days before.</p>}
        </div>)}
    </>
  )
}
