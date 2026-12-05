/**
 * One navigation list per area (console, business, studio, learner). The sidebar, the phone
 * menus, the sub-page tabs, breadcrumbs and search all read the same list, so a page has one
 * name everywhere and a link can't be shown in one place and forgotten in another.
 *
 * An entry with `children` is one sidebar link whose pages show as a tab strip at the top of
 * the page (the URLs stay the same). Who sees what is decided by `visibleNav`; the server
 * still checks every request.
 */
import type { LucideIcon } from 'lucide-react'
import { matchPath } from 'react-router-dom'

import type { components } from '@/api/schema'

export type StaffPerm = components['schemas']['MeOut']['staff_permissions'] extends (infer P)[] | undefined ? P : never

export type NavLeaf = {
  to: string
  label: string
  Icon?: LucideIcon
  /** match this path exactly (a home page that would otherwise match every page below it) */
  end?: boolean
  /** console: shown when the person holds ANY of these staff permissions */
  perm?: StaffPerm[]
  /** business: owners and admins only */
  admin?: boolean
  /** learner: members of a company only */
  company?: boolean
  /** the marketplace (buying, wishlist, purchases): hidden from company accounts, which have no shop (M25) */
  shop?: boolean
  /** Opens a page outside this navigation area's layout, in the same browser tab. */
  leavesArea?: boolean
  /** studio: approved instructors only (their own sales and payouts) */
  instructor?: boolean
  /** more paths that belong to this page (detail pages living elsewhere, e.g. /console/cohorts) */
  match?: string[]
  /** the key of a live count shown as a badge (hidden at zero); see `NavCounts` */
  count?: string
  /** extra words search should find this page by */
  keywords?: string
}
export type NavEntry = NavLeaf & { children?: NavLeaf[] }
export type NavGroup = { title?: string; entries: NavEntry[] }
/** Live counts by key, e.g. { approvals: 3 }, plus the words a screen reader says after the number. */
export type NavCounts = { values: Record<string, number | undefined>; labels: Record<string, string> }
export type NavWho = { perms?: ReadonlySet<string>; admin?: boolean; inCompany?: boolean; shop?: boolean; instructor?: boolean }

function allowed(leaf: NavLeaf, who: NavWho) {
  if (leaf.perm && !leaf.perm.some((p) => who.perms?.has(p))) return false
  if (leaf.admin && !who.admin) return false
  if (leaf.company && !who.inCompany) return false
  if (leaf.shop && who.shop === false) return false
  if (leaf.instructor && !who.instructor) return false
  return true
}

/** Only what this person can open. An entry with children shows while any child does, and
 * links to the first one they can open. */
export function visibleNav(groups: NavGroup[], who: NavWho): NavGroup[] {
  return groups
    .map((g) => ({
      ...g,
      entries: g.entries.flatMap((e): NavEntry[] => {
        if (!e.children) return allowed(e, who) ? [e] : []
        if (!allowed(e, who)) return []
        const children = e.children.filter((c) => allowed(c, who))
        return children.length ? [{ ...e, to: children[0]!.to, children }] : []
      }),
    }))
    .filter((g) => g.entries.length)
}

/** How specifically a leaf matches the path: the length of the matched pattern, or -1. */
function score(leaf: NavLeaf, pathname: string): number {
  let best = matchPath({ path: leaf.to, end: !!leaf.end }, pathname) ? leaf.to.length : -1
  for (const m of leaf.match ?? []) if (matchPath({ path: m, end: false }, pathname)) best = Math.max(best, m.length)
  return best
}

export type ActiveNav = { group: NavGroup; entry: NavEntry; leaf: NavLeaf; exact: boolean }

/** The entry (and sub-page) the current path belongs to: the most specific match wins. */
export function findActive(groups: NavGroup[], pathname: string): ActiveNav | null {
  let found: ActiveNav | null = null
  let best = -1
  for (const group of groups)
    for (const entry of group.entries)
      for (const leaf of entry.children ?? [entry]) {
        const s = score(leaf, pathname)
        if (s > best) {
          best = s
          found = { group, entry, leaf, exact: !!matchPath({ path: leaf.to, end: true }, pathname) }
        }
      }
  return found
}

/** Every page in the list, flat (for search): sub-pages are named "Entry › Page". */
export function navPages(groups: NavGroup[]): { to: string; label: string; context?: string; Icon?: LucideIcon; keywords?: string }[] {
  const out: { to: string; label: string; context?: string; Icon?: LucideIcon; keywords?: string }[] = []
  for (const g of groups)
    for (const e of g.entries) {
      if (!e.children) out.push({ to: e.to, label: e.label, context: g.title, Icon: e.Icon, keywords: e.keywords })
      else for (const c of e.children) out.push({ to: c.to, label: c.label, context: c.label === e.label ? g.title : e.label, Icon: c.Icon ?? e.Icon, keywords: c.keywords })
    }
  return out
}

/** A leaf's count, or an entry's total over its (visible) sub-pages. */
export function countFor(item: NavEntry, counts?: NavCounts): number {
  if (!counts) return 0
  const leaves = item.children ?? [item]
  return leaves.reduce((n, l) => n + (l.count ? (counts.values[l.count] ?? 0) : 0), 0)
}

export type Waiting = { key: string; n: number; to: string; label: string }

/** The work waiting behind each count, for a dashboard's "Needs attention": the pages this
 * person can open (from the same filtered list as the menu), each with its own count. */
export function waitingFor(groups: NavGroup[], counts?: NavCounts): Waiting[] {
  if (!counts) return []
  const out: Waiting[] = []
  const seen = new Set<string>()
  for (const g of groups)
    for (const e of g.entries)
      for (const l of e.children ?? [e]) {
        const n = l.count ? (counts.values[l.count] ?? 0) : 0
        if (!n || seen.has(l.count!)) continue
        seen.add(l.count!)
        out.push({ key: l.count!, n, to: l.to, label: l.label })
      }
  return out
}
