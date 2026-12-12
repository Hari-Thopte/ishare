import { describe, expect, it } from 'vitest'
import { calculateStreak, DataStore } from './store.js'

describe('learning streaks', () => {
  const now = new Date('2026-08-17T12:00:00.000Z')

  it('counts consecutive active days including today', () => {
    expect(calculateStreak(['2026-08-14', '2026-08-15', '2026-08-16', '2026-08-17'], now)).toBe(4)
  })

  it('keeps a streak alive during the day after the latest activity', () => {
    expect(calculateStreak(['2026-08-14', '2026-08-15', '2026-08-16'], now)).toBe(3)
  })

  it('returns zero after a missed day', () => {
    expect(calculateStreak(['2026-08-14', '2026-08-15'], now)).toBe(0)
  })

  it('refuses to seed demo user in production without a database URI', async () => {
    const previous = process.env.NODE_ENV
    process.env.NODE_ENV = 'production'
    const store = new DataStore()
    await expect(store.connect()).rejects.toThrow(/production requires a persistent database/i)
    expect(store.users).toHaveLength(0)
    process.env.NODE_ENV = previous
  })
})
