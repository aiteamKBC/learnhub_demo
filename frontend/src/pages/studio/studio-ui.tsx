import { BookOpen } from 'lucide-react'

import { coverColors } from '@/components/ui/course-thumb'
import { cn } from '@/lib/cn'

/** A small course cover for tables and lists: the uploaded image, or the category's gradient. */
export function CourseCover({ src, category, className }: { src?: string | null; category?: string | null; className?: string }) {
  const base = cn('aspect-video w-16 shrink-0 overflow-hidden rounded-md', className)
  if (src) return <img src={src} alt="" loading="lazy" decoding="async" className={cn(base, 'object-cover')} />
  const { from, to } = coverColors(category)
  return (
    <span className={cn(base, 'flex items-center justify-center text-white/90')} style={{ backgroundImage: `linear-gradient(135deg, ${from}, ${to})` }} aria-hidden>
      <BookOpen className="size-4" />
    </span>
  )
}
