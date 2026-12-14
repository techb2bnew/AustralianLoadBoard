import type { Account } from './types'

export interface Expiring { key: string; accountId: string; name: string; what: string; date: string; days: number }

/** Licences and documents that expire within `window` days (or already have), soonest first. Verified accounts only. */
export function expiringSoon(accounts: Account[], window: number): Expiring[] {
  const today = new Date(new Date().toDateString()).getTime()
  const out: Expiring[] = []
  const add = (a: Account, key: string, what: string, date?: string) => {
    if (!date) return
    const days = Math.round((new Date(date).getTime() - today) / 864e5)
    if (days <= window) out.push({ key, accountId: a.id, name: a.name, what, date, days })
  }
  for (const a of accounts) {
    if (a.status !== 'verified') continue
    add(a, `${a.id}-lic`, 'Driver licence', a.licence?.expiry)
    for (const d of a.docItems ?? []) if (d.status === 'verified') add(a, d.id, d.label, d.expiresOn)
  }
  return out.sort((x, y) => x.days - y.days)
}
