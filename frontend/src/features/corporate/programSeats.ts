/** Program seats for companies (M22): signup, the order being built, checkout, seats,
 * swaps and the line manager view. Company queries are keyed by the org id, so switching
 * company never shows another company's cached data. */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { api, unwrap } from '@/api/client'
import type { components } from '@/api/schema'
import { currentOrgId } from '@/lib/workspace'

type S = components['schemas']
export type SeatSetup = S['SeatSetupOut']
export type SeatCatalogue = S['SeatCatalogueOut']
export type SeatProgram = S['SeatProgramOut']
export type SeatOrder = S['SeatOrderOut']
export type SeatLine = S['SeatLineOut']
export type SeatHolder = S['SeatHolderOut']
export type SeatSwap = S['SeatSwapOut']
export type SeatTeamRow = S['SeatTeamRowOut']
export type DraftLine = S['SeatDraftLineIn']
export type ConsoleSeatSwap = S['ConsoleSeatSwapOut']
export type SeatSlotRow = S['SeatSlotRowOut']

const key = (...parts: unknown[]) => ['program-seats', currentOrgId(), ...parts]

export function useCompanySignup() {
  return useMutation({ mutationFn: (body: S['SeatSignupIn']) => unwrap(api.POST('/api/v1/corporate/program-seats/signup', { body })) })
}

/** M26: a company left in the old setup (nothing paid yet) opens when its owner comes back.
 * The caller refetches `me`, so the workspace guard sees the open company. */
export function useOpenSetup() {
  return useMutation({ mutationFn: () => unwrap(api.POST('/api/v1/corporate/program-seats/open')) })
}

/** The company being set up: its state and the order being built. While a payment is on its
 * way back from Stripe (`poll`), it asks again every few seconds until the webhook has landed. */
export function useSeatSetup(poll = false, enabled = true) {
  return useQuery({
    queryKey: key('setup'),
    queryFn: () => unwrap(api.GET('/api/v1/corporate/program-seats/setup')),
    enabled,
    refetchInterval: (q) => (poll && q.state.data?.onboarding_state !== 'active' ? 3000 : false),
  })
}

export function useSeatCatalogue() {
  return useQuery({ queryKey: key('catalogue'), queryFn: () => unwrap(api.GET('/api/v1/corporate/program-seats/catalogue')), staleTime: 60_000 })
}

export function useSaveDraft() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (lines: DraftLine[]) => unwrap(api.PUT('/api/v1/corporate/program-seats/draft', { body: { lines } })),
    onSuccess: (data) => qc.setQueryData(key('setup'), data),
  })
}

export function useSeatCheckout() {
  return useMutation({ mutationFn: () => unwrap(api.POST('/api/v1/corporate/program-seats/draft/checkout')) })
}

export function useSeatOrders() {
  return useQuery({ queryKey: key('orders'), queryFn: () => unwrap(api.GET('/api/v1/corporate/program-seats/orders')) })
}

export function useSeatHolders(lineId: string | null) {
  return useQuery({
    queryKey: key('holders', lineId),
    queryFn: () => unwrap(api.GET('/api/v1/corporate/program-seats/lines/{line_id}/holders', { params: { path: { line_id: lineId! } } })),
    enabled: !!lineId,
  })
}

export function useSeatSwaps(open = true) {
  return useQuery({ queryKey: key('swaps', open), queryFn: () => unwrap(api.GET('/api/v1/corporate/program-seats/swaps', { params: { query: { open } } })) })
}

export function useSeatTeam(cursor?: string) {
  return useQuery({
    queryKey: key('team', cursor ?? ''),
    queryFn: () => unwrap(api.GET('/api/v1/corporate/program-seats/team', { params: { query: { cursor } } })),
    placeholderData: (prev) => prev,
  })
}

/** A seat changed hands: the line's holders, the seat counts, the swaps and the team. */
function seatsChanged(qc: ReturnType<typeof useQueryClient>) {
  return Promise.all(['holders', 'orders', 'swaps', 'team', 'slots'].map((k) => qc.invalidateQueries({ queryKey: key(k) })))
}

/** M38 (Q-L4): the company's people on live intakes that haven't started, and their weekly slot. */
export function useSeatSlots() {
  return useQuery({ queryKey: key('slots'), queryFn: () => unwrap(api.GET('/api/v1/corporate/program-seats/slots')) })
}

/** The admin picks a slot for one person: the answer is the refreshed list. */
export function useChooseSeatSlot() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: S['SeatSlotIn']) => unwrap(api.POST('/api/v1/corporate/program-seats/slots', { body })),
    onSuccess: (data) => qc.setQueryData(key('slots'), data),
  })
}

export function useGiveSeat() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: S['SeatAllocateIn']) => unwrap(api.POST('/api/v1/corporate/program-seats/allocate', { body })),
    onSuccess: () => seatsChanged(qc),
  })
}

export function useReleaseSeat() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => unwrap(api.POST('/api/v1/corporate/program-seats/allocations/{allocation_id}/release', { params: { path: { allocation_id: id } } })),
    onSuccess: () => seatsChanged(qc),
  })
}

export function useRequestSwap() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ...body }: { id: string } & S['SeatSwapIn']) =>
      unwrap(api.POST('/api/v1/corporate/program-seats/allocations/{allocation_id}/swap', { params: { path: { allocation_id: id } }, body })),
    onSuccess: () => Promise.all(['holders', 'swaps'].map((k) => qc.invalidateQueries({ queryKey: key(k) }))),
  })
}

export function useDecideSwap() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ...body }: { id: string } & S['SeatDecideIn']) =>
      unwrap(api.POST('/api/v1/corporate/program-seats/swaps/{swap_id}/decide', { params: { path: { swap_id: id } }, body })),
    onSuccess: () => Promise.all(['holders', 'swaps'].map((k) => qc.invalidateQueries({ queryKey: key(k) }))),
  })
}

export function useCancelSwap() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => unwrap(api.POST('/api/v1/corporate/program-seats/swaps/{swap_id}/cancel', { params: { path: { swap_id: id } } })),
    onSuccess: () => Promise.all(['holders', 'swaps'].map((k) => qc.invalidateQueries({ queryKey: key(k) }))),
  })
}

// ---------------------------------------------------------------- console (provider step)
export function useConsoleSeatSwaps(waiting: boolean) {
  return useQuery({
    queryKey: ['console', 'seat-swaps', waiting],
    queryFn: () => unwrap(api.GET('/api/v1/console/seat-swaps', { params: { query: { waiting, limit: 100 } } })),
  })
}

export function useConsoleDecideSwap() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ...body }: { id: string } & S['ConsoleSeatSwapDecideIn']) =>
      unwrap(api.POST('/api/v1/console/seat-swaps/{swap_id}/decide', { params: { path: { swap_id: id } }, body })),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['console', 'seat-swaps'] }),
  })
}

// ---------------------------------------------------------------- M24: the setup wizard
export type CompanyProfile = S['SeatCompanyProfileOut']
export type InviteResult = S['SeatInviteResultOut']
export type ChecklistItem = S['SeatChecklistItemOut']

export function useCompanyProfile(enabled = true) {
  return useQuery({ queryKey: key('profile'), queryFn: () => unwrap(api.GET('/api/v1/corporate/program-seats/profile')), enabled })
}

export function useUpdateCompanyProfile() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: S['SeatCompanyProfileIn']) => unwrap(api.PATCH('/api/v1/corporate/program-seats/profile', { body })),
    onSuccess: (data) => qc.setQueryData(key('profile'), data),
  })
}

/** Invite many people, each with an optional seat. Seats held for them show as used on the
 * lines, and the pending invitations list gains them. */
export function useInviteTeam() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (rows: S['SeatInviteRowIn'][]) => unwrap(api.POST('/api/v1/corporate/program-seats/invite-team', { body: { rows } })),
    onSuccess: () =>
      Promise.all([
        seatsChanged(qc),
        qc.invalidateQueries({ queryKey: key('checklist') }),
        qc.invalidateQueries({ queryKey: ['org', 'invites'] }),
        qc.invalidateQueries({ queryKey: ['org', 'people'] }),
      ]),
  })
}

/** Out of seats: more seats for an item already bought. Returns Stripe's page to pay on. */
export function useTopUp() {
  return useMutation({
    mutationFn: ({ lineId, seats, back = 'seats' }: { lineId: string; seats: number; back?: 'seats' | 'setup' }) =>
      unwrap(api.POST('/api/v1/corporate/program-seats/lines/{line_id}/top-up', { params: { path: { line_id: lineId } }, body: { seats, back } })),
  })
}

export function useSetupChecklist(enabled = true) {
  return useQuery({ queryKey: key('checklist'), queryFn: () => unwrap(api.GET('/api/v1/corporate/program-seats/checklist')), enabled })
}

// ---------------------------------------------------------------- private intakes (M40)
export type SeatIntakeRequests = S['SeatIntakeRequestsOut']
export type SeatIntakeRequest = S['SeatIntakeRequestOut']

const INTAKES = '/api/v1/corporate/program-seats/intake-requests' as const

/** The company's own-intake requests and the live programmes it can ask for. While a card
 * payment is on its way back from Stripe (`poll`), it asks again every few seconds, for a
 * minute at most (a payment that failed its checks never lands). */
export function useIntakeRequests(poll = false) {
  return useQuery({
    queryKey: key('intake-requests'),
    queryFn: () => unwrap(api.GET(INTAKES)),
    refetchInterval: (q) => (poll && q.state.dataUpdateCount < 20 && q.state.data?.items.some((r) => r.status === 'accepted' && r.pay_by === 'card') ? 3000 : false),
  })
}

/** Every change returns the whole list, so it replaces the cache; a paid one also changes the orders. */
function useIntakeMutation<V>(fn: (v: V) => Promise<SeatIntakeRequests>) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: fn,
    onSuccess: (data) => {
      qc.setQueryData(key('intake-requests'), data)
      void qc.invalidateQueries({ queryKey: key('orders') })
    },
  })
}

export function useRequestIntake() {
  return useIntakeMutation((body: S['SeatIntakeRequestIn']) => unwrap(api.POST(INTAKES, { body })))
}

export function useWithdrawIntake() {
  return useIntakeMutation((id: string) => unwrap(api.POST(`${INTAKES}/{request_id}/withdraw`, { params: { path: { request_id: id } } })))
}

export function useDeclineIntakeQuote() {
  return useIntakeMutation((id: string) => unwrap(api.POST(`${INTAKES}/{request_id}/decline`, { params: { path: { request_id: id } } })))
}

/** `quoted_at` is the quote on screen: a newer one from staff is refused, never accepted unseen. */
export function useAcceptIntakeQuote() {
  return useIntakeMutation(({ id, ...body }: { id: string } & S['SeatIntakeAcceptIn']) =>
    unwrap(api.POST(`${INTAKES}/{request_id}/accept`, { params: { path: { request_id: id } }, body })),
  )
}

export function useSendIntakeInvoice() {
  return useIntakeMutation((id: string) => unwrap(api.POST(`${INTAKES}/{request_id}/send-invoice`, { params: { path: { request_id: id } } })))
}

export function usePayIntakeQuote() {
  return useMutation({ mutationFn: (id: string) => unwrap(api.POST(`${INTAKES}/{request_id}/pay`, { params: { path: { request_id: id } } })) })
}
