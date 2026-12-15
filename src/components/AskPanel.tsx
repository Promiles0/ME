import { useEffect, useRef, useState, type FormEvent } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ArrowUp, Loader2, Sparkles, X } from 'lucide-react'
import { apiFetch, hasApi } from '../lib/api'
import { profile } from '../data/profile'
import { useLenis } from './SmoothScroll'

/**
 * "Ask about me": a small chat that answers questions about Aroi from the
 * site's own data (CV, projects, skills) through the Worker. Opened by the
 * `open-ask` event (Ctrl+K, Contact, Pip).
 */
export const openAsk = (q?: string) => window.dispatchEvent(new CustomEvent('open-ask', { detail: q }))

type Msg = { role: 'user' | 'assistant'; content: string }
const STARTERS = ['What has Aroi built with React?', 'Is he available for freelance?', 'What is Blue-tech?', 'Which languages does he speak?']

export default function AskPanel() {
  const [open, setOpen] = useState(false)
  const [msgs, setMsgs] = useState<Msg[]>([])
  const [q, setQ] = useState('')
  const [busy, setBusy] = useState(false)
  const list = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const lenis = useLenis()

  const ask = async (question: string) => {
    const text = question.trim()
    if (!text || busy) return
    const history = msgs
    setMsgs((m) => [...m, { role: 'user', content: text }])
    setQ('')
    if (!hasApi) {
      setMsgs((m) => [...m, { role: 'assistant', content: `The assistant is offline right now. Email ${profile.email} and Aroi will answer.` }])
      return
    }
    setBusy(true)
    try {
      const res = await apiFetch('/ask', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ question: text, history }) }, 20000)
      const data = (await res.json().catch(() => ({}))) as { answer?: string; error?: string }
      setMsgs((m) => [...m, { role: 'assistant', content: data.answer ?? data.error ?? 'Something went wrong. Try again.' }])
    } catch {
      setMsgs((m) => [...m, { role: 'assistant', content: 'I could not reach the assistant. Try again in a moment.' }])
    } finally {
      setBusy(false)
    }
  }

  useEffect(() => {
    const onOpen = (e: Event) => {
      setOpen(true)
      const q0 = (e as CustomEvent<string | undefined>).detail
      if (q0) setTimeout(() => ask(q0), 200)
    }
    window.addEventListener('open-ask', onOpen)
    return () => window.removeEventListener('open-ask', onOpen)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [msgs, busy])

  useEffect(() => {
    if (!open) return
    lenis?.stop()
    requestAnimationFrame(() => input.current?.focus())
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('keydown', onKey)
    return () => {
      lenis?.start()
      window.removeEventListener('keydown', onKey)
    }
  }, [open, lenis])

  useEffect(() => {
    list.current?.scrollTo({ top: list.current.scrollHeight, behavior: 'smooth' })
  }, [msgs, busy])

  const submit = (e: FormEvent) => {
    e.preventDefault()
    ask(q)
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-[95] flex items-end justify-center bg-ink/40 p-3 backdrop-blur-sm md:items-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setOpen(false)}>
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Ask about Aroi"
            data-lenis-prevent
            className="flex h-[min(620px,85vh)] w-full max-w-lg flex-col overflow-hidden rounded-3xl border border-ink/10 bg-paper text-ink shadow-2xl"
            initial={{ y: 30, scale: 0.97 }}
            animate={{ y: 0, scale: 1 }}
            exit={{ y: 20, opacity: 0 }}
            transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3 border-b border-ink/10 px-5 py-3.5">
              <span className="grid h-8 w-8 place-items-center rounded-full bg-ink text-cream">
                <Sparkles className="h-4 w-4" />
              </span>
              <div className="flex-1">
                <p className="text-sm font-bold">Ask about Aroi</p>
                <p className="text-[11px] opacity-60">Answers come only from this site’s CV and projects.</p>
              </div>
              <button type="button" onClick={() => setOpen(false)} className="grid h-8 w-8 place-items-center rounded-full hover:bg-ink/10" aria-label="Close">
                <X className="h-4 w-4" />
              </button>
            </div>

            <div ref={list} className="flex-1 space-y-3 overflow-y-auto px-5 py-4" aria-live="polite">
              {msgs.length === 0 && (
                <div className="space-y-2">
                  <p className="text-sm opacity-70">Try one of these:</p>
                  {STARTERS.map((s) => (
                    <button key={s} type="button" onClick={() => ask(s)} className="block w-full rounded-xl border border-ink/10 px-4 py-2.5 text-left text-sm hover:bg-ink hover:text-cream">
                      {s}
                    </button>
                  ))}
                </div>
              )}
              {msgs.map((m, i) => (
                <p key={i} className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${m.role === 'user' ? 'ml-auto bg-ink text-cream' : 'bg-cream'}`}>
                  {m.content}
                </p>
              ))}
              {busy && <Loader2 className="h-4 w-4 animate-spin opacity-60" />}
            </div>

            <form onSubmit={submit} className="flex items-center gap-2 border-t border-ink/10 p-3">
              <label htmlFor="ask-q" className="sr-only">Your question</label>
              <input id="ask-q" ref={input} value={q} onChange={(e) => setQ(e.target.value.slice(0, 400))} placeholder="Ask anything about Aroi…" autoComplete="off" className="h-11 flex-1 rounded-full bg-cream/60 px-4 text-sm outline-none placeholder:text-ink/40" />
              <button type="submit" disabled={busy || !q.trim()} className="grid h-11 w-11 place-items-center rounded-full bg-ink text-cream disabled:opacity-40" aria-label="Send">
                <ArrowUp className="h-4 w-4" />
              </button>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
