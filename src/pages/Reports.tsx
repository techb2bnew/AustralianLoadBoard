import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { actions, ROLE_LABEL, useStore } from '../lib/store'
import { ago, dt, money } from '../lib/format'
import { useSelId } from '../lib/useSelId'
import { useFeedback } from '../components/Feedback'
import { Badge, Drawer, Empty, Person, roleTone } from '../components/ui'
import { Pager, usePaged } from '../components/Pager'
import type { AppRole } from '../lib/types'

type Tab = 'open' | 'resolved' | 'all'
const roleName = (r?: AppRole) => (r ? ROLE_LABEL[r] : '')

export default function Reports() {
  const { confirm, toast } = useFeedback()
  const reports = useStore((s) => s.reports)
  const [selId, setSel] = useSelId()
  const [tab, setTab] = useState<Tab>('open')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const sel = reports.find((r) => r.id === selId)
  const count = (t: Tab) => (t === 'all' ? reports.length : reports.filter((r) => r.status === t).length)
  const shown = tab === 'all' ? reports : reports.filter((r) => r.status === tab)
  const { rows, pager } = usePaged(shown, tab)

  const close = () => { setSel(null); setNote('') }
  async function resolve(id: string) {
    setBusy(true)
    const ok = await actions.resolveReport(id, note)
    setBusy(false)
    if (ok) { toast(`${id} resolved`); setNote('') }
  }
  async function reopen(id: string) {
    if (await confirm({ title: `Reopen report ${id}?`, message: 'It goes back to Open and the note is cleared.', confirmLabel: 'Reopen', tone: 'danger' })) {
      if (await actions.reopenReport(id)) toast(`${id} reopened`)
    }
  }

  return (
    <>
      <div className="card">
        <div className="pills">
          {(['open', 'resolved', 'all'] as Tab[]).map((t) => (
            <button key={t} className={`pill2 ${tab === t ? 'on' : ''}`} onClick={() => setTab(t)}>{t === 'all' ? 'All' : t === 'open' ? 'Open' : 'Resolved'}<span>{count(t)}</span></button>))}
        </div>
        {shown.length === 0 ? <Empty>{tab === 'open' ? 'All caught up. No open reports.' : `No ${tab} reports.`}</Empty> : (
          <div className="tw"><table>
            <thead><tr><th>Report</th><th>Against</th><th>Reported by</th><th>Reason</th><th>When</th><th>Status</th><th /></tr></thead>
            <tbody>{rows.map((r) => (
              <tr key={r.id} className="click" onClick={() => setSel(r.id)}>
                <td><b>{r.id}</b>{r.loadId && <small>{r.loadId}</small>}</td>
                <td><Person id={r.againstId} name={r.against} sub={roleName(r.againstRole)} /></td>
                <td>{r.by}{r.byRole && <small>{roleName(r.byRole)}</small>}</td>
                <td>{r.reason}</td><td>{ago(r.date)}</td>
                <td><Badge tone={r.status === 'open' ? 'amber' : 'good'}>{r.status}</Badge></td>
                <td><button className="btn sm p">{r.status === 'open' ? 'Review' : 'View'}</button></td></tr>))}</tbody>
          </table><Pager {...pager} /></div>)}
      </div>

      {sel && (
        <Drawer onClose={close}>
          <div><h2>Report {sel.id}</h2><div style={{ marginTop: 6 }}><Badge tone={sel.status === 'open' ? 'amber' : 'good'}>{sel.status}</Badge></div></div>
          <div className="alert warn" style={{ fontSize: 14 }}>{sel.reason}</div>
          <dl className="kv">
            <dt>Reported</dt><dd>{dt(sel.date)}</dd>
            <dt>Reported by</dt><dd>{sel.byId ? <Link className="lnk" to={`/users?id=${sel.byId}`}>{sel.by}</Link> : sel.by} {sel.byRole && <Badge tone={roleTone[sel.byRole]}>{roleName(sel.byRole)}</Badge>}</dd>
            <dt>Against</dt><dd>{sel.againstId ? <Link className="lnk" to={`/users?id=${sel.againstId}`}>{sel.against} <ArrowRight size={14} /></Link> : sel.against} {sel.againstRole && <Badge tone={roleTone[sel.againstRole]}>{roleName(sel.againstRole)}</Badge>}</dd>
            <dt>Load</dt><dd>{sel.loadId ? <Link className="lnk" to={`/loads?id=${sel.loadId}`}>{sel.loadId} <ArrowRight size={14} /></Link> : 'Not linked to a load'}</dd>
            {sel.loadId && sel.loadFrom && <><dt>Route</dt><dd>{sel.loadFrom} <ArrowRight size={12} /> {sel.loadTo}</dd></>}
            {sel.loadId && sel.loadRate != null && <><dt>Rate</dt><dd>{money(sel.loadRate, sel.loadRateType ?? 'per load')}</dd></>}
            {sel.loadId && sel.loadStatus && <><dt>Load status</dt><dd><Badge tone={sel.loadStatus === 'open' ? 'good' : sel.loadStatus === 'booked' ? 'teal' : 'grey'}>{sel.loadStatus}</Badge></dd></>}
          </dl>

          {sel.status === 'open' ? (
            <>
              <label className="f">Your reply to the person who reported (they will see this in the app)
                <textarea rows={3} maxLength={500} value={note} placeholder="e.g. Thanks, we spoke to the carrier and the issue is sorted. Do not include private details of the other side." onChange={(e) => setNote(e.target.value)} />
              </label>
              <button className="btn g" disabled={busy} onClick={() => resolve(sel.id)}>Mark resolved</button>
            </>
          ) : (
            <div className="card" style={{ background: 'var(--soft)', border: 0 }}>
              <b>Resolved{sel.resolvedBy ? ` by ${sel.resolvedBy}` : ''}</b>
              <dl className="kv" style={{ marginTop: 8 }}>
                {sel.resolvedAt && <><dt>When</dt><dd>{dt(sel.resolvedAt)}</dd></>}
                <dt>Note</dt><dd>{sel.note || '—'}</dd>
              </dl>
              <button className="btn d ghost" onClick={() => reopen(sel.id)}>Reopen</button>
            </div>)}
        </Drawer>)}
    </>
  )
}
