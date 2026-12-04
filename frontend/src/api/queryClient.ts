import { MutationCache, QueryClient } from '@tanstack/react-query'

import { ApiError } from './client'

export const queryClient: QueryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      refetchOnWindowFocus: false,
      // never retry what the server refused on purpose (401/403/404/422)
      retry: (failures, err) => !(err instanceof ApiError && err.status < 500) && failures < 2,
    },
  },
  // Menu badges (console, company and studio "nav-counts") count work waiting. Any change
  // can move them (marking, deciding a swap, sending an invite…), so after every successful
  // change the badges on screen load again at once instead of waiting for the next minute.
  mutationCache: new MutationCache({
    // Curriculum Home (M30) and Teaching's Today (M32) show the same waiting queues as the badges
    onSuccess: () => void queryClient.invalidateQueries({ predicate: (q) => q.queryKey[1] === 'nav-counts' || (q.queryKey[1] === 'curriculum' && q.queryKey[2] === 'home') || (q.queryKey[1] === 'teaching' && q.queryKey[2] === 'today') }),
  }),
})
