import { keepPreviousData, useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { api, unwrap } from '@/api/client'
import type { components } from '@/api/schema'

// Teaching (M32): a tutor's own groups. Keys: ['console', 'teaching', …]. Session, attendance and
// recording changes go through features/programs (keys under ['console', 'programs']), so those
// mutations also refresh ['console', 'teaching'] (see usePlanDone in features/programs/api.ts).
const K = ['console', 'teaching'] as const

const fetchToday = () => unwrap(api.GET('/api/v1/console/teaching/today'))
export type TeachingToday = Awaited<ReturnType<typeof fetchToday>>
export type TeachingSession = TeachingToday['today'][number]
export function useTeachingToday() {
  return useQuery({ queryKey: [...K, 'today'], queryFn: fetchToday })
}

export function useTeachingGroup(id?: string) {
  return useQuery({
    queryKey: [...K, 'group', id],
    queryFn: () => unwrap(api.GET('/api/v1/console/teaching/groups/{group_id}', { params: { path: { group_id: id! } } })),
    enabled: !!id,
  })
}

const fetchLearners = (id: string, cursor?: string) => unwrap(api.GET('/api/v1/console/teaching/groups/{group_id}/learners', { params: { path: { group_id: id }, query: { cursor } } }))
export type TeachingLearner = Awaited<ReturnType<typeof fetchLearners>>['items'][number]
export function useTeachingLearners(id?: string) {
  return useInfiniteQuery({
    queryKey: [...K, 'learners', id],
    queryFn: ({ pageParam }) => fetchLearners(id!, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.next_cursor ?? undefined,
    enabled: !!id,
  })
}

export function useMessageGroup(groupId: string) {
  return useMutation({
    mutationFn: (body: { title: string; message: string; key: string }) => unwrap(api.POST('/api/v1/console/teaching/groups/{group_id}/message', { params: { path: { group_id: groupId } }, body })),
  })
}

export function useTeachingCalendar(start: string, end: string, groupId?: string) {
  return useQuery({
    queryKey: [...K, 'calendar', start, end, groupId ?? ''],
    queryFn: () => unwrap(api.GET('/api/v1/console/teaching/calendar', { params: { query: { start, end, group_id: groupId || undefined } } })),
    placeholderData: keepPreviousData,
  })
}

type PastKind = 'registers' | 'recordings'
const fetchPast = (kind: PastKind, state: string, cursor?: string) =>
  kind === 'registers'
    ? unwrap(api.GET('/api/v1/console/teaching/registers', { params: { query: { state, cursor } } }))
    : unwrap(api.GET('/api/v1/console/teaching/recordings', { params: { query: { state, cursor } } }))
export function useTeachingPast(kind: PastKind, state: string) {
  return useInfiniteQuery({
    queryKey: [...K, kind, state],
    queryFn: ({ pageParam }) => fetchPast(kind, state, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.next_cursor ?? undefined,
    placeholderData: keepPreviousData,
  })
}

// ---------------------------------------------------------------- marking (same shapes as the studio's)
export function useTeachingMarking() {
  return useQuery({ queryKey: [...K, 'marking'], queryFn: () => unwrap(api.GET('/api/v1/console/teaching/marking')) })
}

/** A mark can complete a lecture (progress on the group page) and empties the queue; someone who also
 * teaches in the studio sees the same hand-in there. */
const markingDone = (qc: ReturnType<typeof useQueryClient>) => Promise.all([qc.invalidateQueries({ queryKey: K }), qc.invalidateQueries({ queryKey: ['studio', 'grading'] })])

export function useTeachingGradeSubmission() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (v: { submissionId: string; body: components['schemas']['GradeIn'] }) =>
      unwrap(api.POST('/api/v1/console/teaching/marking/submissions/{submission_id}/grade', { params: { path: { submission_id: v.submissionId } }, body: v.body })),
    onSuccess: () => markingDone(qc),
  })
}

export function useTeachingGradeEssay() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (v: { attemptId: string; body: components['schemas']['EssayGradeIn'] }) =>
      unwrap(api.POST('/api/v1/console/teaching/marking/attempts/{attempt_id}/grade', { params: { path: { attempt_id: v.attemptId } }, body: v.body })),
    onSuccess: () => markingDone(qc),
  })
}

export function teachingFileUrl(fileId: string) {
  return unwrap(api.GET('/api/v1/console/teaching/marking/files/{file_id}', { params: { path: { file_id: fileId } } }))
}
