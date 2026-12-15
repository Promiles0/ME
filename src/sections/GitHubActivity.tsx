import { useEffect, useRef, useState } from 'react'
import { ArrowUpRight } from 'lucide-react'
import { apiFetch, hasApi } from '../lib/api'
import { gsap, prefersReducedMotion } from '../lib/motion'
import SectionHeading from '../components/SectionHeading'
import Reveal from '../components/Reveal'
import { GithubIcon } from '../components/icons'

/**
 * Live GitHub activity: the last year of contributions drawn as grains that
 * settle into the calendar grid when the section scrolls in, plus the most
 * recently pushed repositories. Data comes from the Worker (cached 6 h).
 */
type Data = {
  user: string
  total: number
  days: { date: string; level: number }[]
  recent: { name: string; url: string; pushed: string; language: string | null; description: string | null }[]
}

const ago = (iso: string) => {
  const d = (Date.now() - new Date(iso).getTime()) / 86400000
  if (d < 1) return 'today'
  if (d < 2) return 'yesterday'
  if (d < 30) return `${Math.floor(d)} days ago`
  return `${Math.floor(d / 30)} mo ago`
}

export default function GitHubActivity() {
  const [data, setData] = useState<Data | null>(null)
  const box = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    if (!hasApi) return
    apiFetch('/github', {}, 8000)
      .then((r) => (r.ok ? (r.json() as Promise<Data>) : null))
      .then((d) => d && d.days?.length && setData(d))
      .catch(() => undefined)
  }, [])

  // Draw the calendar as grains that fly in from scattered spots.
  useEffect(() => {
    const el = box.current
    const cv = canvas.current
    if (!data || !el || !cv) return
    const ctx = cv.getContext('2d')!
    const dpr = Math.min(devicePixelRatio, 2)
    const days = data.days.slice(-364)
    const weeks = Math.ceil(days.length / 7)
    let W = 0
    let H = 0
    let cell = 0
    const resize = () => {
      W = el.clientWidth
      cell = Math.max(4, Math.min(14, W / weeks))
      H = cell * 7
      cv.width = W * dpr
      cv.height = H * dpr
      cv.style.height = `${H}px`
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    resize()
    const ro = new ResizeObserver(resize)
    ro.observe(el)
    const seeds = days.map(() => ({ sx: Math.random(), sy: Math.random() * 3 - 1, d: Math.random() * 0.4 }))
    const colors = ['rgba(232,210,181,0.10)', 'rgba(165,167,155,0.55)', 'rgba(185,187,176,0.8)', 'rgba(232,210,181,0.85)', 'rgba(255,244,227,1)']
    const state = { p: prefersReducedMotion() ? 1 : 0 }
    const draw = () => {
      ctx.clearRect(0, 0, W, H)
      const off = (W - weeks * cell) / 2
      days.forEach((d, i) => {
        const tx = off + Math.floor(i / 7) * cell
        const ty = (i % 7) * cell
        const s = seeds[i]
        const k = gsap.parseEase('expo.out')(Math.min(1, Math.max(0, (state.p - s.d) / 0.6)))
        const x = s.sx * W + (tx - s.sx * W) * k
        const y = s.sy * H + (ty - s.sy * H) * k
        const size = (cell - 2) * (0.35 + 0.65 * k)
        ctx.fillStyle = colors[d.level] ?? colors[0]
        ctx.beginPath()
        ctx.roundRect(x + (cell - size) / 2, y + (cell - size) / 2, size, size, size * 0.3)
        ctx.fill()
      })
    }
    const tw = gsap.to(state, { p: 1, duration: 2.2, ease: 'none', paused: true, onUpdate: draw, scrollTrigger: { trigger: el, start: 'top 85%', once: true } })
    draw()
    return () => {
      tw.scrollTrigger?.kill()
      tw.kill()
      ro.disconnect()
    }
  }, [data])

  if (!data) return null

  return (
    <section id="github" data-nav-theme="dark" className="relative overflow-clip bg-ink py-24 text-cream md:py-32 on-ink">
      <div className="relative mx-auto max-w-[88rem] px-6 md:px-10">
        <SectionHeading index="+" eyebrow="Code activity" title="Shipping," outline="every week" />
        <Reveal>
          <p className="mt-6 text-lg">
            <span className="font-display text-4xl tabular-nums">{data.total.toLocaleString()}</span> <span className="opacity-70">contributions on GitHub in the last year.</span>
          </p>
        </Reveal>
        <div ref={box} className="mt-10 w-full">
          <canvas ref={canvas} className="block w-full" role="img" aria-label={`GitHub contribution calendar: ${data.total} contributions in the last year`} />
        </div>
        <Reveal className="mt-12">
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {data.recent.map((r) => (
              <li key={r.name}>
                <a href={r.url} target="_blank" rel="noreferrer" className="group block h-full rounded-2xl border border-cream/10 p-5 transition-colors hover:bg-cream hover:text-ink">
                  <p className="flex items-center justify-between text-sm font-bold">
                    <span className="truncate">{r.name}</span>
                    <ArrowUpRight className="h-4 w-4 shrink-0" />
                  </p>
                  {r.description && <p className="mt-2 line-clamp-2 text-xs opacity-70">{r.description}</p>}
                  <p className="mt-3 text-[11px] font-semibold opacity-60">
                    {r.language ?? 'Code'} · pushed {ago(r.pushed)}
                  </p>
                </a>
              </li>
            ))}
          </ul>
        </Reveal>
        <a href={`https://github.com/${data.user}`} target="_blank" rel="noreferrer" className="mt-8 inline-flex items-center gap-2 text-sm font-semibold underline-offset-4 hover:underline">
          <GithubIcon className="h-4 w-4" /> github.com/{data.user}
        </a>
      </div>
    </section>
  )
}
