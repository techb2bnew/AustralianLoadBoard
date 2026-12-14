import { useStore } from '../lib/store'
import { Avatar, Badge } from '../components/ui'
import { Pager, usePaged } from '../components/Pager'

export default function Audit() {
  const audit = useStore((s) => s.audit)
  const { rows, pager } = usePaged(audit)
  return (
    <div className="card"><h3>Activity ({audit.length})</h3>
      <div className="tl big">{rows.map((e) => (
        <div className="tli" key={e.id}><Avatar name={e.actor} size={34} />
          <div style={{ flex: 1 }}><Badge tone="teal">{e.action}</Badge> <b>{e.target}</b>
            <small>{e.actor} · {new Date(e.at).toLocaleString('en-AU', { dateStyle: 'medium', timeStyle: 'short' })}</small></div></div>))}</div>
      <Pager {...pager} />
    </div>
  )
}
