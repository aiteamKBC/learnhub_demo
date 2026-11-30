import { BookOpen, Plus } from 'lucide-react'

import { type JumpGroup, type JumpItem, JumpSearch, matchPages, useRecentPages } from '@/components/search/JumpSearch'

import { useStudioCourses } from './api'
import { studioNav } from './nav'

/** Studio results: pages, your courses (they open in the builder), and recent pages. */
function useStudioResults(q: string) {
  const courses = useStudioCourses()
  const recent = useRecentPages()
  const create: JumpItem = { key: 'do:create', label: 'Create course', detail: 'Start a new course', to: '/studio/courses?new=1', Icon: Plus }
  if (!q) return { groups: [{ key: 'do', label: 'Quick actions', items: [create] }, { key: 'recent', label: 'Recently opened', items: recent }] }
  const needle = q.toLowerCase()
  const out: JumpGroup[] = [
    { key: 'pages', label: 'Pages', items: matchPages(studioNav, q) },
    {
      key: 'courses',
      label: 'Your courses',
      items: (courses.data ?? []).filter((c) => c.title.toLowerCase().includes(needle)).slice(0, 6).map((c) => ({ key: `course:${c.id}`, label: c.title, detail: 'Open in the builder', to: `/studio/courses/${c.id}`, Icon: BookOpen })),
    },
    { key: 'do', label: 'Quick actions', items: 'create course'.includes(needle) ? [create] : [] },
  ]
  return { groups: out, loading: courses.isLoading }
}

export function StudioSearch(props: { autoFocus?: boolean; shortcut?: boolean; onHidden?: () => void; onDone?: () => void }) {
  return <JumpSearch results={useStudioResults} placeholder="Search your courses or pages" label="Search the studio" {...props} />
}
