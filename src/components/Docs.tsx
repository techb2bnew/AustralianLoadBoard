import { useState } from 'react'
import { createPortal } from 'react-dom'
import { Check, ExternalLink, Eye, FileText, X } from 'lucide-react'
import { actions } from '../lib/store'
import { useAuth } from '../lib/auth'
import { d as fmtDate } from '../lib/format'
import { useFeedback } from './Feedback'
import { Badge } from './ui'
import type { Account, DocItem } from '../lib/types'

const tone = { pending: 'amber', verified: 'good', rejected: 'bad' } as const
const isPdf = (p?: string) => !!p && /\.pdf$/i.test(p)

/** Documents of one account: view the file, verify or reject each one. */
export function DocList({ account }: { account: Account }) {
  const { user } = useAuth()
  const { confirm, toast } = useFeedback()
  const [view, setView] = useState<{ doc: DocItem; url: string } | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const canReview = user?.role === 'super_admin' || user?.role === 'support'
  const items = account.docItems ?? []
  if (!items.length) return <p style={{ color: 'var(--muted)', fontSize: 13, margin: 0 }}>No documents uploaded.</p>

  async function open(doc: DocItem) {
    setBusy(doc.id)
    const url = await actions.docUrl(doc)
    setBusy(null)
    if (url) setView({ doc, url })
  }
  async function review(doc: DocItem, status: 'verified' | 'rejected') {
    if (status === 'rejected' && !(await confirm({ title: `Reject “${doc.label}”?`, message: 'Remember to also reject the account with a reason if the applicant must upload it again.', confirmLabel: 'Reject document', tone: 'danger' }))) return
    if (await actions.setDocStatus(account.id, doc.id, status)) toast(`${doc.label} ${status === 'verified' ? 'verified' : 'rejected'}`, status === 'verified' ? 'good' : 'bad')
  }

  return (
    <>
      <div className="dl">
        {items.map((doc) => (
          <div className="dr" key={doc.id}>
            <span className="dic"><FileText size={16} /></span>
            <div className="dn"><b>{doc.label}</b>
              <small>{doc.expiresOn ? `Expires ${fmtDate(doc.expiresOn)}` : doc.path ? 'File uploaded' : 'No file yet'}</small></div>
            <Badge tone={tone[doc.status]}>{doc.status}</Badge>
            <button className="btn sm" disabled={!canReview || !doc.path || busy === doc.id} title={canReview ? '' : 'Only Super Admin and Support can open documents'} onClick={() => open(doc)}><Eye size={14} /> {busy === doc.id ? '…' : 'View'}</button>
            {canReview && doc.status !== 'verified' && <button className="btn sm g" title="Mark verified" onClick={() => review(doc, 'verified')}><Check size={14} /></button>}
            {canReview && doc.status !== 'rejected' && <button className="btn sm d" title="Reject" onClick={() => review(doc, 'rejected')}><X size={14} /></button>}
          </div>))}
      </div>

      {view && createPortal(
        <div className="ov pvo" onClick={() => setView(null)}>
          <div className="pvm" onClick={(e) => e.stopPropagation()}>
            <div className="pvh"><b>{view.doc.label}</b><span>{account.name}</span>
              <a className="btn sm" href={view.url} target="_blank" rel="noreferrer"><ExternalLink size={14} /> Open in new tab</a>
              <button className="btn sm" onClick={() => setView(null)}><X size={14} /> Close</button></div>
            {isPdf(view.doc.path) ? <iframe title={view.doc.label} src={view.url} /> : <img alt={view.doc.label} src={view.url} />}
            <small className="pvf">This link works for 5 minutes. Documents are private.</small>
          </div>
        </div>, document.body)}
    </>
  )
}
