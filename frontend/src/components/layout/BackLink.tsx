import { ArrowLeft, ChevronRight } from 'lucide-react'
import { useLocation, useMatches } from 'react-router-dom'

import { cn } from '@/lib/cn'
import type { ActiveNav } from '@/lib/nav'
import { type Crumb, useCurrentPage } from '@/lib/page-name'
import { Link, useNavigate } from '@/lib/router'
import { previousVisit } from '@/lib/visits'

/** Where Back goes: the page you came from inside the app (keeping its filters and scroll
 * position), otherwise this page's parent. */
function useBack(fallback: Crumb) {
  const prev = previousVisit()
  const { pathname, search } = useLocation()
  const navigate = useNavigate()
  if (prev && prev.path !== pathname + search) return { label: prev.name, go: () => navigate(-1), to: prev.path }
  return { label: fallback.label, go: null, to: fallback.to }
}

/** "← Back to Training matrix": shared by every page with a back link. */
export function BackLink({ fallback, className }: { fallback: Crumb; className?: string }) {
  const back = useBack(fallback)
  const cls = cn('mb-2 inline-flex max-w-full items-center gap-1.5 rounded-sm text-sm text-muted transition-colors duration-150 hover:text-text', className)
  const body = (
    <>
      <ArrowLeft className="size-4 shrink-0" aria-hidden /> <span className="truncate">Back to {back.label}</span>
    </>
  )
  return back.go ? (
    <button type="button" className={cls} onClick={back.go}>
      {body}
    </button>
  ) : (
    <Link to={back.to} className={cls}>
      {body}
    </Link>
  )
}

/** Detail pages in a workspace (a person, a program, a cohort, a course in the builder):
 * Area › Menu page › … › This page. On phones it shrinks to one Back link. */
export function Crumbs({ area, home, active }: { area: string; home: string; active: ActiveNav }) {
  const matches = useMatches()
  const page = useCurrentPage()
  let title: string | undefined
  for (let i = matches.length - 1; i >= 0 && !title; i--) title = (matches[i]!.handle as { title?: string } | undefined)?.title
  const here = (page?.name ?? title ?? '').replace(/ · (Console|Studio)$/, '')
  const start = page?.root ?? [{ to: home, label: area }, { to: active.leaf.to, label: active.leaf.label }]
  const top = start[0]!
  const levels: Crumb[] = [...start.slice(1), ...(page?.trail ?? [])]
  const parent = levels[levels.length - 1]!
  const back = useBack(parent)
  const cameFromElsewhere = !!back.go && !levels.some((l) => l.to === back.to)
  return (
    <div className="mb-3 flex min-w-0 items-center gap-3 text-sm">
      <nav aria-label="Breadcrumb" className="hidden min-w-0 flex-1 sm:block">
        <ol className="flex min-w-0 items-center gap-1.5 text-muted">
          <li className="shrink-0">
            <Link to={top.to} className="rounded-sm hover:text-text">
              {top.label}
            </Link>
          </li>
          {levels.map((l) => (
            <li key={l.to} className="flex min-w-0 shrink items-center gap-1.5">
              <ChevronRight className="size-3.5 shrink-0" aria-hidden />
              <Link to={l.to} className="truncate rounded-sm hover:text-text">
                {l.label}
              </Link>
            </li>
          ))}
          {here && here !== parent.label ? (
            <li className="flex min-w-0 items-center gap-1.5" aria-current="page">
              <ChevronRight className="size-3.5 shrink-0" aria-hidden />
              <span className="truncate font-medium text-text">{here}</span>
            </li>
          ) : null}
        </ol>
      </nav>
      {/* phones: one Back link; desktop: only when you came from somewhere the trail doesn't show */}
      <BackLink fallback={parent} className={cn('mb-0 shrink-0', !cameFromElsewhere && 'sm:hidden')} />
    </div>
  )
}
