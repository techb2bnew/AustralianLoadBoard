import { useEffect, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'

export const PAGE_SIZE = 10

/** Slices a list into pages. Goes back to page 1 when `resetKey` changes (search / filter). */
export function usePaged<T>(items: T[], resetKey: unknown = '', size = PAGE_SIZE) {
  const [page, setPage] = useState(1)
  const pages = Math.max(1, Math.ceil(items.length / size))
  const cur = Math.min(page, pages)
  useEffect(() => { setPage(1) }, [resetKey])
  return { rows: items.slice((cur - 1) * size, cur * size), pager: { page: cur, pages, total: items.length, size, setPage } }
}

type P = { page: number; pages: number; total: number; size: number; setPage: (n: number) => void }

/** Footer under a table: "Showing 1–10 of 34" with Previous / numbers / Next. Hidden when everything fits on one page. */
export function Pager({ page, pages, total, size, setPage }: P) {
  if (total <= size) return null
  const from = (page - 1) * size + 1, to = Math.min(total, page * size)
  const nums: (number | '…')[] = []
  for (let i = 1; i <= pages; i++) if (i === 1 || i === pages || Math.abs(i - page) <= 1) nums.push(i); else if (nums[nums.length - 1] !== '…') nums.push('…')
  return (
    <div className="pager">
      <span className="pinfo">Showing <b>{from}–{to}</b> of <b>{total}</b></span>
      <div className="pbtns">
        <button className="pb" disabled={page === 1} onClick={() => setPage(page - 1)}><ChevronLeft size={15} /> Previous</button>
        {nums.map((n, i) => n === '…' ? <span key={`e${i}`} className="pdots">…</span>
          : <button key={n} className={`pn ${n === page ? 'on' : ''}`} onClick={() => setPage(n)}>{n}</button>)}
        <button className="pb" disabled={page === pages} onClick={() => setPage(page + 1)}>Next <ChevronRight size={15} /></button>
      </div>
    </div>
  )
}
