import type { Account, AuditEntry, Booking, BookingEvent, Category, ContactInfo, Load, NotifySwitches, Report, RequiredDocs, Settings, Staff } from './types'

const inDays = (n: number) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10)
const day = (n: number) => new Date(Date.now() - n * 864e5).toISOString()

const baseAccounts: Account[] = [
  { id: 'a1', name: 'Jack Wilson', role: 'carrier', business: 'Wilson Haulage Pty Ltd', abn: '18612904113', email: 'jack@wilsonhaulage.com.au', phone: '0412 345 678', state: 'NSW', submitted: day(0.2), status: 'pending', docs: ['ABN certificate', 'Insurance certificate', 'Rego papers'] },
  { id: 'a2', name: 'Priya Nair', role: 'broker', business: 'Southern Cross Freight', abn: '51824753556', email: 'priya@scfreight.com.au', phone: '0421 987 654', state: 'VIC', submitted: day(0.6), status: 'pending', docs: ['ABN certificate', 'Broker licence'] },
  { id: 'a3', name: 'Liam O’Connor', role: 'driver', business: 'Wilson Haulage Pty Ltd', abn: '18612904113', email: 'liam.oc@gmail.com', phone: '0433 222 111', state: 'NSW', submitted: day(1), status: 'pending', docs: ['Licence photo', 'Profile photo'], licence: { number: 'NSW 48291034', cls: 'MC', expiry: '2027-08-14' } },
  { id: 'a4', name: 'Sarah Chen', role: 'sender', business: 'Chen Fresh Produce', abn: '33102120005', email: 'sarah@chenfresh.com.au', phone: '0400 555 123', state: 'QLD', submitted: day(1.4), status: 'pending', docs: ['ABN certificate'] },
  { id: 'a5', name: 'Mick Doyle', role: 'driver', business: 'Doyle Transport', abn: '12345678901', email: 'mick@doyletransport.com.au', phone: '0455 010 020', state: 'SA', submitted: day(2), status: 'pending', docs: ['Licence photo', 'Profile photo'], licence: { number: 'SA 7712345', cls: 'HR', expiry: '2026-12-20' } },
  { id: 'a6', name: 'Amelia Brooks', role: 'carrier', business: 'Brooks Bulk Haulers', abn: '53004085616', email: 'amelia@brooksbulk.com.au', phone: '0466 321 654', state: 'WA', submitted: day(3), status: 'verified', docs: ['ABN certificate', 'Insurance certificate'] },
  { id: 'a7', name: 'Tom Nguyen', role: 'sender', business: 'Nguyen Building Supplies', abn: '16009340555', email: 'tom@nguyenbs.com.au', phone: '0477 888 999', state: 'VIC', submitted: day(5), status: 'verified', docs: ['ABN certificate'] },
  { id: 'a8', name: 'Dean Fraser', role: 'broker', business: 'Fraser Logistics', abn: '88000014675', email: 'dean@fraserlog.com.au', phone: '0488 111 222', state: 'NSW', submitted: day(6), status: 'rejected', reason: 'ABN certificate is unreadable. Please upload a clear copy.', docs: ['ABN certificate'] },
  { id: 'a9', name: 'Kyle Barnes', role: 'driver', business: 'Brooks Bulk Haulers', abn: '53004085616', email: 'kyle.b@outlook.com', phone: '0499 765 432', state: 'WA', submitted: day(8), status: 'suspended', reason: 'Licence expired', docs: ['Licence photo'], licence: { number: 'WA 5561209', cls: 'HC', expiry: '2026-11-30' } },
  { id: 'a10', name: 'Grace Murphy', role: 'carrier', business: 'Murphy & Sons Transport', abn: '24000045678', email: 'grace@murphysons.com.au', phone: '0411 909 808', state: 'TAS', submitted: day(9), status: 'verified', docs: ['ABN certificate', 'Insurance certificate', 'Rego papers'] },
]

export const seedLoads: Load[] = [
  { id: 'L-1042', category: 'General freight', from: 'Sydney NSW', to: 'Melbourne VIC', pickup: '2026-12-14', rate: 3.2, rateType: 'per km', negotiable: true, poster: 'Nguyen Building Supplies', status: 'open', posterId: 'a7', deliveryDate: '2026-12-15', truckType: 'HC', weightKg: 18000, notes: 'Dock appointment needed. Forklift at both ends.', createdAt: day(2) },
  { id: 'L-1043', category: 'Refrigerated', from: 'Brisbane QLD', to: 'Sydney NSW', pickup: '2026-12-13', rate: 4800, rateType: 'per load', negotiable: false, poster: 'Chen Fresh Produce', status: 'open', posterId: 'a4', deliveryDate: '2026-12-14', truckType: 'HC', weightKg: 14000, pallets: 22, notes: 'Keep at 2 to 4 °C. Temperature log required.', createdAt: day(1) },
  { id: 'L-1044', category: 'Fuel', from: 'Perth WA', to: 'Kalgoorlie WA', pickup: '2026-12-15', rate: 0.11, rateType: 'per litre', negotiable: true, poster: 'Brooks Bulk Haulers', status: 'booked', posterId: 'a6', deliveryDate: '2026-12-16', truckType: 'HC', litres: 36000, notes: 'Dangerous goods licence required.', createdAt: day(4) },
  { id: 'L-1045', category: 'Pallets', from: 'Adelaide SA', to: 'Melbourne VIC', pickup: '2026-12-16', rate: 38, rateType: 'per pallet', negotiable: true, poster: 'Southern Cross Freight', status: 'open', posterId: 'a2', deliveryDate: '2026-12-17', truckType: 'HR', pallets: 24, createdAt: day(1) },
  { id: 'L-1046', category: 'Livestock', from: 'Dubbo NSW', to: 'Wagga Wagga NSW', pickup: '2026-12-12', rate: 2100, rateType: 'per load', negotiable: false, poster: 'Murphy & Sons Transport', status: 'booked', posterId: 'a10', deliveryDate: '2026-12-12', truckType: 'HR', notes: '120 head of sheep. Water stop not required.', createdAt: day(3) },
  { id: 'L-1047', category: 'Building materials', from: 'Melbourne VIC', to: 'Hobart TAS', pickup: '2026-12-18', rate: 6200, rateType: 'per load', negotiable: true, poster: 'Nguyen Building Supplies', status: 'removed', posterId: 'a7', truckType: 'MC', weightKg: 26000, notes: 'Removed by staff.', createdAt: day(5) },
]

const ev = (steps: number, base: number): BookingEvent[] => ['Booked', 'Dispatched', 'Loaded', 'In transit', 'Delivered', 'ePOD submitted'].slice(0, steps + 1).map((_, i) => ({ step: i, at: day(base - i * 0.3) }))
export const seedBookings: Booking[] = [
  { id: 'B-501', loadId: 'L-1044', route: 'Perth WA → Kalgoorlie WA', carrier: 'Brooks Bulk Haulers', driver: 'Kyle Barnes', step: 3, rate: 0.11, createdAt: day(2), events: ev(3, 2) },
  { id: 'B-502', loadId: 'L-1046', route: 'Dubbo NSW → Wagga Wagga NSW', carrier: 'Murphy & Sons Transport', driver: 'Grace Murphy', step: 1, rate: 2100, createdAt: day(1), events: ev(1, 1) },
  { id: 'B-503', loadId: 'L-1031', route: 'Sydney NSW → Canberra ACT', carrier: 'Wilson Haulage Pty Ltd', driver: 'Liam O’Connor', step: 5, rate: 1500, createdAt: day(9), events: ev(5, 9) },
  { id: 'B-504', loadId: 'L-1029', route: 'Melbourne VIC → Adelaide SA', carrier: 'Brooks Bulk Haulers', driver: 'Amelia Brooks', step: 4, rate: 3900, createdAt: day(6), events: ev(4, 6) },
]

const cats: [string, boolean][] = [
  ['General freight', false], ['Pallets', false], ['Refrigerated', true], ['Frozen', true], ['Dangerous goods', true],
  ['Fuel', true], ['Livestock', true], ['Oversized', true], ['Building materials', false], ['Machinery', false],
  ['Vehicles', false], ['Furniture', false], ['Food & beverage', false], ['Grain & produce', false], ['Containers', false],
  ['Timber', false], ['Waste & recycling', false],
]
export const seedCategories: Category[] = cats.map(([name, special], i) => ({ id: `c${i + 1}`, name, special, enabled: true }))

export const seedReports: Report[] = [
  { id: 'R-21', against: 'Kyle Barnes', by: 'Brooks Bulk Haulers', reason: 'Driver did not turn up for pickup', date: day(1), status: 'open', againstId: 'a9', byId: 'a6', loadId: 'L-1044' },
  { id: 'R-20', against: 'Nguyen Building Supplies', by: 'Wilson Haulage Pty Ltd', reason: 'Load weight was wrong on the listing', date: day(3), status: 'open', againstId: 'a7', byId: 'a1', loadId: 'L-1042' },
  { id: 'R-19', against: 'Fraser Logistics', by: 'Chen Fresh Produce', reason: 'Spam load posts', date: day(7), status: 'resolved', againstId: 'a8', byId: 'a4' },
]

export const seedAudit: AuditEntry[] = [
  { id: 'e1', at: day(0.3), actor: 'Maya Patel', action: 'Approved', target: 'Amelia Brooks (Transport company)' },
  { id: 'e2', at: day(1.1), actor: 'Maya Patel', action: 'Rejected', target: 'Dean Fraser (Broker)' },
  { id: 'e3', at: day(2.2), actor: 'Arun Sharma', action: 'Suspended', target: 'Kyle Barnes (Driver)' },
  { id: 'e4', at: day(4), actor: 'Arun Sharma', action: 'Removed load', target: 'L-1047' },
]

const kindOf = (label: string) =>
  /ABN/i.test(label) ? 'abn_certificate' : /Insurance/i.test(label) ? 'insurance' : /Rego/i.test(label) ? 'rego'
  : /Licence photo|Driver licence/i.test(label) ? 'licence_photo' : /Profile/i.test(label) ? 'profile_photo' : /Broker/i.test(label) ? 'broker_licence' : 'other'

export const seedAccounts: Account[] = baseAccounts.map((a) => ({
  ...a,
  docItems: a.docs.map((label, i) => ({
    id: `${a.id}-d${i}`, label, kind: kindOf(label),
    status: a.status === 'verified' ? 'verified' as const : a.status === 'rejected' && i === 0 ? 'rejected' as const : 'pending' as const,
    expiresOn: /Insurance/.test(label) ? (a.id === 'a6' ? inDays(12) : a.id === 'a10' ? inDays(-3) : '2027-03-31') : undefined,
    path: `demo/${a.id}/${i}.png`,
  })),
}))

export const seedStaff: Staff[] = [
  { id: 's1', name: 'Arun Sharma', email: 'admin@loadboard.test', role: 'super_admin' },
  { id: 's2', name: 'Maya Patel', email: 'support@loadboard.test', role: 'support' },
  { id: 's3', name: 'Noah Reid', email: 'finance@loadboard.test', role: 'finance' },
]

export const DEFAULT_REQUIRED: RequiredDocs = { sender: ['abn_certificate'], broker: ['abn_certificate'], carrier: ['abn_certificate', 'insurance', 'rego'], driver: ['licence_photo', 'profile_photo'] }
export const DEFAULT_CONTACT: ContactInfo = { email: '', phone: '', address: '', hours: '', privacy_email: '' }
export const DEFAULT_NOTIFY: NotifySwitches = { account_status_email: true, expiry_reminders: true, new_load_alerts: true, booking_updates: true }
export const seedSettings: Settings = { abn_check_enabled: false, expiry_warning_days: 30, support_email: 'support@loadboard.example', required_documents: DEFAULT_REQUIRED, contact: DEFAULT_CONTACT, notifications: DEFAULT_NOTIFY }
