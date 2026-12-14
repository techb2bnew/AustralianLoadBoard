import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { actions, useStore } from '../lib/store'
import { ago, dt } from '../lib/format'
import { useSelId } from '../lib/useSelId'
import { useFeedback } from '../components/Feedback'
import { Badge, Drawer, Person } from '../components/ui'
import { Pager, usePaged } from '../components/Pager'

export default function Reports() {
  const { confirm, toast } = useFeedback()
  const reports = useStore((s) => s.reports)
  const [selId, setSel] = useSelId()
  const sel = reports.find((r) => r.id === selId)
  const { rows, pager } = usePaged(reports)

  async function resolve(id: string) {
    if (await confirm({ title: `Resolve report ${id}?`, message: 'Mark this complaint as handled.', confirmLabel: 'Mark resolved', tone: 'good' })) {
      if (await actions.resolveReport(id)) toast(`${id} resolved`)
    }
  }
  return (
    <>
      <div className="card tw"><table>
        <thead><tr><th>Report</th><th>Against</th><th>Reported by</th><th>Reason</th><th>When</th><th>Status</th><th /></tr></thead>
        <tbody>{rows.map((r) => (
          <tr key={r.id} className="click" onClick={() => setSel(r.id)}><td><b>{r.id}</b></td><td><Person name={r.against} /></td><td>{r.by}</td><td>{r.reason}</td><td>{ago(r.date)}</td>
            <td><Badge tone={r.status === 'open' ? 'amber' : 'good'}>{r.status}</Badge></td>
            <td>{r.status === 'open' && <button className="btn sm" onClick={(e) => { e.stopPropagation(); resolve(r.id) }}>Mark resolved</button>}</td></tr>))}</tbody>
      </table><Pager {...pager} /></div>

      {sel && (
        <Drawer onClose={() => setSel(null)}>
          <div><h2>Report {sel.id}</h2><div style={{ marginTop: 6 }}><Badge tone={sel.status === 'open' ? 'amber' : 'good'}>{sel.status}</Badge></div></div>
          <div className="alert warn" style={{ fontSize: 14 }}>{sel.reason}</div>
          <dl className="kv">
            <dt>Reported</dt><dd>{dt(sel.date)}</dd>
            <dt>Reported by</dt><dd>{sel.byId ? <Link className="lnk" to={`/users?id=${sel.byId}`}>{sel.by}</Link> : sel.by}</dd>
            <dt>Against</dt><dd>{sel.againstId ? <Link className="lnk" to={`/users?id=${sel.againstId}`}>{sel.against} <ArrowRight size={14} /></Link> : sel.against}</dd>
            <dt>Load</dt><dd>{sel.loadId ? <Link className="lnk" to={`/loads?id=${sel.loadId}`}>{sel.loadId} <ArrowRight size={14} /></Link> : 'Not linked to a load'}</dd>
          </dl>
          {sel.status === 'open' && <button className="btn g" onClick={() => resolve(sel.id)}>Mark resolved</button>}
        </Drawer>)}
    </>
  )
}
