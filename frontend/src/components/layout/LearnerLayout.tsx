import { PlayCircle } from 'lucide-react'
import { useMemo } from 'react'
import { Outlet, useLocation } from 'react-router-dom'

import { Backdrop } from '@/components/art/backdrops'
import { useNavWho } from '@/features/identity/nav-access'
import { learnerNav } from '@/features/learning/nav'
import { useRecentCourses } from '@/features/learning/recent'
import { cn } from '@/lib/cn'
import { findActive, visibleNav } from '@/lib/nav'
import { usePageArt } from '@/lib/page-art'
import { Link } from '@/lib/router'

import { NavTabs } from './NavTabs'

/** "Continue: <lesson>" above the menu: the course used last, opened where it was left. */
function ContinueCard() {
  const { data } = useRecentCourses()
  const c = data?.items.find((i) => i.status === 'active' && i.last_lecture_key)
  if (!c) return null
  return (
    <Link to={`/learn/${c.slug}`} className="group mb-1 flex animate-reveal items-start gap-3 rounded-lg border border-border bg-surface p-3 shadow-sm transition-shadow duration-150 hover:shadow">
      <PlayCircle className="mt-0.5 size-5 shrink-0 text-primary transition-transform duration-200 group-hover:scale-110 motion-reduce:transition-none" aria-hidden />
      <span className="min-w-0">
        <span className="block text-xs font-medium text-subtle">Continue</span>
        <span className="line-clamp-2 text-sm font-medium text-text">{c.last_lecture_title ?? c.title}</span>
        {c.last_lecture_title ? <span className="line-clamp-1 text-xs text-muted">{c.title}</span> : null}
      </span>
    </Link>
  )
}

/** The learner's own area, inside the public header: light sidebar from tablet width up (as
 * in the mockups); on phones the bottom bar and the Account page take over. The links come
 * from features/learning/nav.ts. */
export function LearnerLayout() {
  const art = usePageArt('path')
  const who = useNavWho()
  const groups = useMemo(() => visibleNav(learnerNav, who), [who])
  const { pathname } = useLocation()
  const active = findActive(groups, pathname)
  return (
    <div className="relative isolate">
      <Backdrop key={art} variant={art} height={420} className="animate-fade-in" />
      <div className="page-width relative flex gap-8 px-4 py-6 sm:px-6 lg:py-8">
        <aside className="hidden w-56 shrink-0 md:block">
          <nav aria-label="My learning" className="sticky top-24 grid gap-4">
            <ContinueCard />
            {groups.map((g) => (
              <div key={g.title}>
                {g.title ? <p className="px-3 pb-1.5 text-xs font-medium text-subtle">{g.title}</p> : null}
                <ul className="grid gap-0.5">
                  {g.entries.map((e) => {
                    const on = active?.entry === e
                    return (
                      <li key={e.label}>
                        <Link
                          to={e.to}
                          aria-current={on ? 'page' : undefined}
                          className={cn('flex h-10 items-center gap-3 rounded-md px-3 text-sm font-medium transition-colors duration-150', on ? 'bg-primary-soft text-primary-soft-text' : 'text-muted hover:bg-surface-2 hover:text-text')}
                        >
                          {e.Icon ? <e.Icon className="size-[18px] shrink-0" aria-hidden /> : null}
                          <span className="min-w-0 truncate">{e.label}</span>
                        </Link>
                      </li>
                    )
                  })}
                </ul>
              </div>
            ))}
          </nav>
        </aside>
        <div className="min-w-0 flex-1">
          {active?.exact && active.entry.children ? <NavTabs entry={active.entry} /> : null}
          <Outlet />
        </div>
      </div>
    </div>
  )
}
