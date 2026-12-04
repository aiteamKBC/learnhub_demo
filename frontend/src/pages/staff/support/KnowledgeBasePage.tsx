import { Archive, ArchiveRestore, BookOpen, ExternalLink, Eye, EyeOff, Pencil, Plus, Search } from 'lucide-react'
import { type FormEvent, useState } from 'react'
import { toast } from 'sonner'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import { Field, Input, NativeSelect } from '@/components/ui/input'
import { EmptyState, ErrorState, PageHeader } from '@/components/ui/misc'
import { Skeleton } from '@/components/ui/skeleton'
import { day, SearchBox, Toolbar } from '@/features/console/money-ui'
import { LoadMore } from '@/features/console/ui'
import { useDebounced } from '@/features/org/ui'
import { HELP_CATEGORIES, type HelpArticleRow, type HelpStatus, useHelpArticle, useHelpArticles, useSaveHelpArticle, useSetHelpStatus } from '@/features/support/api'
import { Link } from '@/lib/router'
import { useUrlState } from '@/lib/url-state'
import { RichText } from '@/pages/studio/builder/curriculum/RichText'

const CATEGORY = Object.fromEntries(HELP_CATEGORIES)
const STATUS: Record<string, [string, 'success' | 'neutral' | 'warning']> = { draft: ['Draft', 'warning'], published: ['Published', 'success'], archived: ['Archived', 'neutral'] }
const errText = (e: unknown) => (e as Error).message || 'That did not work. Try again.'

function Row({ a, onEdit }: { a: HelpArticleRow; onEdit: () => void }) {
  const status = useSetHelpStatus()
  const set = (s: HelpStatus, ok: string) => status.mutate({ id: a.id, status: s }, { onSuccess: () => toast.success(ok), onError: (e) => toast.error(errText(e)) })
  const [label, tone] = STATUS[a.status] ?? [a.status, 'neutral' as const]
  return (
    <li className="grid gap-3 rounded-lg border border-border bg-surface p-4 md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
      <span className="min-w-0">
        <span className="flex flex-wrap items-center gap-2">
          <span className="font-semibold break-words">{a.title}</span>
          <Badge tone={tone}>{label}</Badge>
        </span>
        {a.summary ? <span className="mt-0.5 line-clamp-2 block text-sm text-muted">{a.summary}</span> : null}
        <span className="mt-1 block text-xs text-subtle">
          {CATEGORY[a.category] ?? a.category} · changed {day(a.updated_at)}
          {a.updated_by ? ` by ${a.updated_by}` : ''}
        </span>
      </span>
      <span className="flex flex-wrap gap-2">
        {a.status !== 'archived' ? (
          <Button size="sm" variant="secondary" onClick={onEdit}>
            <Pencil /> Edit
          </Button>
        ) : null}
        {a.status === 'draft' ? (
          <Button size="sm" loading={status.isPending} onClick={() => set('published', 'Published: it is on the Help page now')}>
            <Eye /> Publish
          </Button>
        ) : null}
        {a.status === 'published' ? (
          <>
            <Button size="sm" variant="ghost" asChild>
              <Link to={`/help/${a.slug}`} target="_blank" aria-label={`See “${a.title}” on the Help page (opens a new tab)`}>
                <ExternalLink /> View
              </Link>
            </Button>
            <Button size="sm" variant="ghost" loading={status.isPending} onClick={() => set('draft', 'Taken off the Help page')}>
              <EyeOff /> Unpublish
            </Button>
          </>
        ) : null}
        <Button size="sm" variant="ghost" loading={status.isPending} onClick={() => set(a.status === 'archived' ? 'draft' : 'archived', a.status === 'archived' ? 'Restored as a draft' : 'Archived')}>
          {a.status === 'archived' ? <ArchiveRestore /> : <Archive />} {a.status === 'archived' ? 'Restore' : 'Archive'}
        </Button>
      </span>
    </li>
  )
}

/** /support-desk/help (M35, Q6): the knowledge base. Support writes help articles; published ones
 * are public on /help and suggested when someone starts a support request. */
export function KnowledgeBasePage() {
  const [qText, setQText] = useUrlState('q')
  const q = useDebounced(qText)
  const [status, setStatus] = useUrlState<'' | HelpStatus>('status', '', { allowed: ['', 'draft', 'published', 'archived'] })
  const [category, setCategory] = useUrlState('category')
  const list = useHelpArticles({ q, status, category })
  const rows = list.data?.pages.flatMap((p) => p.items) ?? []
  const [editing, setEditing] = useState<string | 'new' | null>(null)
  const filtered = !!(q || status || category)
  return (
    <div className="grid gap-6">
      <PageHeader
        title="Knowledge base"
        description="Help articles. Published ones are public on the Help page, and suggested to people before they contact you."
        actions={
          <>
            <Button variant="secondary" asChild>
              <Link to="/help" target="_blank">
                <ExternalLink /> View the Help page
              </Link>
            </Button>
            <Button onClick={() => setEditing('new')}>
              <Plus /> New article
            </Button>
          </>
        }
      />
      <Card className="min-w-0">
        <Toolbar>
          <SearchBox value={qText} onChange={setQText} label="Search articles" placeholder="Search by title or summary" className="sm:max-w-xs" />
          <NativeSelect aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value as '' | HelpStatus)} className="w-auto">
            <option value="">Drafts and published</option>
            <option value="published">Published</option>
            <option value="draft">Drafts</option>
            <option value="archived">Archived</option>
          </NativeSelect>
          <NativeSelect aria-label="Category" value={category} onChange={(e) => setCategory(e.target.value)} className="w-auto max-w-full">
            <option value="">Every category</option>
            {HELP_CATEGORIES.map(([k, label]) => (
              <option key={k} value={k}>
                {label}
              </option>
            ))}
          </NativeSelect>
        </Toolbar>
        {list.error ? (
          <ErrorState message={(list.error as Error).message} onRetry={() => void list.refetch()} />
        ) : list.isLoading ? (
          <div className="grid gap-3 p-4" aria-busy="true" aria-label="Loading articles">
            {Array.from({ length: 4 }, (_, i) => (
              <Skeleton key={i} className="h-24" />
            ))}
          </div>
        ) : !rows.length ? (
          <EmptyState
            icon={filtered ? <Search /> : <BookOpen />}
            title={filtered ? 'No articles match' : 'No articles yet'}
            body={filtered ? 'Try other words or another filter.' : 'Write the answers people ask for most: signing in, payments, certificates.'}
            action={filtered ? undefined : <Button onClick={() => setEditing('new')}>Write the first article</Button>}
          />
        ) : (
          <div className="animate-reveal">
            <ul className="stagger grid gap-3 p-3" aria-label="Articles">
              {rows.map((a) => (
                <Row key={a.id} a={a} onEdit={() => setEditing(a.id)} />
              ))}
            </ul>
            <LoadMore shown={rows.length} noun={rows.length === 1 ? 'article' : 'articles'} hasMore={!!list.hasNextPage} loading={list.isFetchingNextPage} onMore={() => void list.fetchNextPage()} />
          </div>
        )}
      </Card>
      <Dialog open={!!editing} onOpenChange={(o) => o || setEditing(null)}>
        <DialogContent size="lg" title={editing === 'new' ? 'New article' : 'Edit article'} description="Saved as it is: publish it from the list when it is ready.">
          {editing ? <Editor key={editing} id={editing === 'new' ? null : editing} onDone={() => setEditing(null)} /> : null}
        </DialogContent>
      </Dialog>
    </div>
  )
}

function Editor({ id, onDone }: { id: string | null; onDone: () => void }) {
  const q = useHelpArticle(id)
  if (id && q.error) return <ErrorState message={(q.error as Error).message} onRetry={() => void q.refetch()} />
  if (id && !q.data) return <Skeleton className="h-96" />
  return <EditorForm key={q.data?.updated_at ?? 'new'} article={q.data ?? null} onDone={onDone} />
}

function EditorForm({ article, onDone }: { article: { id: string; title: string; category: string; summary: string; body: string; status: string; slug: string } | null; onDone: () => void }) {
  const save = useSaveHelpArticle()
  const [title, setTitle] = useState(article?.title ?? '')
  const [category, setCategory] = useState(article?.category ?? '')
  const [summary, setSummary] = useState(article?.summary ?? '')
  const [body, setBody] = useState(article?.body ?? '')
  const empty = !body.replace(/<[^>]*>/g, '').trim()
  const submit = (e: FormEvent) => {
    e.preventDefault()
    save.mutate(
      { id: article?.id, body: { title: title.trim(), category, summary: summary.trim(), body } },
      { onSuccess: () => (toast.success(article ? 'Article saved' : 'Article saved as a draft'), onDone()), onError: (er) => toast.error(errText(er)) },
    )
  }
  return (
    <form className="grid gap-4" onSubmit={submit}>
      <Field label="Title">{(p) => <Input {...p} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} required placeholder="e.g. How do I reset my password?" />}</Field>
      <Field label="Category">
        {(p) => (
          <NativeSelect {...p} value={category} onChange={(e) => setCategory(e.target.value)} required>
            <option value="">Choose a category</option>
            {HELP_CATEGORIES.map(([k, label]) => (
              <option key={k} value={k}>
                {label}
              </option>
            ))}
          </NativeSelect>
        )}
      </Field>
      <Field label="Summary (optional)" hint="One line, shown in lists and search results.">
        {(p) => <Input {...p} value={summary} onChange={(e) => setSummary(e.target.value)} maxLength={300} />}
      </Field>
      <div className="grid gap-1.5">
        <span id="help-body-label" className="text-sm font-medium">
          The article
        </span>
        <RichText id="help-body" value={body} onChange={setBody} label="The article" minHeight={280} describedBy="help-body-label" placeholder="Steps, in short sentences." />
      </div>
      {article?.status === 'published' ? <p className="text-[13px] text-muted">This article is published: saving changes it on the Help page straight away. Its address stays the same.</p> : null}
      <div className="flex flex-wrap justify-end gap-2">
        <Button type="button" variant="secondary" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" loading={save.isPending} disabled={!title.trim() || !category || empty}>
          Save
        </Button>
      </div>
    </form>
  )
}
