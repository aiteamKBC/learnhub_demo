/** Where you've been, kept in the browser only (storage may be blocked: then it's forgotten).
 *  - per tab, by history position: lets a Back link say where it goes ("Back to Training matrix");
 *  - per person and area, the last pages opened: shown by search when its box is empty. */
import { readStored, writeStored } from './stored'

export type Visit = { path: string; name: string }

const TAB_KEY = 'lh:visits'

function tabVisits(): Record<string, Visit> {
  try {
    return JSON.parse(sessionStorage.getItem(TAB_KEY) ?? '{}') as Record<string, Visit>
  } catch {
    return {}
  }
}

/** React Router keeps the history position in history.state.idx. */
export function historyIndex(): number | null {
  const idx = (window.history.state as { idx?: number } | null)?.idx
  return typeof idx === 'number' ? idx : null
}

export function recordVisit(visit: Visit, recentKey: string | null) {
  const idx = historyIndex()
  if (idx !== null) {
    const all = tabVisits()
    all[idx] = visit
    try {
      sessionStorage.setItem(TAB_KEY, JSON.stringify(all))
    } catch {
      /* not remembered */
    }
  }
  if (recentKey && visit.name) {
    // one entry per page: the same list with other filters replaces it rather than taking a slot
    const page = visit.path.split('?')[0]
    const list = readStored<Visit[]>(recentKey, []).filter((v) => v.path.split('?')[0] !== page)
    writeStored(recentKey, [visit, ...list].slice(0, 8))
  }
}

/** The page before this one in this tab, if it was inside the app. */
export function previousVisit(): Visit | null {
  const idx = historyIndex()
  if (!idx) return null
  return tabVisits()[idx - 1] ?? null
}

export function recentVisits(recentKey: string): Visit[] {
  return readStored<Visit[]>(recentKey, [])
}

// every staff area shares one search, so they share one "recent pages" list (M28)
const STAFF_PREFIXES = ['/console', '/curriculum', '/teaching', '/people', '/finance', '/support-desk']

/** The area a path belongs to, for "recent pages". */
export function areaOf(path: string): 'console' | 'business' | 'studio' | 'learn' {
  if (STAFF_PREFIXES.some((p) => path === p || path.startsWith(`${p}/`))) return 'console'
  if (path.startsWith('/business') && !path.startsWith('/business/start')) return 'business'
  if (path.startsWith('/studio')) return 'studio'
  return 'learn'
}

export const recentKeyFor = (userId: string, area: string) => `lh:recent:${userId}:${area}`

/** Sign-out: forget the pages this browser opened (they name people and records). */
export function forgetVisits() {
  try {
    sessionStorage.removeItem(TAB_KEY)
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const k = localStorage.key(i)
      if (k?.startsWith('lh:recent:')) localStorage.removeItem(k)
    }
  } catch {
    /* storage blocked: nothing was kept */
  }
}
