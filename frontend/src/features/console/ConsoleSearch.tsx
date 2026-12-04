import { BookOpen, Building2, CalendarRange, GraduationCap, Inbox, LifeBuoy, Receipt, ScrollText, Users } from 'lucide-react'
import { useMemo } from 'react'

import { type JumpGroup, type JumpItem, JumpSearch, matchPages, useRecentPages } from '@/components/search/JumpSearch'
import { useNavWho } from '@/features/identity/nav-access'
import { ALL_STAFF_NAV } from '@/lib/areas'
import { navPages, visibleNav } from '@/lib/nav'

import { useConsoleSearch, useNavCounts } from './api'
import { consoleCountLabels } from './nav'

const ICONS = { students: Users, instructors: GraduationCap, courses: BookOpen, programs: GraduationCap, cohorts: CalendarRange, companies: Building2, orders: Receipt, tickets: LifeBuoy, certificates: ScrollText } as const

/** Staff results (every staff area, M28): matching pages in any area this person can open,
 * records from the console search, work waiting (from the menu counts) and recently opened pages. */
function useConsoleResults(q: string) {
  const who = useNavWho()
  const groups = useMemo(() => visibleNav(ALL_STAFF_NAV, who), [who])
  const { data, isFetching } = useConsoleSearch(q)
  const { data: counts } = useNavCounts()
  const recent = useRecentPages()
  const waiting = useMemo((): JumpItem[] => {
    const pages = navPages(groups)
    return Object.entries((counts ?? {}) as Record<string, number>)
      .filter(([, n]) => n > 0)
      .flatMap(([key, n]) => {
        const leaf = groups.flatMap((g) => g.entries).flatMap((e) => e.children ?? [e]).find((l) => l.count === key)
        if (!leaf) return []
        const page = pages.find((p) => p.to === leaf.to)
        return [{ key: `todo:${key}`, label: `${n} ${consoleCountLabels[key] ?? 'waiting'}`, detail: page?.label, to: leaf.to, Icon: Inbox }]
      })
  }, [counts, groups])
  const out: JumpGroup[] = []
  if (!q) {
    out.push({ key: 'todo', label: 'Needs attention', items: waiting }, { key: 'recent', label: 'Recently opened', items: recent })
    return { groups: out }
  }
  out.push({ key: 'pages', label: 'Pages', items: matchPages(groups, q) })
  if (q.length >= 2)
    for (const g of data?.groups ?? [])
      out.push({ key: g.key, label: g.label, items: g.hits.map((h) => ({ key: `${g.key}:${h.id}`, label: h.title, detail: h.subtitle, to: h.url, Icon: ICONS[g.key as keyof typeof ICONS] })) })
  out.push({ key: 'todo', label: 'Needs attention', items: waiting.filter((w) => w.label.toLowerCase().includes(q.toLowerCase()) || w.detail?.toLowerCase().includes(q.toLowerCase())) })
  return { groups: out, loading: isFetching && q.length >= 2 }
}

/** The console header search (mockups 15 and 26). */
export function ConsoleSearch(props: { autoFocus?: boolean; shortcut?: boolean; onHidden?: () => void; onDone?: () => void }) {
  return <JumpSearch results={useConsoleResults} placeholder="Search people, courses, orders or pages" label="Search the staff areas" {...props} />
}
