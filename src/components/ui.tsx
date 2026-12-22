import { useAvatar } from './useAvatar'
import type { ReactNode } from 'react'
import { X } from 'lucide-react'
import type { AccountStatus, AppRole } from '../lib/types'

export const Badge = ({ tone, children }: { tone: string; children: ReactNode }) => <span className={`b ${tone}`}>{children}</span>

export const statusTone: Record<AccountStatus, string> = { pending: 'amber', verified: 'good', rejected: 'bad', suspended: 'grey' }
export const StatusBadge = ({ s }: { s: AccountStatus }) => <Badge tone={statusTone[s]}>{s[0].toUpperCase() + s.slice(1)}</Badge>

export const roleTone: Record<AppRole, string> = { sender: 'teal', broker: 'violet', carrier: 'amber', driver: 'good' }

export function Stat({ tone, n, l, s, icon }: { tone: string; n: ReactNode; l: string; s?: string; icon?: ReactNode }) {
  return <div className={`stat ${tone}`}>{icon && <span className="si">{icon}</span>}<div className="n">{n}</div><div className="l">{l}</div>{s && <div className="s">{s}</div>}</div>
}

export function Drawer({ onClose, children }: { onClose: () => void; children: ReactNode }) {
  return (
    <div className="ov" onClick={onClose}>
      <aside className="drawer" onClick={(e) => e.stopPropagation()}>
        <button className="btn sm" style={{ alignSelf: 'flex-end' }} onClick={onClose}><X size={14} /> Close</button>
        {children}
      </aside>
    </div>
  )
}

export function Toggle({ on, onChange }: { on: boolean; onChange: () => void }) {
  return <button className={`tg ${on ? 'on' : ''}`} onClick={onChange} role="switch" aria-checked={on} />
}

export const Empty = ({ children }: { children: ReactNode }) => <div className="empty">{children}</div>

const AV = ['#0E7490', '#6D28D9', '#D97706', '#15803D', '#B91C1C', '#0369A1']
export function Avatar({ name, size = 36, id }: { name: string; size?: number; id?: string }) {
  const photo = useAvatar(id)
  if (photo) return <img className="av" src={photo} alt="" style={{ width: size, height: size, objectFit: 'cover' }} />
  const i = [...name].reduce((s, c) => s + c.charCodeAt(0), 0) % AV.length
  const ini = name.split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase()
  return <span className="av" style={{ width: size, height: size, background: AV[i], fontSize: size * 0.38 }}>{ini}</span>
}

export function Person({ name, sub, id }: { name: string; sub?: string; id?: string }) {
  return <div className="person"><Avatar name={name} id={id} /><div><b>{name}</b>{sub && <small>{sub}</small>}</div></div>
}

export function Donut({ parts }: { parts: { n: number; color: string; label: string }[] }) {
  const total = parts.reduce((s, p) => s + p.n, 0) || 1
  let acc = 0
  const R = 42, C = 2 * Math.PI * R
  return (
    <div className="donut">
      <svg viewBox="0 0 100 100" width="132" height="132">
        <circle cx="50" cy="50" r={R} fill="none" stroke="#EEF0F4" strokeWidth="14" />
        {parts.map((p) => { const len = (p.n / total) * C; const el = <circle key={p.label} cx="50" cy="50" r={R} fill="none" stroke={p.color} strokeWidth="14" strokeDasharray={`${len} ${C - len}`} strokeDashoffset={-acc} transform="rotate(-90 50 50)" />; acc += len; return el })}
        <text x="50" y="48" textAnchor="middle" fontSize="18" fontWeight="800" fill="#141922">{total}</text>
        <text x="50" y="62" textAnchor="middle" fontSize="8" fill="#586070">accounts</text>
      </svg>
      <ul>{parts.map((p) => <li key={p.label}><i style={{ background: p.color }} />{p.label}<b>{p.n}</b></li>)}</ul>
    </div>
  )
}
