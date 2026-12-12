let refreshRequest = /** @type {Promise<Response>|null} */ (null)

export async function api(path, options = {}) {
  const response = await request(path, options)
  if (response.status === 401 && !path.startsWith('/auth/')) {
    refreshRequest ||= request('/auth/refresh', { method: 'POST' }).finally(() => {
      refreshRequest = null
    })
    const refreshed = await refreshRequest
    if (refreshed.ok) return parseResponse(await request(path, options))
  }
  return parseResponse(response)
}

async function request(path, options = {}) {
  return fetch(`/api${path}`, {
    ...options,
    credentials: 'include',
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...options.headers,
    },
  })
}

async function parseResponse(response) {
  const payload = response.status === 204 ? {} : await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(payload.message || 'Unable to complete the request.')
  return payload
}
