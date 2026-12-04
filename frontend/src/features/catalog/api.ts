import { keepPreviousData, queryOptions, useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { api, unwrap } from '@/api/client'
import { queryClient } from '@/api/queryClient'
import { currencyNow, useCurrency } from '@/lib/currency'

export type CourseFilters = { q?: string; category?: string; level?: string; price?: 'free' | 'paid'; rating?: number; sort?: string; limit?: number }

export function useCategories() {
  return useQuery({ queryKey: ['categories'], queryFn: () => unwrap(api.GET('/api/v1/catalog/categories')), staleTime: 10 * 60_000 })
}

/** Instant search: the top few published courses for what the visitor is typing (2+ characters). */
export function useSearchSuggestions(q: string) {
  const { code } = useCurrency()
  return useQuery({
    queryKey: ['course-suggest', q, code],
    queryFn: () => unwrap(api.GET('/api/v1/catalog/courses', { params: { query: { q, limit: 5, currency: code } } })),
    enabled: q.length >= 2,
    staleTime: 60_000,
    placeholderData: keepPreviousData,
  })
}

export function useCourses(filters: CourseFilters = {}) {
  const { code } = useCurrency()
  return useQuery({
    queryKey: ['courses', filters, code],
    queryFn: () => unwrap(api.GET('/api/v1/catalog/courses', { params: { query: { ...filters, currency: code } } })),
    placeholderData: keepPreviousData,
  })
}

/** Catalogue pages, loaded 24 at a time with the server's cursor. */
export function useCourseFeed(filters: CourseFilters) {
  const { code } = useCurrency()
  return useInfiniteQuery({
    queryKey: ['courses', 'feed', filters, code],
    queryFn: ({ pageParam }) => unwrap(api.GET('/api/v1/catalog/courses', { params: { query: { ...filters, currency: code, cursor: pageParam, limit: 24 } } })),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.next_cursor ?? undefined,
    placeholderData: keepPreviousData,
  })
}

const courseQuery = (slug: string, code: string | undefined) =>
  queryOptions({ queryKey: ['course', slug, code], queryFn: () => unwrap(api.GET('/api/v1/catalog/courses/{slug}', { params: { path: { slug }, query: { currency: code } } })) })

export function useCourse(slug: string) {
  const { code } = useCurrency()
  return useQuery(courseQuery(slug, code))
}

/** Load a course page's details early (a course link was pointed at: lib/preload.ts). */
export function prefetchCourse(slug: string) {
  void queryClient.prefetchQuery(courseQuery(slug, currencyNow()))
}

export function usePreview(slug: string, key: string | null) {
  return useQuery({
    queryKey: ['preview', slug, key],
    queryFn: () => unwrap(api.GET('/api/v1/catalog/courses/{slug}/preview/{lecture_key}', { params: { path: { slug, lecture_key: key! } } })),
    enabled: !!key,
    staleTime: 60 * 60_000, // signed links last 2 hours
  })
}

export function useReviews(courseId: string) {
  return useInfiniteQuery({
    queryKey: ['reviews', courseId],
    queryFn: ({ pageParam }) => unwrap(api.GET('/api/v1/engagement/courses/{course_id}/reviews', { params: { path: { course_id: courseId }, query: { cursor: pageParam, limit: 6 } } })),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.next_cursor ?? undefined,
  })
}

export function usePlans() {
  const { code } = useCurrency()
  return useQuery({ queryKey: ['plans', code], queryFn: () => unwrap(api.GET('/api/v1/commerce/plans', { params: { query: { currency: code } } })), staleTime: 10 * 60_000 })
}

export type CourseCardData = NonNullable<ReturnType<typeof useCourses>['data']>['items'][number]

// ---------------------------------------------------------------- live intakes interest list (M37)
/** "Tell me about the next intake". Signed in: no body needed. The answer is always the same. */
export function useJoinInterest(programId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: { email?: string | null; consent: boolean }) => unwrap(api.POST('/api/v1/catalog/programs/{program_id}/interest', { params: { path: { program_id: programId } }, body })),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['interest-me', programId] }),
  })
}

/** Whether the signed-in person is on this programme's interest list (signed-in only). */
export function useInterestStatus(programId: string, enabled: boolean) {
  return useQuery({
    queryKey: ['interest-me', programId],
    queryFn: () => unwrap(api.GET('/api/v1/catalog/programs/{program_id}/interest/me', { params: { path: { program_id: programId } } })),
    enabled,
  })
}

/** "Stop telling me": the signed-in person leaves the list. */
export function useLeaveInterest(programId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: () => unwrap(api.DELETE('/api/v1/catalog/programs/{program_id}/interest', { params: { path: { program_id: programId } } })),
    onSuccess: () => qc.setQueryData(['interest-me', programId], { on_list: false }),
  })
}

/** What an unsubscribe link points at (looking changes nothing). */
export function useInterestLink(token: string) {
  return useQuery({
    queryKey: ['interest-link', token],
    queryFn: () => unwrap(api.GET('/api/v1/catalog/interest/unsubscribe', { params: { query: { token } } })),
    enabled: !!token,
    retry: false,
  })
}

export function useUnsubscribeInterest(token: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: () => unwrap(api.POST('/api/v1/catalog/interest/unsubscribe', { params: { query: { token } } })),
    onSuccess: (data) => qc.setQueryData(['interest-link', token], { ...data, found: false }),
  })
}

// ---------------------------------------------------------------- my live place (M38)
const PERSONAL = { 'X-Org-Id': '' } // a personal live place, whichever space is selected

/** The signed-in learner's live intake and weekly slot on a programme (null: no live place). */
export function useMyLivePlace(programId: string) {
  return useQuery({
    queryKey: ['live-place', programId],
    queryFn: () => unwrap(api.GET('/api/v1/corporate/intakes/programs/{program_id}', { params: { path: { program_id: programId } }, headers: PERSONAL })),
  })
}

/** Slot and intake changes move the learner's group and cohort: the place, the course page
 * (program_access, intakes' places left) and the player's live schedule change. */
function useLivePlaceChange<T>(programId: string, fn: (body: T) => Promise<unknown>) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: fn,
    onSuccess: (data) => {
      qc.setQueryData(['live-place', programId], data)
      qc.invalidateQueries({ predicate: (q) => ['course', 'player', 'my-courses', 'live'].includes(String(q.queryKey[0])) })
    },
  })
}

export function useChooseMySlot(programId: string) {
  return useLivePlaceChange(programId, (groupId: string) =>
    unwrap(api.POST('/api/v1/corporate/intakes/programs/{program_id}/slot', { params: { path: { program_id: programId } }, body: { group_id: groupId }, headers: PERSONAL })),
  )
}

export function useMoveIntake(programId: string) {
  return useLivePlaceChange(programId, (body: { cohort_id: string; group_id?: string | null }) =>
    unwrap(api.POST('/api/v1/corporate/intakes/programs/{program_id}/move', { params: { path: { program_id: programId } }, body, headers: PERSONAL })),
  )
}
