import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Eye, EyeOff, LogOut, RefreshCw } from 'lucide-react'
import { apiFetch, hasApi } from '../lib/api'

/**
 * Private dashboard at /?admin. The token is the Worker's ADMIN_TOKEN secret;
 * it is kept in this browser's localStorage only. Shows visits, what people
 * opened, contact messages and guestbook words, and toggles the "Open to
 * work" badge.
 */
type Summary = {
  daily: { day: string; n: number }[]
  kinds: { kind: string; n: number }[]
  top: { slug: string; n: number }[]
  messages: { id: number; created_at: string; name: string; email: string; message: string }[]
  words: { id: number; word: string; hidden: number; created_at: string }[]
  settings: { key: string; value: string }[]
}
const KEY = 'aroi-admin-token'

export default function Admin() {
  const [token, setToken] = useState(() => localStorage.getItem(KEY) ?? '')
  const [data, setData] = useState<Summary | null>(null)
  const [err, setErr] = useState('')
  const [note, setNote] = useState('')

  const call = useCallback(
    (path: string, body?: unknown) =>
      apiFetch(path, { method: body ? 'POST' : 'GET', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined }, 10000),
    [token],
  )

  const load = useCallback(async () => {
    if (!token) return
    setErr('')
    try {
      const r = await call('/admin/summary')
      if (r.status === 401) {
        setErr('Wrong token.')
        setData(null)
        return
      }
      const d = (await r.json()) as Summary
      setData(d)
      setNote(d.settings.find((s) => s.key === 'status_note')?.value ?? '')
    } catch {
      setErr('Could not reach the API.')
    }
  }, [token, call])

  useEffect(() => {
    document.title = 'Admin · Aroi'
    document.documentElement.classList.remove('night')
    load()
  }, [load])

  if (!hasApi) return <p className="p-10">VITE_API_URL is not set.</p>

  if (!data) {
    const login = (e: FormEvent<HTMLFormElement>) => {
      e.preventDefault()
      const t = String(new FormData(e.currentTarget).get('t') ?? '').trim()
      localStorage.setItem(KEY, t)
      setToken(t)
    }
    return (
      <main className="grid min-h-screen place-items-center bg-sage p-6 text-ink">
        <form onSubmit={login} className="w-full max-w-sm rounded-3xl bg-paper p-8 shadow-xl">
          <h1 className="display text-5xl">Admin</h1>
          <label htmlFor="t" className="eyebrow mt-6 block opacity-70">Admin token</label>
          <input id="t" name="t" type="password" defaultValue={token} autoComplete="current-password" className="mt-2 w-full rounded-xl border border-ink/15 bg-cream/50 px-4 py-3 outline-none" />
          {err && <p className="mt-3 text-sm text-red-700">{err}</p>}
          <button className="mt-5 w-full rounded-full bg-ink py-3 font-semibold text-cream">Open</button>
        </form>
      </main>
    )
  }

  const available = data.settings.find((s) => s.key === 'available')?.value !== '0'
  const count = (k: string) => data.kinds.find((x) => x.kind === k)?.n ?? 0
  const max = Math.max(1, ...data.daily.map((d) => d.n))

  return (
    <main className="min-h-screen bg-sage p-4 text-ink md:p-10">
      <div className="mx-auto max-w-6xl space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <h1 className="display text-6xl">Dashboard</h1>
          <div className="flex gap-2">
            <button onClick={load} className="inline-flex items-center gap-2 rounded-full bg-paper px-4 py-2 text-sm font-semibold"><RefreshCw className="h-4 w-4" /> Refresh</button>
            <button onClick={() => { localStorage.removeItem(KEY); setToken(''); setData(null) }} className="inline-flex items-center gap-2 rounded-full bg-paper px-4 py-2 text-sm font-semibold"><LogOut className="h-4 w-4" /> Sign out</button>
          </div>
        </header>

        <section className="rounded-3xl bg-paper p-6">
          <h2 className="eyebrow opacity-70">Availability badge</h2>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <button
              onClick={async () => { await call('/admin/status', { available: !available }); load() }}
              className={`rounded-full px-5 py-2.5 text-sm font-bold ${available ? 'bg-[#5fbf74] text-ink' : 'bg-ink/10'}`}
            >
              {available ? '● Open to work (on)' : '○ Hidden (off)'}
            </button>
            <input value={note} onChange={(e) => setNote(e.target.value.slice(0, 80))} className="min-w-64 flex-1 rounded-full border border-ink/15 bg-cream/50 px-4 py-2.5 text-sm" />
            <button onClick={async () => { await call('/admin/status', { note }); load() }} className="rounded-full bg-ink px-5 py-2.5 text-sm font-semibold text-cream">Save note</button>
          </div>
        </section>

        <section className="grid gap-4 sm:grid-cols-3 lg:grid-cols-6">
          {[['visit', 'Visitors'], ['case', 'Case notes'], ['preview', 'Live previews'], ['demo', 'Site visits'], ['cv', 'CV downloads'], ['book', 'Call bookings']].map(([k, label]) => (
            <div key={k} className="rounded-3xl bg-paper p-5">
              <p className="font-display text-5xl tabular-nums">{count(k)}</p>
              <p className="text-xs font-semibold opacity-60">{label} · 30 days</p>
            </div>
          ))}
        </section>

        <section className="grid gap-6 lg:grid-cols-3">
          <div className="rounded-3xl bg-paper p-6 lg:col-span-2">
            <h2 className="eyebrow opacity-70">Visitors per day</h2>
            <div className="mt-4 flex h-40 items-end gap-1">
              {data.daily.length === 0 && <p className="text-sm opacity-60">No visits recorded yet.</p>}
              {data.daily.map((d) => (
                <div key={d.day} title={`${d.day}: ${d.n}`} className="flex-1 rounded-t bg-ink" style={{ height: `${(d.n / max) * 100}%` }} />
              ))}
            </div>
          </div>
          <div className="rounded-3xl bg-paper p-6">
            <h2 className="eyebrow opacity-70">Most opened projects</h2>
            <ol className="mt-3 space-y-2 text-sm">
              {data.top.length === 0 && <li className="opacity-60">Nothing yet.</li>}
              {data.top.map((t) => (
                <li key={t.slug} className="flex justify-between"><span className="font-semibold">{t.slug}</span><span className="tabular-nums">{t.n}</span></li>
              ))}
            </ol>
          </div>
        </section>

        <section className="rounded-3xl bg-paper p-6">
          <h2 className="eyebrow opacity-70">Messages ({data.messages.length})</h2>
          <ul className="mt-3 divide-y divide-ink/10">
            {data.messages.map((m) => (
              <li key={m.id} className="py-4">
                <p className="flex flex-wrap justify-between gap-2 text-sm">
                  <span className="font-bold">{m.name} · <a className="underline" href={`mailto:${m.email}`}>{m.email}</a></span>
                  <span className="opacity-60">{m.created_at} UTC</span>
                </p>
                <p className="mt-1 whitespace-pre-wrap text-sm">{m.message}</p>
              </li>
            ))}
          </ul>
        </section>

        <section className="rounded-3xl bg-paper p-6">
          <h2 className="eyebrow opacity-70">Guestbook words</h2>
          <ul className="mt-3 flex flex-wrap gap-2">
            {data.words.map((w) => (
              <li key={w.id}>
                <button
                  onClick={async () => { await call('/admin/guestbook', { id: w.id, hidden: !w.hidden }); load() }}
                  title={w.hidden ? 'Hidden. Click to show.' : 'Visible. Click to hide.'}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm ${w.hidden ? 'border-ink/10 opacity-40 line-through' : 'border-ink/25'}`}
                >
                  {w.hidden ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />} {w.word}
                </button>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </main>
  )
}
