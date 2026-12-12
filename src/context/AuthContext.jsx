import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { api } from '../lib/api.js'

const AuthContext = createContext(/** @type {import('../types.d.ts').AuthContextValue | null} */ (null))

export function AuthProvider({ children }) {
  const [user, setUser] = useState(/** @type {import('../types.d.ts').UserProfile | null} */ (null))
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    localStorage.removeItem('ishare_token')
    api('/auth/me')
      .then(({ user: currentUser }) => setUser(currentUser))
      .catch(() => setUser(null))
      .finally(() => setLoading(false))
  }, [])

  const authenticate = useCallback(async (mode, values) => {
    const result = await api(`/auth/${mode}`, { method: 'POST', body: JSON.stringify(values) })
    setUser(result.user)
    return result.user
  }, [])

  const logout = useCallback(async () => {
    try {
      await api('/auth/logout', { method: 'POST' })
    } catch {
      /* Clear local state when offline. */
    }
    setUser(null)
  }, [])

  const refreshUser = useCallback(async () => {
    const result = await api('/auth/me')
    setUser(result.user)
  }, [])

  const clearUser = useCallback(() => setUser(null), [])

  const value = useMemo(
    () => ({
      user,
      loading,
      login: (values) => authenticate('login', values),
      register: (values) => authenticate('register', values),
      logout,
      refreshUser,
      clearUser,
    }),
    [authenticate, clearUser, loading, logout, refreshUser, user],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
