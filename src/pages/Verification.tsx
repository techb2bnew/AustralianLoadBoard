import { useState } from 'react'
import { Check, X } from 'lucide-react'
import { actions, ROLE_LABEL, useStore } from '../lib/store'
import { formatAbn, abnChecksumValid } from '../lib/abn'
import { ago } from '../lib/format'
import { useFeedback } from '../components/Feedback'
import { Avatar, Badge, Drawer, Empty, Person, roleTone } from '../components/ui'
import { DocList } from '../components/Docs'
import { Pager, usePaged } from '../components/Pager'
import { DOC_KINDS, TRUCK_LABEL, stateName } from '../lib/types'
import type { Account } from '../lib/types'
import { AbnRegister } from '../components/AbnRegister'

const missingDocs = (a: Account, req: Record<string, string[]>) =>
  (req[a.role] ?? []).filter((k) => !(a.docItems ?? []).some((d) => d.kind === k && d.status !== 'rejected')).map((k) => DOC_KINDS.find((x) => x.kind === k)?.label ?? k)

export default function Verification() {
  const { confirm, toast } = useFeedback()
  const accounts = useStore((s) => s.accounts)
  const abnOn = useStore((s) => s.settings.abn_check_enabled)
  const required = useStore((s) => s.settings.required_documents)
  const [selId, setSelId] = useState<string | null>(null)
  const sel: Account | null = accounts.find((a) => a.id === selId) ?? null
  const [rejecting, setRejecting] = useState(false)
  const [reason, setReason] = useState('')
  const [tab, setTab] = useState<'pending' | 'rejected'>('pending')
  const waiting = accounts.filter((a) => a.status === 'pending')
  const rejectedList = accounts.filter((a) => a.status === 'rejected')
  const queue = tab === 'pending' ? waiting : rejectedList
  const { rows, pager } = usePaged(queue, tab)
  const close = () => { setSelId(null); setRejecting(false); setReason('') }

  return (
    <>
      <div className="card">
        <div className="pills">
          <button className={`pill2 ${tab === 'pending' ? 'on' : ''}`} onClick={() => setTab('pending')}>Waiting for review<span>{waiting.length}</span></button>
          <button className={`pill2 ${tab === 'rejected' ? 'on' : ''}`} onClick={() => setTab('rejected')}>Rejected<span>{rejectedList.length}</span></button>
        </div>
        {queue.length === 0 ? <Empty>{tab === 'pending' ? 'All caught up. No one is waiting.' : 'No rejected applications.'}</Empty> : (
          <div className="tw"><table>
            <thead><tr><th>Applicant</th><th>Role</th><th>Business / ABN</th><th>State</th><th>{tab === 'pending' ? 'Submitted' : 'Reason'}</th><th /></tr></thead>
            <tbody>{rows.map((a) => (
              <tr key={a.id} className="click" onClick={() => setSelId(a.id)}>
                <td><Person id={a.id} name={a.name} sub={a.email} /></td>
                <td><Badge tone={roleTone[a.role]}>{ROLE_LABEL[a.role]}</Badge></td>
                <td>{a.business || '—'}{a.abn ? <small>{formatAbn(a.abn)}</small> : null}</td>
                <td>{stateName(a.state)}</td><td>{tab === 'pending' ? ago(a.submitted) : (a.reason || '—')}</td>
                <td><button className="btn sm p">{tab === 'pending' ? 'Review' : 'View'}</button></td>
              </tr>))}</tbody>
          </table><Pager {...pager} /></div>)}
      </div>

      {sel && (
        <Drawer onClose={close}>
          <div className="dhead"><Avatar key={sel.id} id={sel.id} name={sel.name} size={56} /><div><h2>{sel.name}</h2><Badge tone={roleTone[sel.role]}>{ROLE_LABEL[sel.role]}</Badge></div></div>
          <dl className="kv">
            <dt>Business</dt><dd>{sel.business || '—'}</dd>
            <dt>ABN</dt><dd>{sel.abn ? formatAbn(sel.abn) : '—'} {sel.abn && abnOn && (abnChecksumValid(sel.abn) ? <Badge tone="good">Checksum OK</Badge> : <Badge tone="bad">Checksum failed</Badge>)}</dd>
            {sel.abn && abnOn && <AbnRegister key={sel.id} abn={sel.abn} />}
            <dt>Email</dt><dd>{sel.email}</dd><dt>Phone</dt><dd>{sel.phone}</dd><dt>State</dt><dd>{stateName(sel.state)}</dd>
            {sel.role === 'carrier' && <><dt>Truck types</dt><dd>{sel.truck_types?.length ? sel.truck_types.map((t) => TRUCK_LABEL[t] ?? t).join(', ') : 'Not set'}</dd></>}
            {sel.licence && <><dt>Licence</dt><dd>{sel.licence.number} · class {sel.licence.cls}<small style={{ display: 'block', color: 'var(--muted)' }}>Expires {sel.licence.expiry}</small></dd></>}
          </dl>
          <div><b style={{ fontSize: 13 }}>Documents</b><div style={{ marginTop: 8 }}><DocList account={sel} /></div></div>
          {sel.status === 'rejected' && <div className="alert warn">Rejected{sel.reason ? `: ${sel.reason}` : ''}. The applicant can fix it and apply again; it will come back under Waiting for review.</div>}
          {sel.status === 'pending' && missingDocs(sel, required).length > 0 && <div className="alert warn">Cannot approve yet. Missing: {missingDocs(sel, required).join(', ')}.</div>}
          {sel.status === 'pending' && !abnOn && <div className="alert warn">ABN checksum is OFF (testing). Check the ABN by hand before approving.</div>}
          {sel.status !== 'pending' ? null : rejecting ? (
            <>
              <label className="f">Reason (the applicant will see this)<textarea value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Insurance certificate has expired" /></label>
              <div style={{ display: 'flex', gap: 8 }}>
                <button className="btn d" disabled={!reason.trim()} onClick={async () => { if (await confirm({ title: `Reject ${sel.name}?`, message: 'They will be told the reason by notification and email, and can fix and resubmit.', confirmLabel: 'Reject', tone: 'danger' })) { if (await actions.setAccountStatus(sel.id, 'rejected', reason.trim())) { toast(`${sel.name} rejected`, 'bad'); close() } } }}>Confirm reject</button>
                <button className="btn" onClick={() => setRejecting(false)}>Back</button>
              </div>
            </>
          ) : (
            <div style={{ display: 'flex', gap: 8 }}>
              <button className="btn g" disabled={missingDocs(sel, required).length > 0} title={missingDocs(sel, required).length ? 'Required documents are missing' : undefined} onClick={async () => { if (await confirm({ title: `Approve ${sel.name}?`, message: `${sel.business} will be able to post and book. They get a notification and email.`, confirmLabel: 'Approve', tone: 'good' })) { if (await actions.setAccountStatus(sel.id, 'verified')) { toast(`${sel.name} approved`); close() } } }}><Check size={16} /> Approve</button>
              <button className="btn d" onClick={() => setRejecting(true)}><X size={16} /> Reject</button>
            </div>
          )}
          {sel.status === 'pending' && <p style={{ color: 'var(--muted)', fontSize: 12 }}>The applicant gets an in-app notification, a push alert and an email.</p>}
        </Drawer>
      )}
    </>
  )
}
