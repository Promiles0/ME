import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { ArrowUpRight, X } from 'lucide-react'
import type { Project } from '../data/projects'
import { useLenis } from './SmoothScroll'

/** Full-screen browser frame for a project's live site. Esc or the X closes it. */
export default function LivePreview({ project, onClose }: { project: Project | null; onClose: () => void }) {
  const lenis = useLenis()
  useEffect(() => {
    if (!project) return
    lenis?.stop()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => {
      lenis?.start()
      window.removeEventListener('keydown', onKey)
    }
  }, [project, lenis, onClose])

  return createPortal(
    <AnimatePresence>
      {project?.demoUrl && (
        <motion.div
          className="fixed inset-0 z-[97] flex items-center justify-center bg-ink/80 p-3 backdrop-blur-sm md:p-8"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          data-lenis-prevent
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={`${project.title} live preview`}
            className="flex h-full w-full max-w-7xl flex-col overflow-hidden rounded-2xl border border-cream/15 bg-ink shadow-2xl"
            initial={{ y: 40, scale: 0.96 }}
            animate={{ y: 0, scale: 1 }}
            exit={{ y: 30, scale: 0.97 }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3 border-b border-cream/10 px-4 py-2.5 text-cream">
              <span className="flex gap-1.5" aria-hidden>
                <i className="h-3 w-3 rounded-full bg-[#ff5f57]" />
                <i className="h-3 w-3 rounded-full bg-[#febc2e]" />
                <i className="h-3 w-3 rounded-full bg-[#28c840]" />
              </span>
              <p className="min-w-0 flex-1 truncate rounded-full bg-cream/10 px-4 py-1 text-center text-xs opacity-80">{project.demoUrl.replace(/^https?:\/\//, '')}</p>
              <a href={project.demoUrl} target="_blank" rel="noreferrer" className="grid h-8 w-8 place-items-center rounded-full hover:bg-cream/10" aria-label="Open in new tab">
                <ArrowUpRight className="h-4 w-4" />
              </a>
              <button type="button" onClick={onClose} className="grid h-8 w-8 place-items-center rounded-full hover:bg-cream/10" aria-label="Close preview">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="relative flex-1">
              <p className="eyebrow absolute inset-0 grid place-items-center text-cream opacity-60">Loading live site…</p>
              <iframe src={project.demoUrl} title={`${project.title} live site`} className="relative h-full w-full border-0" />
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  )
}
