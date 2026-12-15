/**
 * Extra endpoints: availability status, anonymous usage events, the private
 * admin summary, message alerts (Telegram), the "Ask about me" assistant
 * (Workers AI, answers only from the site's own data) and a cached GitHub
 * contribution calendar.
 */
import { profile, experience, education, skills } from '../../src/data/profile'
import { projects } from '../../src/data/projects'
import type { Env } from './index'

type J = (data: unknown, status: number, origin: string | null, extra?: Record<string, string>) => Response

async function hashIp(req: Request, salt: string) {
  const ip = req.headers.get('CF-Connecting-IP') ?? ''
  if (!ip) return null
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${salt}:${ip}`))
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('').slice(0, 32)
}

const isAdmin = (req: Request, env: Env) => {
  const h = req.headers.get('Authorization') ?? ''
  return !!env.ADMIN_TOKEN && h === `Bearer ${env.ADMIN_TOKEN}`
}

// --- Status ---------------------------------------------------------------
export async function getStatus(env: Env, origin: string | null, json: J) {
  const { results } = await env.DB.prepare("SELECT key, value FROM settings WHERE key IN ('available','status_note')").all<{ key: string; value: string }>()
  const m = Object.fromEntries(results.map((r) => [r.key, r.value]))
  return json({ available: m.available !== '0', note: m.status_note ?? '' }, 200, origin, { 'Cache-Control': 'public, max-age=60' })
}

// --- Events ---------------------------------------------------------------
const KINDS = new Set(['visit', 'case', 'preview', 'demo', 'cv', 'book'])
export async function postTrack(req: Request, env: Env, origin: string | null, json: J) {
  if (!origin) return json({ error: 'Origin not allowed' }, 403, null)
  const body = (await req.json().catch(() => ({}))) as { kind?: string; slug?: string }
  const kind = String(body.kind ?? '')
  if (!KINDS.has(kind)) return json({ error: 'bad kind' }, 400, origin)
  const slug = body.slug ? String(body.slug).slice(0, 60) : null
  const ip = await hashIp(req, 'aroi-me-ev')
  // One visit per address per 30 minutes.
  if (kind === 'visit' && ip) {
    const r = await env.DB.prepare("SELECT 1 FROM events WHERE ip_hash = ? AND kind = 'visit' AND created_at > datetime('now','-30 minutes') LIMIT 1").bind(ip).first()
    if (r) return json({ ok: true }, 200, origin)
  }
  await env.DB.prepare('INSERT INTO events (kind, slug, ip_hash) VALUES (?, ?, ?)').bind(kind, slug, ip).run()
  return json({ ok: true }, 201, origin)
}

// --- Admin ----------------------------------------------------------------
export async function admin(req: Request, env: Env, origin: string | null, json: J, path: string) {
  if (!isAdmin(req, env)) return json({ error: 'Unauthorized' }, 401, origin)
  if (path === '/admin/summary' && req.method === 'GET') {
    const q = (sql: string) => env.DB.prepare(sql).all().then((r) => r.results)
    const [daily, kinds, top, messages, words, settings] = await Promise.all([
      q("SELECT substr(created_at,1,10) AS day, COUNT(*) AS n FROM events WHERE kind='visit' AND created_at > datetime('now','-30 days') GROUP BY day ORDER BY day"),
      q("SELECT kind, COUNT(*) AS n FROM events WHERE created_at > datetime('now','-30 days') GROUP BY kind"),
      q("SELECT slug, COUNT(*) AS n FROM events WHERE kind IN ('case','preview','demo') AND slug IS NOT NULL AND created_at > datetime('now','-30 days') GROUP BY slug ORDER BY n DESC"),
      q('SELECT id, created_at, name, email, message FROM contact_messages ORDER BY id DESC LIMIT 50'),
      q('SELECT id, word, hidden, created_at FROM guestbook ORDER BY id DESC LIMIT 100'),
      q('SELECT key, value FROM settings'),
    ])
    return json({ daily, kinds, top, messages, words, settings }, 200, origin)
  }
  if (path === '/admin/status' && req.method === 'POST') {
    const b = (await req.json().catch(() => ({}))) as { available?: boolean; note?: string }
    if (typeof b.available === 'boolean')
      await env.DB.prepare("INSERT INTO settings (key,value) VALUES ('available',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").bind(b.available ? '1' : '0').run()
    if (typeof b.note === 'string')
      await env.DB.prepare("INSERT INTO settings (key,value) VALUES ('status_note',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").bind(b.note.slice(0, 80)).run()
    return json({ ok: true }, 200, origin)
  }
  if (path === '/admin/guestbook' && req.method === 'POST') {
    const b = (await req.json().catch(() => ({}))) as { id?: number; hidden?: boolean }
    await env.DB.prepare('UPDATE guestbook SET hidden = ? WHERE id = ?').bind(b.hidden ? 1 : 0, Number(b.id)).run()
    return json({ ok: true }, 200, origin)
  }
  return json({ error: 'Not found' }, 404, origin)
}

// --- Alerts ---------------------------------------------------------------
export async function alert(env: Env, text: string) {
  if (!env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_CHAT_ID) return
  await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: env.TELEGRAM_CHAT_ID, text: text.slice(0, 3900), disable_web_page_preview: true }),
  }).catch(() => undefined)
}

// --- Ask about me ---------------------------------------------------------
const FACTS = [
  `Name: ${profile.name} (goes by ${profile.shortName}). ${profile.title}, ${profile.location}. Email ${profile.email}. ${profile.availability}.`,
  `Languages: ${profile.languages.join(', ')}.`,
  `Bio: ${profile.bio.join(' ')}`,
  'Experience:',
  ...experience.map((e) => `- ${e.role} at ${e.company} (${e.period}): ${e.points.join(' ')}`),
  'Education:',
  ...education.map((e) => `- ${e.course}, ${e.school} (${e.years}, ${e.detail})`),
  'Skills:',
  ...skills.map((s) => `- ${s.group}: ${s.items.join(', ')}`),
  'Projects:',
  ...projects.map((p) => `- ${p.title} (${p.year}): ${p.tagline}. ${p.summary} Highlights: ${p.highlights.join(' ')} Stack: ${p.tech.join(', ')}.${p.demoUrl ? ` Live: ${p.demoUrl}` : ''}${p.repoUrl ? ` Code: ${p.repoUrl}` : ''}`),
].join('\n')

const SYSTEM = `You are the assistant on ${profile.name}'s portfolio website. Answer visitors' questions about ${profile.shortName} in 1 to 4 short sentences, warm and direct, in the visitor's language.
Use ONLY the facts below. If the answer is not in the facts, say you don't know and suggest emailing ${profile.email}. Never invent employers, dates, numbers or skills. Refer to him by name ("Aroi"). No markdown headings.

FACTS:
${FACTS}`

export async function postAsk(req: Request, env: Env, origin: string | null, json: J) {
  if (!origin) return json({ error: 'Origin not allowed' }, 403, null)
  if (!env.AI) return json({ error: 'Assistant is offline.' }, 503, origin)
  const body = (await req.json().catch(() => ({}))) as { question?: string; history?: { role: string; content: string }[] }
  const question = String(body.question ?? '').trim().slice(0, 400)
  if (!question) return json({ error: 'Ask me something.' }, 400, origin)
  const ip = await hashIp(req, 'aroi-me-ask')
  if (ip) {
    const r = await env.DB.prepare("SELECT COUNT(*) AS n FROM events WHERE ip_hash = ? AND kind='ask' AND created_at > datetime('now','-1 hour')").bind(ip).first<{ n: number }>()
    if ((r?.n ?? 0) >= 20) return json({ error: 'That is a lot of questions! Try again in a bit, or just email him.' }, 429, origin)
  }
  await env.DB.prepare("INSERT INTO events (kind, ip_hash) VALUES ('ask', ?)").bind(ip).run()
  const history = (Array.isArray(body.history) ? body.history : [])
    .filter((m) => (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
    .slice(-6)
    .map((m) => ({ role: m.role, content: m.content.slice(0, 600) }))
  const out = (await env.AI.run('@cf/meta/llama-3.1-8b-instruct-fast' as never, {
    messages: [{ role: 'system', content: SYSTEM }, ...history, { role: 'user', content: question }],
    max_tokens: 260,
    temperature: 0.3,
  } as never)) as { response?: string }
  return json({ answer: (out.response ?? '').trim() || "I'm not sure. Email him and he'll answer." }, 200, origin)
}

// --- GitHub contributions (cached 6h) -------------------------------------
export async function getGithub(env: Env, origin: string | null, json: J, ctx: ExecutionContext) {
  const cache = caches.default
  const key = new Request('https://cache.aroi-me/github-v1')
  const hit = await cache.match(key)
  if (hit) return json(await hit.json(), 200, origin, { 'Cache-Control': 'public, max-age=3600' })
  const user = 'Promiles0'
  const res = await fetch(`https://github.com/users/${user}/contributions`, { headers: { 'User-Agent': 'portfolio-worker' } })
  const html = await res.text()
  const days: { date: string; level: number }[] = []
  for (const m of html.matchAll(/data-date="(\d{4}-\d{2}-\d{2})"[^>]*data-level="(\d)"/g)) days.push({ date: m[1], level: Number(m[2]) })
  days.sort((a, b) => a.date.localeCompare(b.date))
  const total = Number(html.match(/([\d,]+)\s+contributions?\s+in the last year/)?.[1]?.replace(/,/g, '') ?? 0)
  const repos = await fetch(`https://api.github.com/users/${user}/repos?sort=pushed&per_page=4`, { headers: { 'User-Agent': 'portfolio-worker', Accept: 'application/vnd.github+json' } })
    .then((r) => (r.ok ? r.json() : []))
    .catch(() => []) as { name: string; html_url: string; pushed_at: string; language: string | null; description: string | null }[]
  const data = { user, total, days, recent: repos.map((r) => ({ name: r.name, url: r.html_url, pushed: r.pushed_at, language: r.language, description: r.description })) }
  ctx.waitUntil(cache.put(key, new Response(JSON.stringify(data), { headers: { 'Cache-Control': 'max-age=21600' } })))
  return json(data, 200, origin, { 'Cache-Control': 'public, max-age=3600' })
}
