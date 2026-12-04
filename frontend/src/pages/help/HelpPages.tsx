import { ArrowLeft, BookOpen, ChevronRight, LifeBuoy, Search } from 'lucide-react'
import { useParams } from 'react-router-dom'

import { ApiError } from '@/api/client'
import { Backdrop } from '@/components/art/backdrops'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { EmptyState, ErrorState } from '@/components/ui/misc'
import { Skeleton } from '@/components/ui/skeleton'
import { useDebounced } from '@/features/org/ui'
import { type PublicArticleRow, useHelpCategories, usePublicArticle, usePublicArticles } from '@/features/support/api'
import { cn } from '@/lib/cn'
import { relativeDate } from '@/lib/format'
import { Link } from '@/lib/router'
import { useUrlState } from '@/lib/url-state'
import { Html } from '@/pages/learn/shared'

function ArticleLink({ a }: { a: PublicArticleRow }) {
  return (
    <li>
      <Link to={`/help/${a.slug}`} className="group flex items-center gap-3 rounded-lg border border-border bg-surface p-4 shadow-sm transition-[border-color,box-shadow] duration-200 hover:border-border-strong hover:shadow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
        <BookOpen className="size-5 shrink-0 text-primary" aria-hidden />
        <span className="min-w-0 flex-1">
          <span className="block font-medium break-words transition-colors duration-150 group-hover:text-primary">{a.title}</span>
          {a.summary ? <span className="mt-0.5 line-clamp-2 block text-sm text-muted">{a.summary}</span> : null}
        </span>
        <ChevronRight className="size-4 shrink-0 text-subtle transition-transform duration-200 group-hover:translate-x-0.5 motion-reduce:transform-none" aria-hidden />
      </Link>
    </li>
  )
}

function StillStuck() {
  return (
    <Card className="flex flex-col items-start gap-3 p-5 sm:flex-row sm:items-center">
      <LifeBuoy className="size-6 shrink-0 text-primary" aria-hidden />
      <div className="min-w-0 flex-1">
        <p className="font-semibold">Didn't find your answer?</p>
        <p className="text-sm text-muted">Send a message to the support team. Their reply shows in Help and support.</p>
      </div>
      <Button asChild>
        <Link to="/support">Contact support</Link>
      </Button>
    </Card>
  )
}

/** /help (M35, Q6): the public help centre. Search every published article, or browse a category.
 * Written by the support team in Support › Knowledge base. */
export function HelpCentrePage() {
  const [qText, setQText] = useUrlState('q')
  const q = useDebounced(qText).trim()
  const [category, setCategory] = useUrlState('category')
  const cats = useHelpCategories()
  const list = usePublicArticles(q, category)
  const rows = list.data?.pages.flatMap((p) => p.items) ?? []
  const label = cats.data?.find((c) => c.key === category)?.label
  return (
    <div className="relative isolate">
      <Backdrop variant="bubbles" height={460} />
      <div className="relative mx-auto grid max-w-4xl gap-8 px-4 py-12 sm:px-6 sm:py-16">
        <header className="grid animate-reveal gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">How can we help?</h1>
            <p className="mt-2 text-muted">Search the help centre, or pick a topic below.</p>
          </div>
          <label className="relative block max-w-xl">
            <span className="sr-only">Search help articles</span>
            <Input type="search" icon={<Search />} value={qText} onChange={(e) => setQText(e.target.value)} placeholder="Search, for example “reset password”" className="h-11 text-base" />
          </label>
        </header>

        {cats.data?.length ? (
          <nav aria-label="Topics" className="flex flex-wrap gap-2">
            {[{ key: '', label: 'All topics', count: 0 }, ...cats.data].map((c) => (
              <button
                key={c.key}
                type="button"
                aria-pressed={category === c.key}
                onClick={() => setCategory(c.key)}
                className={cn(
                  'inline-flex h-10 items-center rounded-full border px-3 text-sm transition-colors sm:h-9 duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
                  category === c.key ? 'border-primary bg-primary text-on-primary' : 'border-border bg-surface hover:bg-surface-2',
                )}
              >
                {c.label}
                {c.key ? <span className="ml-1.5 tabular opacity-70">{c.count}</span> : null}
              </button>
            ))}
          </nav>
        ) : null}

        <section aria-labelledby="help-list-title" className="grid gap-3">
          <h2 id="help-list-title" className="text-lg font-semibold">
            {q ? `Results for “${q}”` : (label ?? 'All articles')}
          </h2>
          {list.error ? (
            <ErrorState message={(list.error as Error).message} onRetry={() => void list.refetch()} />
          ) : list.isLoading ? (
            <div className="grid gap-3" aria-busy="true" aria-label="Loading articles">
              {Array.from({ length: 4 }, (_, i) => (
                <Skeleton key={i} className="h-20" />
              ))}
            </div>
          ) : !rows.length ? (
            <Card>
              <EmptyState
                icon={q ? <Search /> : <BookOpen />}
                title={q ? 'No articles match that' : 'No help articles yet'}
                body={q ? 'Try fewer or different words. If you still can’t find it, send us a message.' : 'Send us a message and the support team will help you directly.'}
                action={q ? <Button variant="secondary" onClick={() => setQText('')}>Clear the search</Button> : <Button asChild><Link to="/support">Contact support</Link></Button>}
              />
            </Card>
          ) : (
            <ul className="stagger grid animate-reveal gap-3" aria-label="Articles">
              {rows.map((a) => (
                <ArticleLink key={a.slug} a={a} />
              ))}
            </ul>
          )}
          {list.hasNextPage ? (
            <Button variant="secondary" className="justify-self-center" loading={list.isFetchingNextPage} onClick={() => void list.fetchNextPage()}>
              Show more articles
            </Button>
          ) : null}
        </section>
        <StillStuck />
      </div>
    </div>
  )
}

/** /help/:slug: one help article, with others from the same category. */
export function HelpArticlePage() {
  const { slug } = useParams()
  const q = usePublicArticle(slug)
  const a = q.data
  return (
    <div className="relative isolate">
      <Backdrop variant="bubbles" height={360} />
      <div className="relative mx-auto grid max-w-3xl gap-6 px-4 py-10 sm:px-6 sm:py-14">
        <Link to="/help" className="inline-flex items-center gap-1.5 justify-self-start text-sm font-medium text-primary hover:underline">
          <ArrowLeft className="size-4" aria-hidden /> Help centre
        </Link>
        {q.error instanceof ApiError && q.error.status === 404 ? (
          <Card>
            <EmptyState icon={<BookOpen />} title="This article isn't available" body="It may have been moved or taken down. Search the help centre for the answer instead." action={<Button asChild><Link to="/help">Search the help centre</Link></Button>} />
          </Card>
        ) : q.error ? (
          <ErrorState message={(q.error as Error).message} onRetry={() => void q.refetch()} />
        ) : !a ? (
          <div className="grid gap-4" aria-busy="true" aria-label="Loading the article">
            <Skeleton className="h-10 w-3/4" />
            <Skeleton className="h-64" />
          </div>
        ) : (
          <>
            <article className="grid animate-reveal gap-4">
              <header>
                <Link to={`/help?category=${a.category}`} className="text-sm font-semibold text-primary hover:underline">
                  {a.category_label}
                </Link>
                <h1 className="mt-2 text-3xl font-bold tracking-tight break-words">{a.title}</h1>
                {a.summary ? <p className="mt-2 text-base text-muted">{a.summary}</p> : null}
                <p className="mt-2 text-xs text-subtle">Updated {relativeDate(a.updated_at)}</p>
              </header>
              <Card className="p-5 sm:p-6">
                <Html html={a.body} />
              </Card>
            </article>
            {a.related.length ? (
              <section aria-labelledby="related-title" className="grid gap-3">
                <h2 id="related-title" className="text-lg font-semibold">
                  More on {a.category_label.toLowerCase()}
                </h2>
                <ul className="stagger grid gap-3">
                  {a.related.map((r) => (
                    <ArticleLink key={r.slug} a={r} />
                  ))}
                </ul>
              </section>
            ) : null}
            <StillStuck />
          </>
        )}
      </div>
    </div>
  )
}
