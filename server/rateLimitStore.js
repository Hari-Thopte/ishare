import { RedisStore } from 'rate-limit-redis'
import { createClient } from 'redis'

export async function createRateLimitBackend(/** @type {string | undefined} */ redisUrl = undefined) {
  if (!redisUrl) return { store: null, close: async () => {} }
  const client = createClient({ url: redisUrl })
  client.on('error', (error) => console.error('Redis rate-limit error:', error.message))
  await client.connect()
  return {
    store: new RedisStore({ prefix: 'ishare:auth:', sendCommand: (...args) => client.sendCommand(args) }),
    close: () => client.quit(),
  }
}
