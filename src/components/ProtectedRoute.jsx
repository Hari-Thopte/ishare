import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'
import { PageLoader } from './AsyncState.jsx'

export function ProtectedRoute({ children }) {
  const { user, loading } = useAuth()
  const location = useLocation()
  if (loading) return <PageLoader label="Loading Ishare…" fullScreen />
  if (!user) return <Navigate to="/auth" replace state={{ from: location.pathname }} />
  return children
}
