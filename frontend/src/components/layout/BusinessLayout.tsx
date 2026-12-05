import { Network } from 'lucide-react'
import { useMemo, useState } from 'react'

import { ApiError } from '@/api/client'
import { Backdrop } from '@/components/art/backdrops'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { useNavWho } from '@/features/identity/nav-access'
import { useWorkspace } from '@/features/identity/workspace'
import { useCompany, useOrgNavCounts } from '@/features/org/api'
import { BusinessSearch } from '@/features/org/BusinessSearch'
import { brandStyle, safeLogo } from '@/features/org/branding'
import { businessCountLabels, businessNav } from '@/features/org/nav'
import { visibleNav } from '@/lib/nav'
import { Link } from '@/lib/router'

import { WorkspaceLayout } from './WorkspaceLayout'

/** The company's logo (https only) or its initial, framed in the brand accent colour. */
export function CompanyMark({ name, logoUrl, className = 'size-8' }: { name: string; logoUrl?: string | null; className?: string }) {
  const [broken, setBroken] = useState(false)
  const logo = safeLogo(logoUrl)
  if (logo && !broken) {
    return <img src={logo} alt={`${name} logo`} onError={() => setBroken(true)} className={`${className} shrink-0 rounded-md bg-white object-contain p-0.5 ring-1 ring-border`} />
  }
  return (
    <span
      aria-hidden
      className={`${className} flex shrink-0 items-center justify-center rounded-md text-sm font-semibold`}
      style={{ background: 'var(--brand-accent, var(--primary))', color: 'var(--brand-accent-text, var(--on-primary))' }}
    >
      {name.trim().charAt(0).toUpperCase() || '?'}
    </span>
  )
}

const ROLE: Record<string, string> = { owner: 'Owner', admin: 'Admin', manager: 'Manager' }

/** A manager who doesn't manage any location or team yet: the server refuses every company
 * page (no_units), so say why instead of showing errors. */
function NoUnits() {
  return (
    <main id="main" className="relative isolate grid min-h-dvh place-items-center overflow-hidden bg-background px-4">
      <Backdrop variant="contours" height="100%" />
      <Card className="relative w-full max-w-md animate-reveal p-6 text-center">
        <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-primary-soft text-primary-soft-text">
          <Network className="size-6" aria-hidden />
        </span>
        <h1 className="mt-4 text-xl font-semibold tracking-tight">You don't manage a team yet</h1>
        <p className="mt-2 text-sm text-muted">Your company has made you a manager, but you aren't in charge of a location or team yet. Ask a company admin to add you to one.</p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <Button variant="secondary" asChild>
            <Link to="/support">Help and support</Link>
          </Button>
          <Button asChild>
            <Link to="/learn">Go to My learning</Link>
          </Button>
        </div>
      </Card>
    </main>
  )
}

/** The company workspace: the shared workspace layout, tinted with the company's branding.
 * The menu (features/org/nav.ts) hides admin-only pages from managers. */
export function BusinessLayout() {
  const { data: company, error } = useCompany()
  const { org } = useWorkspace()
  const who = useNavWho()
  const groups = useMemo(() => visibleNav(businessNav, who), [who])
  // only once the company has loaded: a manager with no team yet is refused (NoUnits below)
  const { data: values } = useOrgNavCounts(!!company)
  const counts = useMemo(() => ({ values: (values ?? {}) as Record<string, number | undefined>, labels: businessCountLabels }), [values])
  if (error instanceof ApiError && error.code === 'no_units') return <NoUnits />
  const name = company?.name ?? org?.name ?? 'Company'
  return (
    <WorkspaceLayout
      area="Business"
      home="/business"
      groups={groups}
      counts={counts}
      switcher={{ label: name, detail: org ? `Company dashboard · ${ROLE[org.role] ?? 'Member'}` : 'Company dashboard', mark: <CompanyMark name={name} logoUrl={company?.logo_url} className="size-7" /> }}
      art="contours"
      search={(p) => <BusinessSearch {...p} />}
      style={brandStyle(company?.primary_color, company?.accent_color)}
    />
  )
}
