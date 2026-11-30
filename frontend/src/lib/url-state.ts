/**
 * `useState` for a list's search box and filters, kept in the address (?q=…&status=…), so
 * Back, refresh and a shared link all bring the same list back.
 *
 * - The value on screen is ordinary React state, so typing is never slowed by the router.
 * - The address follows a moment later and replaces the current history entry, so typing
 *   doesn't fill Back with one step per letter. It never scrolls the page.
 * - A navigation the page didn't make itself (a menu link, Back or Forward) that changes
 *   this key wins: the filter shows what the address says. One that leaves the key alone
 *   (another filter, opening a sheet, a tab) keeps what's on screen.
 * - The default value is left out of the address, so a plain menu link means "no filters".
 * - `allowed`: for a filter with fixed options, a value from an old or edited link that isn't
 *   one of them falls back to the default instead of being sent to the API.
 */
import { useEffect, useRef, useState } from 'react'
import { type SetURLSearchParams, useLocation, useNavigationType, useSearchParams } from 'react-router-dom'

const MARK = { urlState: true }

// writes from several filters in the same moment become one change
let pending: { path: string; params: URLSearchParams } | null = null
function write(setParams: SetURLSearchParams, path: string, key: string, value: string | null) {
  // the person has moved on (the old page can stay mounted while the next one loads):
  // never put this page's filter onto another page's address
  if (window.location.pathname !== path) return
  if (!pending) {
    pending = { path, params: new URLSearchParams(window.location.search) }
    queueMicrotask(() => {
      const next = pending!
      pending = null
      if (window.location.pathname === next.path) setParams(next.params, { replace: true, preventScrollReset: true, state: MARK })
    })
  }
  if (value === null) pending.params.delete(key)
  else pending.params.set(key, value)
}

export function useUrlState<T extends string = string>(key: string, initial: T = '' as T, { allowed, delay = 300 }: { allowed?: readonly T[]; delay?: number } = {}) {
  const [params, setParams] = useSearchParams()
  const location = useLocation()
  const navType = useNavigationType()
  const raw = params.get(key)
  const fromUrl = (raw !== null && (!allowed || allowed.includes(raw as T)) ? raw : initial) as T
  const [value, setValue] = useState<T>(fromUrl)

  const ours = (location.state as typeof MARK | null)?.urlState === true
  const seen = useRef(fromUrl)
  useEffect(() => {
    const before = seen.current
    seen.current = fromUrl
    // a navigation that left this key alone (another filter, a sheet, a tab) changes
    // nothing here, so a value still waiting to be written survives it
    if (fromUrl === before) return
    // our own write arriving: the box may already hold more than what was written
    if (ours && navType !== 'POP') return
    setValue(fromUrl)
    // only when a navigation lands
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.key])

  const path = location.pathname
  useEffect(() => {
    if (value === fromUrl) return
    const t = window.setTimeout(() => write(setParams, path, key, value === initial ? null : value), delay)
    return () => window.clearTimeout(t)
  }, [value, fromUrl, key, initial, delay, setParams, path])

  return [value, setValue] as const
}
