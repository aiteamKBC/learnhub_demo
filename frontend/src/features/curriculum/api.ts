import { keepPreviousData, useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { api, unwrap } from '@/api/client'

// Curriculum Home and Programmes and courses (M30). Keys start with ['console', 'curriculum', …].
// Programmes and courses change through the builder and the programme pages; those mutations
// invalidate ['console', 'curriculum'] too (features/programs/api.ts, features/studio/api.ts).

export type CatalogueFilters = { q?: string; kind?: '' | 'program' | 'course'; status?: '' | 'draft' | 'in_review' | 'published' | 'unlisted' | 'archived'; price?: '' | 'free' }

const clean = <T extends Record<string, unknown>>(o: T) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== '' && v !== undefined)) as Partial<T>
const fetchCatalogue = (f: CatalogueFilters, cursor?: string) => unwrap(api.GET('/api/v1/console/curriculum/catalogue', { params: { query: { ...clean(f), cursor, limit: 25 } } }))
export type CatalogueRow = Awaited<ReturnType<typeof fetchCatalogue>>['items'][number]
const fetchHome = () => unwrap(api.GET('/api/v1/console/curriculum/home'))
export type CurriculumHome = Awaited<ReturnType<typeof fetchHome>>
export type AttentionLine = CurriculumHome['attention'][number]

export function useCurriculumHome() {
  return useQuery({ queryKey: ['console', 'curriculum', 'home'], queryFn: fetchHome })
}

export function useCatalogue(f: CatalogueFilters) {
  return useInfiniteQuery({
    queryKey: ['console', 'curriculum', 'catalogue', f],
    queryFn: ({ pageParam }) => fetchCatalogue(f, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.next_cursor ?? undefined,
    placeholderData: keepPreviousData,
  })
}

// ---------------------------------------------------------------- Delivery hub (M31)
// Keys: ['console', 'curriculum', 'delivery', …], so every cohort, group and session mutation that
// already invalidates ['console', 'curriculum'] refreshes the hub too.
const DK = ['console', 'curriculum', 'delivery'] as const

const fetchOverview = () => unwrap(api.GET('/api/v1/console/delivery/overview'))
export type DeliveryOverview = Awaited<ReturnType<typeof fetchOverview>>
export function useDeliveryOverview() {
  return useQuery({ queryKey: [...DK, 'overview'], queryFn: fetchOverview })
}

export type DeliveryCohortFilters = { q?: string; status?: '' | 'current' | 'planned' | 'open' | 'running' | 'finished' | 'cancelled'; programme_id?: string }
const fetchCohorts = (f: DeliveryCohortFilters, cursor?: string) => unwrap(api.GET('/api/v1/console/delivery/cohorts', { params: { query: { ...clean(f), cursor, limit: 30 } } }))
export type DeliveryCohortRow = Awaited<ReturnType<typeof fetchCohorts>>['items'][number]
export function useDeliveryCohorts(f: DeliveryCohortFilters) {
  return useInfiniteQuery({
    queryKey: [...DK, 'cohorts', f],
    queryFn: ({ pageParam }) => fetchCohorts(f, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.next_cursor ?? undefined,
    placeholderData: keepPreviousData,
  })
}

export type DeliveryGroupFilters = { q?: string; flag?: '' | 'needs_tutor' | 'full'; cohort_id?: string; programme_id?: string; tutor_id?: string }
const fetchGroups = (f: DeliveryGroupFilters, cursor?: string, limit = 50) => unwrap(api.GET('/api/v1/console/delivery/groups', { params: { query: { ...clean(f), cursor, limit } } }))
export type DeliveryGroupRow = Awaited<ReturnType<typeof fetchGroups>>['items'][number]
export function useDeliveryGroups(f: DeliveryGroupFilters) {
  return useInfiniteQuery({
    queryKey: [...DK, 'groups', f],
    queryFn: ({ pageParam }) => fetchGroups(f, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.next_cursor ?? undefined,
    placeholderData: keepPreviousData,
  })
}

const fetchCalendar = (start: string, end: string, cohort_id?: string, tutor_id?: string) =>
  unwrap(api.GET('/api/v1/console/delivery/calendar', { params: { query: { start, end, ...clean({ cohort_id, tutor_id }) } } }))
export type DeliveryCalendar = Awaited<ReturnType<typeof fetchCalendar>>
export type DeliveryEvent = DeliveryCalendar['events'][number]
export type DeliveryDayOff = DeliveryCalendar['days_off'][number]
export function useDeliveryCalendar(start: string, end: string, cohortId?: string, tutorId?: string) {
  return useQuery({
    queryKey: [...DK, 'calendar', start, end, cohortId ?? '', tutorId ?? ''],
    queryFn: () => fetchCalendar(start, end, cohortId, tutorId),
    placeholderData: keepPreviousData,
  })
}

export type UnplacedFilters = { q?: string; programme_id?: string }
const fetchUnplaced = (f: UnplacedFilters, cursor?: string) => unwrap(api.GET('/api/v1/console/delivery/placement', { params: { query: { ...clean(f), cursor, limit: 50 } } }))
export type UnplacedRow = Awaited<ReturnType<typeof fetchUnplaced>>['items'][number]
export function useUnplaced(f: UnplacedFilters) {
  return useInfiniteQuery({
    queryKey: [...DK, 'unplaced', f],
    queryFn: ({ pageParam }) => fetchUnplaced(f, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.next_cursor ?? undefined,
    placeholderData: keepPreviousData,
  })
}

/** Placing or moving learners changes group sizes everywhere: the hub, cohort pages and
 * group member lists. */
export function usePlaceLearners() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: { group_id: string; enrollment_ids: string[] }) => unwrap(api.POST('/api/v1/console/delivery/placement', { body })),
    onSuccess: () => Promise.all([qc.invalidateQueries({ queryKey: ['console', 'curriculum'] }), qc.invalidateQueries({ queryKey: ['console', 'programs'] })]),
  })
}

/** Assigning a tutor from the board (the cohort page's own group update). */
export function useAssignTutor() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (v: { groupId: string; tutorId: string | null }) =>
      unwrap(api.PATCH('/api/v1/console/program-groups/{group_id}', { params: { path: { group_id: v.groupId } }, body: { tutor_id: v.tutorId } })),
    onSuccess: () => Promise.all([qc.invalidateQueries({ queryKey: ['console', 'curriculum'] }), qc.invalidateQueries({ queryKey: ['console', 'programs'] })]),
  })
}

/** Groups to pick from (placement): up to 200 current groups, optionally of one programme. */
export function useGroupOptions(programmeId?: string, { enabled = true }: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: [...DK, 'groups', 'options', programmeId ?? ''],
    queryFn: () => fetchGroups({ programme_id: programmeId }, undefined, 200),
    enabled,
  })
}
