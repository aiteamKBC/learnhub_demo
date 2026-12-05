import { Megaphone, Wrench, X } from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { type Location, Navigate, Outlet, ScrollRestoration, useLocation, useMatches } from 'react-router-dom'

import { Backdrop } from '@/components/art/backdrops'
import { Button } from '@/components/ui/button'
import { Logo } from '@/components/ui/logo'
import { UnsavedChangesPrompt } from '@/components/ui/unsaved'
import { setSignupAudience, useLogout, useMe } from '@/features/identity/auth'
import { useVisibility } from '@/features/identity/visibility'
import { usePublicSettings, useSiteBanner } from '@/features/platform/api'
import { setDatePrefs } from '@/lib/format'
import { useCurrentPageName } from '@/lib/page-name'
import { areaOf, recentKeyFor, recordVisit } from '@/lib/visits'
import { Link } from '@/lib/router'

import { PublicFooter } from './PublicFooter'

// Pages a visitor can open while guest browsing is off are sign-in pages only; the
// catalogue sends them to log in (the API refuses it too).
const CATALOGUE = [/^\/$/, /^\/courses(\/|$)/, /^\/plans$/]
const AUTH_PAGES = /^\/(login|signup|account\/(verify-email|password|provider))/

/** Uses the platform name in every browser tab title (pages write "… · Learnova"; a
 * renamed platform replaces it) and the uploaded favicon. */
function useBranding(name: string, favicon: string) {
  useEffect(() => {
    if (name === 'Learnova') return
    const swap = () => {
      if (document.title.includes('Learnova')) document.title = document.title.replaceAll('Learnova', name)
    }
    swap()
    const title = document.querySelector('title')
    if (!title) return
    const mo = new MutationObserver(swap)
    mo.observe(title, { childList: true, characterData: true, subtree: true })
    return () => mo.disconnect()
  }, [name])
  useEffect(() => {
    if (!favicon) return
    let link = document.querySelector<HTMLLinkElement>('link[rel="icon"]')
    if (!link) link = Object.assign(document.createElement('link'), { rel: 'icon' })
    link.href = favicon
    document.head.appendChild(link)
  }, [favicon])
}

// The area a page belongs to, added to its browser tab title ("Students · Console").
const AREAS: [RegExp, string][] = [[/^\/console(\/|$)/, 'Console'], [/^\/studio(\/|$)/, 'Studio'], [/^\/business(?!\/start)(\/|$)/, 'Business']]

/** Every route names its browser tab with `handle: { title }`; a page with a more specific
 * name (a course, a person) sets it with usePageName. The tab reads "Name · Area · Learnova".
 * useBranding then swaps in a renamed platform. */
function usePageTitle(userId: string | undefined) {
  const matches = useMatches()
  const { pathname, search, state } = useLocation()
  // a list filter writing itself into the address (lib/url-state): not a new visit for "recent"
  const filterWrite = (state as { urlState?: boolean } | null)?.urlState === true
  const pageName = useCurrentPageName()
  let title: string | undefined
  for (let i = matches.length - 1; i >= 0 && !title; i--) title = (matches[i]!.handle as { title?: string } | undefined)?.title
  const name = (pageName ?? title ?? '').replace(/ · (Console|Studio)$/, '')
  const area = AREAS.find(([re]) => re.test(pathname))?.[1]
  useLayoutEffect(() => {
    document.title = name ? `${name}${area ? ` · ${area}` : ''} · Learnova` : 'Learnova'
  }, [name, area])
  // remember the visit (Back links name it; search lists recent pages), once named
  useEffect(() => {
    if (!name || AUTH_PAGES.test(pathname)) return
    recordVisit({ path: pathname + search, name }, userId && !filterWrite ? recentKeyFor(userId, areaOf(pathname)) : null)
  }, [name, pathname, search, userId, filterWrite])
}

/** After moving to another page: put keyboard focus at the start of the new page's content
 * (so Tab doesn't start again from the old link) and tell screen readers where they are.
 * Not on the first load, and not when only the query string changes (filters, tabs). */
function RouteAnnouncer() {
  const { pathname } = useLocation()
  const first = useRef(true)
  const [said, setSaid] = useState('')
  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    const frame = requestAnimationFrame(() => {
      const main = document.getElementById('main')
      if (main && !main.contains(document.activeElement)) {
        if (!main.hasAttribute('tabindex')) main.tabIndex = -1
        main.focus({ preventScroll: true })
      }
      setSaid(document.title.split(' · ')[0] ?? '')
    })
    return () => cancelAnimationFrame(frame)
  }, [pathname])
  return (
    <p aria-live="polite" aria-atomic className="sr-only">
      {said}
    </p>
  )
}

/** Links like /plans#teams or /privacy#cookies: once the page has drawn the target (it may
 * still be loading), scroll it into view. Gives up quietly after about two seconds. */
function useHashScroll() {
  const { pathname, hash } = useLocation()
  useEffect(() => {
    const id = decodeURIComponent(hash.slice(1))
    if (!id) return
    let frame = 0
    const started = performance.now()
    const look = () => {
      const el = document.getElementById(id)
      if (el) {
        const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches
        el.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto', block: 'start' })
      } else if (performance.now() - started < 2000) frame = requestAnimationFrame(look)
    }
    frame = requestAnimationFrame(look)
    return () => cancelAnimationFrame(frame)
  }, [pathname, hash])
}

function MaintenancePage({ message, signedIn }: { message: string; signedIn: boolean }) {
  const logout = useLogout()
  return (
    <main className="relative isolate grid min-h-dvh place-items-center overflow-hidden bg-bg px-4">
      <Backdrop variant="circuit" />
      <div className="relative w-full max-w-md animate-reveal rounded-xl border border-border bg-surface p-6 text-center shadow-lg sm:p-8">
        <Logo className="justify-center" />
        <span className="mx-auto mt-6 grid size-14 place-items-center rounded-full bg-warning-soft text-warning">
          <Wrench className="size-6" aria-hidden />
        </span>
        <h1 className="mt-4 text-xl font-semibold tracking-tight">We'll be back soon</h1>
        <p className="mt-2 text-sm text-muted">{message}</p>
        <div className="mt-6 flex justify-center gap-2">
          {signedIn ? (
            <Button variant="secondary" loading={logout.isPending} onClick={() => logout.mutate()}>
              Sign out
            </Button>
          ) : (
            <Button asChild variant="secondary">
              <Link to="/login">Staff log in</Link>
            </Button>
          )}
        </div>
      </div>
    </main>
  )
}

/** An announcement shown across the site (console > Communications > Announcements). */
function SiteBanner() {
  const { data } = useSiteBanner()
  const [hidden, setHidden] = useState<string | null>(() => {
    try {
      return sessionStorage.getItem('banner-hidden')
    } catch {
      return null
    }
  })
  if (!data || hidden === data.id) return null
  return (
    <div role="region" aria-label="Announcement" className="relative z-50 animate-reveal bg-primary text-on-primary">
      <div className="page-width flex items-start gap-3 px-4 py-2 text-sm sm:items-center">
        <Megaphone className="mt-0.5 size-4 shrink-0 sm:mt-0" aria-hidden />
        <p className="min-w-0 flex-1">
          <span className="font-semibold">{data.title}</span> <span className="opacity-90">{data.body}</span>{' '}
          {data.url ? (
            <Link to={data.url} className="font-medium underline underline-offset-2">
              Find out more
            </Link>
          ) : null}
        </p>
        <button
          type="button"
          aria-label="Hide announcement"
          className="-my-1 rounded p-2 opacity-80 transition-opacity duration-150 hover:opacity-100 focus-visible:outline-2 focus-visible:outline-white"
          onClick={() => {
            setHidden(data.id)
            try {
              sessionStorage.setItem('banner-hidden', data.id)
            } catch {
              /* private mode: hide for this page view only */
            }
          }}
        >
          <X className="size-4" />
        </button>
      </div>
    </div>
  )
}

/**
 * The root of every page: applies the console's platform settings in the browser
 * (name, favicon, banner), renders the shared footer, and applies its switches
 * (maintenance page for everyone but staff; catalogue needs sign-in when guest
 * browsing is off). The API enforces both switches too.
 */
/* Scroll positions are kept per history entry, so a new page opens at the top and Back
 * returns to the place in a list. A change of query string only (a filter, a tab, a
 * detail panel such as ?user=…) stays on the same page, so it shares the page's entry and
 * the page doesn't jump to the top. */
const sameScroll = new Map<string, string>()
let lastScroll: { path: string; key: string } | null = null
function scrollKey(loc: Location): string {
  const known = sameScroll.get(loc.key)
  const key = known ?? (lastScroll?.path === loc.pathname ? lastScroll.key : loc.key)
  sameScroll.set(loc.key, key)
  lastScroll = { path: loc.pathname, key }
  return key
}

export function SiteRoot() {
  const { settings } = usePublicSettings()
  const { data: me, isLoading } = useMe()
  const { shop } = useVisibility()
  const matches = useMatches()
  const { pathname, search } = useLocation()
  const reserveBottomNav = !!me && matches.some((match) => (match.handle as { bottomNav?: boolean } | undefined)?.bottomNav)
  usePageTitle(me?.id)
  useHashScroll()
  // M25: someone is signed in, so their account exists: an organisation sign-up choice left in
  // this browser (email, Google or Microsoft) can never make the next new account a company one
  const signedIn = !!me
  useEffect(() => {
    if (signedIn && document.cookie.includes('signup_as=')) setSignupAudience('learner')
  }, [signedIn])
  useBranding(settings['general.platform_name'], settings['general.favicon_url'])
  // date format, time zone and language for every page (set during render so the first paint uses them)
  setDatePrefs(settings['general.date_format'], settings['general.time_zone'])
  const lang = settings['general.default_language']
  useEffect(() => {
    document.documentElement.lang = lang === 'en' ? 'en-GB' : lang
  }, [lang])

  const maintenance = settings['access.maintenance_mode'] && !me?.is_staff && !isLoading && !AUTH_PAGES.test(pathname)
  if (!maintenance && !settings['access.guest_browsing'] && !isLoading && !me && CATALOGUE.some((r) => r.test(pathname))) {
    return <Navigate to={`/login?next=${encodeURIComponent(pathname + search)}`} replace />
  }
  return (
    <div className="flex min-h-dvh min-w-0 flex-col">
      {maintenance ? null : <SiteBanner />}
      <div className="flex min-w-0 flex-1 flex-col">
        {maintenance ? <MaintenancePage message={settings['access.maintenance_message']} signedIn={!!me} /> : <Outlet />}
      </div>
      <PublicFooter shop={shop} reserveBottomNav={!maintenance && reserveBottomNav} />
      {/* a new page opens at the top; Back returns to where you were in a list */}
      <ScrollRestoration getKey={scrollKey} />
      <RouteAnnouncer />
      {/* the one "Leave without saving?" question; forms report edits via useUnsavedChanges */}
      <UnsavedChangesPrompt />
    </div>
  )
}
