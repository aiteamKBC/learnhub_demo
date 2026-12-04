/**
 * The staff areas (M28, docs/milestones/M28-areas-foundation.md): one place per job, each with its
 * own menu. The switcher, the landing after sign-in, the shells and the old-address redirects all
 * read this registry, so they always agree.
 *
 * Entry rule: an area is open to someone when at least one page of its menu is (lib/area-entry.ts,
 * the small part the main bundle reads). The server refuses every endpoint on its own.
 */
import type { BackdropVariant } from '@/components/art/backdrops'
import { consoleNav } from '@/features/console/nav'
import { curriculumNav, financeNav, peopleNav, supportNav, teachingNav } from '@/features/staff/nav'

import { STAFF_AREA_META, type StaffAreaKey, type StaffAreaMeta } from './area-entry'
import type { NavGroup, NavWho } from './nav'

export { staffAreasFor, staffHome, type StaffAreaKey } from './area-entry'

export type StaffArea = StaffAreaMeta & {
  nav: NavGroup[]
  /** the area's default artwork; a page's own `handle.art` wins */
  art: BackdropVariant
}

const MENUS: Record<StaffAreaKey, { nav: NavGroup[]; art: BackdropVariant }> = {
  curriculum: { nav: curriculumNav, art: 'curriculum' },
  teaching: { nav: teachingNav, art: 'timetable' },
  people: { nav: peopleNav, art: 'orgchart' },
  finance: { nav: financeNav, art: 'coins' },
  support: { nav: supportNav, art: 'bubbles' },
  admin: { nav: consoleNav, art: 'circuit' },
}

export const STAFF_AREAS: StaffArea[] = STAFF_AREA_META.map((m) => ({ ...m, ...MENUS[m.key] }))

export const staffArea = (key: StaffAreaKey) => STAFF_AREAS.find((a) => a.key === key)!

// "may enter" (area-entry.ts) must equal "can see a page of the menu": say so loudly in development
if (import.meta.env.DEV)
  for (const a of STAFF_AREAS) {
    const fromMenu = new Set(a.nav.flatMap((g) => g.entries.flatMap((e) => (e.children ?? [e]).flatMap((l) => l.perm ?? []))))
    const declared = new Set<string>(a.enter)
    if (fromMenu.size !== declared.size || [...fromMenu].some((p) => !declared.has(p))) console.error(`lib/area-entry.ts: "${a.key}" enter list differs from its menu: ${[...fromMenu].join(', ')}`)
  }

/** Every staff menu at once: search and "needs attention" cover all the areas a person works in. */
export const ALL_STAFF_NAV: NavGroup[] = STAFF_AREAS.flatMap((a) => a.nav.map((g) => ({ ...g, title: g.title ? `${a.label} · ${g.title}` : a.label })))

/** Old console addresses (before M28) and where those pages live now. Longest prefix first, so
 * `/console/corporate/live` wins over `/console/corporate`. */
const MOVED: [string, string][] = (
  [
    ['/console/programs', '/curriculum/programs'],
    ['/console/cohorts', '/curriculum/cohorts'],
    ['/console/courses', '/curriculum/courses'],
    ['/console/approvals', '/curriculum/approvals'],
    ['/console/certificates', '/curriculum/certificates'],
    ['/console/workshops', '/curriculum/workshops'],
    ['/console/seat-swaps', '/curriculum/seat-swaps'],
    ['/console/corporate/live', '/curriculum/live-training'],
    ['/console/teaching', '/teaching'],
    ['/console/students', '/people/learners'],
    ['/console/instructors', '/people/instructors'],
    ['/console/companies', '/people/companies'],
    ['/console/corporate/reports', '/people/company-reports'],
    ['/console/roles', '/people/roles'],
    ['/console/sales', '/finance/sales'],
    ['/console/subscriptions', '/finance/subscriptions'],
    ['/console/wallets', '/finance/wallets'],
    ['/console/packages', '/finance/bundles'],
    ['/console/pricing', '/finance/pricing'],
    ['/console/promotions', '/finance/promotions'],
    ['/console/token-pricing', '/finance/token-pricing'],
    ['/console/commissions', '/finance/commissions'],
    ['/console/payouts', '/finance/payouts'],
    ['/console/reports', '/finance/reports'],
    ['/console/corporate/cases', '/finance/refunds'],
    ['/console/corporate', '/finance/company-packages'],
    ['/console/communications', '/support-desk/communications'],
    ['/console/reviews', '/support-desk/reviews'],
  ] as [string, string][]
).sort((a, b) => b[0].length - a[0].length)

/** The new address of a moved console page, or null. "Hours to approve" lives in two areas: a
 * tutor's link opens Teaching, a cohort manager's opens Curriculum. */
export function movedFromConsole(pathname: string, who: NavWho): string | null {
  if (pathname === '/console/otj' || pathname.startsWith('/console/otj/')) return who.perms?.has('groups.teach') && !who.perms?.has('cohorts.manage') ? '/teaching/hours' : '/curriculum/hours'
  for (const [from, to] of MOVED) if (pathname === from || pathname.startsWith(`${from}/`)) return to + pathname.slice(from.length)
  return null
}
