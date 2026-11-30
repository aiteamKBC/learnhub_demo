import { User, UserPlus, GraduationCap } from 'lucide-react'
import { useMemo } from 'react'

import { type JumpGroup, type JumpItem, JumpSearch, matchPages, useRecentPages } from '@/components/search/JumpSearch'
import { useNavWho } from '@/features/identity/nav-access'
import { visibleNav } from '@/lib/nav'

import { usePeopleSearch } from './api'
import { businessNav } from './nav'

/** Company results: pages this person can open, people (managers: their own area, as the
 * server decides), quick actions and recently opened pages. */
function useBusinessResults(q: string) {
  const who = useNavWho()
  const groups = useMemo(() => visibleNav(businessNav, who), [who])
  const people = usePeopleSearch(q, q.length >= 2)
  const recent = useRecentPages()
  const actions: JumpItem[] = [
    ...(who.admin ? [{ key: 'do:invite', label: 'Invite people', detail: 'Invitations', to: '/business/invites', Icon: UserPlus }] : []),
    { key: 'do:assign', label: 'Assign training', detail: 'Course library', to: '/business/assign', Icon: GraduationCap },
  ]
  const out: JumpGroup[] = []
  if (!q) return { groups: [{ key: 'do', label: 'Quick actions', items: actions }, { key: 'recent', label: 'Recently opened', items: recent }] }
  out.push({ key: 'pages', label: 'Pages', items: matchPages(groups, q) })
  if (q.length >= 2)
    out.push({
      key: 'people',
      label: 'People',
      items: (people.data?.items ?? []).slice(0, 6).map((p) => ({ key: `person:${p.member_id}`, label: p.name || p.email, detail: p.email, to: `/business/people/${p.member_id}`, Icon: User })),
    })
  out.push({ key: 'do', label: 'Quick actions', items: actions.filter((a) => a.label.toLowerCase().includes(q.toLowerCase())) })
  return { groups: out, loading: people.isFetching && q.length >= 2 }
}

export function BusinessSearch(props: { autoFocus?: boolean; shortcut?: boolean; onHidden?: () => void; onDone?: () => void }) {
  return <JumpSearch results={useBusinessResults} placeholder="Search people or pages" label="Search the company workspace" {...props} />
}
