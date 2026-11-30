import { Award, BadgePercent, Lock, ShieldCheck, BarChart3, BookOpen, Building2, Coins, CreditCard, GraduationCap, History, LayoutDashboard, MessageSquare, Package as PackageIcon, Percent, Receipt, Settings, Stamp, Star, Tags, Users, Wallet, WalletCards } from 'lucide-react'

import type { ReactNode } from 'react'

import { ApiError } from '@/api/client'
import { Backdrop } from '@/components/art/backdrops'
import { type NavItem, type NavSection, WorkspaceLayout } from '@/components/layout/WorkspaceLayout'
import { EmptyState } from '@/components/ui/misc'
import { useMe } from '@/features/identity/auth'
import { corporateConsoleNav } from '@/features/corporate/routes'
import { programsConsoleNav } from '@/features/programs/routes'
import { inclusionConsoleNav } from '@/features/inclusion/routes'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Link } from '@/lib/router'
import { Navigate, useLocation } from 'react-router-dom'
import { ConsoleSearch } from '@/features/console/ConsoleSearch'
import { useNavCounts } from '@/features/console/api'

type CountKey = 'approvals' | 'tickets_open' | 'reports_open' | 'payout_requests'

/** A live count in the sidebar (hidden at zero). */
function NavCount({ k, label }: { k: CountKey; label: string }) {
  const { data } = useNavCounts()
  const n = data?.[k] ?? 0
  if (!n) return null
  return (
    <span className="ml-auto inline-flex min-w-5 animate-pop-in items-center justify-center rounded-full bg-primary px-1.5 text-[11px] font-semibold text-on-primary tabular" aria-label={`${n} ${label}`}>
      {n > 99 ? '99+' : n}
    </span>
  )
}

// Order of mockups 15/26 (brief, Navigation). Currencies live inside Pricing, notification
// templates inside Communications.
const consoleNav: NavSection[] = [
  {
    items: [
      { to: '/console', label: 'Dashboard', Icon: LayoutDashboard, end: true, perm: 'finance.view' },
      { to: '/console/courses', label: 'Courses', Icon: BookOpen, perm: 'courses.manage' },
      { to: '/console/instructors', label: 'Instructors', Icon: GraduationCap, perm: 'people.view' },
      { to: '/console/students', label: 'Students', Icon: Users, perm: 'people.view' },
    ],
  },
  ...programsConsoleNav,
  ...inclusionConsoleNav,
  {
    title: 'Money',
    items: [
      { to: '/console/sales', label: 'Sales & orders', Icon: Receipt, perm: 'finance.view' },
      { to: '/console/subscriptions', label: 'Subscriptions', Icon: CreditCard, perm: 'finance.view' },
      { to: '/console/pricing', label: 'Pricing', Icon: Tags, perm: 'finance.view' },
      { to: '/console/promotions', label: 'Promotions', Icon: BadgePercent, perm: 'finance.view' },
      { to: '/console/commissions', label: 'Commissions', Icon: Percent, perm: 'finance.view' },
      { to: '/console/payouts', label: 'Payouts', Icon: Wallet, badge: <NavCount k="payout_requests" label="payout requests waiting" />, perm: 'payouts.manage' },
      { to: '/console/reports', label: 'Reports', Icon: BarChart3, perm: 'finance.view' },
    ],
  },
  {
    title: 'Tokens and bundles',
    items: [
      { to: '/console/token-pricing', label: 'Token pricing', Icon: Coins, perm: 'finance.view' },
      { to: '/console/wallets', label: 'Token wallets', Icon: WalletCards, perm: 'finance.view' },
      { to: '/console/packages', label: 'Packages', Icon: PackageIcon, perm: 'finance.view' },
    ],
  },
  {
    title: 'Quality',
    items: [
      { to: '/console/approvals', label: 'Approvals', Icon: Stamp, badge: <NavCount k="approvals" label="items waiting for approval" />, perm: 'courses.manage' },
      { to: '/console/reviews', label: 'Reviews', Icon: Star, badge: <NavCount k="reports_open" label="open reports" />, perm: 'support.manage' },
      { to: '/console/communications', label: 'Communications', Icon: MessageSquare, badge: <NavCount k="tickets_open" label="open tickets" />, perm: 'support.manage' },
      { to: '/console/certificates', label: 'Certificates', Icon: Award, perm: 'courses.manage' },
    ],
  },
  {
    title: 'Platform',
    items: [
      { to: '/console/companies', label: 'Companies', Icon: Building2, perm: 'companies.manage' },
      { to: '/console/settings', label: 'Settings', Icon: Settings, perm: 'settings.manage' },
      { to: '/console/audit', label: 'Audit log', Icon: History, perm: 'settings.manage' },
    ],
  },
  ...corporateConsoleNav,
]

/** The admin console frame: navy sidebar (drawer on phones), circuit artwork by default,
 * the global search in the header. Loaded only by staff (its own chunk). */
export function ConsoleShell() {
  const { error } = useNavCounts()
  const { data: me } = useMe()
  const { pathname } = useLocation()
  if (error instanceof ApiError && error.code === 'mfa_required') return <MfaRequired />
  const perms = new Set(me?.staff_permissions ?? [])
  const sections = allowedSections(perms)
  const page = pageFor(pathname)
  let content: ReactNode | undefined
  if (me && page && !can(perms, page)) {
    const first = sections[0]?.items[0]
    // the dashboard is the default page: send people without it to the first page they can open
    if (page.to === '/console' && first) return <Navigate to={first.to} replace />
    content = <NoAccess first={first} />
  }
  return <WorkspaceLayout area="Admin" sections={sections} art="circuit" header={<ConsoleSearch />} content={content} />
}

const can = (perms: Set<string>, item: NavItem) =>
  !item.perm || (Array.isArray(item.perm) ? item.perm : [item.perm]).some((p) => perms.has(p))

/** The menu without the pages this person can't open (empty sections dropped). */
function allowedSections(perms: Set<string>): NavSection[] {
  return consoleNav.map((s) => ({ ...s, items: s.items.filter((i) => can(perms, i)) })).filter((s) => s.items.length)
}

/** The menu item a URL belongs to (the longest matching path), or none for pages outside the menu. */
function pageFor(pathname: string): NavItem | undefined {
  const items = consoleNav.flatMap((s) => s.items)
  return items
    .filter((i) => (i.end ? pathname === i.to || pathname === `${i.to}/` : pathname === i.to || pathname.startsWith(`${i.to}/`)))
    .sort((a, b) => b.to.length - a.to.length)[0]
}

function NoAccess({ first }: { first?: NavItem }) {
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
