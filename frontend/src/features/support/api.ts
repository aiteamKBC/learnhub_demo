import { keepPreviousData, useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { api, unwrap } from '@/api/client'
import type { components } from '@/api/schema'

// Support › Overview and Knowledge base (M35), and the public help centre (/help).
const SK = ['console', 'support'] as const
const HK = ['help'] as const // public articles (everyone)

export type HelpArticleIn = components['schemas']['ConsoleHelpArticleIn']
export type HelpStatus = 'draft' | 'published' | 'archived'
export type HelpArticleFilters = { q?: string; status?: '' | HelpStatus; category?: string }

const clean = <T extends Record<string, unknown>>(o: T) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== '' && v !== undefined)) as Partial<T>

export function useSupportOverview() {
  return useQuery({ queryKey: [...SK, 'overview'], queryFn: () => unwrap(api.GET('/api/v1/console/support/overview')) })
}

// ---------------------------------------------------------------- staff
const fetchArticles = (f: HelpArticleFilters, cursor?: string) => unwrap(api.GET('/api/v1/console/help/articles', { params: { query: { ...clean(f), cursor, limit: 25 } } }))
export type HelpArticleRow = Awaited<ReturnType<typeof fetchArticles>>['items'][number]
export function useHelpArticles(f: HelpArticleFilters) {
  return useInfiniteQuery({
    queryKey: [...SK, 'articles', f],
    queryFn: ({ pageParam }) => fetchArticles(f, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.next_cursor ?? undefined,
    placeholderData: keepPreviousData,
  })
}

export function useHelpArticle(id?: string | null) {
  return useQuery({
    queryKey: [...SK, 'article', id],
    queryFn: () => unwrap(api.GET('/api/v1/console/help/articles/{article_id}', { params: { path: { article_id: id! } } })),
    enabled: !!id,
  })
}

/** An article changed: the staff list and that article, the Support figures, and the public pages. */
function useArticlesChanged() {
  const qc = useQueryClient()
  return (id?: string) => {
    void qc.invalidateQueries({ queryKey: [...SK, 'articles'] })
    if (id) void qc.invalidateQueries({ queryKey: [...SK, 'article', id] })
    void qc.invalidateQueries({ queryKey: [...SK, 'overview'] })
    void qc.invalidateQueries({ queryKey: HK })
  }
}

export function useSaveHelpArticle() {
  const done = useArticlesChanged()
  return useMutation({
    mutationFn: ({ id, body }: { id?: string; body: HelpArticleIn }) =>
      id ? unwrap(api.PUT('/api/v1/console/help/articles/{article_id}', { params: { path: { article_id: id } }, body })) : unwrap(api.POST('/api/v1/console/help/articles', { body })),
    onSuccess: (r) => done(r.id),
  })
}

export function useSetHelpStatus() {
  const done = useArticlesChanged()
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: HelpStatus }) => unwrap(api.POST('/api/v1/console/help/articles/{article_id}/status', { params: { path: { article_id: id } }, body: { status } })),
    onSuccess: (r) => done(r.id),
  })
}

// ---------------------------------------------------------------- public
export function useHelpCategories() {
  return useQuery({ queryKey: [...HK, 'categories'], queryFn: () => unwrap(api.GET('/api/v1/engagement/help/categories')), staleTime: 60_000 })
}

const fetchPublic = (q: string, category: string, cursor?: string) => unwrap(api.GET('/api/v1/engagement/help/articles', { params: { query: { ...clean({ q, category }), cursor } } }))
export type PublicArticleRow = Awaited<ReturnType<typeof fetchPublic>>['items'][number]
export function usePublicArticles(q: string, category = '', enabled = true) {
  return useInfiniteQuery({
    queryKey: [...HK, 'articles', q, category],
    queryFn: ({ pageParam }) => fetchPublic(q, category, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.next_cursor ?? undefined,
    placeholderData: keepPreviousData,
    enabled,
    staleTime: 30_000,
  })
}

/** Up to three articles for a support request's subject: any meaningful word matches. */
export function useHelpSuggestions(q: string, enabled = true) {
  return useQuery({
    queryKey: [...HK, 'suggestions', q],
    queryFn: () => unwrap(api.GET('/api/v1/engagement/help/suggestions', { params: { query: { q } } })),
    placeholderData: keepPreviousData,
    enabled,
    staleTime: 30_000,
  })
}

export function usePublicArticle(slug?: string) {
  return useQuery({
    queryKey: [...HK, 'article', slug],
    queryFn: () => unwrap(api.GET('/api/v1/engagement/help/articles/{slug}', { params: { path: { slug: slug! } } })),
    enabled: !!slug,
  })
}

/** The server's categories, in its order (engagement.HelpArticle.Category). */
export const HELP_CATEGORIES: [string, string][] = [
  ['getting_started', 'Getting started'],
  ['account', 'Account and sign-in'],
  ['payment', 'Payments and refunds'],
  ['course', 'Courses and learning'],
  ['programme', 'Programmes and apprenticeships'],
  ['business', 'Business accounts'],
  ['instructor', 'Teaching and payouts'],
  ['technical', 'Technical problems'],
]
