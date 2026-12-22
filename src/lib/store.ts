import { useSyncExternalStore } from 'react'
import type { Account, AccountStatus, AuditEntry, Booking, Category, DocItem, DocStatus, Load, Report, Settings, Staff, StaffRole } from './types'
import { DEFAULT_CONTACT, DEFAULT_NOTIFY, DEFAULT_REQUIRED, seedAccounts, seedAudit, seedBookings, seedCategories, seedLoads, seedReports, seedSettings, seedStaff } from './seed'
import { supabase, isDemo } from '../supabase/client'

/**
 * Data layer. With Supabase keys in .env.local it reads and writes the real database.
 * Without keys it falls back to demo data kept in localStorage.
 * Pages only call `useStore` and `actions`, so they do not care which one is active.
 */
interface State {
  accounts: Account[]; loads: Load[]; bookings: Booking[]; categories: Category[]
  reports: Report[]; audit: AuditEntry[]; settings: Settings; staff: Staff[]; loaded: boolean
}

export const ROLE_LABEL = { sender: 'Sender', broker: 'Broker', carrier: 'Transport company', driver: 'Driver' } as const
const DEFAULT_SETTINGS: Settings = { abn_check_enabled: false, expiry_warning_days: 30, support_email: '', required_documents: DEFAULT_REQUIRED, contact: DEFAULT_CONTACT, notifications: DEFAULT_NOTIFY }

const KEY = 'alb-admin-demo-v2'
const demoInitial = (): State => ({
  accounts: seedAccounts, loads: seedLoads, bookings: seedBookings, categories: seedCategories,
  reports: seedReports, audit: seedAudit, settings: seedSettings, staff: seedStaff, loaded: true,
})
const liveInitial = (): State => ({ accounts: [], loads: [], bookings: [], categories: [], reports: [], audit: [], settings: DEFAULT_SETTINGS, staff: [], loaded: false })

let state: State = (() => {
  if (!isDemo) return liveInitial()
  try { const raw = localStorage.getItem(KEY); if (raw) return JSON.parse(raw) as State } catch { /* ignore */ }
  return demoInitial()
})()
const listeners = new Set<() => void>()
function commit(next: State) {
  state = next
  if (isDemo) { try { localStorage.setItem(KEY, JSON.stringify(state)) } catch { /* ignore */ } }
  listeners.forEach((l) => l())
}
export function useStore<T>(select: (s: State) => T): T {
  return useSyncExternalStore((cb) => { listeners.add(cb); return () => listeners.delete(cb) }, () => select(state))
}

let actor = 'Staff'
export const setActor = (n: string) => { actor = n }
let onError: (m: string) => void = () => {}
export const setErrorHandler = (f: (m: string) => void) => { onError = f }
const log = (action: string, target: string): AuditEntry => ({ id: crypto.randomUUID(), at: new Date().toISOString(), actor, action, target })
const label = (a: Account) => `${a.name} (${ROLE_LABEL[a.role]})`

/* ---------------- live (Supabase) ---------------- */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = Record<string, any>

export async function refresh() {
  if (!supabase) return
  const [a, l, b, c, r, au, s, st] = await Promise.all([
    supabase.from('admin_accounts').select('*').order('submitted', { ascending: false }),
    supabase.from('admin_loads').select('*'),
    supabase.from('admin_bookings').select('*'),
    supabase.from('load_categories').select('*').order('sort'),
    supabase.from('admin_reports').select('*'),
    supabase.from('audit_logs').select('*').order('at', { ascending: false }).limit(200),
    supabase.from('settings').select('*'),
    supabase.from('staff').select('id,name,email,role').order('name'),
  ])
  const err = [a, l, b, c, r, s].find((x) => x.error)?.error
  if (err) { onError(`Could not load data: ${err.message}`); return }
  const settings = { ...DEFAULT_SETTINGS }
  ;(s.data as Row[]).forEach((x) => { (settings as Row)[x.key] = x.value })
  commit({
    loaded: true, settings,
    // sign-ups that have not pressed "Submit for review" yet stay out of the panel
    accounts: (a.data as Row[]).filter((x) => x.status !== 'pending' || x.submitted_at)
      .map((x) => ({ ...x, submitted: x.submitted_at ?? x.submitted }) as Row)
      .sort((x, y) => String(y.submitted).localeCompare(String(x.submitted)))
      .map((x) => ({ ...x, reason: x.reason ?? undefined, licence: x.licence ?? undefined, docs: x.docs ?? [],
      docItems: ((x.doc_items ?? []) as Row[]).map((d) => ({ id: d.id, label: d.label, kind: d.kind, status: d.status, expiresOn: d.expires_on ?? undefined, path: d.path ?? undefined }) as DocItem) }) as Account),
    staff: (st.data ?? []) as Staff[],
    loads: (l.data as Row[]).map((x) => ({ id: x.id, category: x.category, from: x.from, to: x.to, pickup: x.pickup, rate: Number(x.rate), rateType: x.rate_type, negotiable: x.negotiable, poster: x.poster, status: x.status, posterId: x.poster_id ?? undefined, deliveryDate: x.delivery_date ?? undefined, truckType: x.truck_type ?? undefined, weightKg: x.weight_kg ?? undefined, litres: x.litres ?? undefined, pallets: x.pallets ?? undefined, notes: x.notes ?? undefined, createdAt: x.created_at ?? undefined, parentId: x.parent_load_id ?? undefined }) as Load),
    bookings: (b.data as Row[]).map((x) => ({ id: x.id, loadId: x.load_id, route: x.route, carrier: x.carrier, driver: x.driver, step: x.step, rate: x.agreed_rate != null ? Number(x.agreed_rate) : undefined, createdAt: x.created_at ?? undefined, events: x.events ?? [] }) as Booking),
    categories: c.data as Category[],
    reports: (r.data as Row[]).map((x) => ({ id: x.id, against: x.against, by: x.by, reason: x.reason, date: x.date, status: x.status, againstId: x.against_id ?? undefined, byId: x.reporter_id ?? undefined, loadId: x.load_id ?? undefined,
      againstRole: x.against_role ?? undefined, byRole: x.by_role ?? undefined, loadFrom: x.load_from ?? undefined, loadTo: x.load_to ?? undefined, loadRate: x.load_rate != null ? Number(x.load_rate) : undefined, loadRateType: x.load_rate_type ?? undefined, loadStatus: x.load_status ?? undefined,
      note: x.resolve_note ?? undefined, resolvedAt: x.resolved_at ?? undefined, resolvedBy: x.resolved_by_name ?? undefined }) as Report),
    audit: ((au.data ?? []) as AuditEntry[]),
  })
}
/* ---- realtime: any change in the database refreshes the screen ---- */
let channel: ReturnType<NonNullable<typeof supabase>['channel']> | null = null
let timer: ReturnType<typeof setTimeout> | undefined
let notify: (m: string) => void = () => {}
export const setNotifyHandler = (f: (m: string) => void) => { notify = f }
let liveListener: (on: boolean) => void = () => {}
export const setLiveListener = (f: (on: boolean) => void) => { liveListener = f }

export function startRealtime() {
  if (!supabase || channel) return
  const bump = () => { clearTimeout(timer); timer = setTimeout(refresh, 250) }
  channel = supabase.channel('admin-live')
  for (const table of ['profiles', 'loads', 'bookings', 'reports', 'load_categories', 'settings', 'audit_logs', 'documents', 'staff']) {
    channel.on('postgres_changes', { event: '*', schema: 'public', table }, (p: { eventType: string; new: Row }) => {
      // announce an application when it is submitted, not when the account is first created
      if (table === 'profiles' && p.eventType === 'UPDATE' && p.new.status === 'pending' && p.new.submitted_at && Date.now() - Date.parse(p.new.submitted_at) < 10_000)
        notify(`Ready for review: ${p.new.full_name ?? 'someone'} (${ROLE_LABEL[p.new.role as keyof typeof ROLE_LABEL] ?? ''})`)
      if (table === 'reports' && p.eventType === 'INSERT') notify('New report from a user')
      bump()
    })
  }
  channel.subscribe((status) => liveListener(status === 'SUBSCRIBED'))
}
export function stopRealtime() {
  if (supabase && channel) supabase.removeChannel(channel)
  channel = null; liveListener(false)
}

export function clearStore() { stopRealtime(); if (!isDemo) commit(liveInitial()) }

/** Runs a write; RLS blocks silently, so an empty result means "not allowed". */
async function write(q: PromiseLike<{ data: unknown[] | null; error: { message: string } | null }>): Promise<boolean> {
  const { data, error } = await q
  if (error) { onError(error.message); return false }
  if (!data || data.length === 0) { onError('You do not have permission to do this.'); return false }
  await refresh()
  return true
}

/** Calls the staff-admin Edge Function. Returns the setup link (or '' when there is none), or null on error. */
async function callStaffFn(body: Record<string, unknown>): Promise<string | null> {
  const { data, error } = await supabase!.functions.invoke('staff-admin', { body })
  if (error) {
    let msg = error.message
    try { const j = await (error as { context?: Response }).context?.json(); if (j?.error) msg = j.error } catch { /* ignore */ }
    if (/Failed to send|not found|404/i.test(msg)) msg = 'The staff-admin function is not deployed yet. See src/supabase/README.md.'
    onError(msg); return null
  }
  return (data as { link?: string })?.link ?? ''
}

/* ---------------- actions ---------------- */
export const actions = {
  async setAccountStatus(id: string, status: AccountStatus, reason?: string): Promise<boolean> {
    if (supabase) {
      return write(supabase.from('profiles').update({ status, reject_reason: status === 'verified' ? null : reason ?? null }).eq('id', id).select('id'))
    }
    const a = state.accounts.find((x) => x.id === id); if (!a) return false
    const verb = { verified: 'Approved', rejected: 'Rejected', suspended: 'Suspended', pending: 'Reopened' }[status]
    commit({ ...state, accounts: state.accounts.map((x) => (x.id === id ? { ...x, status, reason: status === 'verified' ? undefined : reason ?? x.reason } : x)), audit: [log(verb, label(a)), ...state.audit] })
    return true
  },
  async removeLoad(id: string): Promise<boolean> {
    if (supabase) return write(supabase.from('loads').update({ status: 'removed' }).eq('id', id).select('id'))
    commit({ ...state, loads: state.loads.map((l) => (l.id === id ? { ...l, status: 'removed' } : l)), audit: [log('Removed load', id), ...state.audit] })
    return true
  },
  async toggleCategory(id: string): Promise<boolean> {
    const c = state.categories.find((x) => x.id === id); if (!c) return false
    if (supabase) return write(supabase.from('load_categories').update({ enabled: !c.enabled }).eq('id', id).select('id'))
    commit({ ...state, categories: state.categories.map((x) => (x.id === id ? { ...x, enabled: !x.enabled } : x)), audit: [log(c.enabled ? 'Disabled category' : 'Enabled category', c.name), ...state.audit] })
    return true
  },
  async addCategory(name: string, special: boolean): Promise<boolean> {
    if (supabase) return write(supabase.from('load_categories').insert({ name, special, sort: state.categories.length + 1 }).select('id'))
    commit({ ...state, categories: [...state.categories, { id: crypto.randomUUID(), name, special, enabled: true }], audit: [log('Added category', name), ...state.audit] })
    return true
  },
  async resolveReport(id: string, note = ''): Promise<boolean> {
    if (supabase) return write(supabase.from('reports').update({ status: 'resolved', resolve_note: note.trim() || null }).eq('id', id).select('id'))
    commit({ ...state, reports: state.reports.map((r) => (r.id === id ? { ...r, status: 'resolved', note: note.trim() || undefined, resolvedAt: new Date().toISOString(), resolvedBy: actor } : r)), audit: [log('Resolved report', id), ...state.audit] })
    return true
  },
  async reopenReport(id: string): Promise<boolean> {
    if (supabase) return write(supabase.from('reports').update({ status: 'open' }).eq('id', id).select('id'))
    commit({ ...state, reports: state.reports.map((r) => (r.id === id ? { ...r, status: 'open', note: undefined, resolvedAt: undefined, resolvedBy: undefined } : r)), audit: [log('Reopened report', id), ...state.audit] })
    return true
  },
  async updateSettings(patch: Partial<Settings>): Promise<boolean> {
    if (supabase) {
      for (const [key, value] of Object.entries(patch)) {
        if (!(await write(supabase.from('settings').update({ value }).eq('key', key).select('key')))) return false
      }
      return true
    }
    commit({ ...state, settings: { ...state.settings, ...patch }, audit: [log('Changed settings', Object.keys(patch).join(', ')), ...state.audit] })
    return true
  },
  async setDocStatus(accountId: string, docId: string, status: DocStatus): Promise<boolean> {
    if (supabase) return write(supabase.from('documents').update({ status }).eq('id', docId).select('id'))
    const a = state.accounts.find((x) => x.id === accountId); const d = a?.docItems?.find((x) => x.id === docId); if (!a || !d) return false
    commit({ ...state, accounts: state.accounts.map((x) => (x.id === accountId ? { ...x, docItems: x.docItems?.map((y) => (y.id === docId ? { ...y, status } : y)) } : x)),
      audit: [log(status === 'verified' ? 'Verified document' : status === 'rejected' ? 'Rejected document' : 'Reopened document', `${d.label} · ${a.name}`), ...state.audit] })
    return true
  },
  /** Returns a short-lived link to the file (live: 5-minute signed link, demo: a sample picture). */
  async docUrl(d: DocItem): Promise<string | null> {
    if (!supabase) {
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="420"><rect width="640" height="420" fill="#f4f6f8"/><rect x="20" y="20" width="600" height="380" rx="14" fill="#fff" stroke="#cfd6dd"/><rect x="48" y="52" width="120" height="16" rx="8" fill="#0E7490"/><text x="48" y="120" font-family="Arial" font-size="26" font-weight="700" fill="#141922">${d.label.replace(/[<&]/g, '')}</text><text x="48" y="156" font-family="Arial" font-size="15" fill="#6b7785">SAMPLE DOCUMENT (demo mode)</text>${[200, 228, 256, 284, 312].map((y) => `<rect x="48" y="${y}" width="${420 - (y % 5) * 12}" height="10" rx="5" fill="#e3e8ee"/>`).join('')}</svg>`
      return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg)
    }
    if (!d.path) { onError('No file was uploaded for this document.'); return null }
    const { data, error } = await supabase.storage.from('documents').createSignedUrl(d.path, 300)
    if (error || !data) { onError(error?.message ?? 'Could not open the file. Check you have access.'); return null }
    return data.signedUrl
  },
  /** Proof of delivery of a booking with 5-minute photo links (live only), or null when none was submitted. */
  async proofFor(bookingId: string): Promise<{ receiver: string; note?: string; at: string; urls: string[] } | null> {
    if (!supabase) return null
    const { data } = await supabase.from('delivery_proofs').select('receiver_name, note, photos, submitted_at').eq('booking_id', bookingId).maybeSingle()
    if (!data) return null
    const urls = await Promise.all((data.photos as string[]).map(async (p) => (await supabase!.storage.from('pod').createSignedUrl(p, 300)).data?.signedUrl ?? ''))
    return { receiver: data.receiver_name, note: data.note ?? undefined, at: data.submitted_at, urls: urls.filter(Boolean) }
  },
  /** Short-lived link to a user's profile photo (live only), or null when there is none. */
  async avatarUrl(profileId: string): Promise<string | null> {
    if (!supabase) return null
    const { data: p } = await supabase.from('profiles').select('avatar_path').eq('id', profileId).maybeSingle()
    if (!p?.avatar_path) return null
    const { data } = await supabase.storage.from('avatars').createSignedUrl(p.avatar_path, 300)
    return data?.signedUrl ?? null
  },
  async addStaff(name: string, email: string, role: StaffRole): Promise<string | null> {
    if (supabase) {
      const r = await callStaffFn({ action: 'invite', name, email, role, redirectTo: `${location.origin}/set-password` })
      if (r) await refresh()
      return r
    }
    if (state.staff.some((s) => s.email === email.toLowerCase())) { onError('This email is already staff'); return null }
    commit({ ...state, staff: [...state.staff, { id: crypto.randomUUID(), name, email: email.toLowerCase(), role }], audit: [log('Added staff', `${name} (${role})`), ...state.audit] })
    return `${location.origin}/set-password#demo-link`
  },
  async staffLink(id: string): Promise<string | null> {
    if (supabase) return callStaffFn({ action: 'reset_link', id, redirectTo: `${location.origin}/set-password` })
    return `${location.origin}/set-password#demo-link`
  },
  async setStaffRole(id: string, role: StaffRole): Promise<boolean> {
    if (supabase) return write(supabase.from('staff').update({ role }).eq('id', id).select('id'))
    const s = state.staff.find((x) => x.id === id); if (!s) return false
    commit({ ...state, staff: state.staff.map((x) => (x.id === id ? { ...x, role } : x)), audit: [log('Changed staff role', `${s.name}: ${s.role} → ${role}`), ...state.audit] })
    return true
  },
  async removeStaff(id: string): Promise<boolean> {
    if (supabase) { const r = await callStaffFn({ action: 'remove', id }); if (r !== null) await refresh(); return r !== null }
    const s = state.staff.find((x) => x.id === id); if (!s) return false
    commit({ ...state, staff: state.staff.filter((x) => x.id !== id), audit: [log('Removed staff', `${s.name} (${s.role})`), ...state.audit] })
    return true
  },
  resetDemo() { if (isDemo) commit(demoInitial()) },
}
