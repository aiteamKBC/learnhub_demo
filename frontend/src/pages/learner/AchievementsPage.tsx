import { Award, BookOpen, Flame, GraduationCap, Heart, Lock, type LucideIcon, Medal, MessageCircle, Rocket, Star, Target, Trophy, Zap } from 'lucide-react'

import { Card } from '@/components/ui/card'
import { EmptyState, ErrorState, PageHeader } from '@/components/ui/misc'
import { Skeleton } from '@/components/ui/skeleton'
import { useBadges } from '@/features/engagement/api'
import { cn } from '@/lib/cn'
import { useCountUp, useFill } from '@/lib/motion'
import { shortDate } from '@/lib/format'

/** Badge icons are stored as lucide names; only this set is bundled (unknown → award). */
const BADGE_ICONS: Record<string, LucideIcon> = {
  award: Award, 'book-open': BookOpen, flame: Flame, 'graduation-cap': GraduationCap, heart: Heart, medal: Medal,
  'message-circle': MessageCircle, rocket: Rocket, star: Star, target: Target, trophy: Trophy, zap: Zap,
}
function BadgeIcon({ name, className }: { name: string; className?: string }) {
  const Icon = BADGE_ICONS[name] ?? Award
  return <Icon className={className} />
}

export function AchievementsPage() {
  const q = useBadges()
  const earned = q.data?.filter((b) => b.earned_at).length ?? 0
  const total = q.data?.length ?? 0
  const n = useCountUp(earned, !!q.data)
  const fill = useFill(total ? (earned / total) * 100 : 0, !!q.data)
  const groups = [
    { title: 'Earned', list: (q.data ?? []).filter((b) => b.earned_at) },
    { title: 'Still to earn', list: (q.data ?? []).filter((b) => !b.earned_at) },
  ]

  return (
    <>
      <PageHeader title="Achievements" description="Badges for finishing courses, earning certificates and helping others." />
      {q.error ? (
        <ErrorState message={q.error.message} onRetry={() => void q.refetch()} />
      ) : q.isLoading ? (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-4">
          {Array.from({ length: 8 }, (_, i) => (
            <Skeleton key={i} className="h-44 rounded-lg" />
          ))}
        </div>
      ) : !total ? (
        <Card>
          <EmptyState icon={<Trophy />} title="No badges yet" body="Badges will appear here as they are introduced." />
        </Card>
      ) : (
        <>
          <Card className="mb-6 flex flex-col gap-4 p-5 sm:flex-row sm:items-center">
            <span className="flex size-12 shrink-0 items-center justify-center rounded-lg bg-warning-soft text-warning">
              <Trophy className="size-6" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm text-muted">Badges earned</p>
              <p className="text-2xl font-semibold tracking-tight tabular">
                {Math.round(n)} <span className="text-base font-normal text-muted">of {total}</span>
              </p>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-surface-2 sm:w-64">
              <div className="h-full rounded-full bg-gradient-to-r from-chart-3 to-primary transition-[width] duration-300 ease-out motion-reduce:transition-none" style={{ width: `${fill}%` }} />
            </div>
          </Card>
          {/* earned first, then what's still to earn: two groups, so progress reads at a glance */}
          {groups.map(({ title, list }) => list.length ? (
          <section key={title} aria-label={title} className="mb-8 last:mb-0">
          <h2 className="mb-3 text-base font-semibold">
            {title} <span className="font-normal text-muted tabular">({list.length})</span>
          </h2>
          <ul className="stagger grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-4">
            {list.map((b) => {
              const got = !!b.earned_at
              return (
                <li key={b.code} className={cn('group flex flex-col items-center rounded-lg border bg-surface p-5 text-center shadow-sm', got ? 'border-chart-3/40' : 'border-dashed border-border')}>
                  <span className={cn('relative flex size-16 items-center justify-center [clip-path:polygon(25%_5%,75%_5%,100%_50%,75%_95%,25%_95%,0_50%)] transition-transform duration-300 motion-reduce:transition-none', got ? 'bg-gradient-to-br from-chart-3 to-primary text-white group-hover:scale-110' : 'bg-surface-2 text-subtle')}>
                    <BadgeIcon name={b.icon} className="size-7" />
                  </span>
                  <p className={cn('mt-3 text-sm font-semibold', !got && 'text-muted')}>{b.name}</p>
                  <p className="mt-1 text-xs text-muted">{b.description}</p>
                  <p className="mt-auto pt-3 text-xs font-medium">
                    {got ? (
                      <span className="text-success">Earned {shortDate(b.earned_at!)}</span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-subtle">
                        <Lock className="size-3" /> Not yet
                      </span>
                    )}
                  </p>
                </li>
              )
            })}
          </ul>
          </section>
          ) : null)}
        </>
      )}
    </>
  )
}
