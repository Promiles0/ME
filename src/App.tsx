import { lazy, Suspense, useCallback, useEffect, useState } from 'react'
import { track } from './lib/analytics'
import SmoothScroll from './components/SmoothScroll'
import Cursor from './components/Cursor'
import Nav from './components/Nav'
import Preloader from './components/Preloader'
import Hero from './sections/Hero'
import About from './sections/About'
import Experience from './sections/Experience'
import Skills from './sections/Skills'
import Contact from './sections/Contact'
import Footer from './components/Footer'
import StoryRail from './components/StoryRail'
import SectionTransitions from './components/SectionTransitions'
import Companion from './components/Companion'
import CommandPalette from './components/CommandPalette'
import LiveCursors from './components/LiveCursors'
import StoryParticles from './components/StoryParticles'

// Projects pulls in the device mockup and modal; keep it out of the first chunk.
const Projects = lazy(() => import('./sections/Projects'))
const Guestbook = lazy(() => import('./sections/Guestbook'))
const GitHubActivity = lazy(() => import('./sections/GitHubActivity'))
const AskPanel = lazy(() => import('./components/AskPanel'))
const Admin = lazy(() => import('./admin/Admin'))

/** Private dashboard at /?admin (token-protected by the Worker). */
const isAdmin = typeof location !== 'undefined' && new URLSearchParams(location.search).has('admin')

export default function App() {
  return isAdmin ? (
    <Suspense fallback={null}>
      <Admin />
    </Suspense>
  ) : (
    <Site />
  )
}

function Site() {
  const [ready, setReady] = useState(false)
  const onPreloaderDone = useCallback(() => setReady(true), [])
  const [footerH, setFooterH] = useState(0)
  const onFooterHeight = useCallback((h: number) => setFooterH(h), [])
  useEffect(() => track('visit'), [])

  return (
    <SmoothScroll paused={!ready}>
      <Preloader onDone={onPreloaderDone} />
      <Cursor />
      <Nav />
      <StoryRail />
      <SectionTransitions />
      {ready && <Companion />}
      <CommandPalette />
      {ready && (
        <Suspense fallback={null}>
          <AskPanel />
        </Suspense>
      )}
      {/* One set of grains: name in the hero -> dust -> face in About */}
      <StoryParticles ready={ready} />
      {ready && <LiveCursors />}
      {/* main sits above the fixed footer and leaves room for it: the curtain */}
      <main id="content" className="relative z-10 bg-sage shadow-[0_40px_80px_-20px_rgba(0,0,0,0.5)]" style={{ marginBottom: footerH }}>
        <Hero ready={ready} />
        <About />
        <Experience />
        <Skills />
        <Suspense fallback={<div className="min-h-screen bg-ink" aria-hidden />}>
          <Projects />
        </Suspense>
        <Suspense fallback={null}>
          <GitHubActivity />
        </Suspense>
        <Contact />
        <Suspense fallback={<div className="min-h-[80vh] bg-ink" aria-hidden />}>
          <Guestbook />
        </Suspense>
      </main>
      <Footer onHeight={onFooterHeight} />
    </SmoothScroll>
  )
}
