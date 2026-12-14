import { useState } from 'react'
import { Plus, Snowflake, Fuel, Flame, PawPrint, Maximize2, Package, Thermometer } from 'lucide-react'
import { actions, useStore } from '../lib/store'
import { useFeedback } from '../components/Feedback'
import { Badge, Toggle } from '../components/ui'

const ico = (n: string) => /Refrig/.test(n) ? Thermometer : /Frozen/.test(n) ? Snowflake : /Fuel/.test(n) ? Fuel : /Danger/.test(n) ? Flame : /Livestock/.test(n) ? PawPrint : /Oversized/.test(n) ? Maximize2 : Package

export default function Categories() {
  const { confirm, toast } = useFeedback()
  const cats = useStore((s) => s.categories)
  const [name, setName] = useState('')
  const [special, setSpecial] = useState(false)
  return (
    <div className="grid2">
      <div className="card"><h3>Load categories ({cats.length})</h3>
        <div className="tiles">{cats.map((c) => { const I = ico(c.name); return (
          <div className={`tile ${c.enabled ? '' : 'off'}`} key={c.id}>
            <span className={`tic ${c.special ? 'amber' : 'teal'}`}><I size={18} /></span>
            <div className="tn"><b>{c.name}</b>{c.special ? <Badge tone="amber">Special handling</Badge> : <small>Standard</small>}</div>
            <Toggle on={c.enabled} onChange={async () => { if (c.enabled && !(await confirm({ title: `Disable “${c.name}”?`, message: 'Senders will no longer be able to pick this category for new loads.', confirmLabel: 'Disable', tone: 'danger' }))) return; if (await actions.toggleCategory(c.id)) toast(`${c.name} ${c.enabled ? 'disabled' : 'enabled'}`, c.enabled ? 'info' : 'good') }} />
          </div>) })}</div>
      </div>
      <div className="card" style={{ alignSelf: 'start' }}><h3>Add a category</h3>
        <form className="f" style={{ gap: 12 }} onSubmit={async (e) => { e.preventDefault(); if (name.trim() && (await actions.addCategory(name.trim(), special))) { toast(`${name.trim()} added`); setName(''); setSpecial(false) } }}>
          <input placeholder="Category name" value={name} onChange={(e) => setName(e.target.value)} />
          <label style={{ fontWeight: 400, display: 'flex', gap: 8 }}><input type="checkbox" checked={special} onChange={(e) => setSpecial(e.target.checked)} /> Needs special handling</label>
          <button className="btn p" style={{ justifyContent: 'center' }}><Plus size={16} /> Add category</button>
        </form>
      </div>
    </div>
  )
}
