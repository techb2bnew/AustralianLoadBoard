import { useEffect, useState } from 'react'
import { actions, ROLE_LABEL, useStore } from '../lib/store'
import { useAuth } from '../lib/auth'
import { formatAbn } from '../lib/abn'
import { TRUCK_LABEL, stateName } from '../lib/types'
import { useFeedback } from '../components/Feedback'
import { Avatar, Badge, Drawer, Empty, Person, roleTone, StatusBadge } from '../components/ui'
import { useSelId } from '../lib/useSelId'
import { DocList } from '../components/Docs'
import { Pager, usePaged } from '../components/Pager'

export default function Users() {
  // New sign-ups wait in Verification. This page lists only people who were approved (verified, or suspended later).
  const all = useStore((s) => s.accounts)
  const accounts = all.filter((a) => a.status === 'verified' || a.status === 'suspended')
  const { user } = useAuth()
  const { confirm, toast } = useFeedback()
  const [q, setQ] = useState('')
  const [role, setRole] = useState('all')
  const [st, setSt] = useState('all')
  const [selId, setSelId] = useSelId()
  const filtered = accounts.filter((a) => (role === 'all' || a.role === role) && (st === 'all' || a.status === st) &&
    (a.name + a.business + a.email + a.abn).toLowerCase().includes(q.toLowerCase()))
  const { rows, pager } = usePaged(filtered, `${q}|${role}|${st}`)
  const live = selId ? accounts.find((a) => a.id === selId) : undefined
  const [photo, setPhoto] = useState<string | null>(null)
  useEffect(() => {
    setPhoto(null)
    if (live) actions.avatarUrl(live.id).then(setPhoto)
  }, [live?.id])
  return (
    <div className="card">
      <div className="tools" style={{ marginBottom: 14 }}>
        <input placeholder="Search name, business, email or ABN" value={q} onChange={(e) => setQ(e.target.value)} />
        <select value={role} onChange={(e) => setRole(e.target.value)}><option value="all">All roles</option>{Object.entries(ROLE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
      </div>
      <div className="pills">{['all', 'verified', 'suspended'].map((s) => (
        <button key={s} className={`pill2 ${st === s ? 'on' : ''}`} onClick={() => setSt(s)}>{s === 'all' ? 'All' : s[0].toUpperCase() + s.slice(1)}<span>{s === 'all' ? accounts.length : accounts.filter((a) => a.status === s).length}</span></button>))}</div>
      {filtered.length === 0 ? <Empty>No accounts match.</Empty> : (
        <div className="tw"><table>
          <thead><tr><th>Name</th><th>Role</th><th>Business</th><th>State</th><th>Status</th></tr></thead>
          <tbody>{rows.map((a) => (
            <tr key={a.id} className="click" onClick={() => setSelId(a.id)}>
              <td><Person id={a.id} name={a.name} sub={a.email} /></td><td><Badge tone={roleTone[a.role]}>{ROLE_LABEL[a.role]}</Badge></td>
              <td>{a.business || '—'}{a.abn ? <small>{formatAbn(a.abn)}</small> : null}</td><td>{stateName(a.state)}</td><td><StatusBadge s={a.status} /></td>
            </tr>))}</tbody>
        </table><Pager {...pager} /></div>)}
      {live && (
        <Drawer onClose={() => setSelId(null)}>
          <div className="dhead">{photo ? <img src={photo} alt="" style={{ width: 56, height: 56, borderRadius: 16, objectFit: 'cover' }} /> : <Avatar name={live.name} size={56} />}<div><h2>{live.name}</h2><div style={{ display: 'flex', gap: 6, marginTop: 4 }}><Badge tone={roleTone[live.role]}>{ROLE_LABEL[live.role]}</Badge><StatusBadge s={live.status} /></div></div></div>
          <dl className="kv"><dt>Business</dt><dd>{live.business || '—'}</dd><dt>ABN</dt><dd>{live.abn ? formatAbn(live.abn) : '—'}</dd><dt>Email</dt><dd>{live.email}</dd><dt>Phone</dt><dd>{live.phone}</dd><dt>State</dt><dd>{stateName(live.state)}</dd>
            {live.role === 'carrier' && <><dt>Truck types</dt><dd>{live.truck_types?.length ? live.truck_types.map((t) => TRUCK_LABEL[t] ?? t).join(', ') : 'Not set'}</dd></>}
            {live.licence && <><dt>Licence</dt><dd>{live.licence.number} · {live.licence.cls} · exp {live.licence.expiry}</dd></>}
            {live.reason && <><dt>Note</dt><dd>{live.reason}</dd></>}</dl>
          <div><b style={{ fontSize: 13 }}>Documents</b><div style={{ marginTop: 8 }}><DocList account={live} /></div></div>
          <div style={{ display: 'flex', gap: 8 }}>
            {live.status === 'suspended'
              ? <button className="btn g" onClick={async () => { if (await confirm({ title: `Reinstate ${live.name}?`, message: 'They will be able to log in and work again.', confirmLabel: 'Reinstate', tone: 'good' })) { if (await actions.setAccountStatus(live.id, 'verified')) toast(`${live.name} reinstated`) } }}>Reinstate</button>
              : live.status === 'verified' && <button className="btn d" onClick={async () => { if (await confirm({ title: `Suspend ${live.name}?`, message: 'They will not be able to log in, post or book until reinstated.', confirmLabel: 'Suspend', tone: 'danger' })) { if (await actions.setAccountStatus(live.id, 'suspended', 'Suspended by staff')) toast(`${live.name} suspended`, 'bad') } }} disabled={user?.role === 'finance'}>Suspend</button>}
          </div>
        </Drawer>)}
    </div>
  )
}
