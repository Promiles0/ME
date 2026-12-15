import { apiFetch, hasApi } from './api'

/** Anonymous usage counter for the private admin page. No cookies, no IDs. */
export function track(kind: 'visit' | 'case' | 'preview' | 'demo' | 'cv' | 'book', slug?: string) {
  if (!hasApi) return
  apiFetch('/track', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ kind, slug }), keepalive: true }).catch(() => undefined)
}
