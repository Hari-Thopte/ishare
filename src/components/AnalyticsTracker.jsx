import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'
import { trackEvent } from '../lib/telemetry.js'

export function AnalyticsTracker() {
  const location = useLocation()
  const { user } = useAuth()
  useEffect(() => {
    if (user) trackEvent('page_view')
  }, [location.pathname, user])
  return null
}
