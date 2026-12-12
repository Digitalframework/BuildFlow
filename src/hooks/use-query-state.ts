import { useCallback, useSyncExternalStore, type MouseEvent } from 'react'

const EVENT = 'querystatechange'

function subscribe(cb: () => void) {
  window.addEventListener('popstate', cb)
  window.addEventListener(EVENT, cb)
  return () => {
    window.removeEventListener('popstate', cb)
    window.removeEventListener(EVENT, cb)
  }
}

/** Keeps one piece of UI state in the URL, so every view can be shared as a link. */
export function useQueryState(key: string) {
  const value = useSyncExternalStore(subscribe, () => new URLSearchParams(window.location.search).get(key))
  const set = useCallback(
    (next: string | null) => {
      const url = new URL(window.location.href)
      if (next === null) url.searchParams.delete(key)
      else url.searchParams.set(key, next)
      window.history.replaceState(null, '', url)
      window.dispatchEvent(new Event(EVENT))
    },
    [key],
  )
  return [value, set] as const
}

/** Goes to another view of the page and adds a step to the browser history. */
export function go(href: string) {
  window.history.pushState(null, '', href)
  window.dispatchEvent(new Event(EVENT))
}

/** For real links: plain clicks stay on the page, Ctrl, Cmd, Shift and middle clicks open a tab. */
export function followInPage(e: MouseEvent<HTMLAnchorElement>) {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
  e.preventDefault()
  go(e.currentTarget.href)
}
