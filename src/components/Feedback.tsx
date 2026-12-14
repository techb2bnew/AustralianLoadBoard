import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { setErrorHandler, setNotifyHandler } from '../lib/store'
import { AlertTriangle, CheckCircle2, HelpCircle, Info } from 'lucide-react'

type Tone = 'danger' | 'good' | 'primary'
interface Opts { title: string; message?: ReactNode; confirmLabel?: string; tone?: Tone }
interface Toast { id: number; text: string; tone: 'good' | 'bad' | 'info' }
interface Ctx { confirm: (o: Opts) => Promise<boolean>; toast: (text: string, tone?: Toast['tone']) => void }
const FeedbackCtx = createContext<Ctx>(null!)
export const useFeedback = () => useContext(FeedbackCtx)

const ICON = { danger: AlertTriangle, good: CheckCircle2, primary: HelpCircle }
const BTN = { danger: 'd', good: 'g', primary: 'p' }

export function FeedbackProvider({ children }: { children: ReactNode }) {
  const [dlg, setDlg] = useState<(Opts & { resolve: (v: boolean) => void }) | null>(null)
  const [toasts, setToasts] = useState<Toast[]>([])
  const n = useRef(0)

  const confirm = useCallback((o: Opts) => new Promise<boolean>((resolve) => setDlg({ ...o, resolve })), [])
  const toast = useCallback((text: string, tone: Toast['tone'] = 'good') => {
    const id = ++n.current
    setToasts((t) => [...t, { id, text, tone }])
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3200)
  }, [])
  useEffect(() => { setErrorHandler((m) => toast(m, 'bad')); setNotifyHandler((m) => toast(m, 'info')) }, [toast])
  const done = (v: boolean) => { dlg?.resolve(v); setDlg(null) }
  const tone = dlg?.tone ?? 'primary'
  const Icon = ICON[tone]

  return (
    <FeedbackCtx.Provider value={{ confirm, toast }}>
      {children}
      {dlg && (
        <div className="mo" onClick={() => done(false)} onKeyDown={(e) => e.key === 'Escape' && done(false)}>
          <div className="modal" role="alertdialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
            <div className={`mi ${tone}`}><Icon size={26} /></div>
            <h3>{dlg.title}</h3>
            {dlg.message && <p>{dlg.message}</p>}
            <div className="ma">
              <button className="btn" onClick={() => done(false)}>Cancel</button>
              <button className={`btn ${BTN[tone]}`} autoFocus onClick={() => done(true)}>{dlg.confirmLabel ?? 'Confirm'}</button>
            </div>
          </div>
        </div>
      )}
      <div className="toasts">
        {toasts.map((t) => (
          <div key={t.id} className={`toast ${t.tone}`}>{t.tone === 'good' ? <CheckCircle2 size={16} /> : <Info size={16} />}{t.text}</div>
        ))}
      </div>
    </FeedbackCtx.Provider>
  )
}
