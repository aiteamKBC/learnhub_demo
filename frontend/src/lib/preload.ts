/**
 * Load a page before it is opened. Every page is its own chunk (React.lazy), so the first
 * visit waits for its code and then for its data. Links call `preloadPath` when they are
 * pointed at or focused (lib/router.tsx), which fetches the page's chunk, its layout's
 * chunk and, for routes that say how (`handle.prefetch`), the data it opens with. By the
 * time the click lands most of the work is done.
 *
 * Nothing is loaded when the browser asks to save data. A failed early load is ignored:
 * the real visit loads again and shows its own error.
 */
import { type ComponentType, isValidElement, lazy, type ReactNode } from 'react'
import { matchRoutes, type Params, type RouteObject } from 'react-router-dom'

type Load = () => Promise<unknown>
const loaders = new WeakMap<object, Load>()

/** A page (or layout) in its own chunk. Same as React.lazy, but it can be loaded early. */
// P: the component's props (staff area shells take their area, M28)
export function named<K extends string, P extends object = object>(load: () => Promise<Record<NoInfer<K>, ComponentType<P>>>, name: K) {
  const Page = lazy(() => load().then((m) => ({ default: m[name] })))
  loaders.set(Page, load)
  return Page
}

/** What a route may add to its `handle` to warm its data (React Query's prefetch skips
 * anything still fresh, so pointing at the same link twice costs nothing). */
export type PrefetchHandle = { prefetch?: (params: Params) => void }

let routes: RouteObject[] = []
/** Called once by app/router.tsx with the router's routes. */
export function setPreloadRoutes(r: RouteObject[]) {
  routes = r
}

// a route's element is e.g. <RequireAuth><Suspense><Page /></Suspense></RequireAuth>
function collect(node: ReactNode, out: Load[], depth = 0) {
  if (depth > 6) return
  if (Array.isArray(node)) {
    for (const n of node) collect(n, out, depth + 1)
    return
  }
  if (!isValidElement(node)) return
  const load = typeof node.type === 'object' || typeof node.type === 'function' ? loaders.get(node.type) : undefined
  if (load) out.push(load)
  collect((node.props as { children?: ReactNode }).children, out, depth + 1)
}

function saveData() {
  return !!(navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData
}

export function preloadPath(pathname: string) {
  if (!routes.length || saveData()) return
  for (const m of matchRoutes(routes, pathname) ?? []) {
    const found: Load[] = []
    collect(m.route.element, found)
    for (const load of found) load().catch(() => undefined)
    try {
      ;(m.route.handle as PrefetchHandle | undefined)?.prefetch?.(m.params)
    } catch {
      /* warming only: the page fetches for itself */
    }
  }
}
