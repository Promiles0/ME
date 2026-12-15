import { useEffect, useState } from 'react'
import { apiFetch, hasApi } from './api'
import { profile } from '../data/profile'

export type Status = { available: boolean; note: string }
const fallback: Status = { available: true, note: 'Open to work · replies within 24h' }
let cached: Promise<Status> | null = null

/** Availability shown in the nav. Toggled from the admin page; no redeploy. */
export function useStatus() {
  const [s, setS] = useState<Status>(fallback)
  useEffect(() => {
    if (!hasApi) return
    cached ??= apiFetch('/status')
      .then((r) => (r.ok ? (r.json() as Promise<Status>) : fallback))
      .catch(() => fallback)
    cached.then(setS)
  }, [])
  return { ...s, note: s.note || profile.availability }
}
