import { ShieldCheck } from 'lucide-react'
import { useMemo } from 'react'

import { ApiError } from '@/api/client'
import { Backdrop } from '@/components/art/backdrops'
import { WorkspaceLayout } from '@/components/layout/WorkspaceLayout'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { useNavCounts } from '@/features/console/api'
import { ConsoleSearch } from '@/features/console/ConsoleSearch'
import { consoleCountLabels, consoleNav } from '@/features/console/nav'
import { useNavWho } from '@/features/identity/nav-access'
import { visibleNav } from '@/lib/nav'
import { Link } from '@/lib/router'

/** The admin console frame: navy sidebar (drawer on phones), circuit artwork by default,
 * the global search in the header. Loaded only by staff (its own chunk). The menu lives in
 * features/console/nav.ts. */
export function ConsoleShell() {
  const { data, error } = useNavCounts()
  const who = useNavWho()
  // only what this staff member's roles let them open (the API checks again)
  const groups = useMemo(() => visibleNav(consoleNav, who), [who])
  const counts = useMemo(() => ({ values: (data ?? {}) as Record<string, number | undefined>, labels: consoleCountLabels }), [data])
  if (error instanceof ApiError && error.code === 'mfa_required') return <MfaRequired />
  return (
    <WorkspaceLayout
      area="Admin"
      home="/console"
      groups={groups}
      counts={counts}
      switcher={{ label: 'Admin console', detail: 'Run the platform' }}
      art="circuit"
      search={(p) => <ConsoleSearch {...p} />}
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
