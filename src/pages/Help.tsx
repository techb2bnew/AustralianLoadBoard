import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, BookOpen, Flag, LayoutDashboard, Lightbulb, LogIn, Maximize2, PackageSearch, Route, ScrollText, Settings, ShieldCheck, Tags, Truck, UserCog, Users } from 'lucide-react'
import { COMPANY } from '../lib/company'

// Public "How to use" guide for the admin panel. Screenshots in /public/help are from demo data only.
const ALL = 'Super Admin · Support'
const SUPER = 'Super Admin'

const SECTIONS: { id: string; title: string; who: string; img?: string; intro: string; steps: string[]; note?: string }[] = [
  {
    id: 'signin', title: 'Sign in', who: 'All staff', intro: 'The admin panel is for staff only.',
    steps: ['Open the admin website and enter your work email and password.', 'First time, or forgot your password: ask a Super Admin for a password link. Open it and choose your own password. The link works once and expires in about an hour.', 'To sign out, open your name at the top right and choose Sign out.'],
  },
  {
    id: 'dashboard', title: 'Dashboard', who: 'All staff', img: 'dashboard', intro: 'A quick view of what needs your attention.',
    steps: ['The top cards show accounts waiting for review, verified accounts, open loads and active jobs.', 'Press Review queue to start on new sign-ups.', 'Scroll down for recent activity, accounts by role and documents that expire soon.'],
    note: 'Finance staff see the Dashboard only for now.',
  },
  {
    id: 'verification', title: 'Verification: approve or reject sign-ups', who: ALL, img: 'verification', intro: 'New accounts appear here after the person presses Submit for review in the app.',
    steps: ['Press Review on a person.', 'Check the business name, ABN, phone and state. For a transport company, check the truck types.', 'Open each document with View, then mark it verified or reject it.', 'Press Approve. This is only possible when all required documents are uploaded.', 'To say no, press Reject and write the reason. The person sees the reason in the app, can fix it and apply again.'],
    note: 'When the ABN check is ON, the drawer also shows what the Australian Business Register says about the ABN. Compare the business name before approving.',
  },
  {
    id: 'users', title: 'Users & companies', who: ALL, img: 'users', intro: 'Everyone who has been approved.',
    steps: ['Search by name, business, email or ABN, or filter by role.', 'Press a row to see the details and documents.', 'Suspend stops the person from signing in, posting and booking. Reinstate lets them back in.'],
  },
  {
    id: 'loads', title: 'Loads', who: ALL, img: 'loads', intro: 'All loads posted in the app.',
    steps: ['Use the tabs: Open, Booked, Closed and Removed.', 'Press a row to see pickup, delivery, truck type, rate, who posted it and the booking.', 'Remove takes a load off the load board. Be careful with booked loads, because removing one affects the job.'],
  },
  {
    id: 'bookings', title: 'Bookings & jobs', who: ALL, img: 'bookings', intro: 'Follow each job from booking to proof of delivery.',
    steps: ['The bar shows how far the job is. The step name is on the right.', 'Press a row to see the timeline, the agreed rate, the transport company and the driver.', 'After delivery you can see the photos, who received the load and any note.'],
  },
  {
    id: 'categories', title: 'Load categories', who: SUPER, img: 'categories', intro: 'The types of freight senders can choose.',
    steps: ['Turn a category off to hide it from new loads.', 'To add one, type the name, tick Needs special handling if it applies, then press Add category.'],
  },
  {
    id: 'reports', title: 'Reports', who: ALL, img: 'reports', intro: 'Complaints sent from the app.',
    steps: ['Press Review on an open report to see who reported whom and which load it is about.', 'Look into it, then write a reply and press Mark resolved.', 'Use Reopen if it is not finished.'],
    note: 'The person who reported can read your reply in the app. Do not put private details of the other side in it.',
  },
  {
    id: 'staff', title: 'Staff and roles', who: SUPER, img: 'staff', intro: 'Who can use the admin panel.',
    steps: ['Press Add staff, enter the name and work email and choose a role.', 'Copy the password link and send it to the person yourself. No email is sent.', 'Change a role from the list, send a new password link, or remove a person.', 'Roles: Super Admin can do everything. Support handles verification, users, loads, bookings and reports. Finance sees the Dashboard only for now.'],
  },
  {
    id: 'settings', title: 'Settings', who: SUPER, img: 'settings', intro: 'Rules and switches for the whole platform.',
    steps: ['ABN check: when ON, a wrong ABN is blocked at sign-up.', 'Expiry warning window: how many days before a document expires the warnings start.', 'Required documents: choose what each account type must upload.', 'Contact details: shown on the public Contact and Privacy Policy pages.', 'Notifications: turn push alerts and account status emails (approved, rejected, suspended) on or off.'],
  },
  {
    id: 'audit', title: 'Audit log', who: SUPER, img: 'audit', intro: 'A record of who did what, and when.',
    steps: ['Check it when you need to know who approved, rejected, suspended or removed something.'],
  },
]

const ICONS: Record<string, typeof LogIn> = {
  signin: LogIn, dashboard: LayoutDashboard, verification: ShieldCheck, users: Users, loads: PackageSearch,
  bookings: Truck, categories: Tags, reports: Flag, staff: UserCog, settings: Settings, audit: ScrollText,
}
const short = (t: string) => t.split(':')[0]

// inside = shown within the admin panel (signed in): the panel already has its menu and header
export default function Help({ inside = false }: { inside?: boolean }) {
  const [active, setActive] = useState(SECTIONS[0].id)

  // Highlight the section being read in the side list.
  useEffect(() => {
    const seen = new IntersectionObserver(
      (entries) => entries.forEach((e) => { if (e.isIntersecting) setActive(e.target.id) }),
      { rootMargin: '-15% 0px -75% 0px' },
    )
    SECTIONS.forEach((s) => { const el = document.getElementById(s.id); if (el) seen.observe(el) })
    return () => seen.disconnect()
  }, [])

  return (
    <div className={inside ? 'help inside' : 'help'}>
      {!inside && <header className="help-hero">
        <div className="help-wrap">
          <div className="help-bar">
            <Link to="/login" className="help-brand"><i><Route size={18} /></i>{COMPANY.name}</Link>
            <Link to="/login" className="help-signin">Sign in <ArrowRight size={15} /></Link>
          </div>
          <span className="help-pill"><BookOpen size={14} /> Admin guide</span>
          <h1>How to use the admin panel</h1>
          <p>Short steps and a picture for every page. Pick a topic to jump straight to it.</p>
        </div>
      </header>}

      <div className="help-wrap help-grid">
        <nav className="help-toc" aria-label="Topics">
          {SECTIONS.map((s) => {
            const Icon = ICONS[s.id]
            return <a key={s.id} href={`#${s.id}`} className={active === s.id ? 'on' : ''}><Icon size={16} />{short(s.title)}</a>
          })}
        </nav>

        <main>
          {SECTIONS.map((s, n) => {
            const Icon = ICONS[s.id]
            return (
              <section key={s.id} id={s.id} className="help-card">
                <div className="help-head">
                  <i><Icon size={20} /></i>
                  <div><small>Step {n + 1} of {SECTIONS.length}</small><h2>{s.title}</h2></div>
                  <span className="help-who">{s.who}</span>
                </div>
                <p className="help-intro">{s.intro}</p>
                {s.img && (
                  <a className="help-shot" href={`/help/${s.img}.jpg`} target="_blank" rel="noreferrer">
                    <span className="help-dots"><b /><b /><b /><em><Maximize2 size={12} /> Click to enlarge</em></span>
                    <img src={`/help/${s.img}.jpg`} alt={`${short(s.title)} page`} loading="lazy" />
                  </a>
                )}
                <ol>{s.steps.map((t) => <li key={t}>{t}</li>)}</ol>
                {s.note && <p className="help-note"><Lightbulb size={17} />{s.note}</p>}
              </section>
            )
          })}
          <div className="help-end">
            <div><b>Still stuck?</b><span>Screenshots show sample data only.</span></div>
            <Link to="/contact" className="btn p">Contact us</Link>
          </div>
          {!inside && <p className="help-foot">© {COMPANY.name} · <Link to="/privacy-policy">Privacy Policy</Link> · <Link to="/contact">Contact us</Link></p>}
        </main>
      </div>
    </div>
  )
}
