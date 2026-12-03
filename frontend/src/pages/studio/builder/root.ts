import { useLocation } from 'react-router-dom'

/** The course builder opens in two areas (M28): the Instructor studio for marketplace and company
 * courses, and Curriculum for the provider's own courses and programmes. Its tab links and "back"
 * link stay in the area it was opened from. */
export function useBuilderRoot(): { root: string; back: string; backLabel: string } {
  const { pathname } = useLocation()
  return pathname.startsWith('/curriculum/')
    ? { root: '/curriculum/build', back: '/curriculum/courses', backLabel: 'Back to courses' }
    : { root: '/studio/courses', back: '/studio/courses', backLabel: 'Back to my courses' }
}
