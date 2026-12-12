import { Check, Download, FolderDown, HardDrive, Trash2 } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { api } from '../lib/api.js'

const OFFLINE_PACKS_STORAGE_KEY = 'ishare_downloaded_packs'

const FALLBACK_PACKS = [
  {
    id: 'everyday-greetings',
    title: 'Everyday Greetings & Basics',
    description: 'Fundamental greetings and everyday signs.',
    terms: ['Hello', 'Good morning', 'Thank you', 'Goodbye', 'Please', 'Help', 'Yes', 'No'],
  },
  {
    id: 'essential-needs',
    title: 'Essential Needs & Health',
    description: 'Signs for food, water, medical urgency, safety.',
    terms: ['Water', 'Food', 'Medicine', 'Doctor', 'Pain', 'Emergency', 'Rest', 'Toilet'],
  },
  {
    id: 'alphabet-numbers',
    title: 'ISL Alphabet & Numerals',
    description: 'Standardized 2-handed manual alphabet (A-Z) and numerals (0-10).',
    terms: [
      'A',
      'B',
      'C',
      'D',
      'E',
      'F',
      'G',
      'H',
      'I',
      'J',
      'K',
      'L',
      'M',
      'N',
      'O',
      'P',
      'Q',
      'R',
      'S',
      'T',
      'U',
      'V',
      'W',
      'X',
      'Y',
      'Z',
      '1',
      '2',
      '3',
      '4',
      '5',
      '6',
      '7',
      '8',
      '9',
      '10',
    ],
  },
].map((pack) => ({
  ...pack,
  signCount: pack.terms.length,
}))

export function OfflinePackManager() {
  const [packs, setPacks] = useState(
    /** @type {Array<{ id: string, title: string, terms: string[], signCount: number, totalSizeMb?: number, description?: string }>} */ ([]),
  )
  const [downloadedPacks, setDownloadedPacks] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(OFFLINE_PACKS_STORAGE_KEY) || '[]')
    } catch {
      return []
    }
  })
  const [loading, setLoading] = useState(true)
  const [downloadingId, setDownloadingId] = useState(/** @type {string | null} */ (null))
  const [statusMessage, setStatusMessage] = useState('')

  const loadPacks = useCallback(async () => {
    setLoading(true)
    try {
      const res = await api('/lessons/offline-packs')
      setPacks(res.packs || [])
    } catch {
      // Offline fallback
      setPacks(FALLBACK_PACKS)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadPacks()
  }, [loadPacks])

  const downloadPack = async (pack) => {
    setDownloadingId(pack.id)
    setStatusMessage('')

    try {
      if (typeof window !== 'undefined' && 'caches' in window) {
        const cache = await caches.open('ishare-offline-v4')
        const urlsToCache = [
          '/api/lessons',
          '/api/lessons/offline-packs',
          '/models/isl-signer.glb',
          '/brand/ishare-logo-poster.png',
          '/brand/ishare-logo.webm',
          '/brand/ishare-logo.mp4',
          '/icons/ishare.svg',
          '/manifest.webmanifest',
        ]
        if (pack.id === 'everyday-greetings' || pack.id === 'core-curriculum') {
          urlsToCache.push('/api/lessons/everyday-greetings', '/api/lessons/everyday-greetings/levels')
        }
        if (pack.id === 'essential-needs' || pack.id === 'core-curriculum') {
          urlsToCache.push('/api/lessons/essential-needs', '/api/lessons/essential-needs/levels')
        }
        if (pack.id === 'alphabet-numbers' || pack.id === 'core-curriculum') {
          urlsToCache.push('/api/lessons/alphabet-numbers')
        }
        let failedCount = 0
        await Promise.all(
          urlsToCache.map(async (url) => {
            try {
              const res = await fetch(url)
              if (res.ok) {
                await cache.put(url, res)
              } else {
                failedCount += 1
              }
            } catch {
              failedCount += 1
            }
          }),
        )

        if (failedCount > 0) {
          throw new Error(`Failed to download ${failedCount} offline resource(s). Pack installation aborted.`)
        }
      }

      const updated = Array.from(new Set([...downloadedPacks, pack.id]))
      setDownloadedPacks(updated)
      localStorage.setItem(OFFLINE_PACKS_STORAGE_KEY, JSON.stringify(updated))
      setStatusMessage(`Pack "${pack.title}" downloaded and ready for offline use!`)
    } catch (err) {
      setStatusMessage(`Download failed: ${err.message}`)
    } finally {
      setDownloadingId(null)
    }
  }

  const removePack = async (packId) => {
    const updated = downloadedPacks.filter((id) => id !== packId)
    setDownloadedPacks(updated)
    localStorage.setItem(OFFLINE_PACKS_STORAGE_KEY, JSON.stringify(updated))
    if (typeof window !== 'undefined' && 'caches' in window) {
      try {
        const cache = await caches.open('ishare-offline-v4')
        const packUrls = []
        if (packId === 'everyday-greetings') packUrls.push('/api/lessons/everyday-greetings', '/api/lessons/everyday-greetings/levels')
        if (packId === 'essential-needs') packUrls.push('/api/lessons/essential-needs', '/api/lessons/essential-needs/levels')
        if (packId === 'alphabet-numbers') packUrls.push('/api/lessons/alphabet-numbers')
        await Promise.all(packUrls.map((url) => cache.delete(url)))
        if (updated.length === 0) {
          const keys = await cache.keys()
          await Promise.all(keys.map((req) => cache.delete(req)))
        }
      } catch {
        // Ignore cache cleanup failures
      }
    }
    setStatusMessage('Offline pack removed from local device.')
  }

  return (
    <div className="rounded-[2rem] border border-black/8 bg-white p-6 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/5 pb-4">
        <div className="flex items-center gap-2.5">
          <div className="grid h-10 w-10 place-items-center rounded-full bg-[var(--lime)] font-bold text-[var(--ink)]">
            <FolderDown size={20} />
          </div>
          <div>
            <h3 className="font-display text-lg font-bold">Offline Vocabulary Packs</h3>
            <p className="text-xs text-[var(--muted)]">Download lesson signs to practice offline without internet connectivity.</p>
          </div>
        </div>

        <span className="flex items-center gap-1 rounded-full bg-black/5 px-3 py-1 text-xs font-bold text-[var(--muted)]">
          <HardDrive size={13} /> {downloadedPacks.length} packs installed
        </span>
      </div>

      {statusMessage && (
        <div className="mt-4 rounded-xl bg-[var(--lime)] p-3 text-xs font-bold text-[var(--ink)]" role="status">
          ✓ {statusMessage}
        </div>
      )}

      {loading ? (
        <p className="mt-4 text-xs text-[var(--muted)]">Loading available vocabulary packs...</p>
      ) : (
        <div className="mt-4 divide-y divide-black/5">
          {packs.map((pack) => {
            const isDownloaded = downloadedPacks.includes(pack.id)
            const isDownloading = downloadingId === pack.id

            return (
              <div key={pack.id} className="flex flex-wrap items-center justify-between gap-4 py-4 first:pt-0 last:pb-0">
                <div>
                  <div className="flex items-center gap-2">
                    <h4 className="font-bold text-sm">{pack.title}</h4>
                    {isDownloaded && (
                      <span className="flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                        <Check size={11} /> Offline Ready
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[var(--muted)] mt-0.5">{pack.description}</p>
                  <p className="text-[11px] text-[var(--muted)] mt-1">{pack.signCount} signs</p>
                </div>

                <div className="flex items-center gap-2">
                  {isDownloaded ? (
                    <button
                      type="button"
                      onClick={() => removePack(pack.id)}
                      className="button button-ghost !py-1.5 !px-3 text-xs text-red-600 hover:bg-red-50"
                    >
                      <Trash2 size={13} className="mr-1 inline" /> Remove Pack
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => downloadPack(pack)}
                      disabled={isDownloading}
                      className="button button-dark !py-1.5 !px-3 text-xs"
                    >
                      <Download size={13} className="mr-1 inline text-[var(--lime)]" />
                      {isDownloading ? 'Downloading...' : 'Download Pack'}
                    </button>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
