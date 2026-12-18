// send-push: called by the database (migration 0028) after each new notification.
// Sends it to every phone the person has signed in on, through Firebase Cloud Messaging (HTTP v1).
// Secrets to set:  PUSH_SECRET (same value as push_config 'secret'),  FCM_SERVICE_ACCOUNT (the service account JSON).
// Deploy with --no-verify-jwt: the caller is the database, protected by PUSH_SECRET instead.
import { createClient } from 'npm:@supabase/supabase-js@2'

const sa = JSON.parse(Deno.env.get('FCM_SERVICE_ACCOUNT') || '{}')
const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)

const b64 = (b: ArrayBuffer | string) => {
  const bytes = typeof b === 'string' ? new TextEncoder().encode(b) : new Uint8Array(b)
  let s = ''
  bytes.forEach((x) => (s += String.fromCharCode(x)))
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

let cached: { token: string; exp: number } | null = null
async function accessToken(): Promise<string> {
  if (cached && cached.exp > Date.now() + 60_000) return cached.token
  const now = Math.floor(Date.now() / 1000)
  const head = b64(JSON.stringify({ alg: 'RS256', typ: 'JWT' }))
  const claim = b64(JSON.stringify({
    iss: sa.client_email, scope: 'https://www.googleapis.com/auth/firebase.messaging',
    aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600,
  }))
  const pem = String(sa.private_key).replace(/-----[^-]+-----/g, '').replace(/\s+/g, '')
  const key = await crypto.subtle.importKey('pkcs8', Uint8Array.from(atob(pem), (c) => c.charCodeAt(0)),
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign'])
  const sig = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(`${head}.${claim}`))
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${head}.${claim}.${b64(sig)}` }),
  })
  const j = await res.json()
  if (!j.access_token) throw new Error('FCM auth failed')
  cached = { token: j.access_token, exp: Date.now() + (j.expires_in || 3600) * 1000 }
  return cached.token
}

Deno.serve(async (req) => {
  if (req.headers.get('x-push-secret') !== Deno.env.get('PUSH_SECRET')) return new Response('forbidden', { status: 403 })
  const n = await req.json()
  const { data: rows } = await admin.from('device_tokens').select('token').eq('profile_id', n.profile_id)
  if (!rows?.length) return new Response('no devices')
  const bearer = await accessToken()
  const data: Record<string, string> = { kind: String(n.kind || ''), notification_id: String(n.id || '') }
  if (n.data?.load_id) data.load_id = String(n.data.load_id)

  let sent = 0
  for (const { token } of rows) {
    const res = await fetch(`https://fcm.googleapis.com/v1/projects/${sa.project_id}/messages:send`, {
      method: 'POST', headers: { Authorization: `Bearer ${bearer}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: {
        token, notification: { title: n.title, body: n.body }, data,
        android: { priority: 'high' }, apns: { payload: { aps: { sound: 'default' } } },
      } }),
    })
    if (res.ok) { sent++; continue }
    const err = await res.json().catch(() => ({}))
    const code = err?.error?.details?.[0]?.errorCode || err?.error?.status
    // The phone no longer exists (app removed / token expired): forget it.
    if (code === 'UNREGISTERED' || code === 'INVALID_ARGUMENT' || res.status === 404) await admin.from('device_tokens').delete().eq('token', token)
  }
  return new Response(`sent ${sent}`)
})
