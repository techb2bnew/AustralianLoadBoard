import { useSearchParams } from 'react-router-dom'

/** Selected row id kept in the URL (?id=...), so a detail screen can be opened by a link from another page. */
export function useSelId(): [string | null, (id: string | null) => void] {
  const [sp, setSp] = useSearchParams()
  return [sp.get('id'), (id) => { const n = new URLSearchParams(sp); if (id) n.set('id', id); else n.delete('id'); setSp(n, { replace: true }) }]
}
