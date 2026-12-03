import { ClipboardCheck, Plus, Search } from 'lucide-react'
import { type FormEvent, useState } from 'react'
import { toast } from 'sonner'

import { BackLink } from '@/components/layout/BackLink'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import { Field, NativeSelect } from '@/components/ui/input'
import { EmptyState, ErrorState, PageHeader } from '@/components/ui/misc'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { day } from '@/features/console/money-ui'
import { LoadMore } from '@/features/console/ui'
import { type CheckFilters, type CheckRow, useCheckTargets, useCheckTemplates, useChecks, useQualityProgrammes, useStartCheck } from '@/features/quality/api'
import { Link, useNavigate } from '@/lib/router'
import { useUrlState } from '@/lib/url-state'

type Status = NonNullable<CheckFilters['status']>
export const CHECK_STATUS: Record<string, { label: string; tone: 'info' | 'warning' | 'success' }> = {
  in_progress: { label: 'In progress', tone: 'info' },
  completed: { label: 'To sign off', tone: 'warning' },
  signed_off: { label: 'Signed off', tone: 'success' },
}
export const OUTCOME: Record<string, { label: string; tone: 'success' | 'danger' }> = { met: { label: 'All met', tone: 'success' }, not_met: { label: 'Some not met', tone: 'danger' } }

function Row({ c }: { c: CheckRow }) {
  const s = CHECK_STATUS[c.status]
  const o = OUTCOME[c.outcome]
  return (
    <li>
      <Link
        to={`/curriculum/quality/checks/${c.id}`}
        className="grid gap-2 rounded-lg border border-border bg-surface p-4 transition-colors duration-150 hover:border-border-strong hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:grid-cols-[1fr_auto] sm:items-center"
      >
        <span className="min-w-0">
          <span className="block font-semibold break-words">{c.title}</span>
          <span className="block truncate text-sm text-muted">
            {c.programme}
            {c.target ? ` › ${c.target}` : ''}
          </span>
          <span className="mt-1 block text-xs text-subtle">
            Started {day(c.created_at)} by {c.run_by || 'someone'} · {c.answered} of {c.total} judged
          </span>
        </span>
        <span className="flex flex-wrap items-center gap-1.5">
          {s ? <Badge tone={s.tone}>{s.label}</Badge> : null}
          {o ? <Badge tone={o.tone}>{o.label}</Badge> : null}
          {c.actions_open ? <Badge tone="neutral">{c.actions_open} {c.actions_open === 1 ? 'action' : 'actions'} open</Badge> : null}
        </span>
      </Link>
    </li>
  )
}

/** /curriculum/quality/checks (M34): quality checks, newest first. Start one from a form, on a
 * programme, one of its modules or a group. */
export function ChecksPage() {
  const [status, setStatus] = useUrlState<Status>('status', 'open', { allowed: ['', 'in_progress', 'completed', 'signed_off', 'open'] })
  const list = useChecks({ status })
  const rows = list.data?.pages.flatMap((p) => p.items) ?? []
  const [starting, setStarting] = useState(false)
  return (
    <div className="grid gap-6">
      <PageHeader
        title="Quality checks"
        description="Run one of your forms on a programme, a module or a group, record what needs doing, and sign it off."
        back={<BackLink fallback={{ to: '/curriculum/quality', label: 'Quality' }} />}
        actions={
          <Button onClick={() => setStarting(true)}>
            <Plus /> Start a check
          </Button>
        }
      />
      <Card>
        <Tabs value={status} onValueChange={(v) => setStatus(v as Status)}>
          <div className="overflow-x-auto px-5 pt-3">
            <TabsList aria-label="Which checks">
              <TabsTrigger value="open">Open</TabsTrigger>
              <TabsTrigger value="completed">To sign off</TabsTrigger>
              <TabsTrigger value="signed_off">Signed off</TabsTrigger>
              <TabsTrigger value="">All</TabsTrigger>
            </TabsList>
          </div>
        </Tabs>
        {list.error ? (
          <ErrorState message={(list.error as Error).message} onRetry={() => void list.refetch()} />
        ) : list.isLoading ? (
          <div className="grid gap-3 p-4" aria-busy="true" aria-label="Loading checks">
            {Array.from({ length: 4 }, (_, i) => (
              <Skeleton key={i} className="h-20" />
            ))}
          </div>
        ) : !rows.length ? (
          <EmptyState
            icon={status ? <Search /> : <ClipboardCheck />}
            title={status === 'open' ? 'No open checks' : status === 'completed' ? 'Nothing to sign off' : 'No checks here'}
            body="A check follows one of your forms. Start one on a programme, a module or a group."
            action={
              <div className="flex flex-wrap justify-center gap-2">
                <Button variant="secondary" asChild>
                  <Link to="/curriculum/quality/forms">See check forms</Link>
                </Button>
                <Button onClick={() => setStarting(true)}>
                  <Plus /> Start a check
                </Button>
              </div>
            }
          />
        ) : (
          <div className="animate-reveal">
            <ul className="stagger grid gap-3 p-3" aria-label="Checks">
              {rows.map((c) => (
                <Row key={c.id} c={c} />
              ))}
            </ul>
            <LoadMore shown={rows.length} noun={rows.length === 1 ? 'check' : 'checks'} hasMore={!!list.hasNextPage} loading={list.isFetchingNextPage} onMore={() => void list.fetchNextPage()} />
          </div>
        )}
      </Card>
      <Dialog open={starting} onOpenChange={setStarting}>
        <DialogContent title="Start a check" description="Choose the form and what it looks at. You can save as you go.">
          {starting ? <StartForm onDone={() => setStarting(false)} /> : null}
        </DialogContent>
      </Dialog>
    </div>
  )
}

function StartForm({ onDone }: { onDone: () => void }) {
  const navigate = useNavigate()
  const forms = useCheckTemplates()
  const programmes = useQualityProgrammes()
  const [formId, setFormId] = useState('')
  const [programmeId, setProgrammeId] = useState('')
  const [targetId, setTargetId] = useState('')
  const targets = useCheckTargets(programmeId || undefined)
  const start = useStartCheck()
  const form = forms.data?.find((f) => f.id === formId)
  const needs = form?.applies_to === 'module' ? 'module' : form?.applies_to === 'group' ? 'group' : null
  const options = needs === 'module' ? (targets.data?.modules.map((m) => ({ id: m.id, label: m.title })) ?? []) : needs === 'group' ? (targets.data?.groups.map((g) => ({ id: g.id, label: `${g.cohort} · ${g.name}` })) ?? []) : []
  const ready = !!form && !!programmeId && (!needs || !!targetId)
  const submit = (e: FormEvent) => {
    e.preventDefault()
    start.mutate(
      { template_id: formId, programme_id: programmeId, module_id: needs === 'module' ? targetId : null, group_id: needs === 'group' ? targetId : null },
      { onSuccess: (r) => (onDone(), navigate(`/curriculum/quality/checks/${r.id}`)), onError: (er) => toast.error((er as Error).message) },
    )
  }
  if (forms.error) return <ErrorState message={(forms.error as Error).message} onRetry={() => void forms.refetch()} />
  if (!forms.data) return <Skeleton className="h-40" />
  if (!forms.data.length)
    return (
      <EmptyState
        icon={<ClipboardCheck />}
        title="No forms yet"
        body="A check follows one of your forms."
        action={
          <Link to="/curriculum/quality/forms" className="text-sm font-medium text-primary hover:underline">
            Write a form
          </Link>
        }
      />
    )
  return (
    <form className="grid gap-4" onSubmit={submit}>
      <Field label="Form">
        {(p) => (
          <NativeSelect {...p} value={formId} onChange={(e) => (setFormId(e.target.value), setTargetId(''))} required>
            <option value="">Choose a form</option>
            {forms.data!.map((f) => (
              <option key={f.id} value={f.id}>
                {f.title}
              </option>
            ))}
          </NativeSelect>
        )}
      </Field>
      <Field label="Programme">
        {(p) => (
          <NativeSelect {...p} value={programmeId} onChange={(e) => (setProgrammeId(e.target.value), setTargetId(''))} required>
            <option value="">Choose a programme</option>
            {programmes.data?.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </NativeSelect>
        )}
      </Field>
      {needs ? (
        <Field label={needs === 'module' ? 'Module' : 'Group'}>
          {(p) => (
            <NativeSelect {...p} value={targetId} onChange={(e) => setTargetId(e.target.value)} required disabled={!programmeId || targets.isLoading}>
              <option value="">{!programmeId ? 'Choose a programme first' : options.length ? `Choose a ${needs}` : `This programme has no ${needs}s yet`}</option>
              {options.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.label}
                </option>
              ))}
            </NativeSelect>
          )}
        </Field>
      ) : null}
      <div className="flex flex-wrap justify-end gap-2">
        <Button type="button" variant="secondary" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" loading={start.isPending} disabled={!ready}>
          Start check
        </Button>
      </div>
    </form>
  )
}
