import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider } from './lib/auth'
import Layout from './components/Layout'
import Login from './pages/Login'
import Dashboard from './pages/Dashboard'
import Verification from './pages/Verification'
import Users from './pages/Users'
import Loads from './pages/Loads'
import Bookings from './pages/Bookings'
import Categories from './pages/Categories'
import Reports from './pages/Reports'
import SettingsPage from './pages/SettingsPage'
import Audit from './pages/Audit'
import { FeedbackProvider } from './components/Feedback'
import StaffPage from './pages/StaffPage'
import SetPassword from './pages/SetPassword'
import { Contact, PrivacyPolicy } from './pages/Public'
import HelpRoute from './pages/HelpRoute'

export default function App() {
  return (
    <AuthProvider>
      <FeedbackProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/set-password" element={<SetPassword />} />
          <Route path="/privacy-policy" element={<PrivacyPolicy />} />
          <Route path="/privacy" element={<Navigate to="/privacy-policy" replace />} />
          <Route path="/contact" element={<Contact />} />
          <Route path="/help" element={<HelpRoute />} />
          <Route element={<Layout />}>
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/verification" element={<Verification />} />
            <Route path="/users" element={<Users />} />
            <Route path="/loads" element={<Loads />} />
            <Route path="/bookings" element={<Bookings />} />
            <Route path="/categories" element={<Categories />} />
            <Route path="/reports" element={<Reports />} />
            <Route path="/staff" element={<StaffPage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="/audit" element={<Audit />} />
          </Route>
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </BrowserRouter>
      </FeedbackProvider>
    </AuthProvider>
  )
}



