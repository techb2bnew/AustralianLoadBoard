import { Route } from 'lucide-react'

/** Semi-trailer facing right, with spinning wheels. */
function BigTruck() {
  const wheel = (cx: number) => (
    <g transform={`translate(${cx} 44)`}>
      <g className="wh"><circle r="7" fill="#1d2735" /><circle r="3" fill="#9fb3c0" /><path d="M-5 0H5M0 -5V5" stroke="#9fb3c0" strokeWidth="1.2" /></g>
    </g>
  )
  return (
    <svg width="120" height="54" viewBox="0 0 120 54" fill="none" aria-hidden>
      <rect x="2" y="6" width="72" height="32" rx="4" fill="#0E7490" />
      <rect x="2" y="6" width="72" height="8" rx="4" fill="#22a5c4" opacity=".55" />
      <rect x="10" y="20" width="54" height="3" rx="1.5" fill="#fff" opacity=".35" />
      <rect x="76" y="34" width="6" height="4" fill="#1d2735" />
      <path d="M80 14h18a4 4 0 0 1 3 1.4l9 11A4 4 0 0 1 111 29v9H80z" fill="#141922" />
      <path d="M86 18h11l7 9H86z" fill="#bfe6f0" />
      <rect x="108" y="31" width="4" height="3" rx="1" fill="#fbbf24" />
      <rect x="2" y="38" width="110" height="3" rx="1.5" fill="#1d2735" />
      {wheel(16)}{wheel(32)}{wheel(92)}
    </svg>
  )
}

/** Full screen: truck driving along a road. Inline: shimmering skeleton of the page. */
export default function Loader({ full, label = 'Loading' }: { full?: boolean; label?: string }) {
  if (full) {
    return (
      <div className="ldr2" role="status" aria-live="polite">
        <div className="ldr-mark">
          <span className="ldr-ring" />
          <i><Route size={22} /></i>
        </div>
                <div className="road">
          <span className="ldr-truck"><BigTruck /></span>
          <span className="line" />
        </div>
        <small>B2B LoadMate · Australia</small>
      </div>
    )
  }
  return (
    <div className="skl" role="status" aria-label={label}>
      <div className="skl-row">{[0, 1, 2, 3].map((i) => <div key={i} className="sk card"><i className="sk-a" /><i className="sk-b" /></div>)}</div>
      <div className="sk card tall"><i className="sk-c" />{[0, 1, 2, 3, 4].map((i) => <i key={i} className="sk-l" style={{ width: `${96 - i * 9}%` }} />)}</div>
    </div>
  )
}
