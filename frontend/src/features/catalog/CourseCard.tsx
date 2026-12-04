import { Clock, PlayCircle, Radio } from 'lucide-react'
import { useId } from 'react'

import { Badge } from '@/components/ui/badge'
import { CourseThumb } from '@/components/ui/course-thumb'
import { Rating } from '@/components/ui/misc'
import { cn } from '@/lib/cn'
import { Skeleton } from '@/components/ui/skeleton'
import { duration, money } from '@/lib/format'
import { useReveal } from '@/lib/gsap'
import { dayShort } from '@/lib/schedule'

import type { CourseCardData } from './api'
import { Link } from '@/lib/router'

export function Price({ price, from, className }: { price: CourseCardData['price']; from?: boolean; className?: string }) {
  if (!price) return null
  if (price.free) return <span className={className}>Free</span>
  const list = price.list_minor ?? 0
  const now = price.sale_minor ?? list
  return (
    <span className={className}>
      {from ? <span className="mr-1 text-[13px] text-muted">From</span> : null}
      <span className="font-semibold text-text tabular">{money(now, price.currency, price.exponent)}</span>
      {price.sale_minor != null ? <span className="ml-1.5 text-[13px] text-subtle line-through tabular">{money(list, price.currency, price.exponent)}</span> : null}
    </span>
  )
}

/** M37 (live intakes plan L11): cards show the recorded offer only. A programme sold live only
 * shows "Live intake" and its next start date (or "Dates coming soon") instead of a price. */
export function CardPrice({ course, className }: { course: CourseCardData; className?: string }) {
  if (!course.live_only) return <Price price={course.price} from={course.price_from} className={className} />
  return (
    <span className={cn('grid gap-0.5', className)}>
      <span className="inline-flex items-center gap-1 text-[13px] font-semibold text-primary">
        <Radio className="size-3.5 shrink-0" aria-hidden /> Live intake
      </span>
      <span className="text-xs text-muted">{course.next_intake_on ? `Starts ${dayShort(course.next_intake_on)}` : 'Dates coming soon'}</span>
    </span>
  )
}

/** Name the clicked card's cover and title so they morph into the course page. */
function nameForMorph(e: React.MouseEvent<HTMLAnchorElement>) {
  const card = e.currentTarget
  card.querySelector<HTMLElement>('[data-morph=cover]')?.style.setProperty('view-transition-name', 'course-cover')
  card.querySelector<HTMLElement>('[data-morph=title]')?.style.setProperty('view-transition-name', 'course-title')
}

export function CourseCard({ course }: { course: CourseCardData }) {
  const overlayMaskId = useId()
  return (
    <Link
      to={`/courses/${course.slug}`}
      onClick={nameForMorph}
      className="course-card group flex min-w-0 flex-col rounded-lg border border-border bg-surface p-2.5 shadow-sm transition-[translate,border-color,box-shadow] duration-150 hover:-translate-y-0.5 hover:border-border-strong hover:shadow motion-reduce:transition-none motion-reduce:hover:translate-y-0"
    >
      <div className="relative" data-morph="cover">
        <CourseThumb src={course.thumbnail_url} title={course.title} category={course.category} />
        <svg className="course-image-overlay" aria-hidden="true" focusable="false">
          <defs>
            <mask id={overlayMaskId} maskUnits="userSpaceOnUse" x="0" y="0" width="100%" height="100%" style={{ maskType: 'luminance' }}>
              <rect width="100%" height="100%" fill="white" />
              <circle className="course-image-reveal" cx="0" cy="0" r="0" fill="black" />
            </mask>
          </defs>
          <rect width="100%" height="100%" fill="black" fillOpacity="0.3" mask={`url(#${overlayMaskId})`} />
        </svg>
        {course.student_count > 50 ? <Badge tone="warning" className="absolute top-2 left-2 bg-warning-soft/95 shadow-sm">Bestseller</Badge> : null}
      </div>
      <div className="flex flex-1 flex-col px-1 pt-3 pb-1">
        <h3 data-morph="title" className="line-clamp-2 text-[15px] leading-snug font-semibold tracking-tight text-text transition-colors duration-150 group-hover:text-primary">{course.title}</h3>
        <p className="mt-1 truncate text-[13px] text-muted">{course.instructors.join(', ')}</p>
        <div className="mt-2">
          <Rating value={course.rating_avg} count={course.rating_count} />
        </div>
        <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
          <span className="inline-flex items-center gap-1">
            <Clock className="size-3.5" /> {duration(course.total_duration_sec)}
          </span>
          <span className="inline-flex items-center gap-1">
            <PlayCircle className="size-3.5" /> {course.lecture_count} lectures
          </span>
        </p>
        <div className="mt-auto flex flex-wrap items-end justify-between gap-2 pt-3">
          <CardPrice course={course} />
          {course.level && course.level !== 'all' ? <Badge tone="outline" className="capitalize">{course.level}</Badge> : null}
        </div>
      </div>
    </Link>
  )
}

export function CourseCardSkeleton() {
  return (
    <div className="course-card min-w-0 rounded-lg border border-border bg-surface p-2.5">
      <Skeleton className="course-card-cover aspect-video w-full" />
      <div className="course-card-body px-1 pt-3 pb-1">
        <Skeleton className="h-[42px] w-11/12" />
        <Skeleton className="mt-1 h-4 w-1/2" />
        <Skeleton className="mt-2 h-5 w-2/5" />
        <Skeleton className="mt-2 h-4 w-3/5" />
        <Skeleton className="mt-3 h-5 w-16" />
      </div>
    </div>
  )
}

export function CourseGrid({ courses, loading, count = 8 }: { courses?: CourseCardData[]; loading?: boolean; count?: number }) {
  const reveal = useReveal<HTMLDivElement>({ ready: !loading && !!courses, contentKey: courses })
  return (
    <div ref={reveal} data-gsap className={cn('grid grid-cols-1 gap-4 min-[480px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4', !loading && courses && 'stagger')}>
      {loading || !courses ? Array.from({ length: count }, (_, i) => <CourseCardSkeleton key={i} />) : courses.map((c) => <CourseCard key={c.id} course={c} />)}
    </div>
  )
}
