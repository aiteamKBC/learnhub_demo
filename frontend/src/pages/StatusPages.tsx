import { Compass } from 'lucide-react'
import { useLocation } from 'react-router-dom'

import { Backdrop } from '@/components/art/backdrops'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/misc'
import { Link } from '@/lib/router'

/** `art={false}` inside a workspace layout, which already draws the page's artwork. */
const HOMES: [string, string, string][] = [
  ['/console', '/console', 'Go to the admin console'],
  ['/curriculum', '/curriculum', 'Go to Curriculum'],
  ['/teaching', '/teaching', 'Go to Teaching'],
  ['/people', '/people', 'Go to People'],
  ['/finance', '/finance', 'Go to Finance'],
  ['/support-desk', '/support-desk', 'Go to Support'],
  ['/business', '/business', 'Go to the company overview'],
  ['/studio', '/studio', 'Go to the studio'],
]

export function NotFoundPage({ art = true }: { art?: boolean }) {
  // inside a workspace, "home" is that workspace's own front page
  const { pathname } = useLocation()
  const [, to, label] = HOMES.find(([p]) => pathname.startsWith(p)) ?? ['', '/', 'Go home']
  return (
    <div className="relative isolate">
      {art ? <Backdrop variant="orbit" height={520} /> : null}
    <div className="relative mx-auto max-w-lg px-4 py-20">
      <EmptyState icon={<Compass />} title="Page not found" body="The page you are looking for doesn't exist or has moved." action={<Button asChild><Link to={to}>{label}</Link></Button>} />
    </div>
    </div>
  )
}
