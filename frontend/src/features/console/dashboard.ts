import { useQuery } from '@tanstack/react-query'

import { api, unwrap } from '@/api/client'

// Platform health (mockup 26's status grid): the Admin console home and Integrations (M35). The
// old dashboard's money moved to the Finance overview (features/finance/api.ts).

const fetchHealth = () => unwrap(api.GET('/api/v1/console/health'))
export type ConsoleHealth = Awaited<ReturnType<typeof fetchHealth>>

/** Health tiles: the server caches outside checks for 60 s, so polling once a minute is cheap. */
export function useConsoleHealth() {
  return useQuery({ queryKey: ['console', 'dashboard', 'health'], queryFn: fetchHealth, refetchInterval: 60_000 })
}
