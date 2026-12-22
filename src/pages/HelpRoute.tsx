import { useRef } from 'react'
import { Navigate } from 'react-router-dom'
import Layout from '../components/Layout'
import { useAuth } from '../lib/auth'
import Help from './Help'

// Signed-in staff read the guide inside the admin panel; visitors get the public page with a Sign in button.
export default function HelpRoute() {
  const { user, ready } = useAuth()
  const wasSignedIn = useRef(false)
  if (!ready) return null
  if (user) { wasSignedIn.current = true; return <Layout><Help inside /></Layout> }
  // signing out while reading the guide goes to the login screen, like every other admin page
  return wasSignedIn.current ? <Navigate to="/login" replace /> : <Help />
}
