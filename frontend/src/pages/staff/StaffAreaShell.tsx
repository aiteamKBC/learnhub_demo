import { Lock, ShieldCheck } from 'lucide-react'
import { type ReactNode, useMemo } from 'react'
import { Navigate, useLocation } from 'react-router-dom'

import { ApiError } from '@/api/client'
import { Backdrop } from '@/components/art/backdrops'
import { WorkspaceLayout } from '@/components/layout/WorkspaceLayout'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { EmptyState } from '@/components/ui/misc'
import { useNavCounts } from '@/features/console/api'
import { ConsoleSearch } from '@/features/console/ConsoleSearch'
import { consoleCountLabels } from '@/features/console/nav'
import { useMe } from '@/features/identity/auth'
import { useNavWho } from '@/features/identity/nav-access'
import { movedFromConsole, type StaffAreaKey, staffArea, staffAreasFor } from '@/lib/areas'
import { findActive, type NavLeaf, visibleNav } from '@/lib/nav'
import { Link } from '@/lib/router'
import { NotFoundPage } from '@/pages/StatusPages'

import { AdminHomePage } from './admin/AdminPages'

/** The frame of every staff area (M28): Curriculum, Teaching, People, Finance, Support and the
 * Admin console. Navy sidebar (drawer on phones), the area's artwork, one search across every area
 * this person works in. Loaded only by staff (its own chunk). Menus: lib/areas.ts. */
export function StaffAreaShell({ area: key }: { area: StaffAreaKey }) {
  const area = staffArea(key)
  const { data, error } = useNavCounts()
  const { data: me } = useMe()
  const who = useNavWho()
  const { pathname } = useLocation()
  // only what this staff member's roles let them open (the API checks again)
  const groups = useMemo(() => visibleNav(area.nav, who), [area, who])
  const counts = useMemo(() => ({ values: (data ?? {}) as Record<string, number | undefined>, labels: consoleCountLabels }), [data])
  if (error instanceof ApiError && error.code === 'mfa_required') return <MfaRequired />
  // a page this person can't open says so, and points at the first one they can
  const page = findActive(area.nav, pathname)
  const first = groups[0]?.entries[0]
  let content: ReactNode | undefined
  // not this person's area at all: every page of it says so (the builder has no menu entry)
  if (me && !groups.length) content = <NotInThisArea />
  else if (me && page && !canOpen(who.perms, page.leaf, page.entry)) {
    // an area's home page they can't open (Finance overview without finance.view): their first page
    if (page.leaf.to === area.home && first) return <Navigate to={first.to} replace />
    content = <NoAccess first={first} />
  }
  return (
    <WorkspaceLayout
      area={area.label}
      home={area.home}
      groups={groups}
      counts={counts}
      switcher={{ label: area.label, detail: area.detail }}
      art={area.art}
      search={(p) => <ConsoleSearch {...p} />}
      content={content}
    />
  )
}

const canOpen = (perms: ReadonlySet<string> | undefined, ...leaves: NavLeaf[]) => leaves.every((l) => !l.perm || l.perm.some((p) => perms?.has(p)))

/** An area's own address (`/finance`, `/people`…) when the area has no home page of its own yet:
 * the first page of its menu this person can open. The shell shows "not your area" for the rest. */
export function AreaIndex({ area: key }: { area: StaffAreaKey }) {
  const who = useNavWho()
  const first = visibleNav(staffArea(key).nav, who)[0]?.entries[0]
  return first ? <Navigate to={first.to} replace /> : null
}

/** `/console` itself: the Admin console's home (M35: health, integrations, recent changes). Before
 * M28 it was the dashboard, whose money now lives in the Finance overview: old links with a date
 * range go there. The health alert's `/console#health` stays here (the health grid). */
export function ConsoleIndex() {
  const { search, hash } = useLocation()
  if (search) return <Navigate to={`/finance${search}${hash}`} replace />
  return <AdminHomePage />
}

/** Someone who can't work in this area at all: point them at the areas they can. */
function NotInThisArea() {
  const who = useNavWho()
  const mine = staffAreasFor(who)
  return (
    <Card className="mx-auto max-w-lg animate-reveal">
      <EmptyState
        icon={<Lock aria-hidden />}
        title="This area isn't part of your role"
        body={mine.length ? 'Your staff role opens other areas. Choose one below, or ask an admin if you need this one.' : "Your account has no staff role yet. Ask an admin to give you one."}
        action={
          mine.length ? (
            <div className="flex flex-wrap justify-center gap-2">
              {mine.map((a) => (
                <Button key={a.key} variant="secondary" asChild>
                  <Link to={a.home}>
                    <a.Icon /> {a.label}
                  </Link>
                </Button>
              ))}
            </div>
          ) : undefined
        }
      />
    </Card>
  )
}

/** An old console address (before M28): send it to the page's new home, keeping ?query and #hash. */
export function MovedFromConsole() {
  const { pathname, search, hash } = useLocation()
  const who = useNavWho()
  const to = movedFromConsole(pathname, who)
  return to ? <Navigate to={to + search + hash} replace /> : <NotFoundPage art={false} />
}

function NoAccess({ first }: { first?: NavLeaf }) {
  return (
    <Card className="mx-auto max-w-lg animate-reveal">
      <EmptyState
        icon={<Lock aria-hidden />}
        title="You don't have access to this page"
        body="Your staff role doesn't include it. Ask an admin if you need it."
        action={
          first ? (
            <Button asChild>
              <Link to={first.to}>Go to {first.label}</Link>
            </Button>
          ) : undefined
        }
      />
    </Card>
  )
}

/** Settings > Security can require 2-step sign-in for staff: until it is on, the staff API
 * answers 403 mfa_required, so send the person to set it up instead of showing errors. */
function MfaRequired() {
  return (
    <main className="relative isolate grid min-h-dvh place-items-center overflow-hidden bg-bg px-4">
      <Backdrop variant="circuit" height="100%" />
      <Card className="relative w-full max-w-md animate-reveal p-6 text-center">
        <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-primary-soft text-primary-soft-text">
          <ShieldCheck className="size-6" aria-hidden />
        </span>
        <h1 className="mt-4 text-xl font-semibold tracking-tight">Turn on 2-step sign-in</h1>
        <p className="mt-2 text-sm text-muted">Staff must use 2-step sign-in to open the staff areas. It takes a minute with an authenticator app.</p>
        <Button className="mt-5 w-full" asChild>
          <Link to="/account">Set up 2-step sign-in</Link>
        </Button>
      </Card>
    </main>
  )
}
