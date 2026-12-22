import { useEffect, useState } from 'react'
import { actions } from '../lib/store'

// Signed photo links last 5 minutes, so keep them for 4 and ask again after that.
const cache = new Map<string, { at: number; url: Promise<string | null> }>()

export function useAvatar(profileId?: string) {
  const [url, setUrl] = useState<string | null>(null)
  useEffect(() => {
    let alive = true
    setUrl(null)
    if (!profileId) return
    let hit = cache.get(profileId)
    if (!hit || Date.now() - hit.at > 240_000) {
      hit = { at: Date.now(), url: actions.avatarUrl(profileId) }
      cache.set(profileId, hit)
    }
    hit.url.then((u) => { if (alive) setUrl(u) })
    return () => { alive = false }
  }, [profileId])
  return url
}
