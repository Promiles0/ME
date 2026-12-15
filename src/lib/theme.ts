import { flushSync } from 'react-dom'
import { createStore } from './store'

export type Theme = 'day' | 'night'
export const theme = createStore<Theme>('aroi-theme', 'day', (t) => {
  document.documentElement.classList.toggle('night', t === 'night')
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', t === 'night' ? '#23241f' : '#a5a79b')
})

/** Switch theme with a circular reveal growing from (x, y). */
export function toggleTheme(x: number, y: number) {
  const next: Theme = theme.get() === 'night' ? 'day' : 'night'
  const doc = document as Document & { startViewTransition?: (cb: () => void) => { ready: Promise<void> } }
  if (!doc.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) return theme.set(next)
  const r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))
  const vt = doc.startViewTransition(() => flushSync(() => theme.set(next)))
  vt.ready.then(() => {
    document.documentElement.animate(
      { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] },
      { duration: 700, easing: 'cubic-bezier(.16,1,.3,1)', pseudoElement: '::view-transition-new(root)' },
    )
  })
}
