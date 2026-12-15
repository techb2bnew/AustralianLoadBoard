import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { actions, useStore } from '../lib/store'
import { d, dt, money } from '../lib/format'
import { Pager, usePaged } from '../components/Pager'
import { JOB_STEPS } from '../lib/types'
import { useSelId } from '../lib/useSelId'
import { useFeedback } from '../components/Feedback'
import { Badge, Drawer, Empty } from '../components/ui'

type Tab = 'all' | 'open' | 'booked' | 'closed' | 'removed'
const TABS: { key: Tab; label: string }[] = [{ key: 'all', label: 'All' }, { key: 'open', label: 'Open' }, { key: 'booked', label: 'Booked' }, { key: 'closed', label: 'Closed' }, { key: 'removed', label: 'Removed' }]
const tone = { open: 'good', booked: 'teal', closed: 'grey', removed: 'bad' } as const

export default function Loads() {
  const { confirm, toast } = useFeedback()
  const loads = useStore((s) => s.loads)
  const bookings = useStore((s) => s.bookings)
  const cats = useStore((s) => s.categories)
  const [selId, setSel] = useSelId()
  const special = new Set(cats.filter((c) => c.special).map((c) => c.name))
  const sel = loads.find((l) => l.id === selId)
  const [tab, setTab] = useState<Tab>('all')
  const shown = tab === 'all' ? loads : loads.filter((l) => l.status === tab)
  const count = (t: Tab) => (t === 'all' ? loads.length : loads.filter((l) => l.status === t).length)
  const { rows, pager } = usePaged(shown, tab)
  const childOf = (id: string) => loads.find((l) => l.parentId === id)
  const booking = sel && bookings.find((b) => b.loadId === sel.id)

  async function remove(id: string, status: string) {
    if (await confirm({ title: `Remove load ${id}?`, message: status === 'booked' ? 'This load is already booked. Removing it will affect the job.' : 'It will disappear from the load board.', confirmLabel: 'Remove', tone: 'danger' })) {
      if (await actions.removeLoad(id)) toast(`${id} removed`, 'bad')
    }
  }

  return (
    <>
      <div className="card">
        <div className="pills">{TABS.map((t) => (
          <button key={t.key} className={`pill2 ${tab === t.key ? 'on' : ''}`} onClick={() => setTab(t.key)}>{t.label}<span>{count(t.key)}</span></button>))}</div>
        {shown.length === 0 ? <Empty>No {tab} loads.</Empty> : <div className="tw"><table>
        <thead><tr><th>Load</th><th>Category</th><th>Route</th><th>Pickup</th><th>Rate</th><th>Posted by</th><th>Status</th><th /></tr></thead>
        <tbody>{rows.map((l) => (
          <tr key={l.id} className="click" onClick={() => setSel(l.id)}><td><b className="lid">{l.id}</b>{l.parentId ? <small>Passed on from {l.parentId}</small> : childOf(l.id) ? <small>Passed on as {childOf(l.id)!.id}</small> : null}</td>
            <td>{l.category} {special.has(l.category) && <Badge tone="amber">Special</Badge>}</td>
            <td><div className="rt"><span>{l.from}</span><ArrowRight size={14} /><span>{l.to}</span></div></td><td className="nw">{d(l.pickup)}</td>
            <td className="nw"><b>{money(l.rate, l.rateType)}</b><small>{l.negotiable ? 'Negotiable' : 'Fixed'}</small></td>
            <td>{l.poster}</td><td><Badge tone={tone[l.status]}>{l.status}</Badge></td>
            <td>{(l.status === 'open' || l.status === 'booked') && <button className="btn sm d ghost" onClick={(e) => { e.stopPropagation(); remove(l.id, l.status) }}>Remove</button>}</td></tr>))}</tbody>
      </table><Pager {...pager} /></div>}
      </div>

      {sel && (
        <Drawer onClose={() => setSel(null)}>
          <div><h2>Load {sel.id}</h2><div style={{ display: 'flex', gap: 6, marginTop: 6 }}><Badge tone={tone[sel.status]}>{sel.status}</Badge>
            <Badge tone="teal">{sel.category}</Badge>{special.has(sel.category) && <Badge tone="amber">Special handling</Badge>}</div></div>
          <div className="routebox"><div><small>From</small><b>{sel.from}</b></div><ArrowRight size={18} /><div><small>To</small><b>{sel.to}</b></div></div>
          <dl className="kv">
            <dt>Pickup</dt><dd>{d(sel.pickup)}</dd>
            <dt>Delivery</dt><dd>{d(sel.deliveryDate)}</dd>
            <dt>Truck type</dt><dd>{sel.truckType ?? 'Any'}</dd>
            {sel.weightKg != null && <><dt>Weight</dt><dd>{sel.weightKg.toLocaleString('en-AU')} kg</dd></>}
            {sel.pallets != null && <><dt>Pallets</dt><dd>{sel.pallets}</dd></>}
            {sel.litres != null && <><dt>Volume</dt><dd>{sel.litres.toLocaleString('en-AU')} L</dd></>}
            <dt>Rate</dt><dd>{money(sel.rate, sel.rateType)} · {sel.negotiable ? 'Negotiable' : 'Fixed'}</dd>
            <dt>Posted by</dt><dd>{sel.posterId ? <Link className="lnk" to={`/users?id=${sel.posterId}`}>{sel.poster}</Link> : sel.poster}</dd>
            <dt>Posted</dt><dd>{dt(sel.createdAt)}</dd>
            {sel.parentId && <><dt>Passed on from</dt><dd><a className="lnk" onClick={() => setSel(sel.parentId!)}>{sel.parentId}</a> (the sender's load)</dd></>}
            {childOf(sel.id) && <><dt>Passed on as</dt><dd><a className="lnk" onClick={() => setSel(childOf(sel.id)!.id)}>{childOf(sel.id)!.id}</a> (the broker's load to carriers)</dd></>}
            {sel.notes && <><dt>Notes</dt><dd>{sel.notes}</dd></>}
          </dl>
          {booking ? (
            <div className="card" style={{ background: 'var(--soft)', border: 0 }}>
              <b>Booked · {booking.id}</b>
              <dl className="kv" style={{ marginTop: 8 }}><dt>Transport co.</dt><dd>{booking.carrier}</dd><dt>Driver</dt><dd>{booking.driver}</dd>
                <dt>Job step</dt><dd><Badge tone={booking.step === 5 ? 'good' : 'teal'}>{JOB_STEPS[booking.step]}</Badge></dd></dl>
              <Link className="lnk" to={`/bookings?id=${booking.id}`}>Open booking <ArrowRight size={14} /></Link>
            </div>
          ) : <div className="alert warn">Not booked yet.</div>}
          {(sel.status === 'open' || sel.status === 'booked') && <button className="btn d" onClick={() => remove(sel.id, sel.status)}>Remove load</button>}
        </Drawer>)}
    </>
  )
}
