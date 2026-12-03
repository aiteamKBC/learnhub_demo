import { ListChecks } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { BackLink } from '@/components/layout/BackLink'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import { EmptyState, ErrorState, PageHeader } from '@/components/ui/misc'
import { Skeleton } from '@/components/ui/skeleton'
import { useStaffPerm } from '@/features/identity/auth'
import { KSB_KINDS, useKsbStandard } from '@/features/programs/api'
import { useUrlState } from '@/lib/url-state'
import { AddKsb, ChooseStandard } from '@/pages/console/programs/ProgramKsbs'

/** /curriculum/library/ksbs (M33): the standards library, outside any one programme. Builders fetch,
 * upload or write standards and add KSBs; cohort managers read them. A programme still chooses its
 * standard and maps components on its own KSBs tab. */
export function KsbStandardsPage() {
  const canAdd = useStaffPerm('programs.build')
  const [open, setOpen] = useUrlState('standard')
  return (
    <div className="grid gap-6">
      <PageHeader title="KSB standards" description="The knowledge, skills and behaviours your programmes are mapped to." back={<BackLink fallback={{ to: '/curriculum/library', label: 'Library' }} />} />
      <ChooseStandard canAdd={canAdd} onOpen={setOpen} />
      <StandardDialog id={open || null} canAdd={canAdd} onClose={() => setOpen('')} />
    </div>
  )
}

function StandardDialog({ id, canAdd, onClose }: { id: string | null; canAdd: boolean; onClose: () => void }) {
  const q = useKsbStandard(id)
  const s = q.data
  const groups = Object.keys(KSB_KINDS).map((k) => ({ kind: k, label: KSB_KINDS[k]!, items: s?.items.filter((i) => i.kind === k) ?? [] }))
  return (
    <Dialog open={!!id} onOpenChange={(o) => o || onClose()}>
      <DialogContent size="lg" title={s ? `${s.code}${s.version ? ` v${s.version}` : ''}` : 'Standard'} description={s?.title}>
        {q.error ? (
          <ErrorState message={(q.error as Error).message} onRetry={() => void q.refetch()} />
        ) : !s ? (
          <div className="grid gap-2" aria-busy="true" aria-label="Loading the standard">
            {Array.from({ length: 6 }, (_, i) => (
              <Skeleton key={i} className="h-10" />
            ))}
          </div>
        ) : (
          <div className="grid animate-reveal gap-5">
            <div className="flex flex-wrap gap-2 text-xs">
              <Badge tone="neutral">{s.item_count} KSBs</Badge>
              {s.level ? <Badge tone="neutral">Level {s.level}</Badge> : null}
              <Badge tone={s.source === 'custom' ? 'info' : 'primary'}>{s.source === 'custom' ? 'Your own set' : 'Apprenticeship standard'}</Badge>
            </div>
            {canAdd ? <AddKsb standardId={s.id} /> : null}
            {!s.items.length ? (
              <EmptyState icon={<ListChecks />} title="No KSBs yet" body={canAdd ? 'Add the first one above.' : 'Someone who builds programmes can add them.'} />
            ) : (
              groups
                .filter((g) => g.items.length)
                .map((g) => (
                  <section key={g.kind} aria-label={g.label}>
                    <h3 className="mb-2 text-sm font-semibold">
                      {g.label} <span className="font-normal text-muted">({g.items.length})</span>
                    </h3>
                    <ul className="stagger grid gap-2">
                      {g.items.map((i) => (
                        <li key={i.id} className="flex gap-3 rounded-lg border border-border p-3 text-sm">
                          <span className="w-10 shrink-0 font-semibold text-primary tabular">{i.code}</span>
                          <span className="min-w-0 flex-1 break-words">{i.text}</span>
                        </li>
                      ))}
                    </ul>
                  </section>
                ))
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
