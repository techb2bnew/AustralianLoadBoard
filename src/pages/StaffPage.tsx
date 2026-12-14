import { useState } from 'react'
import { Copy, KeyRound, Plus, Trash2 } from 'lucide-react'
import { actions, useStore } from '../lib/store'
import { STAFF_ROLE_LABEL, useAuth } from '../lib/auth'
import { useFeedback } from '../components/Feedback'
import { Badge, Drawer, Person } from '../components/ui'
import type { StaffRole } from '../lib/types'
import { Pager, usePaged } from '../components/Pager'

const ROLES: StaffRole[] = ['super_admin', 'support', 'finance']
const BLURB: Record<StaffRole, string> = {
  super_admin: 'Everything, including staff, settings and the audit log.',
  support: 'Verification, users, loads, bookings and reports. Can open documents.',
  finance: 'Dashboard only for now. Money features come later.',
}
const tone = { super_admin: 'violet', support: 'teal', finance: 'amber' } as const

export default function StaffPage() {
  const { user } = useAuth()
  const { confirm, toast } = useFeedback()
  const staff = useStore((s) => s.staff)
  const { rows: staffRows, pager } = usePaged(staff)
  const [adding, setAdding] = useState(false)
  const [form, setForm] = useState({ name: '', email: '', role: 'support' as StaffRole })
  const [busy, setBusy] = useState(false)
  const [link, setLink] = useState<{ who: string; url: string } | null>(null)

  const close = () => { setAdding(false); setLink(null); setForm({ name: '', email: '', role: 'support' }) }
  const copy = async (url: string) => { try { await navigator.clipboard.writeText(url); toast('Link copied') } catch { toast('Select the link and copy it by hand', 'info') } }

  async function add(e: React.FormEvent) {
    e.preventDefault(); setBusy(true)
    const url = await actions.addStaff(form.name.trim(), form.email.trim(), form.role)
    setBusy(false)
    if (url !== null) { toast(`${form.name.trim()} added`); setLink({ who: form.name.trim(), url }) }
  }

  return (
    <>
      <div className="card"><div className="chead"><h3>Staff ({staff.length})</h3>
        <button className="btn p" onClick={() => setAdding(true)}><Plus size={16} /> Add staff</button></div>
        <div className="tw"><table>
          <thead><tr><th>Name</th><th>Role</th><th /></tr></thead>
          <tbody>{staffRows.map((s) => { const me = s.id === user?.id; return (
            <tr key={s.id}>
              <td><Person name={s.name} sub={s.email} />{me && <small style={{ marginLeft: 46 }}>You</small>}</td>
              <td>
                <select value={s.role} disabled={me} title={me ? 'You cannot change your own role' : ''} className="rolesel"
                  onChange={async (e) => { const role = e.target.value as StaffRole
                    if (await confirm({ title: `Make ${s.name} ${STAFF_ROLE_LABEL[role]}?`, message: BLURB[role], confirmLabel: 'Change role' })) { if (await actions.setStaffRole(s.id, role)) toast('Role changed') } }}>
                  {ROLES.map((r) => <option key={r} value={r}>{STAFF_ROLE_LABEL[r]}</option>)}
                </select>
              </td>
              <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                <button className="btn sm" onClick={async () => { const url = await actions.staffLink(s.id); if (url) setLink({ who: s.name, url }) }}><KeyRound size={14} /> Password link</button>{' '}
                <button className="btn sm d" disabled={me} title={me ? 'You cannot remove yourself' : ''}
                  onClick={async () => { if (await confirm({ title: `Remove ${s.name}?`, message: 'Their login is deleted and they can no longer open the admin panel. This cannot be undone.', confirmLabel: 'Remove', tone: 'danger' })) { if (await actions.removeStaff(s.id)) toast(`${s.name} removed`, 'bad') } }}><Trash2 size={14} /></button>
              </td>
            </tr>) })}</tbody>
        </table></div>
        <Pager {...pager} />
      </div>
      <div className="grid3" style={{ marginTop: 16 }}>
        {ROLES.map((r) => <div className="card" key={r}><Badge tone={tone[r]}>{STAFF_ROLE_LABEL[r]}</Badge><p style={{ color: 'var(--muted)', fontSize: 13, margin: '10px 0 0' }}>{BLURB[r]}</p></div>)}
      </div>

      {(adding || link) && (
        <Drawer onClose={close}>
          {link ? (
            <>
              <h2 style={{ margin: 0 }}>Password link for {link.who}</h2>
              <div className="alert good">Send this link to {link.who} yourself (WhatsApp, chat). They open it and choose their own password. It works once and expires in about an hour.</div>
              <textarea className="linkbox" readOnly value={link.url} onFocus={(e) => e.currentTarget.select()} />
              <button className="btn p" style={{ justifyContent: 'center' }} onClick={() => copy(link.url)}><Copy size={16} /> Copy link</button>
              <button className="btn" onClick={close}>Done</button>
            </>
          ) : (
            <form className="f" style={{ gap: 14 }} onSubmit={add}>
              <h2 style={{ margin: 0 }}>Add staff</h2>
              <label className="f">Full name<input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
              <label className="f">Work email<input required type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></label>
              <label className="f">Role
                <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as StaffRole })}>{ROLES.map((r) => <option key={r} value={r}>{STAFF_ROLE_LABEL[r]}</option>)}</select>
              </label>
              <div className="alert warn" style={{ fontWeight: 400 }}>{BLURB[form.role]}</div>
              <button className="btn p" disabled={busy} style={{ justifyContent: 'center' }}>{busy ? 'Adding…' : 'Add and get password link'}</button>
            </form>)}
        </Drawer>)}
    </>
  )
}
