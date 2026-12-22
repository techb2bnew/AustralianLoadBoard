import { useEffect, useState } from 'react'
import { supabase } from '../supabase/client'
import { Badge } from './ui'

type Result = { status: 'off' | 'unavailable' | 'not_found' | 'inactive' | 'active'; name?: string; businessNames?: string[] }

// What the Australian Business Register says about this ABN, so staff can compare the business name.
export function AbnRegister({ abn }: { abn: string }) {
  const [res, setRes] = useState<Result | null>(null)
  useEffect(() => {
    let alive = true
    setRes(null)
    supabase?.functions.invoke('abn-lookup', { body: { abn } }).then(({ data, error }) => { if (alive) setRes(error || !data ? { status: 'unavailable' } : data as Result) })
    return () => { alive = false }
  }, [abn])

  if (!supabase || res?.status === 'off') return null
  const names = res ? [res.name, ...(res.businessNames ?? [])].filter(Boolean).join(', ') : ''
  return (
    <>
      <dt>ABN register</dt>
      <dd>
        {!res ? 'Checking…'
          : res.status === 'active' ? <><Badge tone="good">Active</Badge><small style={{ display: 'block', color: 'var(--muted)' }}>{names}</small></>
          : res.status === 'inactive' ? <Badge tone="bad">Cancelled</Badge>
          : res.status === 'not_found' ? <Badge tone="bad">Not found</Badge>
          : 'Not available. Check by hand.'}
      </dd>
    </>
  )
}
