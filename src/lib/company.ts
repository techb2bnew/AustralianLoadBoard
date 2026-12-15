import { useEffect, useState } from 'react'
import { supabase } from '../supabase/client'

// Defaults used until the live values load (and in demo mode). Edit the real values in Settings > Contact details.
export const COMPANY = {
  name: 'Australian Load Board',
  email: '', phone: '', address: '', hours: '', privacyEmail: '',
  updated: '14 December 2026',
}
export type Company = typeof COMPANY

/** Public contact details, read without login through the public_contact() function. */
export function useCompany(): Company {
  const [c, setC] = useState<Company>(COMPANY)
  useEffect(() => {
    if (!supabase) return
    let alive = true
    supabase.rpc('public_contact').then(({ data }) => {
      if (alive && data) setC({ ...COMPANY, email: data.email ?? '', phone: data.phone ?? '', address: data.address ?? '', hours: data.hours ?? '', privacyEmail: data.privacy_email ?? '' })
    })
    return () => { alive = false }
  }, [])
  return c
}
