import { keepPreviousData, useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { useLocation } from 'react-router-dom'

import { api, unwrap } from '@/api/client'
import type { components } from '@/api/schema'
import { useStaffPerm } from '@/features/identity/auth'

// Curriculum > Library (M33, docs/milestones/M33-curriculum-library.md). Keys start with
// ['console', 'curriculum', 'library', …]. Copying into a quiz or a programme changes that course in
// the builder too, so those mutations also refresh ['studio', 'course', id] and Curriculum's lists.
const LK = ['console', 'curriculum', 'library'] as const

export type BankQuestionIn = components['schemas']['ConsoleBankQuestionIn']
export type BankFilters = { q?: string; tag?: string; kind?: string; state?: 'live' | 'archived' }
export type WeekFilters = { q?: string; state?: 'live' | 'archived' }

/** The builder shows the Library's actions only to staff building the provider's own content in
 * Curriculum (instructors never see them; the server checks both anyway). */
export function useLibraryAccess() {
  const { pathname } = useLocation()
  const build = useStaffPerm('programs.build')
  const courses = useStaffPerm('courses.manage')
  const inCurriculum = pathname.startsWith('/curriculum/')
  return { bank: inCurriculum && (build || courses), weeks: inCurriculum && build }
}

const clean = <T extends Record<string, unknown>>(o: T) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== '' && v !== undefined)) as Partial<T>

const fetchOverview = () => unwrap(api.GET('/api/v1/console/library/overview'))
export type LibraryOverview = Awaited<ReturnType<typeof fetchOverview>>
export function useLibraryOverview() {
  return useQuery({ queryKey: [...LK, 'overview'], queryFn: fetchOverview })
}

// ---------------------------------------------------------------- question bank
const fetchQuestions = (f: BankFilters, cursor?: string) => unwrap(api.GET('/api/v1/console/library/questions', { params: { query: { ...clean(f), cursor, limit: 25 } } }))
export type BankQuestion = Awaited<ReturnType<typeof fetchQuestions>>['items'][number]

export function useBankQuestions(f: BankFilters, { enabled = true }: { enabled?: boolean } = {}) {
  return useInfiniteQuery({
    queryKey: [...LK, 'questions', f],
    queryFn: ({ pageParam }) => fetchQuestions(f, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.next_cursor ?? undefined,
    placeholderData: keepPreviousData,
    enabled,
  })
}

export function useBankTags({ enabled = true }: { enabled?: boolean } = {}) {
  return useQuery({ queryKey: [...LK, 'tags'], queryFn: () => unwrap(api.GET('/api/v1/console/library/questions/tags')), enabled })
}

function useBankChanged() {
  const qc = useQueryClient()
  return () => {
    void qc.invalidateQueries({ queryKey: [...LK, 'questions'] })
    void qc.invalidateQueries({ queryKey: [...LK, 'tags'] })
    void qc.invalidateQueries({ queryKey: [...LK, 'overview'] })
  }
}

export function useSaveBankQuestion() {
  const done = useBankChanged()
  return useMutation({
    mutationFn: ({ id, body }: { id?: string; body: BankQuestionIn }) =>
      id
        ? unwrap(api.PUT('/api/v1/console/library/questions/{question_id}', { params: { path: { question_id: id } }, body })).then(() => ({ id }))
        : unwrap(api.POST('/api/v1/console/library/questions', { body })),
    onSuccess: done,
  })
}

export function useArchiveBankQuestion() {
  const done = useBankChanged()
  return useMutation({
    mutationFn: ({ id, archived }: { id: string; archived: boolean }) => unwrap(api.POST('/api/v1/console/library/questions/{question_id}/archive', { params: { path: { question_id: id } }, body: { archived } })),
    onSuccess: done,
  })
}

/** "Save to the question bank" from the builder. */
export function useSaveToBank() {
  const done = useBankChanged()
  return useMutation({
    mutationFn: (body: { question_id: string; tags: string[] }) => unwrap(api.POST('/api/v1/console/library/questions/from-quiz', { body })),
    onSuccess: done,
  })
}

/** "Add from the bank" in the builder: copies questions to the end of a draft quiz. */
export function useAddFromBank(courseId: string) {
  const qc = useQueryClient()
  const done = useBankChanged()
  return useMutation({
    mutationFn: (body: { quiz_id: string; ids: string[] }) => unwrap(api.POST('/api/v1/console/library/questions/add-to-quiz', { body })),
    onSuccess: () => {
      done() // use counts
      void qc.invalidateQueries({ queryKey: ['studio', 'course', courseId] })
      void qc.invalidateQueries({ queryKey: ['console', 'curriculum', 'catalogue'] }) // "unpublished changes"
      void qc.invalidateQueries({ queryKey: ['console', 'curriculum', 'home'] })
    },
  })
}

// ---------------------------------------------------------------- week templates
const fetchWeeks = (f: WeekFilters, cursor?: string) => unwrap(api.GET('/api/v1/console/library/week-templates', { params: { query: { ...clean(f), cursor, limit: 25 } } }))
export type WeekTemplate = Awaited<ReturnType<typeof fetchWeeks>>['items'][number]

export function useWeekTemplates(f: WeekFilters, { enabled = true }: { enabled?: boolean } = {}) {
  return useInfiniteQuery({
    queryKey: [...LK, 'weeks', f],
    queryFn: ({ pageParam }) => fetchWeeks(f, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.next_cursor ?? undefined,
    placeholderData: keepPreviousData,
    enabled,
  })
}

export function useWeekTemplate(id?: string | null) {
  return useQuery({
    queryKey: [...LK, 'week', id],
    queryFn: () => unwrap(api.GET('/api/v1/console/library/week-templates/{template_id}', { params: { path: { template_id: id! } } })),
    enabled: !!id,
  })
}

function useWeeksChanged() {
  const qc = useQueryClient()
  return () => {
    void qc.invalidateQueries({ queryKey: [...LK, 'weeks'] })
    void qc.invalidateQueries({ queryKey: [...LK, 'week'] })
    void qc.invalidateQueries({ queryKey: [...LK, 'overview'] })
  }
}

/** "Save as a week template" from the builder. */
export function useSaveWeekTemplate() {
  const done = useWeeksChanged()
  return useMutation({
    mutationFn: (body: { section_id: string; title: string; description: string }) => unwrap(api.POST('/api/v1/console/library/week-templates', { body })),
    onSuccess: done,
  })
}

export function useUpdateWeekTemplate() {
  const done = useWeeksChanged()
  return useMutation({
    mutationFn: ({ id, ...body }: { id: string; title?: string; description?: string }) => unwrap(api.PATCH('/api/v1/console/library/week-templates/{template_id}', { params: { path: { template_id: id } }, body })),
    onSuccess: done,
  })
}

export function useArchiveWeekTemplate() {
  const done = useWeeksChanged()
  return useMutation({
    mutationFn: ({ id, archived }: { id: string; archived: boolean }) => unwrap(api.POST('/api/v1/console/library/week-templates/{template_id}/archive', { params: { path: { template_id: id } }, body: { archived } })),
    onSuccess: done,
  })
}

/** "Insert a week template" in the builder: a new week, last in the module. */
export function useInsertWeekTemplate(courseId: string) {
  const qc = useQueryClient()
  const done = useWeeksChanged()
  return useMutation({
    mutationFn: ({ id, module_id, title }: { id: string; module_id: string; title?: string }) => unwrap(api.POST('/api/v1/console/library/week-templates/{template_id}/insert', { params: { path: { template_id: id } }, body: { module_id, title: title ?? '' } })),
    onSuccess: () => {
      done() // use counts
      void qc.invalidateQueries({ queryKey: ['studio', 'course', courseId] })
      void qc.invalidateQueries({ queryKey: ['console', 'curriculum', 'catalogue'] }) // "unpublished changes"
      void qc.invalidateQueries({ queryKey: ['console', 'curriculum', 'home'] })
    },
  })
}
