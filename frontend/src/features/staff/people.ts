import { keepPreviousData, useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { api, unwrap } from '@/api/client'

// People area (M29): the home cards and People > Staff. Keys start with ['console', 'people', 'staff' | 'overview'].

export type StaffFilters = { q?: string; status?: '' | 'active' | 'suspended'; role?: string; no_role?: boolean }

const clean = <T extends Record<string, unknown>>(o: T) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== '' && v !== undefined)) as Partial<T>
const fetchStaff = (f: StaffFilters, cursor?: string) => unwrap(api.GET('/api/v1/console/people/staff', { params: { query: { ...clean(f), cursor, limit: 25 } } }))
export type StaffMember = Awaited<ReturnType<typeof fetchStaff>>['items'][number]
const fetchInvites = () => unwrap(api.GET('/api/v1/console/people/staff/invites'))
export type StaffInvite = Awaited<ReturnType<typeof fetchInvites>>[number]
const fetchOptions = () => unwrap(api.GET('/api/v1/console/people/staff/options'))
export type StaffOptions = Awaited<ReturnType<typeof fetchOptions>>

const staffKey = ['console', 'people', 'staff']
const invitesKey = [...staffKey, 'invites']

export function usePeopleOverview() {
  return useQuery({ queryKey: ['console', 'people', 'overview'], queryFn: () => unwrap(api.GET('/api/v1/console/people/overview')) })
}

export function useStaffOptions() {
  return useQuery({ queryKey: [...staffKey, 'options'], queryFn: fetchOptions, staleTime: 60_000 })
}

export function useStaffList(f: StaffFilters) {
  return useInfiniteQuery({
    queryKey: [...staffKey, 'list', f],
    queryFn: ({ pageParam }) => fetchStaff(f, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.next_cursor ?? undefined,
    placeholderData: keepPreviousData,
  })
}

export function useStaffInvites() {
  return useQuery({ queryKey: invitesKey, queryFn: fetchInvites })
}

/** Staff changed: the staff list, the home cards and the roles page member counts. The person's
 * own /me changes only when they edit themselves (their main area), so refresh it too. */
function useStaffChanged() {
  const qc = useQueryClient()
  return () => {
    void qc.invalidateQueries({ queryKey: staffKey })
    void qc.invalidateQueries({ queryKey: ['console', 'people', 'overview'] })
    void qc.invalidateQueries({ queryKey: ['console', 'roles'] })
    void qc.invalidateQueries({ queryKey: ['me'] })
  }
}

export function useInviteStaff() {
  const changed = useStaffChanged()
  return useMutation({
    mutationFn: (body: { emails: string[]; name: string; job_title: string; role_ids: string[]; main_area: string }) => unwrap(api.POST('/api/v1/console/people/staff/invites', { body })),
    onSuccess: changed,
  })
}

export function useResendStaffInvite() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => unwrap(api.POST('/api/v1/console/people/staff/invites/{invite_id}/resend', { params: { path: { invite_id: id } } })),
    onSuccess: () => void qc.invalidateQueries({ queryKey: invitesKey }),
  })
}

export function useCancelStaffInvite() {
  const changed = useStaffChanged()
  return useMutation({
    mutationFn: (id: string) => unwrap(api.POST('/api/v1/console/people/staff/invites/{invite_id}/cancel', { params: { path: { invite_id: id } } })),
    onSuccess: changed,
  })
}

export function useUpdateStaff() {
  const changed = useStaffChanged()
  return useMutation({
    mutationFn: ({ id, ...body }: { id: string; role_ids?: string[]; main_area?: string; job_title?: string }) =>
      unwrap(api.PATCH('/api/v1/console/people/staff/{user_id}', { params: { path: { user_id: id } }, body })),
    onSuccess: changed,
  })
}

export function useSuspendStaff() {
  const changed = useStaffChanged()
  return useMutation({
    mutationFn: (id: string) => unwrap(api.POST('/api/v1/console/people/staff/{user_id}/suspend', { params: { path: { user_id: id } } })),
    onSuccess: changed,
  })
}

export function useReactivateStaff() {
  const changed = useStaffChanged()
  return useMutation({
    mutationFn: (id: string) => unwrap(api.POST('/api/v1/console/people/staff/{user_id}/reactivate', { params: { path: { user_id: id } } })),
    onSuccess: changed,
  })
}

// ---------------------------------------------------------------- accepting (/staff/invite/:token)
export function useStaffInvitePreview(token: string) {
  return useQuery({
    queryKey: ['staff-invite', token],
    queryFn: () => unwrap(api.GET('/api/v1/identity/staff-invites/preview', { params: { query: { token } } })),
    enabled: !!token,
    retry: false,
  })
}

/** Accepting makes the signed-in person staff with new roles: their profile (['me']) changes. */
export function useAcceptStaffInvite() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (token: string) => unwrap(api.POST('/api/v1/identity/staff-invites/accept', { body: { token } })),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['me'] }),
  })
}
