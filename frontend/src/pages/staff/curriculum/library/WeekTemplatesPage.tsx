import { Archive, ArchiveRestore, CalendarRange, Clock, Search } from 'lucide-react'
import { type FormEvent, useState } from 'react'
import { toast } from 'sonner'

import { BackLink } from '@/components/layout/BackLink'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import { Field, Input, Textarea } from '@/components/ui/input'
import { EmptyState, ErrorState, PageHeader } from '@/components/ui/misc'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { day, SearchBox, Toolbar } from '@/features/console/money-ui'
import { LoadMore } from '@/features/console/ui'
import { useArchiveWeekTemplate, useUpdateWeekTemplate, useWeekTemplate, useWeekTemplates } from '@/features/library/api'
import { useDebounced } from '@/features/org/ui'
import { useUrlState } from '@/lib/url-state'
import { errText, kindMeta } from '@/pages/studio/builder/curriculum/shared'

import { kindsLine } from './WeekDialogs'

type State = 'live' | 'archived'
const hours = (min: number) => (min ? `${Math.round((min / 60) * 10) / 10} h` : '0 h')

/** /curriculum/library/weeks (M33): weeks saved from a programme. A builder saves one from a week's
 * menu and inserts it from a module's menu; here they are named, described and archived. */
export function WeekTemplatesPage() {
  const [qText, setQText] = useUrlState('q')
  const q = useDebounced(qText.trim())
  const [state, setState] = useUrlState<State>('state', 'live', { allowed: ['live', 'archived'] })
  const [open, setOpen] = useUrlState('template')
  const list = useWeekTemplates({ q, state })
  const rows = list.data?.pages.flatMap((p) => p.items) ?? []

  return (
    <div className="grid gap-6">
      <PageHeader
        title="Week templates"
        description="Reusable weeks. In the programme builder, save a week from its menu, and insert one from a module's menu."
        back={<BackLink fallback={{ to: '/curriculum/library', label: 'Library' }} />}
      />
      <Card>
        <Tabs value={state} onValueChange={(v) => setState(v as State)}>
          <div className="px-5 pt-3">
            <TabsList aria-label="Which templates">
              <TabsTrigger value="live">In use</TabsTrigger>
              <TabsTrigger value="archived">Archived</TabsTrigger>
            </TabsList>
          </div>
        </Tabs>
        <Toolbar>
          <SearchBox value={qText} onChange={setQText} label="Search week templates" placeholder="Search by name or programme" className="sm:max-w-xs" />
        </Toolbar>
        {list.error ? (
          <ErrorState message={(list.error as Error).message} onRetry={() => void list.refetch()} />
        ) : list.isLoading ? (
          <div className="grid gap-3 p-4 sm:grid-cols-2" aria-busy="true" aria-label="Loading week templates">
            {Array.from({ length: 4 }, (_, i) => (
              <Skeleton key={i} className="h-32" />
            ))}
          </div>
        ) : !rows.length ? (
          <EmptyState
            icon={q ? <Search /> : <CalendarRange />}
            title={q ? 'Nothing matches' : state === 'archived' ? 'Nothing archived' : 'No week templates yet'}
            body={q ? 'Try other words.' : state === 'archived' ? 'Archived templates can be restored at any time.' : 'Open a programme in the builder, then choose “Save as week template” on any week’s menu.'}
          />
        ) : (
          <div className="animate-reveal">
            <ul className="stagger grid gap-3 p-3 sm:grid-cols-2" aria-label="Week templates">
              {rows.map((t) => (
                <li key={t.id}>
                  <button
                    type="button"
                    onClick={() => setOpen(t.id)}
                    className="flex h-full w-full flex-col gap-2 rounded-lg border border-border bg-surface p-4 text-left transition-colors duration-150 hover:border-border-strong hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  >
                    <span className="flex items-start justify-between gap-2">
                      <span className="min-w-0 font-semibold break-words">{t.title}</span>
                      <Badge tone="neutral">{t.component_count}</Badge>
                    </span>
                    <span className="text-xs text-muted">{kindsLine(t)}</span>
                    {t.description ? <span className="line-clamp-2 text-sm text-muted">{t.description}</span> : null}
                    <span className="mt-auto flex flex-wrap gap-x-3 gap-y-1 pt-1 text-xs text-subtle">
                      {t.otj_min ? (
                        <span className="inline-flex items-center gap-1">
                          <Clock className="size-3" aria-hidden /> {hours(t.otj_min)} off the job
                        </span>
                      ) : null}
                      <span>
                        Used {t.use_count} {t.use_count === 1 ? 'time' : 'times'}
                      </span>
                      <span>Saved by {t.created_by || 'someone'}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            <LoadMore shown={rows.length} noun={rows.length === 1 ? 'template' : 'templates'} hasMore={!!list.hasNextPage} loading={list.isFetchingNextPage} onMore={() => void list.fetchNextPage()} />
          </div>
        )}
      </Card>
      <TemplateDialog id={open || null} onClose={() => setOpen('')} />
    </div>
  )
}

function TemplateDialog({ id, onClose }: { id: string | null; onClose: () => void }) {
  const q = useWeekTemplate(id)
  const t = q.data
  return (
    <Dialog open={!!id} onOpenChange={(o) => o || onClose()}>
      <DialogContent size="lg" title={t?.title ?? 'Week template'} description={t?.source ? `Saved from ${t.source}` : undefined}>
        {q.error ? (
          <ErrorState message={(q.error as Error).message} onRetry={() => void q.refetch()} />
        ) : !t ? (
          <div className="grid gap-2" aria-busy="true" aria-label="Loading the template">
            {Array.from({ length: 5 }, (_, i) => (
              <Skeleton key={i} className="h-12" />
            ))}
          </div>
        ) : (
          <div className="grid animate-reveal gap-5">
            <dl className="grid grid-cols-3 gap-3 text-center">
              {[
                ['Components', String(t.component_count)],
                ['Off the job', hours(t.otj_min)],
                ['CPD', hours(t.cpd_min)],
              ].map(([k, v]) => (
                <div key={k} className="rounded-lg bg-surface-2 p-3">
                  <dt className="text-xs text-muted">{k}</dt>
                  <dd className="tabular font-semibold">{v}</dd>
                </div>
              ))}
            </dl>
            <section aria-label="Components">
              <h3 className="mb-2 text-sm font-semibold">Components</h3>
              <ol className="stagger grid gap-2">
                {t.components.map((c, i) => {
                  const m = kindMeta(c.kind)
                  return (
                    <li key={i} className="flex items-center gap-3 rounded-lg border border-border p-3 text-sm">
                      <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-primary-soft text-primary-soft-text [&_svg]:size-4">
                        <m.Icon aria-hidden />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium">{c.title}</span>
                        <span className="text-xs text-muted">
                          {m.label}
                          {c.questions ? ` · ${c.questions} ${c.questions === 1 ? 'question' : 'questions'}` : ''}
                          {c.files ? ` · ${c.files} ${c.files === 1 ? 'file' : 'files'}` : ''}
                          {c.expected_otj_min ? ` · ${c.expected_otj_min} min OTJ` : ''}
                        </span>
                      </span>
                    </li>
                  )
                })}
              </ol>
            </section>
            {t.archived ? null : <EditTemplate key={t.id} id={t.id} title={t.title} description={t.description} />}
            <p className="text-xs text-muted">
              Saved by {t.created_by || 'someone'} · last changed {day(t.updated_at)} · used {t.use_count} {t.use_count === 1 ? 'time' : 'times'}
            </p>
            <ArchiveButton id={t.id} archived={t.archived} onDone={onClose} />
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}

function EditTemplate({ id, title: t0, description: d0 }: { id: string; title: string; description: string }) {
  const save = useUpdateWeekTemplate()
  const [title, setTitle] = useState(t0)
  const [description, setDescription] = useState(d0)
  const dirty = title !== t0 || description !== d0
  const submit = (e: FormEvent) => {
    e.preventDefault()
    save.mutate({ id, title: title.trim(), description: description.trim() }, { onSuccess: () => toast.success('Template saved'), onError: (er) => toast.error(errText(er)) })
  }
  return (
    <form className="grid gap-3 rounded-lg border border-border p-3" onSubmit={submit}>
      <Field label="Name">{(p) => <Input {...p} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} required />}</Field>
      <Field label="What it's for">{(p) => <Textarea {...p} rows={2} value={description} onChange={(e) => setDescription(e.target.value)} maxLength={2000} />}</Field>
      <Button type="submit" size="sm" className="justify-self-end" disabled={!dirty || !title.trim()} loading={save.isPending}>
        Save changes
      </Button>
    </form>
  )
}

function ArchiveButton({ id, archived, onDone }: { id: string; archived: boolean; onDone: () => void }) {
  const archive = useArchiveWeekTemplate()
  return (
    <Button
      variant="secondary"
      className="justify-self-start"
      loading={archive.isPending}
      onClick={() =>
        archive.mutate(
          { id, archived: !archived },
          { onSuccess: () => (toast.success(archived ? 'Template restored' : 'Template archived. Programmes that used it keep their weeks.'), onDone()), onError: (e) => toast.error(errText(e)) },
        )
      }
    >
      {archived ? <ArchiveRestore /> : <Archive />} {archived ? 'Restore' : 'Archive'}
    </Button>
  )
}
