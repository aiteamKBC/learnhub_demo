import { CalendarPlus, Search } from 'lucide-react'
import { type FormEvent, useState } from 'react'
import { toast } from 'sonner'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import { Field, Input, Textarea } from '@/components/ui/input'
import { EmptyState, ErrorState } from '@/components/ui/misc'
import { Skeleton } from '@/components/ui/skeleton'
import { SearchBox } from '@/features/console/money-ui'
import { type WeekTemplate, useInsertWeekTemplate, useSaveWeekTemplate, useWeekTemplates } from '@/features/library/api'
import { useDebounced } from '@/features/org/ui'
import { cn } from '@/lib/cn'
import { Link } from '@/lib/router'
import { errText } from '@/pages/studio/builder/curriculum/shared'

const KIND: Record<string, string> = {
  video: 'video',
  article: 'reading',
  quiz: 'quiz',
  assignment: 'assignment',
  live_session: 'live session',
  external_link: 'link',
  download: 'download',
}

/** "2 readings · 1 quiz · 1 assignment" */
export function kindsLine(t: Pick<WeekTemplate, 'kinds'>) {
  return t.kinds.map((k) => `${k.count} ${KIND[k.kind] ?? k.kind}${k.count === 1 ? '' : 's'}`).join(' · ')
}

/** Builder › week menu › "Save as week template" (M33). The template is a copy of the week as it
 * is now: changing this programme later doesn't change it. */
export function SaveWeekDialog({ open, onOpenChange, sectionId, weekTitle }: { open: boolean; onOpenChange: (o: boolean) => void; sectionId: string; weekTitle: string }) {
  const save = useSaveWeekTemplate()
  const [title, setTitle] = useState(weekTitle)
  const [description, setDescription] = useState('')
  const submit = (e: FormEvent) => {
    e.preventDefault()
    save.mutate(
      { section_id: sectionId, title: title.trim(), description: description.trim() },
      {
        onSuccess: () => {
          toast.success('Saved as a week template. Find it in Library › Week templates.')
          setTitle(weekTitle)
          setDescription('')
          onOpenChange(false)
        },
        onError: (er) => toast.error(errText(er)),
      },
    )
  }
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title="Save as a week template" description="A copy of this week and its components, ready to insert into any programme. Later changes here won't change the template.">
        <form className="grid gap-4" onSubmit={submit}>
          <Field label="Template name">{(p) => <Input {...p} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} required />}</Field>
          <Field label="What it's for (optional)" hint="Helps others pick the right week.">
            {(p) => <Textarea {...p} rows={3} value={description} onChange={(e) => setDescription(e.target.value)} maxLength={2000} />}
          </Field>
          <div className="flex flex-wrap justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={save.isPending} disabled={!title.trim()}>
              Save template
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}

/** Builder › module menu › "Insert a week template" (M33): a new week goes last in the module,
 * with its own components (new copies; learner progress is never shared). */
export function InsertWeekDialog({ open, onOpenChange, courseId, moduleId, moduleTitle }: { open: boolean; onOpenChange: (o: boolean) => void; courseId: string; moduleId: string; moduleTitle: string }) {
  const [qText, setQText] = useState('')
  const q = useDebounced(qText.trim())
  const list = useWeekTemplates({ q }, { enabled: open })
  const insert = useInsertWeekTemplate(courseId)
  const [picked, setPicked] = useState<WeekTemplate | null>(null)
  const [title, setTitle] = useState('')
  const rows = list.data?.pages.flatMap((p) => p.items) ?? []
  const close = (o: boolean) => (onOpenChange(o), o || (setPicked(null), setTitle('')))
  const submit = () =>
    picked &&
    insert.mutate(
      { id: picked.id, module_id: moduleId, title: title.trim() || undefined },
      {
        onSuccess: (r) => (toast.success(`Week added with ${r.components} ${r.components === 1 ? 'component' : 'components'}`), close(false)),
        onError: (e) => toast.error(errText(e)),
      },
    )

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent size="lg" title="Insert a week template" description={`The week is added at the end of “${moduleTitle}”. Its components are new copies you can change freely.`} className="h-[min(760px,calc(100dvh-48px))]" bodyClassName="flex flex-col gap-3 overflow-hidden px-5 py-5 sm:px-6">
        <SearchBox value={qText} onChange={setQText} label="Search week templates" placeholder="Search by name or programme" />
        <div className="-mx-1 min-h-0 flex-1 overflow-y-auto px-1">
          {list.error ? (
            <ErrorState message={(list.error as Error).message} onRetry={() => void list.refetch()} />
          ) : list.isLoading ? (
            <div className="grid gap-2" aria-busy="true" aria-label="Loading week templates">
              {Array.from({ length: 4 }, (_, i) => (
                <Skeleton key={i} className="h-20" />
              ))}
            </div>
          ) : !rows.length ? (
            <EmptyState
              icon={q ? <Search /> : <CalendarPlus />}
              title={q ? 'Nothing matches' : 'No week templates yet'}
              body={
                q ? (
                  'Try other words.'
                ) : (
                  <>
                    Open any week’s menu and choose “Save as week template”. They’re listed in{' '}
                    <Link to="/curriculum/library/weeks" className="font-medium text-primary hover:underline">
                      the Library
                    </Link>
                    .
                  </>
                )
              }
            />
          ) : (
            <ul className="stagger grid animate-reveal gap-2" aria-label="Week templates">
              {rows.map((t) => {
                const on = picked?.id === t.id
                return (
                  <li key={t.id}>
                    <label className={cn('flex cursor-pointer gap-3 rounded-lg border p-3 text-sm transition-colors duration-150', on ? 'border-primary bg-primary-soft/40' : 'border-border hover:bg-surface-2')}>
                      <input type="radio" name="week-template" className="mt-0.5 size-4 shrink-0 accent-[var(--primary)]" checked={on} onChange={() => (setPicked(t), setTitle(t.title))} />
                      <span className="min-w-0 flex-1">
                        <span className="block font-medium break-words">{t.title}</span>
                        <span className="mt-0.5 block text-xs text-muted">{kindsLine(t)}</span>
                        {t.source ? <span className="mt-0.5 block truncate text-xs text-subtle">From {t.source}</span> : null}
                      </span>
                      <Badge tone="neutral">{t.component_count}</Badge>
                    </label>
                  </li>
                )
              })}
            </ul>
          )}
          {list.hasNextPage ? (
            <Button variant="ghost" size="sm" className="mt-2 w-full" loading={list.isFetchingNextPage} onClick={() => void list.fetchNextPage()}>
              Show more
            </Button>
          ) : null}
        </div>
        <div className="grid gap-3 border-t border-border pt-3">
          {picked ? <Field label="Week title">{(p) => <Input {...p} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} />}</Field> : null}
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="secondary" onClick={() => close(false)}>
              Cancel
            </Button>
            <Button disabled={!picked} loading={insert.isPending} onClick={submit}>
              <CalendarPlus /> Insert week
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
