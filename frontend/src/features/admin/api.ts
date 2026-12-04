import { useQuery } from '@tanstack/react-query'

import { api, unwrap } from '@/api/client'

// Admin console › Home and Integrations (M35). Read only; the server caches each outside check
// for a minute, so polling once a minute is cheap.
const fetchIntegrations = () => unwrap(api.GET('/api/v1/console/admin/integrations'))
export type Integrations = Awaited<ReturnType<typeof fetchIntegrations>>
export function useIntegrations() {
  return useQuery({ queryKey: ['console', 'admin', 'integrations'], queryFn: fetchIntegrations, refetchInterval: 60_000 })
}

/** The latest audit entries for the Admin home (the Audit log page has the filters). */
export function useRecentAudit(limit = 8) {
  return useQuery({
    queryKey: ['console', 'audit', 'recent', limit],
    queryFn: () => unwrap(api.GET('/api/v1/console/audit', { params: { query: { limit } } })),
  })
}
