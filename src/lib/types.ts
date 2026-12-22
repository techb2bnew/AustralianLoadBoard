export type StaffRole = 'super_admin' | 'support' | 'finance'
export type AppRole = 'sender' | 'broker' | 'carrier' | 'driver'
export type AccountStatus = 'pending' | 'verified' | 'rejected' | 'suspended'

export type DocStatus = 'pending' | 'verified' | 'rejected'
export interface DocItem { id: string; label: string; kind: string; status: DocStatus; expiresOn?: string; path?: string }

export interface Staff { id: string; name: string; email: string; role: StaffRole }

export interface Account {
  id: string
  name: string
  role: AppRole
  business: string
  abn: string
  email: string
  phone: string
  state: string
  submitted: string
  status: AccountStatus
  docs: string[]
  docItems?: DocItem[]
  truck_types?: string[]
  licence?: { number: string; cls: string; expiry: string }
  reason?: string
}

export interface Load {
  id: string
  category: string
  from: string
  to: string
  pickup: string
  rate: number
  rateType: string
  negotiable: boolean
  poster: string
  status: 'open' | 'booked' | 'closed' | 'removed'
  posterId?: string
  deliveryDate?: string
  truckType?: string
  weightKg?: number
  pallets?: number
  litres?: number
  notes?: string
  createdAt?: string
  parentId?: string // set when a broker passed another load on as this one
}

export const JOB_STEPS = ['Booked', 'Dispatched', 'Loaded', 'In transit', 'Delivered', 'ePOD submitted'] as const

export interface BookingEvent { step: number; at: string; note?: string }

export interface Booking {
  id: string
  loadId: string
  route: string
  carrier: string
  driver: string
  step: number
  rate?: number
  createdAt?: string
  events?: BookingEvent[]
}

export interface Category { id: string; name: string; special: boolean; enabled: boolean }

export interface Report { id: string; against: string; by: string; reason: string; date: string; status: 'open' | 'resolved'; againstId?: string; byId?: string; loadId?: string
  againstRole?: AppRole; byRole?: AppRole; loadFrom?: string; loadTo?: string; loadRate?: number; loadRateType?: string; loadStatus?: string
  note?: string; resolvedAt?: string; resolvedBy?: string }

export interface AuditEntry { id: string; at: string; actor: string; action: string; target: string }

export const DOC_KINDS = [
  { kind: 'abn_certificate', label: 'ABN certificate' }, { kind: 'insurance', label: 'Insurance certificate' }, { kind: 'rego', label: 'Rego papers' },
  { kind: 'licence_photo', label: 'Licence photo' }, { kind: 'profile_photo', label: 'Profile photo' }, { kind: 'broker_licence', label: 'Broker licence' },
] as const
export const TRUCK_LABEL: Record<string, string> = { HR: 'HR · Heavy rigid', HC: 'HC · Heavy combination', MC: 'MC · Multi combination', RT: 'RT · Road train' }
export type RequiredDocs = Record<AppRole, string[]>
export interface ContactInfo { email: string; phone: string; address: string; hours: string; privacy_email: string }
export interface NotifySwitches { account_status_email: boolean; expiry_reminders: boolean; new_load_alerts: boolean; booking_updates: boolean }
export interface Settings {
  abn_check_enabled: boolean; expiry_warning_days: number; support_email: string
  required_documents: RequiredDocs; contact: ContactInfo; notifications: NotifySwitches
}

export const STATE_LABEL: Record<string, string> = {
  NSW: 'New South Wales', VIC: 'Victoria', QLD: 'Queensland', WA: 'Western Australia',
  SA: 'South Australia', TAS: 'Tasmania', ACT: 'Australian Capital Territory', NT: 'Northern Territory',
}
export const stateName = (code?: string) => (code ? STATE_LABEL[code] ?? code : '—')
