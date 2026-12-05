import { Archive, ArchiveRestore, ArrowDown, ArrowUp, ClipboardList, Pencil, Plus, Trash2 } from 'lucide-react'
import { type FormEvent, useState } from 'react'
import { toast } from 'sonner'

import { BackLink } from '@/components/layout/BackLink'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import { Field, Input, NativeSelect, Textarea } from '@/components/ui/input'
import { EmptyState, ErrorState, PageHeader } from '@/components/ui/misc'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useStaffPerm } from '@/features/identity/auth'
import { type CheckTemplate, type CheckTemplateIn, useArchiveCheckTemplate, useCheckTemplates, useSaveCheckTemplate } from '@/features/quality/api'
import { useUrlState } from '@/lib/url-state'

export const APPLIES: Record<string, string> = { programme: 'A programme', module: 'A module', group: 'A group' }
type State = 'live' | 'archived'
type Item = { key: string; text: string; help: string }
const errText = (e: unknown) => (e as Error).message || 'That did not work. Try again.'

/** /curriculum/quality/forms (M34): the provider's own quality check forms. Builders write them;
 * everyone in Quality runs them. A check copies the form when it starts, so editing a form never
 * changes a check already made. */
export function CheckFormsPage() {
  const canEdit = useStaffPerm('programs.build')
  const [state, setState] = useUrlState<State>('state', 'live', { allowed: ['live', 'archived'] })
  const list = useCheckTemplates(state)
  const archive = useArchiveCheckTemplate()
  const [editing, setEditing] = useState<CheckTemplate | 'new' | null>(null)
  const rows = list.data ?? []
  return (
    <div className="grid gap-6">
      <PageHeader
        title="Check forms"
        description="Your own quality checklists: an observation, a programme review, a module audit."
        back={<BackLink fallback={{ to: '/curriculum/quality', label: 'Quality' }} />}
        actions={
          canEdit ? (
            <Button onClick={() => setEditing('new')}>
              <Plus /> New form
            </Button>
          ) : undefined
        }
      />
      <Card>
        <Tabs value={state} onValueChange={(v) => setState(v as State)}>
          <div className="px-5 pt-3">
            <TabsList aria-label="Which forms">
              <TabsTrigger value="live">In use</TabsTrigger>
              <TabsTrigger value="archived">Archived</TabsTrigger>
            </TabsList>
          </div>
        </Tabs>
        {list.error ? (
          <ErrorState message={(list.error as Error).message} onRetry={() => void list.refetch()} />
        ) : !list.data ? (
          <div className="grid gap-3 p-4 sm:grid-cols-2" aria-busy="true" aria-label="Loading forms">
            {Array.from({ length: 4 }, (_, i) => (
              <Skeleton key={i} className="h-32" />
            ))}
          </div>
        ) : !rows.length ? (
          <EmptyState
            icon={<ClipboardList />}
            title={state === 'archived' ? 'Nothing archived' : 'No forms yet'}
            body={state === 'archived' ? 'Archived forms can be restored at any time.' : canEdit ? 'Write your first form: a list of things to check, each met or not.' : 'Someone who builds programmes can write them.'}
          />
        ) : (
          <ul className="stagger grid animate-reveal gap-3 p-3 sm:grid-cols-2" aria-label="Forms">
            {rows.map((t) => (
              <li key={t.id} className="flex flex-col gap-2 rounded-lg border border-border bg-surface p-4">
                <span className="flex items-start justify-between gap-2">
                  <span className="min-w-0 font-semibold break-words">{t.title}</span>
                  <Badge tone="neutral">{APPLIES[t.applies_to] ?? t.applies_to}</Badge>
                </span>
                {t.description ? <span className="line-clamp-2 text-sm text-muted">{t.description}</span> : null}
                <span className="text-xs text-muted">
                  {t.items.length} {t.items.length === 1 ? 'item' : 'items'} · used {t.use_count} {t.use_count === 1 ? 'time' : 'times'}
                </span>
                {canEdit ? (
                  <span className="mt-auto flex flex-wrap gap-2 pt-1">
                    {state === 'live' ? (
                      <Button size="sm" variant="secondary" onClick={() => setEditing(t)}>
                        <Pencil /> Edit
                      </Button>
                    ) : null}
                    <Button
                      size="sm"
                      variant="ghost"
                      loading={archive.isPending && archive.variables?.id === t.id}
                      onClick={() => archive.mutate({ id: t.id, archived: state === 'live' }, { onSuccess: () => toast.success(state === 'live' ? 'Form archived' : 'Form restored'), onError: (e) => toast.error(errText(e)) })}
                    >
                      {state === 'live' ? <Archive /> : <ArchiveRestore />} {state === 'live' ? 'Archive' : 'Restore'}
                    </Button>
                  </span>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </Card>
      <Dialog open={!!editing} onOpenChange={(o) => o || setEditing(null)}>
        <DialogContent size="lg" title={editing === 'new' ? 'New check form' : 'Edit check form'} description="Checks already started keep the version of the form they began with.">
          {editing ? <FormEditor key={editing === 'new' ? 'new' : editing.id} template={editing === 'new' ? null : editing} onDone={() => setEditing(null)} /> : null}
        </DialogContent>
      </Dialog>
    </div>
  )
}

function FormEditor({ template, onDone }: { template: CheckTemplate | null; onDone: () => void }) {
  const save = useSaveCheckTemplate()
  const [title, setTitle] = useState(template?.title ?? '')
  const [description, setDescription] = useState(template?.description ?? '')
  const [applies, setApplies] = useState<CheckTemplateIn['applies_to']>((template?.applies_to as CheckTemplateIn['applies_to']) ?? 'programme')
  const [items, setItems] = useState<Item[]>(template?.items.map((i) => ({ ...i })) ?? [{ key: '', text: '', help: '' }])
  const set = (i: number, patch: Partial<Item>) => setItems((xs) => xs.map((x, j) => (j === i ? { ...x, ...patch } : x)))
  const move = (i: number, d: -1 | 1) =>
    setItems((xs) => {
      const out = [...xs]
      ;[out[i], out[i + d]] = [out[i + d]!, out[i]!]
      return out
    })
  const filled = items.filter((i) => i.text.trim())
  const submit = (e: FormEvent) => {
    e.preventDefault()
    save.mutate(
      { id: template?.id, body: { title: title.trim(), description: description.trim(), applies_to: applies, items: filled.map((i) => ({ key: i.key, text: i.text.trim(), help: i.help.trim() })) } },
      { onSuccess: () => (toast.success(template ? 'Form saved' : 'Form created'), onDone()), onError: (er) => toast.error(errText(er)) },
    )
  }
  return (
    <form className="grid gap-4" onSubmit={submit}>
      <Field label="Name">{(p) => <Input {...p} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} required placeholder="e.g. Teaching observation" />}</Field>
      <Field label="What it's for (optional)">{(p) => <Textarea {...p} rows={2} value={description} onChange={(e) => setDescription(e.target.value)} maxLength={2000} />}</Field>
      <Field label="Run on" hint="What each check of this form looks at.">
        {(p) => (
          <NativeSelect {...p} value={applies} onChange={(e) => setApplies(e.target.value as CheckTemplateIn['applies_to'])}>
            <option value="programme">A programme</option>
            <option value="module">A module of a programme</option>
            <option value="group">A group</option>
          </NativeSelect>
        )}
      </Field>
      <fieldset className="grid gap-2">
        <legend className="mb-1 text-sm font-medium">
          Things to check <span className="font-normal text-muted">· each is judged met, not met or not applicable</span>
        </legend>
        <ol className="grid gap-2">
          {items.map((it, i) => (
            <li key={i} className="grid gap-2 rounded-lg border border-border p-3">
              <div className="flex items-center gap-1.5">
                <span className="w-5 shrink-0 text-center text-xs font-semibold text-muted tabular" aria-hidden>
                  {i + 1}
                </span>
                <Input aria-label={`Item ${i + 1}`} value={it.text} maxLength={500} onChange={(e) => set(i, { text: e.target.value })} placeholder="e.g. Learning aims shared at the start" />
                <Button type="button" size="icon-sm" variant="ghost" aria-label={`Move item ${i + 1} up`} disabled={i === 0} onClick={() => move(i, -1)}>
                  <ArrowUp />
                </Button>
                <Button type="button" size="icon-sm" variant="ghost" aria-label={`Move item ${i + 1} down`} disabled={i === items.length - 1} onClick={() => move(i, 1)}>
                  <ArrowDown />
                </Button>
                <Button type="button" size="icon-sm" variant="danger" aria-label={`Remove item ${i + 1}`} disabled={items.length <= 1} onClick={() => setItems((xs) => xs.filter((_, j) => j !== i))}>
                  <Trash2 />
                </Button>
              </div>
              <Input aria-label={`Guidance for item ${i + 1}`} value={it.help} maxLength={1000} onChange={(e) => set(i, { help: e.target.value })} placeholder="Guidance for the person checking (optional)" className="h-8 text-[13px]" />
            </li>
          ))}
        </ol>
        <Button type="button" variant="secondary" size="sm" className="justify-self-start" disabled={items.length >= 60} onClick={() => setItems((xs) => [...xs, { key: '', text: '', help: '' }])}>
          <Plus /> Add item
        </Button>
      </fieldset>
      <div className="flex flex-wrap justify-end gap-2">
        <Button type="button" variant="secondary" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" loading={save.isPending} disabled={!title.trim() || !filled.length}>
          {template ? 'Save form' : 'Create form'}
        </Button>
      </div>
    </form>
  )
}
