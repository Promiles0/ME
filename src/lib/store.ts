import { useSyncExternalStore } from 'react'

/** Tiny persisted global value (theme, language). */
export function createStore<T extends string>(key: string, initial: T, apply?: (v: T) => void) {
  let value = ((typeof localStorage !== 'undefined' && (localStorage.getItem(key) as T)) || initial) as T
  const subs = new Set<() => void>()
  apply?.(value)
  return {
    get: () => value,
    set(v: T) {
      value = v
      try {
        localStorage.setItem(key, v)
      } catch {
        /* private mode */
      }
      apply?.(v)
      subs.forEach((f) => f())
    },
    use(): T {
      return useSyncExternalStore(
        (f) => (subs.add(f), () => subs.delete(f)),
        () => value,
      )
    },
  }
}
