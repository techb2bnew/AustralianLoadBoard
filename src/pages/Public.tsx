import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Route, Mail, Phone, MapPin, Clock, ShieldCheck, Send } from 'lucide-react'
import { COMPANY, useCompany } from '../lib/company'

function Shell({ title, sub, children }: { title: string; sub: string; children: React.ReactNode }) {
  return (
    <div className="pub">
      <header className="pub-top">
        <Link to="/login" className="pub-brand"><i><Route size={18} /></i>{COMPANY.name}</Link>
        <nav><Link to="/help">How to use</Link><Link to="/privacy-policy">Privacy Policy</Link><Link to="/contact">Contact us</Link></nav>
      </header>
      <section className="pub-hero"><h1>{title}</h1><p>{sub}</p></section>
      <main className="pub-body">{children}</main>
      <footer className="pub-foot">© {COMPANY.name} · <Link to="/privacy-policy">Privacy Policy</Link> · <Link to="/contact">Contact us</Link></footer>
    </div>
  )
}

export function PrivacyPolicy() {
  const COMPANY = useCompany()
  const mail = COMPANY.privacyEmail || COMPANY.email
  return (
    <Shell title="Privacy Policy" sub={`Last updated ${COMPANY.updated}`}>
      <article className="pub-doc">
        <p>{COMPANY.name} ("we", "us") runs a freight load board that connects senders, brokers, transport companies and drivers across Australia. We handle personal information in line with the <i>Privacy Act 1988</i> (Cth) and the Australian Privacy Principles (APPs). This policy explains what we collect, why, and the choices you have.</p>

        <h2>1. What we collect</h2>
        <ul>
          <li><b>Account details:</b> name, email, mobile number, role, business name and ABN.</li>
          <li><b>Verification documents:</b> items such as driver licence, ID, insurance certificate, registration and ABN evidence that you upload so we can verify your account.</li>
          <li><b>Photos:</b> an optional profile photo, and the photos you take as proof of delivery (with the receiver's name and any note you add).</li>
          <li><b>Activity:</b> loads you post, offers, bookings, job steps, proof of delivery and reports you send us.</li>
          <li><b>Device and usage data:</b> device type, app version, push notification token and basic logs used to keep the service secure.</li>
        </ul>

        <h2>2. Why we collect it</h2>
        <ul>
          <li>To create and verify your account and keep the platform safe.</li>
          <li>To let you post, find, book and complete loads.</li>
          <li>To send notifications about bookings, job steps, new loads that suit the truck types you run, document expiry and account status.</li>
          <li>To investigate reports, prevent fraud and meet legal obligations.</li>
          <li>To maintain and improve the service.</li>
        </ul>

        <h2>3. Who we share it with</h2>
        <ul>
          <li><b>Other users, only as needed for a job.</b> For example, a sender sees the carrier and driver assigned to their booking, and a carrier sees pickup and delivery details. Once a load is booked, the people on that job can see each other\u2019s name and mobile number (sender and transport company, and transport company and its driver) so they can call about the job, also after delivery in case a call is needed later.</li>
          <li><b>Our staff,</b> who review accounts and documents. Access is limited by role.</li>
          <li><b>Service providers</b> that host data, send email and deliver push notifications on our behalf.</li>
          <li><b>Authorities</b> where the law requires or permits it.</li>
        </ul>
        <p>We do not sell your personal information.</p>

        <h2>4. Overseas storage</h2>
        <p>Our database and file storage are hosted with a cloud provider in Japan (Tokyo). Push notifications are delivered through Google (Firebase), which may process your device token and the notification text outside Australia. Your information may therefore be stored and accessed outside Australia. We take reasonable steps to make sure the provider protects it in a way that is consistent with the APPs.</p>

        <h2>5. Security</h2>
        <p>Documents are stored privately and opened only through short-lived secure links. Access to data is controlled by role, and staff actions are recorded in an audit log. No system is perfectly secure, so please keep your password private.</p>

        <h2>6. How long we keep it</h2>
        <p>We keep your information while your account is active and for as long as needed to meet legal, tax and dispute obligations. When it is no longer needed we delete or de-identify it.</p>

        <h2>7. Your choices and rights</h2>
        <ul>
          <li>Ask to access or correct the personal information we hold about you.</li>
          <li>Edit your details, or delete your account, in the app under Profile. Some records we must keep by law are kept in anonymous form.</li>
          <li>Turn off push notifications, camera or photo access in your device settings, and switch off new load alerts by leaving your truck types empty in Edit profile.</li>
        </ul>

        <h2>8. Complaints</h2>
        <p>If you have a concern, contact us first and we will respond promptly. If you are not satisfied, you can complain to the Office of the Australian Information Commissioner (OAIC) at <b>oaic.gov.au</b>.</p>

        <h2>9. Contact</h2>
        <p>{mail ? <>Privacy questions: <a href={`mailto:${mail}`}>{mail}</a>. </> : null}You can also use our <Link to="/contact">contact page</Link>.</p>

        <h2>10. Changes</h2>
        <p>We may update this policy from time to time. The date at the top shows when it last changed.</p>
      </article>
    </Shell>
  )
}

export function Contact() {
  const COMPANY = useCompany()
  const [f, setF] = useState({ name: '', email: '', subject: '', message: '' })
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value })
  const items = [
    { icon: Mail, label: 'Email', value: COMPANY.email, href: COMPANY.email && `mailto:${COMPANY.email}` },
    { icon: Phone, label: 'Phone', value: COMPANY.phone, href: COMPANY.phone && `tel:${COMPANY.phone.replace(/\s/g, '')}` },
    { icon: MapPin, label: 'Address', value: COMPANY.address, href: '' },
    { icon: Clock, label: 'Hours', value: COMPANY.hours, href: '' },
  ].filter((i) => i.value)
  const ok = f.name.trim() && /^\S+@\S+\.\S+$/.test(f.email) && f.message.trim()
  const send = (e: React.FormEvent) => {
    e.preventDefault()
    if (!ok || !COMPANY.email) return
    const body = `${f.message}\n\n— ${f.name} (${f.email})`
    window.location.href = `mailto:${COMPANY.email}?subject=${encodeURIComponent(f.subject || 'Enquiry')}&body=${encodeURIComponent(body)}`
  }
  return (
    <Shell title="Contact us" sub="Questions about your account, a load or your privacy? We are here to help.">
      <div className="pub-grid">
        <div className="pub-card">
          <h3><ShieldCheck size={18} /> Get in touch</h3>
          {items.length ? items.map((i) => (
            <div className="pub-row" key={i.label}><i><i.icon size={16} /></i><div><small>{i.label}</small>{i.href ? <a href={i.href}>{i.value}</a> : <b>{i.value}</b>}</div></div>
          )) : <p className="pub-muted">Contact details will be listed here soon.</p>}
        </div>
        <form className="pub-card" onSubmit={send}>
          <h3><Send size={18} /> Send a message</h3>
          <label>Your name<input value={f.name} onChange={set('name')} placeholder="Your name" /></label>
          <label>Email<input type="email" value={f.email} onChange={set('email')} placeholder="you@company.com" /></label>
          <label>Subject<input value={f.subject} onChange={set('subject')} placeholder="How can we help?" /></label>
          <label>Message<textarea rows={5} value={f.message} onChange={set('message')} placeholder="Write your message" /></label>
          <button className="btn p" disabled={!ok || !COMPANY.email}>Send message</button>
          {!COMPANY.email && <p className="pub-muted">Messaging opens once a contact email is set.</p>}
        </form>
      </div>
    </Shell>
  )
}
