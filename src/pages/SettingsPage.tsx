import { useEffect, useState } from 'react'
import { actions, ROLE_LABEL, useStore } from '../lib/store'
import { DOC_KINDS } from '../lib/types'
import type { AppRole, ContactInfo, NotifySwitches } from '../lib/types'
import { useFeedback } from '../components/Feedback'
import { isDemo } from '../supabase/client'
import { Toggle } from '../components/ui'

const CONTACT_FIELDS: { key: keyof ContactInfo; label: string; ph: string }[] = [
  { key: 'email', label: 'Support email', ph: 'support@yourcompany.com.au' }, { key: 'phone', label: 'Phone', ph: '1300 000 000' },
  { key: 'address', label: 'Address', ph: 'Street, suburb, state, postcode' }, { key: 'hours', label: 'Opening hours', ph: 'Mon to Fri, 9am to 5pm AEST' },
  { key: 'privacy_email', label: 'Privacy email (optional)', ph: 'privacy@yourcompany.com.au' },
]
const NOTIFY: { key: keyof NotifySwitches; label: string; note: string }[] = [
  { key: 'account_status_email', label: 'Account status emails', note: 'Email when an account is approved, rejected or suspended. Starts working once email sending is connected.' },
  { key: 'expiry_reminders', label: 'Expiry reminders', note: 'Daily check that warns people before a licence or document expires.' },
  { key: 'new_load_alerts', label: 'New load alerts', note: 'Phone alert to transport companies when a new load needs a truck type they have. Off = no phone alert; it still shows in the notification list in the app.' },
  { key: 'booking_updates', label: 'Booking and job updates', note: 'Phone alert when an offer, booking or job step changes. Off = no phone alert; it still shows in the notification list in the app.' },
]

export default function SettingsPage() {
  const { confirm, toast } = useFeedback()
  const s = useStore((x) => x.settings)
  const [contact, setContact] = useState<ContactInfo>(s.contact)
  useEffect(() => setContact(s.contact), [s.contact])
  const dirty = JSON.stringify(contact) !== JSON.stringify(s.contact)
  const bad = contact.email && !/^\S+@\S+\.\S+$/.test(contact.email) ? 'Enter a valid email' : contact.privacy_email && !/^\S+@\S+\.\S+$/.test(contact.privacy_email) ? 'Enter a valid privacy email' : ''
  async function toggleDoc(role: AppRole, kind: string) {
    const cur = s.required_documents[role] ?? []
    const next = cur.includes(kind) ? cur.filter((k) => k !== kind) : [...cur, kind]
    if (await actions.updateSettings({ required_documents: { ...s.required_documents, [role]: next } })) toast(`${ROLE_LABEL[role]} documents saved`)
  }
  return (
    <div className="setcols">
      <div className="card"><h3>Platform rules</h3>
        <div className="sw"><div><b>ABN checksum check</b><p>OFF for testing: any 11-digit number is accepted and staff approve by hand. ON: the number must pass the checksum, and it is looked up on the Australian Business Register (needs the ABN Lookup key).</p></div>
          <Toggle on={s.abn_check_enabled} onChange={async () => { const on = !s.abn_check_enabled; if (await confirm({ title: on ? 'Turn ABN check ON?' : 'Turn ABN check OFF?', message: on ? 'New sign-ups with an ABN that fails the checksum will be blocked.' : 'Any 11-digit ABN will be accepted. Staff must check it by hand.', confirmLabel: on ? 'Turn on' : 'Turn off', tone: on ? 'primary' : 'danger' })) { if (await actions.updateSettings({ abn_check_enabled: on })) toast(`ABN check ${on ? 'ON' : 'OFF'}`) } }} /></div>
        <div className="sw"><div><b>Expiry warning window</b><p>Days before a licence or vehicle document expires that warnings start.</p></div>
          <select className="selbox" value={s.expiry_warning_days} onChange={async (e) => { if (await actions.updateSettings({ expiry_warning_days: Number(e.target.value) })) toast('Warning window saved') }}>
            {[14, 30, 45, 60].map((d) => <option key={d} value={d}>{d} days</option>)}</select></div>
      </div>
      <div className="card"><h3>Required documents</h3>
        <p style={{ color: 'var(--muted)', margin: '0 0 12px', fontSize: 13 }}>Documents each type of account must upload. Staff cannot approve an account until these are in.</p>
        {(['sender', 'broker', 'carrier', 'driver'] as AppRole[]).map((r) => (
          <div className="reqrow" key={r}><b>{ROLE_LABEL[r]}</b>
            <div className="chips">{DOC_KINDS.map((d) => { const on = (s.required_documents[r] ?? []).includes(d.kind); return <button key={d.kind} className={`chip ${on ? 'on' : ''}`} onClick={() => toggleDoc(r, d.kind)} aria-pressed={on}>{d.label}</button> })}</div>
          </div>))}
      </div>
      <div className="card"><h3>Contact details</h3>
        <p style={{ color: 'var(--muted)', margin: '0 0 12px', fontSize: 13 }}>Shown on the public Contact and Privacy Policy pages. Anything left empty is hidden.</p>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {CONTACT_FIELDS.map((f) => <label className="f" key={f.key}>{f.label}<input value={contact[f.key]} placeholder={f.ph} onChange={(e) => setContact({ ...contact, [f.key]: e.target.value })} /></label>)}
        </div>
        {bad && <div className="alert warn" style={{ marginTop: 14 }}>{bad}</div>}
        <button className="btn p" style={{ marginTop: 18 }} disabled={!dirty || !!bad} onClick={async () => { if (await actions.updateSettings({ contact: Object.fromEntries(Object.entries(contact).map(([k, v]) => [k, v.trim()])) as unknown as ContactInfo })) toast('Contact details saved') }}>Save contact details</button>
      </div>
      <div className="card"><h3>Notifications</h3>
        {NOTIFY.map((n) => (
          <div className="sw" key={n.key}><div><b>{n.label}</b><p>{n.note}</p></div>
            <Toggle on={s.notifications[n.key]} onChange={async () => { const on = !s.notifications[n.key]; if (await actions.updateSettings({ notifications: { ...s.notifications, [n.key]: on } })) toast(`${n.label} ${on ? 'on' : 'off'}`) }} /></div>))}
      </div>
      {isDemo && <div className="card"><h3>Demo data</h3>
        <p style={{ color: 'var(--muted)', marginBottom: 12 }}>This panel runs on built-in demo data until Supabase is connected.</p>
        <button className="btn" onClick={async () => { if (await confirm({ title: 'Reset demo data?', message: 'All changes you made will be lost and the sample data comes back.', confirmLabel: 'Reset', tone: 'danger' })) { actions.resetDemo(); toast('Demo data reset', 'info') } }}>Reset demo data</button></div>}
    </div>
  )
}
