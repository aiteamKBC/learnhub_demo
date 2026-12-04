import { ArrowUpRight, History, Loader2, Search, X, type LucideIcon } from 'lucide-react'
import { type KeyboardEvent, useEffect, useId, useMemo, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'

import { Input } from '@/components/ui/input'
import { useMe } from '@/features/identity/auth'
import { cn } from '@/lib/cn'
import { type NavGroup, navPages } from '@/lib/nav'
import { preloadPath } from '@/lib/preload'
import { useNavigate } from '@/lib/router'
import { areaOf, recentKeyFor, recentVisits } from '@/lib/visits'

export type JumpItem = { key: string; label: string; detail?: string; to: string; Icon?: LucideIcon }
export type JumpGroup = { key: string; label: string; items: JumpItem[] }
/** An area's results for what has been typed (q is already trimmed; '' when empty). */
export type JumpResults = (q: string) => { groups: JumpGroup[]; loading?: boolean }

export const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)

/** Pages from a navigation list whose name (or its extra words) matches. */
export function matchPages(groups: NavGroup[], q: string, max = 5): JumpItem[] {
  const needle = q.toLowerCase()
  if (!needle) return []
  return navPages(groups)
    .map((p) => {
      const label = p.label.toLowerCase()
      const rank = label.startsWith(needle) ? 0 : label.includes(needle) ? 1 : `${p.context ?? ''} ${p.keywords ?? ''}`.toLowerCase().includes(needle) ? 2 : -1
      return { p, rank }
    })
    .filter((x) => x.rank >= 0)
    .sort((a, b) => a.rank - b.rank)
    .slice(0, max)
    .map(({ p }) => ({ key: `page:${p.to}`, label: p.label, detail: p.context, to: p.to, Icon: p.Icon }))
}

/** The last pages this person opened in this area (browser only), newest first. */
export function useRecentPages(max = 6): JumpItem[] {
  const { data: me } = useMe()
  const { pathname, search } = useLocation()
  if (!me) return []
  return recentVisits(recentKeyFor(me.id, areaOf(pathname)))
    .filter((v) => v.path !== pathname + search)
    .slice(0, max)
    .map((v) => ({ key: `recent:${v.path}`, label: v.name, detail: 'Recently opened', to: v.path, Icon: History }))
}

/**
 * "Search and jump" (mockup 15's header search): pages, records, actions and recent pages
 * in one list. Ctrl K (⌘K on a Mac) or "/" puts the cursor in it from anywhere; when the
 * box is hidden (phones) `onHidden` is called instead, to open it full screen.
 * A combobox: arrows move, Enter opens, Escape closes.
 */
export function JumpSearch({
  results,
  placeholder,
  label,
  autoFocus,
  shortcut = true,
  onHidden,
  onDone,
  className,
}: {
  results: JumpResults
  placeholder: string
  label: string
  autoFocus?: boolean
  /** listen for Ctrl K and "/" (only one box per page should) */
  shortcut?: boolean
  onHidden?: () => void
  onDone?: () => void
  className?: string
}) {
  const navigate = useNavigate()
  const listId = useId()
  const input = useRef<HTMLInputElement>(null)
  const box = useRef<HTMLDivElement>(null)
  const [q, setQ] = useState('')
  const [term, setTerm] = useState('')
  const [open, setOpen] = useState(!!autoFocus)
  const [active, setActive] = useState(0)
  useEffect(() => {
    // a new search starts at its first result
    const t = setTimeout(() => (setTerm(q.trim()), setActive(0)), 180)
    return () => clearTimeout(t)
  }, [q])
  const { groups, loading } = results(term)
  const flat = useMemo(() => groups.flatMap((g) => g.items), [groups])
  const activeIndex = Math.min(active, Math.max(0, flat.length - 1))
  // warm the highlighted result's page, so Enter opens it at once
  const highlighted = open ? flat[activeIndex]?.to : undefined
  useEffect(() => {
    if (highlighted) preloadPath(highlighted.split(/[?#]/)[0]!)
  }, [highlighted])

  useEffect(() => {
    if (open) document.getElementById(`${listId}-${activeIndex}`)?.scrollIntoView({ block: 'nearest' })
  }, [open, listId, activeIndex])

  // Ctrl K / ⌘K / "/" from anywhere on the page
  useEffect(() => {
    if (!shortcut) return
    const onKey = (e: globalThis.KeyboardEvent) => {
      const typing = e.target instanceof HTMLElement && (e.target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName))
      const combo = (e.key === 'k' || e.key === 'K') && (e.metaKey || e.ctrlKey)
      if (!combo && !(e.key === '/' && !typing && !e.metaKey && !e.ctrlKey && !e.altKey)) return
      e.preventDefault()
      const el = input.current
      if (el && el.offsetParent !== null) {
        el.focus()
        el.select()
        setOpen(true)
      } else onHidden?.()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [shortcut, onHidden])

  useEffect(() => {
    const close = (e: MouseEvent) => box.current && !box.current.contains(e.target as Node) && setOpen(false)
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [])

  function go(to: string) {
    setOpen(false)
    setQ('')
    setTerm('')
    input.current?.blur()
    onDone?.()
    navigate(to)
  }

  function onKey(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Escape') {
      if (open) (e.stopPropagation(), setOpen(false))
      return
    }
    if (!flat.length) return
    if (e.key === 'ArrowDown') (e.preventDefault(), setOpen(true), setActive((a) => (a + 1) % flat.length))
    else if (e.key === 'ArrowUp') (e.preventDefault(), setOpen(true), setActive((a) => (a - 1 + flat.length) % flat.length))
    else if (e.key === 'Enter' && open) (e.preventDefault(), go(flat[Math.min(active, flat.length - 1)]!.to))
  }

  const showList = open && (flat.length > 0 || term.length >= 2)
  return (
    <div ref={box} className={cn('jump-search relative', className)} role="search">
      <Input
        ref={input}
        icon={loading ? <Loader2 className="animate-spin" /> : <Search />}
        value={q}
        onChange={(e) => (setQ(e.target.value), setOpen(true))}
        onFocus={() => setOpen(true)}
        onKeyDown={onKey}
        placeholder={placeholder}
        aria-label={label}
        role="combobox"
        aria-expanded={showList}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={showList && flat.length ? `${listId}-${activeIndex}` : undefined}
        aria-keyshortcuts={shortcut ? (isMac ? 'Meta+K' : 'Control+K') : undefined}
        autoComplete="off"
        autoFocus={autoFocus}
        className="bg-surface-2/60"
      />
      {q ? (
        <button type="button" aria-label="Clear search" onClick={() => { setQ(''); setTerm(''); setActive(0); input.current?.focus() }} className="absolute top-0 right-1 flex size-11 items-center justify-center rounded-lg text-muted transition-colors hover:text-text">
          <X className="size-4" aria-hidden />
        </button>
      ) : shortcut ? <span className="jump-search-shortcut" aria-hidden><kbd>{isMac ? '⌘' : 'Ctrl'}</kbd><kbd>K</kbd></span> : null}
      {showList ? (
        <div id={listId} role="listbox" aria-label="Results" className="jump-search-results menu-surface absolute inset-x-0 top-full z-50 mt-3 min-w-[min(28rem,calc(100vw-32px))] origin-top-left animate-menu-in overflow-y-auto rounded-xl border border-border p-2 shadow-lg">
          {!flat.length && !loading ? <p className="px-3 py-6 text-center text-sm text-muted">Nothing matches “{term}”.</p> : null}
          {groups.map((g) =>
            g.items.length ? (
              <div key={g.key} role="group" aria-label={g.label} className="py-1">
                <p className="px-2.5 py-2 text-xs font-medium text-muted">{g.label}</p>
                {g.items.map((h) => {
                  const idx = flat.indexOf(h)
                  const Icon = h.Icon ?? Search
                  return (
                    <div
                      key={h.key}
                      id={`${listId}-${idx}`}
                      role="option"
                      aria-selected={idx === activeIndex}
                      onMouseEnter={() => setActive(idx)}
                      onMouseDown={(e) => (e.preventDefault(), go(h.to))}
                      className={cn('jump-search-result flex cursor-pointer items-center gap-3 rounded-md px-2.5 py-2 text-sm transition-colors duration-150', idx === activeIndex ? 'bg-primary-soft text-primary-soft-text' : 'hover:bg-surface-2')}
                    >
                      <span className="jump-search-result-icon"><Icon className="size-4 opacity-80" aria-hidden /></span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium">{h.label}</span>
                        {h.detail ? <span className="block truncate text-xs text-muted">{h.detail}</span> : null}
                      </span>
                      <ArrowUpRight className="size-4 shrink-0 opacity-50" aria-hidden />
                    </div>
                  )
                })}
              </div>
            ) : null,
          )}
        </div>
      ) : null}
    </div>
  )
}
