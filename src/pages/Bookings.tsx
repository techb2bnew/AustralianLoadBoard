import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Check } from 'lucide-react'
import { actions, useStore } from '../lib/store'
import { JOB_STEPS } from '../lib/types'
import { dt } from '../lib/format'
import { useSelId } from '../lib/useSelId'
import { Badge, Drawer, Person } from '../components/ui'
import { Pager, usePaged } from '../components/Pager'

export default function Bookings() {
  const bookings = useStore((s) => s.bookings)
  const [selId, setSel] = useSelId()
  const sel = bookings.find((b) => b.id === selId)
  const { rows, pager } = usePaged(bookings)
  const [proof, setProof] = useState<Awaited<ReturnType<typeof actions.proofFor>>>(null)
  useEffect(() => {
    setProof(null)
    if (sel && sel.step >= 5) actions.proofFor(sel.id).then(setProof)
  }, [sel?.id, sel?.step])
  return (
    <>
      <div className="card tw"><table>
        <thead><tr><th>Booking</th><th>Route</th><th>Transport company</th><th>Driver</th><th>Progress</th><th>Step</th></tr></thead>
        <tbody>{rows.map((b) => (
          <tr key={b.id} className="click" onClick={() => setSel(b.id)}><td><b>{b.id}</b><small>{b.loadId}</small></td><td>{b.route}</td><td>{b.carrier}</td><td><Person name={b.driver} /></td>
            <td><div className="steps">{JOB_STEPS.map((_, i) => <i key={i} className={i <= b.step ? 'on' : ''} />)}</div></td>
            <td><Badge tone={b.step === 5 ? 'good' : 'teal'}>{JOB_STEPS[b.step]}</Badge></td></tr>))}</tbody>
      </table><Pager {...pager} /></div>

      {sel && (
        <Drawer onClose={() => setSel(null)}>
          <div><h2>Booking {sel.id}</h2><div style={{ marginTop: 6 }}><Badge tone={sel.step === 5 ? 'good' : 'teal'}>{JOB_STEPS[sel.step]}</Badge></div></div>
          <dl className="kv">
            <dt>Load</dt><dd><Link className="lnk" to={`/loads?id=${sel.loadId}`}>{sel.loadId} <ArrowRight size={14} /></Link></dd>
            <dt>Route</dt><dd>{sel.route}</dd>
            <dt>Transport co.</dt><dd>{sel.carrier}</dd>
            <dt>Driver</dt><dd>{sel.driver}</dd>
            {sel.rate != null && <><dt>Agreed rate</dt><dd>${sel.rate.toLocaleString('en-AU')}</dd></>}
            <dt>Booked</dt><dd>{dt(sel.createdAt)}</dd>
          </dl>
          {proof && (
            <div className="card" style={{ background: 'var(--soft)', border: 0 }}>
              <b>Proof of delivery</b>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', margin: '10px 0' }}>
                {proof.urls.map((u) => <a key={u} href={u} target="_blank" rel="noreferrer"><img src={u} alt="Delivery" style={{ width: 96, height: 96, objectFit: 'cover', borderRadius: 10 }} /></a>)}
              </div>
              <dl className="kv"><dt>Received by</dt><dd>{proof.receiver}</dd>{proof.note && <><dt>Note</dt><dd>{proof.note}</dd></>}<dt>Submitted</dt><dd>{dt(proof.at)}</dd></dl>
            </div>)}
          <div><b style={{ fontSize: 13 }}>Job timeline</b>
            <div className="timeline">{JOB_STEPS.map((name, i) => {
              const done = i <= sel.step; const e = sel.events?.find((x) => x.step === i)
              return (<div className={`tstep ${done ? 'done' : ''}`} key={name}>
                <span className="tdot">{done && <Check size={12} />}</span>
                <div><b>{name}</b><small>{done ? (e ? dt(e.at) : 'Done') : 'Waiting'}{e?.note ? ` · ${e.note}` : ''}</small></div></div>)
            })}</div></div>
        </Drawer>)}
    </>
  )
}
