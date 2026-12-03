import { BadgePoundSterling, CalendarRange, Library, ListChecks } from 'lucide-react'

import { Card } from '@/components/ui/card'
import { EmptyState, ErrorState, PageHeader } from '@/components/ui/misc'
import { type LibraryOverview, useLibraryOverview } from '@/features/library/api'
import { type HubCardDef, HubCards, HubCardsSkeleton } from '@/features/staff/hub'

const plural = (n: number, one: string, many = `${one}s`) => (n === 1 ? one : many)

function cards(o: LibraryOverview): HubCardDef[] {
  const out: HubCardDef[] = []
  if (o.ksb_standards !== null)
    out.push({ to: '/curriculum/library/ksbs', title: 'KSB standards', Icon: ListChecks, tone: 'primary', figure: o.ksb_standards, figureLabel: plural(o.ksb_standards, 'standard'), body: 'Apprenticeship standards and your own sets of knowledge, skills and behaviours.' })
  if (o.week_templates !== null)
    out.push({ to: '/curriculum/library/weeks', title: 'Week templates', Icon: CalendarRange, tone: 'info', figure: o.week_templates, figureLabel: plural(o.week_templates, 'template'), body: 'Weeks saved from a programme, ready to add to another module.' })
  if (o.questions !== null)
    out.push({ to: '/curriculum/library/questions', title: 'Question bank', Icon: Library, tone: 'success', figure: o.questions, figureLabel: `${plural(o.questions, 'question')} with ${o.tags ?? 0} ${plural(o.tags ?? 0, 'tag')}`, body: 'Write questions once, then build quizzes by picking from the bank.' })
  if (o.free_courses !== null)
    out.push({ to: '/curriculum/library/free-courses', title: 'Free courses', Icon: BadgePoundSterling, tone: 'warning', figure: o.free_courses, figureLabel: plural(o.free_courses, 'course'), body: 'Your own short courses that anyone can take for free.' })
  return out
}

/** /curriculum/library (M33): the tools the curriculum team reuses. One card per page; a card shows
 * only when the server gives its figure, so nobody sees a page they can't open. */
export function LibraryHubPage() {
  const q = useLibraryOverview()
  const list = q.data ? cards(q.data) : []
  return (
    <div className="grid gap-6">
      <PageHeader title="Library" description="Build once, reuse everywhere: standards, week templates, a question bank and free courses." />
      {q.error ? (
        <ErrorState message={(q.error as Error).message} onRetry={() => void q.refetch()} />
      ) : !q.data ? (
        <HubCardsSkeleton count={4} columns={2} label="Loading the Library" />
      ) : !list.length ? (
        <Card>
          <EmptyState icon={<Library />} title="The Library isn’t part of your role" body="It is for people who build programmes and courses. Ask an admin if you need it." />
        </Card>
      ) : (
        <HubCards cards={list} columns={2} label="Library pages" />
      )}
    </div>
  )
}
