import { ArrowRightLeft, Clock, Search, UserCheck, UserX, Users } from 'lucide-react'
import { type FormEvent, useState } from 'react'
import { toast } from 'sonner'

import { BackLink } from '@/components/layout/BackLink'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import { Field, NativeSelect } from '@/components/ui/input'
import { EmptyState, ErrorState, PageHeader } from '@/components/ui/misc'
import { Progress } from '@/components/ui/progress'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { SearchBox, Toolbar } from '@/features/console/money-ui'
import { LoadMore } from '@/features/console/ui'
import { type DeliveryGroupFilters, type DeliveryGroupRow, useAssignTutor, useDeliveryCohorts, useDeliveryGroups } from '@/features/curriculum/api'
import { useDebounced } from '@/features/org/ui'
import { useTutors } from '@/features/programs/api'
import { Link } from '@/lib/router'
import { dayShort, timetable } from '@/lib/schedule'
import { useUrlState } from '@/lib/url-state'

type Flag = NonNullable<DeliveryGroupFilters['flag']>

function AssignTutor({ group, onClose }: { group: DeliveryGroupRow | null; onClose: () => void }) {
  const tutors = useTutors('')
  const assign = useAssignTutor()
  const [tutor, setTutor] = useState(group?.tutor_id ?? '')
  const open = !!group
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!group) return
    assign.mutate(
      { groupId: group.id, tutorId: tutor || null },
      {
        onSuccess: () => {
          toast.success(tutor ? 'Tutor assigned.' : 'Tutor removed.')
          onClose()
        },
        onError: (err) => toast.error((err as Error).message),
      },
    )
  }
  return (
    <Dialog open={open} onOpenChange={(o) => (o ? null : onClose())}>
      {group ? (
        <DialogContent title={`Tutor for ${group.name}`} description={`${group.cohort_name} · ${group.programme_title}`}>
          <form className="grid gap-4" onSubmit={submit}>
            <Field label="Tutor" hint="Staff whose role lets them teach groups.">
              {(p) => (
                <NativeSelect {...p} value={tutor} onChange={(e) => setTutor(e.target.value)} disabled={tutors.isLoading}>
                  <option value="">No tutor</option>
                  {(tutors.data ?? []).map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} · {t.email}
                    </option>
                  ))}
                </NativeSelect>
              )}
            </Field>
            {tutors.error ? <p className="text-sm text-danger">{(tutors.error as Error).message}</p> : null}
            <div className="flex flex-wrap justify-end gap-2">
              <Button type="button" variant="secondary" onClick={onClose}>
                Cancel
              </Button>
              <Button type="submit" loading={assign.isPending} disabled={tutor === (group.tutor_id ?? '')}>
                Save
              </Button>
            </div>
          </form>
        </DialogContent>
      ) : null}
    </Dialog>
  )
}

function GroupCard({ g, canManage, onAssign }: { g: DeliveryGroupRow; canManage: boolean; onAssign: () => void }) {
  const pct = g.capacity ? (g.learners / g.capacity) * 100 : 0
  return (
    <li className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-4 shadow-sm">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <Link to={`/curriculum/cohorts/${g.cohort_id}`} className="block truncate font-semibold hover:underline">
            {g.name}
          </Link>
          <p className="truncate text-xs text-muted">
            {g.cohort_name} · {g.programme_title}
          </p>
        </div>
        <span className="flex shrink-0 flex-wrap justify-end gap-1">
          {g.needs_tutor ? <Badge tone="danger">Needs a tutor</Badge> : null}
          {g.full ? <Badge tone="warning">Full</Badge> : null}
        </span>
      </div>
      <dl className="grid gap-1.5 text-sm">
        <div className="flex items-center gap-2">
          <dt className="sr-only">Tutor</dt>
          {g.tutor_name ? <UserCheck className="size-4 shrink-0 text-muted" aria-hidden /> : <UserX className="size-4 shrink-0 text-danger" aria-hidden />}
          <dd className={g.tutor_name ? 'truncate' : 'text-muted'}>{g.tutor_name ?? 'No tutor yet'}</dd>
        </div>
        <div className="flex items-center gap-2">
          <dt className="sr-only">Timetable</dt>
          <Clock className="size-4 shrink-0 text-muted" aria-hidden />
          <dd className="truncate">{timetable(g)}</dd>
        </div>
      </dl>
      <div>
        <p className="mb-1.5 flex justify-between text-xs text-muted">
          <span>
            {g.learners.toLocaleString('en-GB')} {g.learners === 1 ? 'learner' : 'learners'}
          </span>
          <span>{g.capacity ? `room for ${Math.max(g.capacity - g.learners, 0)}` : 'no limit'}</span>
        </p>
        {g.capacity ? <Progress value={pct} tone={g.full ? 'warning' : 'primary'} label={`${g.name}: ${g.learners} of ${g.capacity} places taken`} /> : null}
      </div>
      {canManage ? (
        <div className="mt-auto flex flex-wrap gap-2 pt-1">
          <Button size="sm" variant={g.needs_tutor ? 'primary' : 'secondary'} onClick={onAssign}>
            <UserCheck /> {g.needs_tutor ? 'Assign tutor' : 'Change tutor'}
          </Button>
          <Button size="sm" variant="ghost" asChild>
            <Link to={`/curriculum/delivery/placement?tab=move&from=${g.id}`}>
              <ArrowRightLeft /> Move learners
            </Link>
          </Button>
        </div>
      ) : null}
    </li>
  )
}

/** /curriculum/delivery/groups (M31): every group of the current cohorts, grouped by cohort, with
 * the groups needing a tutor or full flagged. Cohort managers assign tutors here. */
export function GroupsBoardPage() {
  const [qText, setQText] = useUrlState('q')
  const q = useDebounced(qText.trim())
  const [flag, setFlag] = useUrlState<Flag>('flag', '', { allowed: ['', 'needs_tutor', 'full'] })
  const [tutor, setTutor] = useUrlState('tutor')
  const [cohort, setCohort] = useUrlState('cohort')
  const cohortOptions = useDeliveryCohorts({ status: 'current' })
  const tutors = useTutors('')
  const list = useDeliveryGroups({ q, flag, tutor_id: tutor || undefined, cohort_id: cohort || undefined })
  const rows = list.data?.pages.flatMap((p) => p.items) ?? []
  const canManage = !!list.data?.pages[0]?.can_manage
  const [assigning, setAssigning] = useState<DeliveryGroupRow | null>(null)
  const filtered = !!(q || flag || tutor || cohort)

  // one section per cohort, in the order the server sends (cohort start date)
  const cohorts: { id: string; name: string; programme: string; start: string; groups: DeliveryGroupRow[] }[] = []
  for (const g of rows) {
    const last = cohorts[cohorts.length - 1]
    if (last?.id === g.cohort_id) last.groups.push(g)
    else cohorts.push({ id: g.cohort_id, name: g.cohort_name, programme: g.programme_title, start: g.cohort_start, groups: [g] })
  }

  return (
    <div className="grid gap-6">
      <PageHeader title="Groups" description="Every group in a planned, open or running cohort: who teaches it, when, and how full it is." back={<BackLink fallback={{ to: '/curriculum/delivery', label: 'Delivery' }} />} />
      <Card>
        <Tabs value={flag} onValueChange={(v) => setFlag(v as Flag)}>
          <div className="px-5 pt-3">
            <TabsList aria-label="Which groups">
              <TabsTrigger value="">All groups</TabsTrigger>
              <TabsTrigger value="needs_tutor">
                <UserX /> Needs a tutor
              </TabsTrigger>
              <TabsTrigger value="full">
                <Users /> Full
              </TabsTrigger>
            </TabsList>
          </div>
        </Tabs>
        <Toolbar>
          <SearchBox value={qText} onChange={setQText} label="Search groups" placeholder="Group, cohort or programme" className="sm:max-w-xs" />
          <NativeSelect aria-label="Filter by cohort" value={cohort} onChange={(e) => setCohort(e.target.value)} className="w-auto max-w-[14rem]">
            <option value="">Every cohort</option>
            {(cohortOptions.data?.pages[0]?.items ?? []).map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} · {c.programme_title}
              </option>
            ))}
          </NativeSelect>
          <NativeSelect aria-label="Filter by tutor" value={tutor} onChange={(e) => setTutor(e.target.value)} className="w-auto max-w-[14rem]">
            <option value="">Every tutor</option>
            {(tutors.data ?? []).map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </NativeSelect>
        </Toolbar>
      </Card>
      {list.error ? (
        <ErrorState message={(list.error as Error).message} onRetry={() => void list.refetch()} />
      ) : list.isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3" aria-busy="true" aria-label="Loading groups">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-52" />
          ))}
        </div>
      ) : !rows.length ? (
        <Card>
          <EmptyState
            icon={filtered ? <Search /> : <Users />}
            title={flag === 'needs_tutor' && !q && !tutor && !cohort ? 'Every group has a tutor' : flag === 'full' && !q && !tutor && !cohort ? 'No group is full' : filtered ? 'No groups match' : 'No groups yet'}
            body={filtered ? 'Try another search or clear the filters.' : 'Groups are added on each cohort’s page.'}
            action={
              filtered ? (
                <Button variant="secondary" onClick={() => (setQText(''), setFlag(''), setTutor(''), setCohort(''))}>
                  Clear filters
                </Button>
              ) : undefined
            }
          />
        </Card>
      ) : (
        <div className="grid animate-reveal gap-8">
          {cohorts.map((c) => (
            <section key={c.id} aria-labelledby={`cohort-${c.id}`} className="grid gap-3">
              <h2 id={`cohort-${c.id}`} className="flex flex-wrap items-baseline gap-x-2 text-base font-semibold">
                <Link to={`/curriculum/cohorts/${c.id}`} className="hover:underline">
                  {c.name}
                </Link>
                <span className="text-sm font-normal text-muted">
                  {c.programme} · starts {dayShort(c.start)}
                </span>
              </h2>
              <ul className="stagger grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {c.groups.map((g) => (
                  <GroupCard key={g.id} g={g} canManage={canManage} onAssign={() => setAssigning(g)} />
                ))}
              </ul>
            </section>
          ))}
          <LoadMore shown={rows.length} noun={rows.length === 1 ? 'group' : 'groups'} hasMore={!!list.hasNextPage} loading={list.isFetchingNextPage} onMore={() => void list.fetchNextPage()} />
        </div>
      )}
      <AssignTutor key={assigning?.id ?? 'none'} group={assigning} onClose={() => setAssigning(null)} />
    </div>
  )
}
