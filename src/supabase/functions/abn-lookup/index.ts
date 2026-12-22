// Looks an ABN up on the Australian Business Register (ABN Lookup, run by the Australian Government).
// Used by the app at sign-up and by the admin review drawer. It only works while the ABN check toggle
// in Settings is ON and the ABN_LOOKUP_GUID secret is set; otherwise it answers 'off' / 'unavailable'
// and nothing is blocked. It returns public register data only and saves nothing.
// Deploy with:  supabase functions deploy abn-lookup --no-verify-jwt   (sign-up happens before there is a session)
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const env = (k: string) => Deno.env.get(k) ?? ''
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' }
const json = (b: unknown) => new Response(JSON.stringify(b), { headers: { ...cors, 'Content-Type': 'application/json' } })

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  try {
    const abn = String((await req.json()).abn ?? '').replace(/\s/g, '')
    const db = createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'), { auth: { persistSession: false } })
    const { data: setting } = await db.from('settings').select('value').eq('key', 'abn_check_enabled').maybeSingle()
    if (setting?.value !== true) return json({ status: 'off' })
    if (!/^\d{11}$/.test(abn)) return json({ status: 'not_found' })
    const guid = env('ABN_LOOKUP_GUID')
    if (!guid) return json({ status: 'unavailable' })

    const res = await fetch(`https://abr.business.gov.au/json/AbnDetails.aspx?abn=${abn}&callback=c&guid=${encodeURIComponent(guid)}`, { signal: AbortSignal.timeout(8000) })
    const text = await res.text()
    const d = JSON.parse(text.slice(text.indexOf('(') + 1, text.lastIndexOf(')')))
    if (/guid/i.test(d.Message ?? '')) return json({ status: 'unavailable' })
    if (!d.Abn) return json({ status: d.Message ? 'not_found' : 'unavailable' })
    return json({ status: d.AbnStatus === 'Active' ? 'active' : 'inactive', name: d.EntityName, businessNames: d.BusinessName ?? [], state: d.AddressState })
  } catch {
    return json({ status: 'unavailable' })
  }
})
