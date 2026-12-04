import { BellRing } from 'lucide-react'

import { Card, CardHeader } from '@/components/ui/card'
import { EmptyState, ErrorState } from '@/components/ui/misc'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, Td, Th, Tr } from '@/components/ui/table'
import { ExportButton, LoadMore } from '@/features/console/ui'
import { interestCsvPath, useProgramInterest } from '@/features/programs/api'
import { shortDate } from '@/lib/format'

/** M37: people who asked to hear about this programme's next intake ("Tell me about the next
 * intake"). Announcing an intake emails them once. Cohort managers only: emails are personal data. */
export function InterestList({ programId, slug }: { programId: string; slug: string }) {
  const q = useProgramInterest(programId)
  const rows = q.data?.pages.flatMap((p) => p.items) ?? []
  const total = q.data?.pages[0]?.total
  return (
    <Card className="overflow-hidden">
      <CardHeader
        title={`Interest list${total != null ? ` (${total})` : ''}`}
        description="People who asked to hear about the next intake. Announcing an intake emails them once."
        action={total ? <ExportButton path={interestCsvPath(programId)} filename={`interest-${slug}.csv`} label="Download CSV" /> : null}
      />
      <div className="mt-3 border-t border-border">
        {q.error ? (
          <ErrorState message={(q.error as Error).message} onRetry={() => void q.refetch()} />
        ) : !q.data ? (
          <div className="grid gap-2 p-5" aria-busy="true">
            {Array.from({ length: 3 }, (_, i) => (
              <Skeleton key={i} className="h-9" />
            ))}
          </div>
        ) : !rows.length ? (
          <EmptyState icon={<BellRing />} title="Nobody has asked yet" body="Visitors can ask to hear about the next intake on the programme page." />
        ) : (
          <>
            <div className="overflow-x-auto">
              <Table>
                <thead>
                  <tr>
                    <Th>Email</Th>
                    <Th className="hidden sm:table-cell">Name</Th>
                    <Th>Signed up</Th>
                    <Th className="hidden md:table-cell">Last told</Th>
                  </tr>
                </thead>
                <tbody className="stagger">
                  {rows.map((r) => (
                    <Tr key={r.id}>
                      <Td className="max-w-[14rem] truncate sm:max-w-none">{r.email}</Td>
                      <Td className="hidden sm:table-cell">{r.name ?? <span className="text-muted">No account</span>}</Td>
                      <Td className="tabular">{shortDate(r.signed_up_at)}</Td>
                      <Td className="hidden md:table-cell tabular">{r.last_told_at ? shortDate(r.last_told_at) : <span className="text-muted">Not yet</span>}</Td>
                    </Tr>
                  ))}
                </tbody>
              </Table>
            </div>
            <LoadMore shown={rows.length} noun={rows.length === 1 ? 'person' : 'people'} hasMore={!!q.hasNextPage} loading={q.isFetchingNextPage} onMore={() => void q.fetchNextPage()} />
          </>
        )}
      </div>
    </Card>
  )
}
