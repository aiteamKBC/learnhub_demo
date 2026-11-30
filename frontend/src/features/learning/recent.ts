import { useQuery } from '@tanstack/react-query'

import { api, unwrap } from '@/api/client'

/** The learner's six most recently used courses (for search and "Continue"). Kept apart from
 * ./api so the marketplace header doesn't load the player's code. Its key starts with
 * 'my-courses', so everything that refreshes My learning refreshes this too. */
export function useRecentCourses(enabled = true) {
  return useQuery({
    queryKey: ['my-courses', 'recent'],
    queryFn: () => unwrap(api.GET('/api/v1/learning/my/courses', { params: { query: { limit: 6 } } })),
    enabled,
    staleTime: 60_000,
  })
}
