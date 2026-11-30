import { Lock, ShieldCheck } from 'lucide-react'
import { type ReactNode, useMemo } from 'react'

import { ApiError } from '@/api/client'
import { Backdrop } from '@/components/art/backdrops'
import { WorkspaceLayout } from '@/components/layout/WorkspaceLayout'
import { EmptyState } from '@/components/ui/misc'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Navigate, useLocation } from 'react-router-dom'
import { useNavCounts } from '@/features/console/api'
import { ConsoleSearch } from '@/features/console/ConsoleSearch'
import { consoleCountLabels, consoleNav } from '@/features/console/nav'
import { useMe } from '@/features/identity/auth'
import { useNavWho } from '@/features/identity/nav-access'
import { findActive, type NavLeaf, visibleNav } from '@/lib/nav'
import { Link } from '@/lib/router'

/** The admin console frame: navy sidebar (drawer on phones), circuit artwork by default,
 * the global search in the header. Loaded only by staff (its own chunk). The menu lives in
 * features/console/nav.ts. */
export function ConsoleShell() {
  const { data, error } = useNavCounts()
  const { data: me } = useMe()
  const who = useNavWho()
  const { pathname } = useLocation()
  // only what this staff member's roles let them open (the API checks again)
  const groups = useMemo(() => visibleNav(consoleNav, who), [who])
  const counts = useMemo(() => ({ values: (data ?? {}) as Record<string, number | undefined>, labels: consoleCountLabels }), [data])
  if (error instanceof ApiError && error.code === 'mfa_required') return <MfaRequired />
  // every console area has its own permission: a page this person can't open says so
  const page = findActive(consoleNav, pathname)
  let content: ReactNode | undefined
  if (me && page && !canOpen(who.perms, page.leaf, page.entry)) {
    const first = groups[0]?.entries[0]
    // the dashboard is the default page: send people without it to the first page they can open
    if (page.leaf.to === '/console' && first) return <Navigate to={first.to} replace />
    content = <NoAccess first={first} />
  }
  return (
    <WorkspaceLayout
      area="Admin"
      home="/console"
      groups={groups}
      counts={counts}
      switcher={{ label: 'Admin console', detail: 'Run the platform' }}
      art="circuit"
      search={(p) => <ConsoleSearch {...p} />}
      content={content}
    />
  )
}

const canOpen = (perms: ReadonlySet<string> | undefined, ...leaves: NavLeaf[]) =>
  leaves.every((l) => !l.perm || l.perm.some((p) => perms?.has(p)))

function NoAccess({ first }: { first?: NavLeaf }) {
  return (
    <EmptyState
      icon={<Lock aria-hidden />}
      title="You don't have access to this page"
      body="Your staff role doesn't include it. Ask an admin if you need it."
      action={first ? <Button asChild><Link to={first.to}>Go to {first.label}</Link></Button> : undefined}
    />
  )
}

/** Settings > Security can require 2-step sign-in for staff: until it is on, the console API
 * answers 403 mfa_required, so send the person to set it up instead of showing errors. */
function MfaRequired() {
  return (
    <main className="relative grid min-h-dvh place-items-center overflow-hidden bg-bg px-4">
      <Backdrop variant="circuit" height="100%" />
      <Card className="relative w-full max-w-md animate-reveal p-6 text-center">
        <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-primary-soft text-primary-soft-text">
          <ShieldCheck className="size-6" aria-hidden />
        </span>
        <h1 className="mt-4 text-xl font-semibold tracking-tight">Turn on 2-step sign-in</h1>
        <p className="mt-2 text-sm text-muted">Staff must use 2-step sign-in to open the admin console. It takes a minute with an authenticator app.</p>
        <Button className="mt-5 w-full" asChild>
          <Link to="/account">Set up 2-step sign-in</Link>
        </Button>
      </Card>
    </main>
  )
}
