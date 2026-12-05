import { LayoutGrid, List, Search, SearchX, X } from 'lucide-react'
import { type FormEvent, useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'

import { Backdrop } from '@/components/art/backdrops'
import { Button } from '@/components/ui/button'
import { Input, NativeSelect } from '@/components/ui/input'
import { EmptyState, ErrorState } from '@/components/ui/misc'
import { Skeleton } from '@/components/ui/skeleton'
import { type CourseFilters, useCategories, useCourseFeed } from '@/features/catalog/api'
import { CourseCard, CourseCardSkeleton } from '@/features/catalog/CourseCard'
import { CourseRow } from '@/features/catalog/CourseRow'
import { cn } from '@/lib/cn'

const LEVELS = [
  ['', 'Any level'],
  ['beginner', 'Beginner'],
  ['intermediate', 'Intermediate'],
  ['advanced', 'Advanced'],
  ['all', 'All levels'],
] as const
const PRICES = [
  ['', 'Any price'],
  ['free', 'Free'],
  ['paid', 'Paid'],
] as const
const RATINGS = ['4.5', '4', '3.5', '3'] as const
const SORTS = [
  ['popular', 'Most popular'],
  ['rating', 'Highest rated'],
  ['newest', 'Newest'],
] as const

type Setter = (key: string, value?: string) => void

export function CoursesPage() {
  const [params, setParams] = useSearchParams()
  const view = params.get('view') === 'list' ? 'list' : 'grid'
  const filters: CourseFilters = {
    q: params.get('q') ?? undefined,
    category: params.get('category') ?? undefined,
    level: params.get('level') ?? undefined,
    price: (params.get('price') as CourseFilters['price']) ?? undefined,
    rating: params.get('rating') ? Number(params.get('rating')) : undefined,
    sort: params.get('sort') ?? 'popular',
  }
  const feed = useCourseFeed(filters)
  const { data: cats } = useCategories()
  const items = feed.data?.pages.flatMap((p) => p.items) ?? []
  const total = feed.data?.pages[0]?.total

  const set: Setter = (key, value) => {
    const next = new URLSearchParams(params)
    if (value) next.set(key, value)
    else next.delete(key)
    setParams(next, { replace: true })
  }
  const chips = [
    filters.q && ['q', `“${filters.q}”`],
    filters.category && ['category', cats?.find((c) => c.slug === filters.category)?.name ?? filters.category],
    filters.rating && ['rating', `${filters.rating}+ stars`],
    filters.level && ['level', LEVELS.find(([v]) => v === filters.level)?.[1] ?? filters.level],
    filters.price && ['price', filters.price === 'free' ? 'Free' : 'Paid'],
  ].filter(Boolean) as [string, string][]
  const clearAll = () => setParams({}, { replace: true })
  const found = total == null ? null : `${total.toLocaleString('en-GB')} ${total === 1 ? 'course' : 'courses'} found`

  // the page's own search box: it searches on submit, and follows the URL when the header search changes it
  const [q, setQ] = useState(filters.q ?? '')
  const [urlQ, setUrlQ] = useState(filters.q ?? '')
  if ((filters.q ?? '') !== urlQ) {
    setUrlQ(filters.q ?? '')
    setQ(filters.q ?? '')
  }
  const search = (e: FormEvent) => {
    e.preventDefault()
    set('q', q.trim() || undefined)
  }

  // load the next page when the end of the list comes into view
  const sentinel = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = sentinel.current
    if (!el || !feed.hasNextPage) return
    const io = new IntersectionObserver(([e]) => e?.isIntersecting && !feed.isFetchingNextPage && void feed.fetchNextPage(), { rootMargin: '600px' })
    io.observe(el)
    return () => io.disconnect()
  }, [feed])

  return (
    <div className="courses-page relative isolate">
      <Backdrop variant="mosaic" height={380} />
      <div className="relative page-width public-content-width py-8">
        <div className="animate-reveal flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="min-w-0">
            <h1 className="text-2xl font-semibold tracking-tight break-words sm:text-3xl">{filters.q ? `Results for “${filters.q}”` : 'Explore courses'}</h1>
            <p className="mt-1 text-sm text-muted">{filters.q ? 'Courses whose title, topic or instructor matches your search.' : 'Courses from expert instructors, for every level.'}</p>
          </div>
          <form onSubmit={search} role="search" className="flex w-full gap-2 lg:max-w-md">
            <Input icon={<Search />} type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search for courses, topics or instructors" aria-label="Search courses" />
            <Button type="submit" variant="secondary">
              Search
            </Button>
          </form>
        </div>

        <div className="courses-filters grid min-w-0 grid-cols-2 gap-3 sm:grid-cols-4" role="group" aria-label="Filters">
          <div className="min-w-0">
            {cats ? (
              <NativeSelect name="category" aria-label="Category" value={params.get('category') ?? ''} onChange={(e) => set('category', e.target.value || undefined)}>
                <option value="">All categories</option>
                {cats.map((c) => <option key={c.id} value={c.slug}>{c.name}</option>)}
              </NativeSelect>
            ) : <Skeleton className="h-10" />}
          </div>
          <div className="min-w-0">
            <NativeSelect name="rating" aria-label="Rating" value={params.get('rating') ?? ''} onChange={(e) => set('rating', e.target.value || undefined)}>
              <option value="">Any rating</option>
              {RATINGS.map((r) => <option key={r} value={r}>{r} & up</option>)}
            </NativeSelect>
          </div>
          <div className="min-w-0">
            <NativeSelect name="level" aria-label="Level" value={params.get('level') ?? ''} onChange={(e) => set('level', e.target.value || undefined)}>
              {LEVELS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </NativeSelect>
          </div>
          <div className="min-w-0">
            <NativeSelect name="price" aria-label="Price" value={params.get('price') ?? ''} onChange={(e) => set('price', e.target.value || undefined)}>
              {PRICES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </NativeSelect>
          </div>
        </div>

        <div className="courses-results mt-6">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <p className="hidden text-sm font-medium sm:block" aria-live="polite">
                {found ?? <Skeleton className="inline-block h-4 w-32 align-middle" />}
              </p>
              <div className="ml-auto flex items-center gap-2">
                <label htmlFor="course-sort" className="flex items-center gap-2 text-sm text-muted">
                  <span className="hidden sm:inline">Sort by</span>
                  <NativeSelect id="course-sort" value={filters.sort} onChange={(e) => set('sort', e.target.value)} className="h-9 w-40" aria-label="Sort by">
                    {SORTS.map(([v, l]) => (
                      <option key={v} value={v}>
                        {l}
                      </option>
                    ))}
                  </NativeSelect>
                </label>
                <div className="hidden rounded-md border border-border bg-surface p-0.5 sm:flex" role="group" aria-label="Layout">
                  {(
                    [
                      ['grid', LayoutGrid],
                      ['list', List],
                    ] as const
                  ).map(([v, Icon]) => (
                    <Button key={v} variant="ghost" size="icon-sm" aria-pressed={view === v} aria-label={`${v} view`} onClick={() => set('view', v === 'grid' ? undefined : v)} className={cn(view === v && 'bg-primary-soft text-primary-soft-text')}>
                      <Icon />
                    </Button>
                  ))}
                </div>
              </div>
            </div>

            {found ? (
              <p className="mt-3 text-sm text-muted sm:hidden" aria-hidden>
                {found}
              </p>
            ) : null}
            {chips.length ? (
              <div className="mt-3 flex flex-wrap items-center gap-1.5">
                {chips.map(([k, label]) => (
                  <button key={k} type="button" onClick={() => set(k)} className="ui-button bg-danger text-on-danger shadow-sm inline-flex h-8 max-w-full items-center gap-1.5 rounded-full border border-danger/30 pr-2 pl-3 text-[13px] font-medium transition-colors duration-150" aria-label={`Remove filter ${label}`}>
                    <span className="min-w-0 overflow-hidden text-ellipsis whitespace-nowrap">{label}</span> <X className="size-3.5 shrink-0" />
                  </button>
                ))}
                <Button variant="link" size="sm" onClick={clearAll}>
                  Clear all
                </Button>
              </div>
            ) : null}

            <div className={cn('mt-5 transition-opacity duration-200', feed.isFetching && !feed.isFetchingNextPage && !feed.isLoading && 'opacity-60')}>
              {feed.error ? (
                <ErrorState message={(feed.error as Error).message} onRetry={() => void feed.refetch()} />
              ) : feed.isLoading ? (
                <div className={view === 'grid' ? 'grid grid-cols-1 gap-4 min-[480px]:grid-cols-2 xl:grid-cols-3' : 'grid gap-3'}>
                  {Array.from({ length: 6 }, (_, i) => (view === 'grid' ? <CourseCardSkeleton key={i} /> : <Skeleton key={i} className="h-36 rounded-lg" />))}
                </div>
              ) : !items.length ? (
                <EmptyState icon={<SearchX />} title="No courses match" body="Try a different word, or remove a filter or two." action={chips.length ? <Button variant="secondary" onClick={clearAll}>Clear search and filters</Button> : undefined} />
              ) : view === 'grid' ? (
                <div className="stagger grid grid-cols-1 gap-4 min-[480px]:grid-cols-2 xl:grid-cols-3">
                  {items.map((c) => (
                    <CourseCard key={c.id} course={c} />
                  ))}
                </div>
              ) : (
                <div className="stagger grid gap-3">
                  {items.map((c) => (
                    <CourseRow key={c.id} course={c} />
                  ))}
                </div>
              )}
              <div ref={sentinel} />
              {feed.isFetchingNextPage ? (
                <div className="mt-4 grid grid-cols-1 gap-4 min-[480px]:grid-cols-2 xl:grid-cols-3">
                  {Array.from({ length: 3 }, (_, i) => (
                    <CourseCardSkeleton key={i} />
                  ))}
                </div>
              ) : feed.hasNextPage ? (
                <div className="mt-6 text-center">
                  <Button variant="secondary" onClick={() => void feed.fetchNextPage()}>
                    Show more courses
                  </Button>
                </div>
              ) : null}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
