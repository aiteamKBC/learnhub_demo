import { useLayoutEffect, useSyncExternalStore } from 'react'

/** A page's own name when the route's `handle.title` is too general (a course, a person, a
 * cohort), and optionally the levels between its menu entry and itself (a cohort sits under
 * its program). It names the browser tab and the breadcrumb. Cleared when the page goes. */
export type Crumb = { to: string; label: string }
/** `root` replaces the start of the breadcrumb (area and menu entry) when the page is opened
 * from another area: staff build a platform course in the studio, under Console › Courses. */
type PageName = { name: string; trail: Crumb[]; root?: Crumb[] } | null

let current: PageName = null
const listeners = new Set<() => void>()
const set = (next: PageName) => {
  if (JSON.stringify(next) === JSON.stringify(current)) return
  current = next
  listeners.forEach((l) => l())
}

export function usePageName(name: string | null | undefined, trail?: Crumb[], root?: Crumb[]) {
  const key = JSON.stringify([trail ?? [], root ?? null])
  useLayoutEffect(() => {
    const [t, r] = JSON.parse(key) as [Crumb[], Crumb[] | null]
    set(name ? { name, trail: t, ...(r?.length ? { root: r } : {}) } : null)
    return () => set(null)
  }, [name, key])
}

const subscribe = (fn: () => void) => (listeners.add(fn), () => listeners.delete(fn))

export function useCurrentPage(): PageName {
  return useSyncExternalStore(subscribe, () => current, () => null)
}

export function useCurrentPageName(): string | null {
  return useCurrentPage()?.name ?? null
}
