import { ArrowRight, ArrowUpRight, Play } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'

import { Backdrop } from '@/components/art/backdrops'
import { Progress } from '@/components/ui/progress'
import { useMe } from '@/features/identity/auth'
import { useNavWho } from '@/features/identity/nav-access'
import { learnerNav } from '@/features/learning/nav'
import { useRecentCourses } from '@/features/learning/recent'
import { cn } from '@/lib/cn'
import { findActive, visibleNav } from '@/lib/nav'
import { usePageArt } from '@/lib/page-art'
import { Link } from '@/lib/router'

import { NavTabs } from './NavTabs'

import './learner-layout.css'

function LearnerWelcome() {
  const { data: me } = useMe()
  const name = me?.full_name?.trim() || me?.email
  const [greeting] = useState(() => {
    const hour = new Date().getHours()
    return hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening'
  })

  return (
    <header>
      <p className="text-sm text-muted">
        {greeting}{name ? <>, <bdi>{name}</bdi></> : null}
      </p>
      <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-[26px]">Continue your learning</h1>
    </header>
  )
}

/** Resume the latest active course from a full-width bar above the learner area. */
function ContinueBar() {
  const { data } = useRecentCourses()
  const c = data?.items.find((i) => i.status === 'active' && i.last_lecture_key)
  if (!c) return null
  return (
    <Link
      to={`/learn/${c.slug}`}
      aria-label={`Continue learning: ${c.title}${c.last_lecture_title ? ` — ${c.last_lecture_title}` : ''}`}
      className="learner-continue group animate-reveal"
    >
      <span className="learner-continue-icon" aria-hidden="true">
        <Play className="size-5 fill-current" />
      </span>
      <span className="min-w-0">
        <span className="mb-1 block text-xs font-medium text-primary-soft-text">Pick up where you left off</span>
        <span className="block truncate text-base font-semibold text-text">{c.last_lecture_title ?? c.title}</span>
        {c.last_lecture_title ? <span className="mt-0.5 block truncate text-[13px] text-muted">{c.title}</span> : null}
      </span>
      <Progress value={c.progress_pct} className="learner-continue-progress" label={`${c.title} progress`} />
      <span className="learner-continue-action">
        <span className="hidden sm:inline">Continue learning</span>
        <ArrowRight className="size-4 transition-transform duration-150 group-hover:translate-x-0.5 motion-reduce:transition-none" aria-hidden />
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
      <Backdrop
        key={art}
        variant={art}
        height={420}
        fade={false}
        clearContent
        className="bottom-0 top-auto animate-fade-in [mask-image:linear-gradient(to_bottom,transparent,black_55%)]"
      />
      <div className="public-content-width relative grid grid-cols-[minmax(0,1fr)] gap-6 py-6 lg:py-8">
        {pathname.replace(/\/+$/, '') === '/learn' ? <LearnerWelcome /> : null}
        <ContinueBar />
        <div className="flex min-w-0 gap-8">
          <aside className="hidden w-56 shrink-0 md:block">
            <nav aria-label="My learning" className="sticky top-24 grid gap-4">
              {groups.map((g) => (
                <div key={g.title} className={g.entries.every((e) => e.leavesArea) ? 'border-t border-border pt-4' : undefined}>
                  {g.title ? <p className="px-3 pb-1.5 text-xs font-medium text-subtle">{g.title}</p> : null}
                  <ul className="grid gap-0.5">
                    {g.entries.map((e) => {
                      const on = active?.entry === e
                      return (
                        <li key={e.label}>
                          <Link
                            to={e.to}
                            aria-current={on ? 'page' : undefined}
                            title={e.leavesArea ? 'Opens outside My learning' : undefined}
                            className={cn('flex h-10 items-center gap-3 rounded-md px-3 text-sm font-medium transition-colors duration-150', on ? 'bg-primary-soft text-primary-soft-text' : 'text-muted hover:bg-surface-2 hover:text-text')}
                          >
                            {e.Icon ? <e.Icon className="size-[18px] shrink-0" aria-hidden /> : null}
                            <span className="min-w-0 truncate">{e.label}</span>
                            {e.leavesArea ? (
                              <>
                                <ArrowUpRight className="ml-auto size-4 shrink-0 text-subtle" aria-hidden />
                                <span className="sr-only"> (opens outside My learning)</span>
                              </>
                            ) : null}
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
    </div>
  )
}
