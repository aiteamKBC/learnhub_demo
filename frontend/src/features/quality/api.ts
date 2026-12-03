import { keepPreviousData, useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { api, unwrap } from '@/api/client'
import type { components } from '@/api/schema'

// Curriculum > Quality (M34, docs/milestones/M34-curriculum-quality.md). Keys start with
// ['console', 'curriculum', 'quality', …]: builder edits that refresh ['console', 'curriculum']
// (features/studio/api.ts) refresh KSB coverage and published content too.
const QK = ['console', 'curriculum', 'quality'] as const

export type CheckTemplateIn = components['schemas']['ConsoleCheckTemplateIn']
export type ContentFilters = { q?: string; kind?: '' | 'program' | 'course'; state?: '' | 'changes' | 'in_review' | 'never' }
export type CohortReportFilters = { programme_id?: string; status?: '' | 'current' | 'planned' | 'open' | 'running' | 'finished' | 'cancelled' }
export type CheckFilters = { status?: '' | 'in_progress' | 'completed' | 'signed_off' | 'open'; programme_id?: string }

const clean = <T extends Record<string, unknown>>(o: T) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== '' && v !== undefined)) as Partial<T>

const fetchOverview = () => unwrap(api.GET('/api/v1/console/quality/overview'))
export type QualityOverview = Awaited<ReturnType<typeof fetchOverview>>
export function useQualityOverview() {
  return useQuery({ queryKey: [...QK, 'overview'], queryFn: fetchOverview })
}

const fetchCoverage = () => unwrap(api.GET('/api/v1/console/quality/ksb-coverage'))
export type KsbCoverage = Awaited<ReturnType<typeof fetchCoverage>>
export function useKsbCoverage() {
  return useQuery({ queryKey: [...QK, 'ksb-coverage'], queryFn: fetchCoverage })
}

const fetchContent = (f: ContentFilters, cursor?: string) => unwrap(api.GET('/api/v1/console/quality/content', { params: { query: { ...clean(f), cursor, limit: 25 } } }))
export type ContentRow = Awaited<ReturnType<typeof fetchContent>>['items'][number]
export function useQualityContent(f: ContentFilters) {
  return useInfiniteQuery({
    queryKey: [...QK, 'content', f],
    queryFn: ({ pageParam }) => fetchContent(f, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.next_cursor ?? undefined,
    placeholderData: keepPreviousData,
  })
}

export function useVersions(courseId?: string | null) {
  return useQuery({
    queryKey: [...QK, 'versions', courseId],
    queryFn: () => unwrap(api.GET('/api/v1/console/quality/content/{course_id}/versions', { params: { path: { course_id: courseId! } } })),
    enabled: !!courseId,
  })
}

const fetchCohorts = (f: CohortReportFilters, cursor?: string) => unwrap(api.GET('/api/v1/console/quality/reports/cohorts', { params: { query: { ...clean(f), cursor, limit: 20 } } }))
export type CohortReportRow = Awaited<ReturnType<typeof fetchCohorts>>['items'][number]
export function useCohortReport(f: CohortReportFilters) {
  return useInfiniteQuery({
    queryKey: [...QK, 'cohorts', f],
    queryFn: ({ pageParam }) => fetchCohorts(f, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.next_cursor ?? undefined,
    placeholderData: keepPreviousData,
  })
}

/** Every programme by title, for the pickers (the catalogue list pages in 25s). */
export function useQualityProgrammes() {
  return useQuery({ queryKey: [...QK, 'programmes'], queryFn: () => unwrap(api.GET('/api/v1/console/quality/programmes')) })
}

// ---------------------------------------------------------------- forms
const fetchTemplates = (state: 'live' | 'archived') => unwrap(api.GET('/api/v1/console/quality/templates', { params: { query: { state } } }))
export type CheckTemplate = Awaited<ReturnType<typeof fetchTemplates>>[number]
export function useCheckTemplates(state: 'live' | 'archived' = 'live') {
  return useQuery({ queryKey: [...QK, 'templates', state], queryFn: () => fetchTemplates(state) })
}

function useTemplatesChanged() {
  const qc = useQueryClient()
  return () => void qc.invalidateQueries({ queryKey: [...QK, 'templates'] })
}

export function useSaveCheckTemplate() {
  const done = useTemplatesChanged()
  return useMutation({
    mutationFn: ({ id, body }: { id?: string; body: CheckTemplateIn }) =>
      id
        ? unwrap(api.PUT('/api/v1/console/quality/templates/{template_id}', { params: { path: { template_id: id } }, body })).then(() => ({ id }))
        : unwrap(api.POST('/api/v1/console/quality/templates', { body })),
    onSuccess: done,
  })
}

export function useArchiveCheckTemplate() {
  const done = useTemplatesChanged()
  return useMutation({
    mutationFn: ({ id, archived }: { id: string; archived: boolean }) => unwrap(api.POST('/api/v1/console/quality/templates/{template_id}/archive', { params: { path: { template_id: id } }, body: { archived } })),
    onSuccess: done,
  })
}

export function useCheckTargets(programmeId?: string) {
  return useQuery({
    queryKey: [...QK, 'targets', programmeId],
    queryFn: () => unwrap(api.GET('/api/v1/console/quality/targets', { params: { query: { programme_id: programmeId! } } })),
    enabled: !!programmeId,
  })
}

// ---------------------------------------------------------------- checks
const fetchChecks = (f: CheckFilters, cursor?: string) => unwrap(api.GET('/api/v1/console/quality/checks', { params: { query: { ...clean(f), cursor, limit: 25 } } }))
export type CheckRow = Awaited<ReturnType<typeof fetchChecks>>['items'][number]
export function useChecks(f: CheckFilters) {
  return useInfiniteQuery({
    queryKey: [...QK, 'checks', f],
    queryFn: ({ pageParam }) => fetchChecks(f, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.next_cursor ?? undefined,
    placeholderData: keepPreviousData,
  })
}

const checkKey = (id: string) => [...QK, 'check', id]
const fetchCheck = (id: string) => unwrap(api.GET('/api/v1/console/quality/checks/{check_id}', { params: { path: { check_id: id } } }))
export type QualityCheck = Awaited<ReturnType<typeof fetchCheck>>
export function useCheck(id: string) {
  return useQuery({ queryKey: checkKey(id), queryFn: () => fetchCheck(id) })
}

/** A check changed: its page (from the answer when the server sends it back), the list, the
 * overview's figures and the forms' use counts. */
function useCheckChanged(id?: string) {
  const qc = useQueryClient()
  return (fresh?: QualityCheck) => {
    if (id && fresh) qc.setQueryData(checkKey(id), fresh)
    else if (id) void qc.invalidateQueries({ queryKey: checkKey(id) })
    void qc.invalidateQueries({ queryKey: [...QK, 'checks'] })
    void qc.invalidateQueries({ queryKey: [...QK, 'overview'] })
  }
}

export function useStartCheck() {
  const qc = useQueryClient()
  const done = useCheckChanged()
  return useMutation({
    mutationFn: (body: { template_id: string; programme_id: string; module_id?: string | null; group_id?: string | null }) => unwrap(api.POST('/api/v1/console/quality/checks', { body })),
    onSuccess: () => (done(), void qc.invalidateQueries({ queryKey: [...QK, 'templates'] })),
  })
}

export type CheckResultsIn = { results: { key: string; result: '' | 'met' | 'not_met' | 'na'; note: string }[]; summary?: string }

export function useCheckActions(id: string) {
  const qc = useQueryClient()
  const done = useCheckChanged(id)
  const putResults = (body: CheckResultsIn) => unwrap(api.PUT('/api/v1/console/quality/checks/{check_id}/results', { params: { path: { check_id: id } }, body }))
  return {
    saveResults: useMutation({ mutationFn: putResults, onSuccess: done }),
    /** Unsaved answers are saved first, in the same mutation, so the page only gets the final
     * check (one remount) and the caller's callbacks still run. On an error the page refetches:
     * the answers may have been saved even though completing was refused. */
    complete: useMutation({
      mutationFn: async (unsaved?: CheckResultsIn) => {
        if (unsaved) await putResults(unsaved)
        return unwrap(api.POST('/api/v1/console/quality/checks/{check_id}/complete', { params: { path: { check_id: id } } }))
      },
      onSuccess: done,
      onError: () => done(),
    }),
    signOff: useMutation({
      mutationFn: (note: string) => unwrap(api.POST('/api/v1/console/quality/checks/{check_id}/sign-off', { params: { path: { check_id: id } }, body: { note } })),
      onSuccess: done,
    }),
    addAction: useMutation({
      mutationFn: (body: { text: string; owner: string; due_on: string | null }) => unwrap(api.POST('/api/v1/console/quality/checks/{check_id}/actions', { params: { path: { check_id: id } }, body })),
      onSuccess: () => done(),
    }),
    // ticking an action shows at once (a controlled checkbox otherwise waits for the round trip)
    updateAction: useMutation({
      mutationFn: ({ actionId, ...body }: { actionId: string; done?: boolean }) => unwrap(api.PATCH('/api/v1/console/quality/actions/{action_id}', { params: { path: { action_id: actionId } }, body: { ...body, clear_due: false } })),
      onMutate: async ({ actionId, done: isDone }) => {
        await qc.cancelQueries({ queryKey: checkKey(id) })
        const before = qc.getQueryData<QualityCheck>(checkKey(id))
        if (before && isDone !== undefined) {
          const actions = before.actions.map((x) => (x.id === actionId ? { ...x, done: isDone, overdue: isDone ? false : x.overdue } : x))
          qc.setQueryData<QualityCheck>(checkKey(id), { ...before, actions, actions_open: actions.filter((x) => !x.done).length })
        }
        return { before }
      },
      onError: (_e, _v, ctx) => ctx?.before && qc.setQueryData(checkKey(id), ctx.before),
      onSettled: () => done(),
    }),
    deleteAction: useMutation({
      mutationFn: (actionId: string) => unwrap(api.DELETE('/api/v1/console/quality/actions/{action_id}', { params: { path: { action_id: actionId } } })),
      onSuccess: () => done(),
    }),
  }
}
