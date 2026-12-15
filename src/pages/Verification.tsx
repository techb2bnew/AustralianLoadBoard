import { useState } from 'react'
import { Check, X } from 'lucide-react'
import { actions, ROLE_LABEL, useStore } from '../lib/store'
import { formatAbn, abnChecksumValid } from '../lib/abn'
import { ago } from '../lib/format'
import { useFeedback } from '../components/Feedback'
import { Avatar, Badge, Drawer, Empty, Person, roleTone } from '../components/ui'
import { DocList } from '../components/Docs'
import { Pager, usePaged } from '../components/Pager'
import { DOC_KINDS } from '../lib/types'
import type { Account } from '../lib/types'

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
  const queue = accounts.filter((a) => a.status === 'pending')
  const { rows, pager } = usePaged(queue)
  const close = () => { setSelId(null); setRejecting(false); setReason('') }

  return (
    <>
      <div className="card"><h3>Waiting for review ({queue.length})</h3>
        {queue.length === 0 ? <Empty>All caught up. No one is waiting.</Empty> : (
          <div className="tw"><table>
            <thead><tr><th>Applicant</th><th>Role</th><th>Business / ABN</th><th>State</th><th>Submitted</th><th /></tr></thead>
            <tbody>{rows.map((a) => (
              <tr key={a.id} className="click" onClick={() => setSelId(a.id)}>
                <td><Person name={a.name} sub={a.email} /></td>
                <td><Badge tone={roleTone[a.role]}>{ROLE_LABEL[a.role]}</Badge></td>
                <td>{a.business}<small>{formatAbn(a.abn)}</small></td>
                <td>{a.state}</td><td>{ago(a.submitted)}</td>
                <td><button className="btn sm p">Review</button></td>
              </tr>))}</tbody>
          </table><Pager {...pager} /></div>)}
      </div>

      {sel && (
        <Drawer onClose={close}>
          <div className="dhead"><Avatar name={sel.name} size={56} /><div><h2>{sel.name}</h2><Badge tone={roleTone[sel.role]}>{ROLE_LABEL[sel.role]}</Badge></div></div>
          <dl className="kv">
            <dt>Business</dt><dd>{sel.business}</dd>
            <dt>ABN</dt><dd>{formatAbn(sel.abn)} {abnOn && (abnChecksumValid(sel.abn) ? <Badge tone="good">Checksum OK</Badge> : <Badge tone="bad">Checksum failed</Badge>)}</dd>
            <dt>Email</dt><dd>{sel.email}</dd><dt>Phone</dt><dd>{sel.phone}</dd><dt>State</dt><dd>{sel.state}</dd>
            {sel.licence && <><dt>Licence</dt><dd>{sel.licence.number} · class {sel.licence.cls}<small style={{ display: 'block', color: 'var(--muted)' }}>Expires {sel.licence.expiry}</small></dd></>}
          </dl>
          <div><b style={{ fontSize: 13 }}>Documents</b><div style={{ marginTop: 8 }}><DocList account={sel} /></div></div>
          {sel && missingDocs(sel, required).length > 0 && <div className="alert warn">Cannot approve yet. Missing: {missingDocs(sel, required).join(', ')}.</div>}
          {!abnOn && <div className="alert warn">ABN checksum is OFF (testing). Check the ABN by hand before approving.</div>}
          {rejecting ? (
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
          <p style={{ color: 'var(--muted)', fontSize: 12 }}>The applicant gets an in-app notification, a push alert and an email.</p>
        </Drawer>
      )}
    </>
  )
}
