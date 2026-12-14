import { actions, useStore } from '../lib/store'
import { useFeedback } from '../components/Feedback'
import { isDemo } from '../supabase/client'
import { Toggle } from '../components/ui'

export default function SettingsPage() {
  const { confirm, toast } = useFeedback()
  const s = useStore((x) => x.settings)
  return (
    <div className="grid2">
      <div className="card"><h3>Platform rules</h3>
        <div className="sw"><div><b>ABN checksum check</b><p>OFF for testing: any 11-digit number is accepted and staff approve by hand. ON: the number must pass the checksum.</p></div>
          <Toggle on={s.abn_check_enabled} onChange={async () => { const on = !s.abn_check_enabled; if (await confirm({ title: on ? 'Turn ABN check ON?' : 'Turn ABN check OFF?', message: on ? 'New sign-ups with an ABN that fails the checksum will be blocked.' : 'Any 11-digit ABN will be accepted. Staff must check it by hand.', confirmLabel: on ? 'Turn on' : 'Turn off', tone: on ? 'primary' : 'danger' })) { if (await actions.updateSettings({ abn_check_enabled: on })) toast(`ABN check ${on ? 'ON' : 'OFF'}`) } }} /></div>
        <div className="sw"><div><b>Expiry warning window</b><p>Days before a licence or vehicle document expires that warnings start.</p></div>
          <select className="f" style={{ border: '1px solid var(--line)', borderRadius: 9, padding: 8 }} value={s.expiry_warning_days} onChange={async (e) => { if (await actions.updateSettings({ expiry_warning_days: Number(e.target.value) })) toast('Warning window saved') }}>
            {[14, 30, 45, 60].map((d) => <option key={d} value={d}>{d} days</option>)}</select></div>
      </div>
      {isDemo && <div className="card" style={{ alignSelf: 'start' }}><h3>Demo data</h3>
        <p style={{ color: 'var(--muted)', marginBottom: 12 }}>This panel runs on built-in demo data until Supabase is connected.</p>
        <button className="btn" onClick={async () => { if (await confirm({ title: 'Reset demo data?', message: 'All changes you made will be lost and the sample data comes back.', confirmLabel: 'Reset', tone: 'danger' })) { actions.resetDemo(); toast('Demo data reset', 'info') } }}>Reset demo data</button></div>}
    </div>
  )
}
