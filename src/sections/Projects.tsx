import { useCallback, useEffect, useRef, useState } from 'react'
import { ArrowUpRight, MonitorPlay } from 'lucide-react'
import { projects as localProjects, type Project } from '../data/projects'
import { loadProjects } from '../lib/projects'
import { gsap, ScrollTrigger, useReducedMotion } from '../lib/motion'
import SectionHeading from '../components/SectionHeading'
import Reveal from '../components/Reveal'
import DeviceMockup from '../components/DeviceMockup'
import ProjectModal from '../components/ProjectModal'
import LivePreview from '../components/LivePreview'
import Magnetic from '../components/Magnetic'
import Scramble from '../components/Scramble'
import { GithubIcon } from '../components/icons'
import { track } from '../lib/analytics'
import { useT } from '../lib/i18n'

/**
 * Projects as a stack of cards. Each project is a full-screen card that sticks
 * to the top; the next one slides up over it while the one underneath shrinks
 * back and dims. Scrolling only ever goes down, so nothing fights the wheel.
 * Live sites never load inside the page: "Live preview" opens them in a
 * full-screen browser frame where scrolling inside is expected.
 */

type ActionsProps = { p: Project; onOpen: (p: Project, from: HTMLElement) => void; onLive: (p: Project) => void }

function Actions({ p, onOpen, onLive }: ActionsProps) {
  const t = useT()
  const pill = 'inline-flex items-center gap-2 rounded-full border border-cream/30 px-5 py-2.5 text-sm font-semibold transition-colors hover:bg-cream hover:text-ink'
  return (
    <div className="mt-7 flex flex-wrap gap-3">
      <Magnetic>
        <button
          type="button"
          data-cursor="Open"
          onClick={(e) => onOpen(p, e.currentTarget)}
          className="rounded-full bg-cream px-6 py-2.5 text-sm font-semibold text-ink transition-transform hover:scale-[1.03]"
        >
          {t('Case notes')}
        </button>
      </Magnetic>
      {p.demoUrl && p.embeddable && (
        <Magnetic>
          <button type="button" data-cursor="Preview" onClick={() => onLive(p)} className={pill}>
            <MonitorPlay className="h-4 w-4" /> {t('Live preview')}
          </button>
        </Magnetic>
      )}
      {p.demoUrl && (
        <Magnetic>
          <a href={p.demoUrl} target="_blank" rel="noreferrer" data-cursor="Visit" onClick={() => track('demo', p.slug)} className={`group ${pill}`}>
            {t('Visit site')}
            <ArrowUpRight className="h-4 w-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
          </a>
        </Magnetic>
      )}
      {p.repoUrl && (
        <Magnetic>
          <a href={p.repoUrl} target="_blank" rel="noreferrer" className={pill}>
            <GithubIcon className="h-4 w-4" /> {t('Source')}
          </a>
        </Magnetic>
      )}
    </div>
  )
}

export default function Projects() {
  const [list, setList] = useState<Project[]>(localProjects)
  const [open, setOpen] = useState<Project | null>(null)
  const [origin, setOrigin] = useState<DOMRect | null>(null)
  const [live, setLive] = useState<Project | null>(null)
  const [index, setIndex] = useState(0)
  const reduced = useReducedMotion()
  const stack = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let alive = true
    loadProjects().then((p) => alive && setList(p))
    return () => {
      alive = false
    }
  }, [])

  const ordered = [...list].sort((a, b) => Number(b.featured) - Number(a.featured) || a.order - b.order)

  const openFrom = useCallback((p: Project, from: HTMLElement | null) => {
    const screen = from?.closest('[data-case]')?.querySelector('.aspect-video') ?? null
    setOrigin(screen ? screen.getBoundingClientRect() : null)
    setOpen(p)
    track('case', p.slug)
  }, [])
  const openLive = useCallback((p: Project) => {
    setLive(p)
    track('preview', p.slug)
  }, [])
  const close = useCallback(() => setOpen(null), [])
  const nextOf = (p: Project | null) => (p ? ordered[(ordered.indexOf(p) + 1) % ordered.length] : null)

  useEffect(() => {
    const onOpen = (e: Event) => {
      const p = list.find((x) => x.slug === (e as CustomEvent<string>).detail)
      if (p) openFrom(p, null)
    }
    window.addEventListener('open-project', onOpen)
    return () => window.removeEventListener('open-project', onOpen)
  }, [list, openFrom])

  // Each card shrinks and dims as the next one slides over it.
  useEffect(() => {
    const root = stack.current
    if (!root) return
    const slots = [...root.querySelectorAll<HTMLElement>('[data-slot]')]
    const ctx = gsap.context(() => {
      slots.forEach((slot, i) => {
        ScrollTrigger.create({ trigger: slot, start: 'top center', end: 'bottom center', onToggle: (s) => s.isActive && setIndex(i) })
        const next = slots[i + 1]
        if (!next || reduced) return
        const card = slot.querySelector('[data-card]')
        const shade = slot.querySelector('[data-shade]')
        const tl = gsap.timeline({ scrollTrigger: { trigger: next, start: 'top bottom', end: 'top top', scrub: true } })
        tl.to(card, { scale: 0.9, y: -30, ease: 'none' }, 0).to(shade, { opacity: 0.65, ease: 'none' }, 0)
      })
    }, root)
    return () => ctx.revert()
  }, [ordered.length, reduced])

  const total = ordered.length

  return (
    <section id="projects" data-nav-theme="dark" className="relative overflow-clip bg-ink text-cream on-ink">
      <div className="stripe bg-cream/10" style={{ left: '-4%' }} />

      <div className="relative mx-auto max-w-[88rem] px-6 pt-28 md:px-10 md:pt-40">
        <SectionHeading index="04" eyebrow="Selected work" title="Things I" outline="have shipped" />
        <Reveal>
          <p className="mt-6 max-w-md text-sm opacity-70">Keep scrolling: each project slides in over the last.</p>
        </Reveal>
      </div>

      <div ref={stack} className="relative mt-14 pb-[10vh]">
        {ordered.map((p, i) => (
          <div key={p.slug} data-slot className="sticky top-0 flex min-h-screen items-center px-3 py-6 md:h-screen md:px-6 md:py-8">
            <article
              data-card
              data-case
              aria-label={p.title}
              className={`relative mx-auto grid w-full max-w-[88rem] origin-top ${i % 2 ? 'bg-ink-soft' : 'bg-ink'} items-center gap-10 overflow-hidden rounded-[2rem] border border-cream/10 p-6 shadow-[0_-30px_80px_-30px_rgba(0,0,0,0.7)] md:grid-cols-12 md:gap-12 md:p-12`}
            >
              <div className="md:col-span-7 md:order-2">
                <DeviceMockup video={p.video} poster={p.image} image={p.image} alt={`${p.title} preview`} />
              </div>
              <div className="md:col-span-5 md:order-1" data-scramble>
                <p className="eyebrow flex items-center gap-3 opacity-70">
                  <span className="font-display text-base tracking-normal">{String(i + 1).padStart(2, '0')}</span>
                  <span className="h-px w-8 bg-current opacity-50" />
                  {p.featured ? 'Featured' : 'Project'} · {p.year}
                </p>
                <h3 className="display mt-3 text-5xl md:text-6xl lg:text-7xl">
                  <Scramble text={p.title} onView />
                </h3>
                <p className="mt-3 text-lg font-semibold text-sage">{p.tagline}</p>
                <p className="mt-4 max-w-lg text-base leading-relaxed opacity-85">{p.summary}</p>
                <ul className="mt-5 flex flex-wrap gap-2">
                  {p.tech.map((t) => (
                    <li key={t} className="rounded-full border border-cream/20 px-3 py-1 text-xs font-semibold">
                      {t}
                    </li>
                  ))}
                </ul>
                <Actions p={p} onOpen={openFrom} onLive={openLive} />
              </div>
              <div data-shade className="pointer-events-none absolute inset-0 bg-black opacity-0" aria-hidden />
            </article>
          </div>
        ))}

        {/* Counter + progress */}
        <div className="pointer-events-none sticky bottom-6 z-10 mx-auto hidden max-w-[88rem] items-center justify-end gap-6 px-10 md:flex" aria-hidden>
          <p className="font-display text-2xl tabular-nums">
            {String(index + 1).padStart(2, '0')} <span className="text-cream/40">/ {String(total).padStart(2, '0')}</span>
          </p>
          <div className="h-px w-40 bg-cream/20">
            <div className="h-full bg-cream transition-[width] duration-300" style={{ width: `${((index + 1) / total) * 100}%` }} />
          </div>
        </div>
      </div>

      <ProjectModal
        project={open}
        origin={origin}
        onClose={close}
        nextTitle={nextOf(open)?.title ?? ''}
        onNext={() => {
          const n = nextOf(open)
          if (!n) return
          setOrigin(null)
          setOpen(n)
        }}
      />
      <LivePreview project={live} onClose={() => setLive(null)} />
    </section>
  )
}
