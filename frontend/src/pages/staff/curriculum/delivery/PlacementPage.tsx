import { ArrowRightLeft, Search, UserPlus, Users } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'

import { BackLink } from '@/components/layout/BackLink'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardHeader } from '@/components/ui/card'
import { Field, NativeSelect } from '@/components/ui/input'
import { EmptyState, ErrorState, PageHeader } from '@/components/ui/misc'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { day, SearchBox, Toolbar } from '@/features/console/money-ui'
import { LoadMore } from '@/features/console/ui'
import { type DeliveryGroupRow, useGroupOptions, usePlaceLearners, useUnplaced } from '@/features/curriculum/api'
import { useDebounced } from '@/features/org/ui'
import { useGroupMembers } from '@/features/programs/api'
import { timetable } from '@/lib/schedule'
import { useUrlState } from '@/lib/url-state'

type Tab = 'unplaced' | 'move'

const groupLabel = (g: DeliveryGroupRow) => `${g.name} · ${g.cohort_name}${g.capacity ? ` (${Math.max(g.capacity - g.learners, 0)} free)` : ''}`

function Check({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return <input type="checkbox" className="size-4 shrink-0 accent-[var(--primary)]" checked={checked} onChange={(e) => onChange(e.target.checked)} aria-label={label} />
}

/** Pick a target group (only groups of `programmeId`), then place. */
function PlaceBar({ programmeId, exclude, count, onPlace, pending, verb }: { programmeId?: string; exclude?: string; count: number; onPlace: (groupId: string) => void; pending: boolean; verb: string }) {
  const groups = useGroupOptions(programmeId, { enabled: !!programmeId })
  const [target, setTarget] = useState('')
  const options = (groups.data?.items ?? []).filter((g) => g.id !== exclude)
  const picked = options.find((g) => g.id === target)
  return (
    <div className="flex flex-wrap items-end gap-3 border-t border-border bg-surface-2/60 px-5 py-3">
      <div className="min-w-[14rem] flex-1 sm:max-w-sm">
      <Field label="Into group">
        {(p) => (
          <NativeSelect {...p} value={target} onChange={(e) => setTarget(e.target.value)} disabled={!programmeId || groups.isLoading}>
            <option value="">{programmeId ? (options.length ? 'Choose a group' : 'No other group on this programme') : 'Tick learners first'}</option>
            {options.map((g) => (
              <option key={g.id} value={g.id} disabled={g.full}>
                {groupLabel(g)}
                {g.full ? ' · full' : ''}
              </option>
            ))}
          </NativeSelect>
        )}
      </Field>
      </div>
      <Button disabled={!count || !picked} loading={pending} onClick={() => picked && onPlace(picked.id)}>
        <UserPlus /> {verb} {count ? count : ''}
      </Button>
      {picked ? <p className="w-full text-xs text-muted sm:w-auto">{timetable(picked)}</p> : null}
    </div>
  )
}

function Unplaced() {
  const [qText, setQText] = useUrlState('q')
  const q = useDebounced(qText.trim())
  const [programme, setProgramme] = useUrlState('programme')
  const list = useUnplaced({ q, programme_id: programme || undefined })
  const first = list.data?.pages[0]
  const rows = list.data?.pages.flatMap((p) => p.items) ?? []
  const [picked, setPicked] = useState<string[]>([])
  const place = usePlaceLearners()
  const chosen = rows.filter((r) => picked.includes(r.enrollment_id))
  const programmes = new Set(chosen.map((r) => r.programme_id))
  const one = programmes.size === 1 ? [...programmes][0] : undefined
  const toggle = (id: string, on: boolean) => setPicked((p) => (on ? [...p, id] : p.filter((x) => x !== id)))
  const allShown = rows.length > 0 && rows.every((r) => picked.includes(r.enrollment_id))

  const submit = (groupId: string) =>
    place.mutate(
      { group_id: groupId, enrollment_ids: picked },
      {
        onSuccess: (r) => {
          toast.success(`${r.placed} ${r.placed === 1 ? 'learner' : 'learners'} placed.`)
          setPicked([])
        },
        onError: (e) => toast.error((e as Error).message),
      },
    )

  return (
    <Card>
      <CardHeader title="Not in a group" description="Learners on a programme who hold a place but haven’t been put in a group yet." action={first?.total != null ? <Badge tone={first.total ? 'warning' : 'success'}>{first.total}</Badge> : undefined} />
      <Toolbar>
        <SearchBox value={qText} onChange={(v) => (setQText(v), setPicked([]))} label="Search learners" placeholder="Name or email" className="sm:max-w-xs" />
        {first?.programmes.length ? (
          <NativeSelect aria-label="Filter by programme" value={programme} onChange={(e) => (setProgramme(e.target.value), setPicked([]))} className="w-auto max-w-[16rem]">
            <option value="">All programmes</option>
            {first.programmes.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title}
              </option>
            ))}
          </NativeSelect>
        ) : null}
      </Toolbar>
      {list.error ? (
        <ErrorState message={(list.error as Error).message} onRetry={() => void list.refetch()} />
      ) : list.isLoading ? (
        <div className="grid gap-2 p-4" aria-busy="true" aria-label="Loading learners">
          {Array.from({ length: 5 }, (_, i) => (
            <Skeleton key={i} className="h-12" />
          ))}
        </div>
      ) : !rows.length ? (
        <EmptyState icon={q || programme ? <Search /> : <Users />} title={q || programme ? 'No learners match' : 'Everyone is in a group'} body={q || programme ? 'Try another search or programme.' : 'New learners show here until they are placed.'} />
      ) : (
        <div className="animate-reveal">
          <label className="flex items-center gap-3 border-b border-border px-5 py-2 text-xs text-muted">
            <Check checked={allShown} onChange={(on) => setPicked(on ? rows.map((r) => r.enrollment_id) : [])} label="Select every learner shown" /> Select all shown
          </label>
          <ul className="stagger divide-y divide-border">
            {rows.map((r) => (
              <li key={r.enrollment_id}>
                <label className="flex cursor-pointer items-center gap-3 px-5 py-3 transition-colors duration-150 hover:bg-surface-2">
                  <Check checked={picked.includes(r.enrollment_id)} onChange={(on) => toggle(r.enrollment_id, on)} label={`Select ${r.name}`} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{r.name}</span>
                    <span className="block truncate text-xs text-muted">
                      {r.email} · {r.programme_title}
                    </span>
                  </span>
                  <span className="hidden shrink-0 text-right text-xs text-muted sm:block">
                    {r.company ? <Badge tone="info">{r.company}</Badge> : 'Own place'}
                    <span className="mt-1 block">since {day(r.enrolled_at)}</span>
                  </span>
                </label>
              </li>
            ))}
          </ul>
          <LoadMore shown={rows.length} noun={rows.length === 1 ? 'learner' : 'learners'} hasMore={!!list.hasNextPage} loading={list.isFetchingNextPage} onMore={() => void list.fetchNextPage()} />
        </div>
      )}
      {programmes.size > 1 ? <p className="border-t border-border px-5 py-3 text-sm text-warning">Pick learners from one programme at a time: a group belongs to one programme.</p> : null}
      {rows.length ? <PlaceBar key={one ?? 'none'} programmeId={one} count={one ? picked.length : 0} onPlace={submit} pending={place.isPending} verb="Place" /> : null}
    </Card>
  )
}

function Move() {
  const [from, setFrom] = useUrlState('from')
  const all = useGroupOptions()
  const groups = all.data?.items ?? []
  const source = groups.find((g) => g.id === from)
  const members = useGroupMembers(source?.id)
  // someone whose place has ended can't be moved (placement refuses them), so they aren't offered
  const rows = (members.data?.pages.flatMap((p) => p.items) ?? []).filter((m) => m.status === 'active' || m.status === 'completed')
  const [picked, setPicked] = useState<string[]>([])
  const place = usePlaceLearners()
  const toggle = (id: string, on: boolean) => setPicked((p) => (on ? [...p, id] : p.filter((x) => x !== id)))

  const submit = (groupId: string) =>
    place.mutate(
      { group_id: groupId, enrollment_ids: picked },
      {
        onSuccess: (r) => {
          toast.success(`${r.placed} ${r.placed === 1 ? 'learner' : 'learners'} moved.`)
          setPicked([])
        },
        onError: (e) => toast.error((e as Error).message),
      },
    )

  return (
    <Card>
      <CardHeader title="Move between groups" description="Pick a group, tick the learners to move, then choose where they go. Their progress moves with them." />
      <div className="px-5 pb-4">
        <div className="max-w-md">
        <Field label="From group">
          {(p) => (
            <NativeSelect {...p} value={from} onChange={(e) => (setFrom(e.target.value), setPicked([]))} disabled={all.isLoading}>
              <option value="">Choose a group</option>
              {groups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name} · {g.cohort_name} · {g.programme_title} ({g.learners})
                </option>
              ))}
            </NativeSelect>
          )}
        </Field>
        </div>
        {all.error ? <p className="mt-2 text-sm text-danger">{(all.error as Error).message}</p> : null}
      </div>
      {!source ? (
        <EmptyState icon={<ArrowRightLeft />} title="Choose a group to start" body="Its learners appear here." />
      ) : members.error ? (
        <ErrorState message={(members.error as Error).message} onRetry={() => void members.refetch()} />
      ) : members.isLoading ? (
        <div className="grid gap-2 p-4" aria-busy="true" aria-label="Loading the group">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-12" />
          ))}
        </div>
      ) : !rows.length ? (
        <EmptyState icon={<Users />} title="Nobody in this group yet" body="Place learners from Not in a group." />
      ) : (
        <div className="animate-reveal border-t border-border">
          <ul className="stagger divide-y divide-border">
            {rows.map((m) => (
              <li key={m.enrollment_id}>
                <label className="flex cursor-pointer items-center gap-3 px-5 py-3 transition-colors duration-150 hover:bg-surface-2">
                  <Check checked={picked.includes(m.enrollment_id)} onChange={(on) => toggle(m.enrollment_id, on)} label={`Select ${m.name || m.email}`} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{m.name || m.email}</span>
                    <span className="block truncate text-xs text-muted">{m.email}</span>
                  </span>
                  <span className="tabular shrink-0 text-xs text-muted">{Math.round(m.progress_pct)}% done</span>
                </label>
              </li>
            ))}
          </ul>
          <LoadMore shown={rows.length} noun={rows.length === 1 ? 'learner' : 'learners'} hasMore={!!members.hasNextPage} loading={members.isFetchingNextPage} onMore={() => void members.fetchNextPage()} />
        </div>
      )}
      {source && rows.length ? <PlaceBar key={source.id} programmeId={source.programme_id} exclude={source.id} count={picked.length} onPlace={submit} pending={place.isPending} verb="Move" /> : null}
    </Card>
  )
}

/** /curriculum/delivery/placement (M31): put learners in a group, or move them between groups.
 * Both use the same placement rules as the cohort page (capacity, company seats). */
export function PlacementPage() {
  const [tab, setTab] = useUrlState<Tab>('tab', 'unplaced', { allowed: ['unplaced', 'move'] })
  return (
    <div className="grid gap-6">
      <PageHeader title="Learner placement" description="Put learners in a group, or move them to another group on the same programme." back={<BackLink fallback={{ to: '/curriculum/delivery', label: 'Delivery' }} />} />
      <Tabs value={tab} onValueChange={(v) => setTab(v as Tab)}>
        <TabsList aria-label="Placement">
          <TabsTrigger value="unplaced">
            <UserPlus /> Not in a group
          </TabsTrigger>
          <TabsTrigger value="move">
            <ArrowRightLeft /> Move between groups
          </TabsTrigger>
        </TabsList>
      </Tabs>
      {tab === 'unplaced' ? <Unplaced /> : <Move />}
    </div>
  )
}
