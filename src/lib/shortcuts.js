import { useEffect, useState } from 'react'

export const SHORTCUTS_STORAGE_KEY = 'ishare_single_key_shortcuts'
const CHANGE_EVENT = 'shortcuts-preference-changed'

export function areShortcutsEnabled() {
  if (typeof window === 'undefined') return true
  try {
    const value = localStorage.getItem(SHORTCUTS_STORAGE_KEY)
    return value === null ? true : value === 'true'
  } catch {
    return true
  }
}

export function setShortcutsEnabled(enabled) {
  if (typeof window === 'undefined') return
  try {
    localStorage.setItem(SHORTCUTS_STORAGE_KEY, String(Boolean(enabled)))
    window.dispatchEvent(new Event(CHANGE_EVENT))
  } catch {
    // Ignore storage quota errors
  }
}

/**
 * @returns {[boolean, (value: boolean | ((prev: boolean) => boolean)) => void]}
 */
export function useShortcutsEnabled() {
  const [enabled, setEnabledState] = useState(areShortcutsEnabled)

  useEffect(() => {
    const handleUpdate = () => {
      setEnabledState(areShortcutsEnabled())
    }

    window.addEventListener(CHANGE_EVENT, handleUpdate)
    window.addEventListener('storage', handleUpdate)
    return () => {
      window.removeEventListener(CHANGE_EVENT, handleUpdate)
      window.removeEventListener('storage', handleUpdate)
    }
  }, [])

  const setEnabled = (value) => {
    const next = typeof value === 'function' ? value(enabled) : value
    setShortcutsEnabled(next)
    setEnabledState(next)
  }

  return [enabled, setEnabled]
}
