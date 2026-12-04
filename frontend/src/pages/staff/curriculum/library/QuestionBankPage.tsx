import { Archive, ArchiveRestore, Library, Pencil, Plus, Search } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'

import { BackLink } from '@/components/layout/BackLink'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import { Field, Input, NativeSelect } from '@/components/ui/input'
import { Menu, MenuContent, MenuItem, MenuTrigger } from '@/components/ui/menu'
import { EmptyState, ErrorState, PageHeader } from '@/components/ui/misc'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { SearchBox, Toolbar } from '@/features/console/money-ui'
import { LoadMore } from '@/features/console/ui'
import { type BankQuestion, useArchiveBankQuestion, useBankQuestions, useBankTags, useSaveBankQuestion } from '@/features/library/api'
import { useDebounced } from '@/features/org/ui'
import { useUrlState } from '@/lib/url-state'
import { emptyDraft, type QKind, QUESTION_KINDS, QuestionEditor, toDraft } from '@/pages/studio/builder/curriculum/QuizQuestions'
import { errText, textOf } from '@/pages/studio/builder/curriculum/shared'

import { kindLabel } from './BankPicker'

type State = 'live' | 'archived'
const splitTags = (s: string) => s.split(',').map((t) => t.trim()).filter(Boolean)

/** /curriculum/library/questions (M33): the provider's question bank. Questions carry tags; a quiz
 * in the builder copies them with "Add from bank", and any quiz question can be saved here. */
export function QuestionBankPage() {
  const [qText, setQText] = useUrlState('q')
  const q = useDebounced(qText.trim())
  const [tag, setTag] = useUrlState('tag')
  const [kind, setKind] = useUrlState('kind')
  const [state, setState] = useUrlState<State>('state', 'live', { allowed: ['live', 'archived'] })
  const list = useBankQuestions({ q, tag, kind, state })
  const tags = useBankTags()
  const archive = useArchiveBankQuestion()
  const rows = list.data?.pages.flatMap((p) => p.items) ?? []
  const filtered = !!(q || tag || kind)
  const [editing, setEditing] = useState<{ question?: BankQuestion; kind: QKind } | null>(null)

  const setArchived = (r: BankQuestion, archived: boolean) =>
    archive.mutate({ id: r.id, archived }, { onSuccess: () => toast.success(archived ? 'Question archived' : 'Question restored'), onError: (e) => toast.error(errText(e)) })

  return (
    <div className="grid gap-6">
      <PageHeader
        title="Question bank"
        description="Questions you reuse across quizzes. Adding one to a quiz makes a copy, so a live quiz never changes by itself."
        back={<BackLink fallback={{ to: '/curriculum/library', label: 'Library' }} />}
        actions={
          <Menu>
            <MenuTrigger asChild>
              <Button>
                <Plus /> New question
              </Button>
            </MenuTrigger>
            <MenuContent className="w-64" align="end">
              {(Object.keys(QUESTION_KINDS) as QKind[]).map((k) => {
                const m = QUESTION_KINDS[k]
                return (
                  <MenuItem key={k} onSelect={() => setEditing({ kind: k })}>
                    <m.Icon aria-hidden />
                    <span className="grid">
                      <span>{m.label}</span>
                      <span className="text-xs text-muted">{m.hint}</span>
                    </span>
                  </MenuItem>
                )
              })}
            </MenuContent>
          </Menu>
        }
      />
      <Card>
        <Tabs value={state} onValueChange={(v) => setState(v as State)}>
          <div className="px-5 pt-3">
            <TabsList aria-label="Which questions">
              <TabsTrigger value="live">In use</TabsTrigger>
              <TabsTrigger value="archived">Archived</TabsTrigger>
            </TabsList>
          </div>
        </Tabs>
        <Toolbar>
          <SearchBox value={qText} onChange={setQText} label="Search questions" placeholder="Search questions or tags" className="sm:max-w-xs" />
          <NativeSelect aria-label="Filter by tag" value={tag} onChange={(e) => setTag(e.target.value)} className="w-auto">
            <option value="">All tags</option>
            {tags.data?.map((t) => (
              <option key={t.tag} value={t.tag}>
                {t.tag} ({t.count})
              </option>
            ))}
          </NativeSelect>
          <NativeSelect aria-label="Filter by type" value={kind} onChange={(e) => setKind(e.target.value)} className="w-auto">
            <option value="">All types</option>
            {Object.entries(QUESTION_KINDS).map(([k, m]) => (
              <option key={k} value={k}>
                {m.label}
              </option>
            ))}
          </NativeSelect>
        </Toolbar>
        {list.error ? (
          <ErrorState message={(list.error as Error).message} onRetry={() => void list.refetch()} />
        ) : list.isLoading ? (
          <div className="grid gap-3 p-4" aria-busy="true" aria-label="Loading questions">
            {Array.from({ length: 6 }, (_, i) => (
              <Skeleton key={i} className="h-16" />
            ))}
          </div>
        ) : !rows.length ? (
          <EmptyState
            icon={filtered ? <Search /> : <Library />}
            title={filtered ? 'Nothing matches' : state === 'archived' ? 'Nothing archived' : 'The bank is empty'}
            body={filtered ? 'Try other words or clear the filters.' : state === 'archived' ? 'Archived questions can be restored at any time.' : 'Write a question here, or save one from any quiz in the builder.'}
            action={
              filtered ? (
                <Button variant="secondary" onClick={() => (setQText(''), setTag(''), setKind(''))}>
                  Clear filters
                </Button>
              ) : undefined
            }
          />
        ) : (
          <div className="animate-reveal">
            <ul className="stagger grid gap-2 p-3" aria-label="Questions">
              {rows.map((r) => (
                <li key={r.id} className="flex min-w-0 items-start gap-3 rounded-lg border border-border bg-surface p-3">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-success-soft text-success [&_svg]:size-4">
                    {(() => {
                      const I = QUESTION_KINDS[r.kind as QKind]?.Icon ?? Library
                      return <I aria-hidden />
                    })()}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-2 text-sm font-medium break-words">{textOf(r.prompt)}</p>
                    <p className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-muted">
                      <span>
                        {kindLabel(r.kind)} · {r.points} {r.points === 1 ? 'mark' : 'marks'} · used {r.use_count} {r.use_count === 1 ? 'time' : 'times'}
                      </span>
                      {r.tags.map((t) => (
                        <button key={t} type="button" onClick={() => setTag(t)} className="rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary" aria-label={`Show questions tagged ${t}`}>
                          <Badge tone="neutral">{t}</Badge>
                        </button>
                      ))}
                    </p>
                  </div>
                  <div className="flex shrink-0 gap-1">
                    {state === 'live' ? (
                      <>
                        <Button size="icon-sm" variant="ghost" aria-label="Edit question" onClick={() => setEditing({ question: r, kind: r.kind as QKind })}>
                          <Pencil />
                        </Button>
                        <Button size="icon-sm" variant="ghost" aria-label="Archive question" loading={archive.isPending && archive.variables?.id === r.id} onClick={() => setArchived(r, true)}>
                          <Archive />
                        </Button>
                      </>
                    ) : (
                      <Button size="sm" variant="secondary" loading={archive.isPending && archive.variables?.id === r.id} onClick={() => setArchived(r, false)}>
                        <ArchiveRestore /> Restore
                      </Button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
            <LoadMore shown={rows.length} noun={rows.length === 1 ? 'question' : 'questions'} hasMore={!!list.hasNextPage} loading={list.isFetchingNextPage} onMore={() => void list.fetchNextPage()} />
          </div>
        )}
      </Card>
      <EditDialog editing={editing} onClose={() => setEditing(null)} />
    </div>
  )
}

function EditDialog({ editing, onClose }: { editing: { question?: BankQuestion; kind: QKind } | null; onClose: () => void }) {
  const [dirty, setDirty] = useState(false)
  const done = () => (setDirty(false), onClose())
  return (
    <Dialog open={!!editing} onOpenChange={(o) => o || ((!dirty || window.confirm('Discard your changes to this question?')) && done())}>
      <DialogContent size="lg" title={editing?.question ? 'Edit question' : `New ${editing ? QUESTION_KINDS[editing.kind].label.toLowerCase() : ''} question`} description="Quizzes that already have a copy keep theirs.">
        {editing ? <EditForm key={editing.question?.id ?? editing.kind} question={editing.question} kind={editing.kind} onDirty={setDirty} onDone={done} /> : null}
      </DialogContent>
    </Dialog>
  )
}

function EditForm({ question, kind, onDirty, onDone }: { question?: BankQuestion; kind: QKind; onDirty: (d: boolean) => void; onDone: () => void }) {
  const save = useSaveBankQuestion()
  const startTags = question?.tags.join(', ') ?? ''
  const [tags, setTags] = useState(startTags)
  return (
    <QuestionEditor
      initial={question ? toDraft(question) : emptyDraft(kind)}
      editing={!!question}
      saving={save.isPending}
      onDirty={onDirty}
      extraDirty={tags !== startTags}
      onDone={onDone}
      onSave={(body) =>
        save.mutateAsync({ id: question?.id, body: { ...body, options: body.options?.map((o) => ({ ...o, blank_index: o.blank_index ?? 0 })), tags: splitTags(tags) } }).then(() => toast.success(question ? 'Question saved' : 'Question added to the bank'))
      }
      extra={<Field label="Tags" hint="Up to 12, separated by commas, for example: level 3, safeguarding, week 1">{(p) => <Input {...p} value={tags} onChange={(e) => setTags(e.target.value)} maxLength={500} />}</Field>}
    />
  )
}
