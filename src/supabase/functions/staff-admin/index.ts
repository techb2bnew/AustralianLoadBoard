// Edge Function: staff-admin  (Super Admin only)
// Body: { action: 'invite', name, email, role, redirectTo }   -> creates the login + staff row, returns a one-time password-setup link
//       { action: 'reset_link', id, redirectTo }               -> new password-setup link for an existing staff member
//       { action: 'remove', id }                               -> deletes the login and the staff row
// No email is sent: the Super Admin copies the link and gives it to the person. They open it and choose their own password.
// Deploy with:  supabase functions deploy staff-admin     (JWT check stays ON: only signed-in users can call it)
import { createClient } from 'npm:@supabase/supabase-js@2'

const env = (k: string) => Deno.env.get(k) ?? ''
const admin = createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'), { auth: { persistSession: false } })
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' }
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, 'Content-Type': 'application/json' } })
const ROLES = ['super_admin', 'support', 'finance']

async function link(email: string, redirectTo?: string) {
  const { data, error } = await admin.auth.admin.generateLink({ type: 'recovery', email, options: redirectTo ? { redirectTo } : undefined })
  if (error) throw new Error(error.message)
  return data.properties.action_link as string
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  try {
    const jwt = (req.headers.get('Authorization') ?? '').replace('Bearer ', '')
    const { data: u } = await admin.auth.getUser(jwt)
    if (!u?.user) return json({ error: 'Not signed in' }, 401)
    const { data: me } = await admin.from('staff').select('id, role').eq('id', u.user.id).maybeSingle()
    if (me?.role !== 'super_admin') return json({ error: 'Only a Super Admin can manage staff' }, 403)

    const b = await req.json()
    if (b.action === 'invite') {
      const email = String(b.email ?? '').trim().toLowerCase()
      const name = String(b.name ?? '').trim()
      if (!name || !/^\S+@\S+\.\S+$/.test(email) || !ROLES.includes(b.role)) return json({ error: 'Name, a valid email and a role are required' }, 400)
      const { data: exists } = await admin.from('staff').select('id').eq('email', email).maybeSingle()
      if (exists) return json({ error: 'This email is already staff' }, 409)
      const { data: created, error } = await admin.auth.admin.createUser({ email, email_confirm: true })
      if (error || !created.user) return json({ error: error?.message ?? 'Could not create the login' }, 400)
      const { error: e2 } = await admin.from('staff').insert({ id: created.user.id, name, email, role: b.role })
      if (e2) { await admin.auth.admin.deleteUser(created.user.id); return json({ error: e2.message }, 400) }
      return json({ ok: true, link: await link(email, b.redirectTo) })
    }
    if (b.action === 'reset_link') {
      const { data: s } = await admin.from('staff').select('email').eq('id', b.id).maybeSingle()
      if (!s) return json({ error: 'Staff member not found' }, 404)
      return json({ ok: true, link: await link(s.email, b.redirectTo) })
    }
    if (b.action === 'remove') {
      if (b.id === me.id) return json({ error: 'You cannot remove yourself' }, 400)
      const { error } = await admin.auth.admin.deleteUser(b.id)   // staff row goes with it (on delete cascade)
      if (error) return json({ error: error.message }, 400)
      return json({ ok: true })
    }
    return json({ error: 'Unknown action' }, 400)
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : String(e) }, 500)
  }
})
