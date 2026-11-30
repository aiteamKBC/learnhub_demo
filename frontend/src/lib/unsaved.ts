/**
 * Unsaved edits, app-wide. A form reports them with `useUnsavedChanges(dirty)`. One prompt
 * at the root of the app (components/ui/unsaved.tsx, mounted in SiteRoot) asks before
 * leaving the page, and the browser asks before a reload or closing the tab.
 *
 * Why one place: React Router supports a single navigation blocker at a time, so two forms
 * on one page (Account: profile and password) each with their own would break each other.
 * The prompt also reads this store at the moment of the click, so a form that moves on
 * right after saving is never stopped by a stale "unsaved".
 */
import { useCallback, useEffect, useRef } from 'react'

type Entry = { query: boolean; message?: string }
const entries = new Map<symbol, Entry>()
const listeners = new Set<() => void>()

let leaving = false
const onBeforeUnload = (e: BeforeUnloadEvent) => {
  if (leaving) return // leavePage: the app is moving on on purpose
  e.preventDefault()
  e.returnValue = ''
}
let listening = false

/** Leave the app on purpose (Stripe checkout or a billing portal, a file download, signing
 * out) without the browser asking "Leave site?" about a form that happens to be open. If the
 * page is still here a few seconds later (a download), the warning works again. */
export function leavePage(url: string) {
  leaving = true
  window.setTimeout(() => (leaving = false), 3000)
  window.location.assign(url)
}

let version = 0
function changed() {
  version++
  // only listen while something is unsaved (a permanent listener costs the back/forward cache)
  if (entries.size && !listening) window.addEventListener('beforeunload', onBeforeUnload)
  if (!entries.size && listening) window.removeEventListener('beforeunload', onBeforeUnload)
  listening = entries.size > 0
  listeners.forEach((l) => l())
}

/** Report unsaved edits while `when` is true; pass `dirty && !save.isPending` so saving
 * never asks. `query`: also ask when only the ?query changes (the curriculum opens a lesson
 * with ?lesson=). Returns `release`, a safety net for forms that move on after saving: the
 * `!isPending` part normally clears the entry already, but if the form re-rendered between
 * the save and the move (reporting its text again), `release()` right before it still
 * keeps that navigation from asking. */
export function useUnsavedChanges(when: boolean, { query = false, message }: { query?: boolean; message?: string } = {}) {
  const current = useRef<symbol | null>(null)
  useEffect(() => {
    if (!when) return
    const id = Symbol('unsaved')
    current.current = id
    entries.set(id, { query, message })
    changed()
    return () => {
      current.current = null
      if (entries.delete(id)) changed()
    }
  }, [when, query, message])
  return useCallback(() => {
    if (current.current && entries.delete(current.current)) changed()
  }, [])
}

/** Should this navigation be stopped? `samePage`: only the ?query or #hash changes. */
export function shouldAsk(samePage: boolean): boolean {
  for (const e of entries.values()) if (!samePage || e.query) return true
  return false
}

export const unsavedVersion = () => version
export const unsavedMessage = () => [...entries.values()].reverse().find((e) => e.message)?.message
export function subscribeUnsaved(listener: () => void) {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}
