import { BarChart3, ClipboardCheck, FileClock, ListChecks, Stamp } from 'lucide-react'

import { Card } from '@/components/ui/card'
import { EmptyState, ErrorState, PageHeader } from '@/components/ui/misc'
import { type QualityOverview, useQualityOverview } from '@/features/quality/api'
import { type HubCardDef, HubCards, HubCardsSkeleton } from '@/features/staff/hub'

const plural = (n: number, one: string, many = `${one}s`) => (n === 1 ? one : many)

function cards(o: QualityOverview): HubCardDef[] {
  const out: HubCardDef[] = []
  if (o.checks)
    out.push({
      to: '/curriculum/quality/checks', title: 'Quality checks', Icon: ClipboardCheck, tone: 'primary',
      figure: o.checks.in_progress + o.checks.to_sign_off, figureLabel: 'open',
      body: `${o.checks.to_sign_off} to sign off, ${o.checks.actions_open} ${plural(o.checks.actions_open, 'action')} open.`,
      flag: o.checks.actions_overdue ? `${o.checks.actions_overdue} overdue` : undefined,
    })
  if (o.ksb_programmes !== null && o.ksb_programmes_with_gaps !== null)
    out.push({
      to: '/curriculum/quality/ksb-coverage', title: 'KSB coverage', Icon: ListChecks, tone: o.ksb_programmes_with_gaps ? 'warning' : 'success',
      figure: o.ksb_programmes_with_gaps, figureLabel: `of ${o.ksb_programmes} ${plural(o.ksb_programmes, 'programme')} with gaps`,
      body: 'KSBs that nothing in the programme gives evidence for yet.',
    })
  if (o.unpublished_changes !== null)
    out.push({
      to: '/curriculum/quality/content', title: 'Published content', Icon: FileClock, tone: o.unpublished_changes ? 'warning' : 'info',
      figure: o.unpublished_changes, figureLabel: 'with unpublished changes', body: 'What learners see now, from which version, and its history.',
    })
  if (o.approvals_waiting !== null)
    out.push({
      to: '/curriculum/approvals', title: 'Course approvals', Icon: Stamp, tone: o.approvals_waiting ? 'warning' : 'success',
      figure: o.approvals_waiting, figureLabel: 'waiting', body: 'Marketplace instructors’ courses waiting for review.',
    })
  if (o.cohorts_running !== null)
    out.push({
      to: '/curriculum/quality/reports', title: 'Curriculum reports', Icon: BarChart3, tone: 'success',
      figure: o.cohorts_running, figureLabel: `${plural(o.cohorts_running, 'cohort')} running`, body: 'Completion, off-the-job hours and attendance, per cohort.',
    })
  return out
}

/** /curriculum/quality (M34): is what we teach complete, live and working? One card per page; a card
 * shows only when the server gives its figure, so nobody sees a page they can't open. */
export function QualityHubPage() {
  const q = useQualityOverview()
  const list = q.data ? cards(q.data) : []
  return (
    <div className="grid gap-6">
      <PageHeader title="Quality" description="Is what you teach complete, live and working? Checks, KSB coverage, published content, approvals and reports." />
      {q.error ? (
        <ErrorState message={(q.error as Error).message} onRetry={() => void q.refetch()} />
      ) : !q.data ? (
        <HubCardsSkeleton count={5} label="Loading Quality" />
      ) : !list.length ? (
        <Card>
          <EmptyState icon={<ClipboardCheck />} title="Quality isn’t part of your role" body="It is for people who build or run programmes. Ask an admin if you need it." />
        </Card>
      ) : (
        <HubCards cards={list} label="Quality pages" />
      )}
    </div>
  )
}
