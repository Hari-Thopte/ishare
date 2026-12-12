import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { configureTelemetry } from '../lib/telemetry.js'

const storageKey = 'ishare_privacy_preferences_v1'
const defaults = { analytics: false, errorReporting: false, decided: false }
const PrivacyContext = createContext(
  /** @type {{ preferences: typeof defaults, updatePreferences: (updates: Partial<typeof defaults>) => void } | null} */ (null),
)

export function PrivacyProvider({ children }) {
  const [preferences, setPreferences] = useState(loadPreferences)

  useEffect(() => {
    configureTelemetry(preferences)
  }, [preferences])

  const value = useMemo(
    () => ({
      preferences,
      updatePreferences: (updates) => {
        const next = { ...preferences, ...updates, decided: true }
        localStorage.setItem(storageKey, JSON.stringify(next))
        setPreferences(next)
      },
    }),
    [preferences],
  )

  return <PrivacyContext.Provider value={value}>{children}</PrivacyContext.Provider>
}

export function usePrivacy() {
  const ctx = useContext(PrivacyContext)
  if (!ctx) throw new Error('usePrivacy must be used inside PrivacyProvider')
  return ctx
}

function loadPreferences() {
  try {
    return { ...defaults, ...JSON.parse(localStorage.getItem(storageKey) || '{}') }
  } catch {
    return defaults
  }
}
