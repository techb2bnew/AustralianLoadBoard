// Edge Function: send-email
// Called by a database trigger (0004) when staff approve / reject / suspend an account.
// Body: { "notification_id": "<uuid>" }
// It loads the notification with the service role, sends one email through SMTP and marks it as sent.
// Deploy with:  supabase functions deploy send-email --no-verify-jwt
import { createClient } from 'npm:@supabase/supabase-js@2'
import nodemailer from 'npm:nodemailer@6'

const env = (k: string) => Deno.env.get(k) ?? ''
const admin = createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'))

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!))

const COPY: Record<string, { subject: string; heading: string; cta: string }> = {
  account_verified: { subject: 'Your B2B LoadMate account is approved', heading: 'You are approved', cta: 'Open the app and sign in to start posting and booking loads.' },
  account_rejected: { subject: 'Update on your B2B LoadMate account', heading: 'We could not approve your account', cta: 'Fix the points above and submit your details again, or contact support.' },
  account_suspended: { subject: 'Your B2B LoadMate account is suspended', heading: 'Your account is suspended', cta: 'Please contact support to resolve this.' },
}

function html(name: string, heading: string, body: string, cta: string, support: string) {
  return `<div style="background:#f4f6f8;padding:24px;font-family:Arial,Helvetica,sans-serif">
  <div style="max-width:520px;margin:auto;background:#fff;border-radius:12px;overflow:hidden;border:1px solid #e3e8ee">
    <div style="background:#0E7490;color:#fff;padding:18px 24px;font-size:18px;font-weight:700">B2B LoadMate</div>
    <div style="padding:24px;color:#141922;font-size:15px;line-height:1.55">
      <p style="margin:0 0 8px">Hi ${esc(name)},</p>
      <h2 style="margin:0 0 12px;font-size:20px">${esc(heading)}</h2>
      ${body ? `<p style="margin:0 0 12px;padding:12px;background:#f4f6f8;border-radius:8px">${esc(body)}</p>` : ''}
      <p style="margin:0 0 16px">${esc(cta)}</p>
      <p style="margin:0;color:#6b7785;font-size:13px">Questions? Write to ${esc(support)}.</p>
    </div></div></div>`
}

Deno.serve(async (req) => {
  try {
    const { notification_id } = await req.json()
    if (!notification_id) return new Response('missing notification_id', { status: 400 })

    const { data: n } = await admin.from('notifications')
      .select('id, kind, title, body, created_at, emailed_at, profile:profiles(full_name, email)')
      .eq('id', notification_id).maybeSingle()
    if (!n) return new Response('not found', { status: 404 })
    if (n.emailed_at) return new Response('already sent')
    if (Date.now() - new Date(n.created_at).getTime() > 10 * 60 * 1000) return new Response('too old', { status: 410 })
    const copy = COPY[n.kind]
    // deno-lint-ignore no-explicit-any
    const p = n.profile as any
    if (!copy || !p?.email) return new Response('nothing to send')

    // Support address shown in the mail: Settings > Contact details > Email, else the sending address.
    const { data: s } = await admin.from('settings').select('value').eq('key', 'contact').maybeSingle()
    const support = (typeof s?.value?.email === 'string' ? s.value.email.trim() : '') || env('SMTP_FROM_EMAIL')

    const mail = nodemailer.createTransport({
      host: env('SMTP_HOST'), port: Number(env('SMTP_PORT') || 587),
      secure: Number(env('SMTP_PORT') || 587) === 465,
      // Gmail App Passwords have no spaces; drop any space or line break that came along when it was pasted.
      auth: { user: env('SMTP_USER').trim(), pass: env('SMTP_PASS').replace(/\s+/g, '') },
    })
    await mail.sendMail({
      from: `"B2B LoadMate" <${env('SMTP_FROM_EMAIL')}>`,
      to: p.email,
      subject: copy.subject,
      text: `Hi ${p.full_name},\n\n${copy.heading}.\n${n.body ? n.body + '\n' : ''}\n${copy.cta}\n`,
      html: html(p.full_name, copy.heading, n.body ?? '', copy.cta, support),
    })
    await admin.from('notifications').update({ emailed_at: new Date().toISOString(), email_error: null }).eq('id', n.id)
    return new Response('sent')
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    try {
      const { notification_id } = await req.clone().json()
      if (notification_id) await admin.from('notifications').update({ email_error: msg.slice(0, 300) }).eq('id', notification_id)
    } catch { /* ignore */ }
    return new Response('error: ' + msg, { status: 500 })
  }
})
