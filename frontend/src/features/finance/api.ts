import { keepPreviousData, useInfiniteQuery, useQuery } from '@tanstack/react-query'

import { api, unwrap } from '@/api/client'
import type { RangeQuery } from '@/features/console/ui'

// Finance › Overview, Company billing and Monthly plans (M35, docs/milestones/M35-finance-support.md).
// Read only: every change happens on its own page (Payouts, Company packages, Refunds and
// departures), and those pages' mutations refresh ['console', …], which these keys sit under.
const FK = ['console', 'finance'] as const

export type CompanyOrderFilters = { state?: '' | 'paid' | 'pending' | 'refunded' | 'expired'; kind?: '' | 'package' | 'programme' }
export type CompanyInstalmentFilters = { state?: '' | 'upcoming' | 'overdue' | 'failed' | 'paid' }
export type CompanyRefundFilters = { state?: '' | 'to_refund' | 'to_review' | 'refunded' | 'rejected' }
export type MonthlyPlanFilters = { status?: '' | 'pending' | 'active' | 'past_due' | 'completed' | 'cancelled' }

const clean = <T extends Record<string, unknown>>(o: T) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== '' && v !== undefined)) as Partial<T>

const fetchOverview = (r: RangeQuery) => unwrap(api.GET('/api/v1/console/finance/overview', { params: { query: r } }))
export type FinanceOverview = Awaited<ReturnType<typeof fetchOverview>>
export function useFinanceOverview(r: RangeQuery) {
  return useQuery({
    queryKey: [...FK, 'overview', r],
    queryFn: () => fetchOverview(r),
    enabled: r.range !== 'custom' || Boolean(r.start && r.end),
    placeholderData: (prev) => prev,
  })
}

export function useCompanyBilling() {
  return useQuery({ queryKey: [...FK, 'company-billing'], queryFn: () => unwrap(api.GET('/api/v1/console/finance/company-billing')) })
}

const fetchOrders = (f: CompanyOrderFilters, cursor?: string) => unwrap(api.GET('/api/v1/console/finance/company-orders', { params: { query: { ...clean(f), cursor, limit: 25 } } }))
export type CompanyOrderRow = Awaited<ReturnType<typeof fetchOrders>>['items'][number]
export function useCompanyOrders(f: CompanyOrderFilters) {
  return useInfiniteQuery({
    queryKey: [...FK, 'company-orders', f],
    queryFn: ({ pageParam }) => fetchOrders(f, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.next_cursor ?? undefined,
    placeholderData: keepPreviousData,
  })
}

const fetchInstalments = (f: CompanyInstalmentFilters, cursor?: string) => unwrap(api.GET('/api/v1/console/finance/company-instalments', { params: { query: { ...clean(f), cursor, limit: 25 } } }))
export type CompanyInstalmentRow = Awaited<ReturnType<typeof fetchInstalments>>['items'][number]
export function useCompanyInstalments(f: CompanyInstalmentFilters) {
  return useInfiniteQuery({
    queryKey: [...FK, 'company-instalments', f],
    queryFn: ({ pageParam }) => fetchInstalments(f, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.next_cursor ?? undefined,
    placeholderData: keepPreviousData,
  })
}

const fetchRefunds = (f: CompanyRefundFilters, cursor?: string) => unwrap(api.GET('/api/v1/console/finance/company-refunds', { params: { query: { ...clean(f), cursor, limit: 25 } } }))
export type CompanyRefundRow = Awaited<ReturnType<typeof fetchRefunds>>['items'][number]
export function useCompanyRefunds(f: CompanyRefundFilters) {
  return useInfiniteQuery({
    queryKey: [...FK, 'company-refunds', f],
    queryFn: ({ pageParam }) => fetchRefunds(f, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.next_cursor ?? undefined,
    placeholderData: keepPreviousData,
  })
}

const fetchPlans = (f: MonthlyPlanFilters, cursor?: string) => unwrap(api.GET('/api/v1/console/finance/monthly-plans', { params: { query: { ...clean(f), cursor, limit: 25 } } }))
export type MonthlyPlanRow = Awaited<ReturnType<typeof fetchPlans>>['items'][number]
export function useMonthlyPlans(f: MonthlyPlanFilters) {
  return useInfiniteQuery({
    queryKey: [...FK, 'monthly-plans', f],
    queryFn: ({ pageParam }) => fetchPlans(f, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.next_cursor ?? undefined,
    placeholderData: keepPreviousData,
  })
}
